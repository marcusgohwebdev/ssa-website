-- Ignite @ wavefront: accounts, packs, bookings, payments and staff tools.
-- Business rules come from the club flowchart. Values marked TBC still need confirming.

create extension if not exists "pgcrypto";

-- ---------- Types ----------
create type family_type as enum ('shp', 'public');
create type staff_role as enum ('parent', 'instructor', 'desk', 'heads');
create type activity as enum ('sail', 'paddle', 'dragon', 'rental');
create type audience as enum ('cca', 'public');
create type booking_status as enum ('booked', 'attended', 'cancelled', 'late_cancel', 'club_cancelled');
create type payment_status as enum ('pending', 'paid', 'failed');
create type payment_channel as enum ('online', 'onsite');
create type log_type as enum ('incident', 'near_miss', 'progress');
create type refund_status as enum ('pending', 'approved', 'rejected');

-- ---------- People ----------
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null default '',
  phone text,
  family family_type not null default 'public',
  role staff_role not null default 'parent',
  created_at timestamptz not null default now()
);

create table children (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references profiles on delete cascade,
  name text not null,
  birth_date date not null,
  level text not null default 'Beginner',
  medical text not null default '',
  emergency_contact text not null default '',
  waiver_signed_at timestamptz,            -- Ignite Waiver: required before first booking
  created_at timestamptz not null default now()
);

-- Age group bands (TBC): 7-9 U10, 10-12 U13, 13-15 U16, 16+ Open
create or replace function age_group(birth date) returns text language sql immutable as $$
  select case
    when date_part('year', age(birth)) <= 9 then 'U10'
    when date_part('year', age(birth)) <= 12 then 'U13'
    when date_part('year', age(birth)) <= 15 then 'U16'
    else 'Open' end
$$;

-- ---------- Products and schedule ----------
create table products (
  id text primary key,                     -- sail, paddle, discover, dragon, rental
  name text not null,
  activity activity not null,
  sessions int,                            -- entries per pack; null for monthly / rental
  monthly boolean not null default false,
  per_rental boolean not null default false,
  once_per_child boolean not null default false,
  price_shp numeric(10,2) not null,
  price_public numeric(10,2) not null,
  validity_months int,
  active boolean not null default true
);

create table session_kinds (
  name text primary key,                   -- e.g. 'Dinghy sailing'
  activity activity not null,
  crew_per_boat int not null,              -- TBC
  children_per_coach int not null          -- TBC
);

create table sessions (
  id uuid primary key default gen_random_uuid(),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  kind text not null references session_kinds,
  age_group text not null,                 -- U10 / U13 / U16 / Open / Public
  audience audience not null,              -- weekdays CCA (SHP); weekends public from Jul 2027
  boats int not null default 0,
  coaches int not null default 1,
  coach_id uuid references profiles,
  status text not null default 'open' check (status in ('open', 'cancelled')),
  cancel_reason text,
  headcount_out int,
  headcount_back int
);

-- Places per slot = min(boats x crew, coaches x children per coach)
create or replace function session_capacity(s sessions) returns int language sql stable as $$
  select least(s.boats * k.crew_per_boat, s.coaches * k.children_per_coach)
  from session_kinds k where k.name = s.kind
$$;

-- ---------- Money ----------
create table payments (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references profiles,
  product_id text references products,
  amount numeric(10,2) not null,
  credit_used numeric(10,2) not null default 0,
  method text not null,                    -- FPX, DuitNow QR, card, e-wallet, card terminal
  channel payment_channel not null,
  status payment_status not null default 'pending',
  gateway_ref text,
  revenue_tag text not null,
  reconciled boolean not null default false,
  created_at timestamptz not null default now()
);

create table packs (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references children on delete cascade,
  product_id text not null references products,
  total int not null,
  used int not null default 0,
  held int not null default 0,             -- entries held by upcoming bookings
  payment_id uuid references payments,
  purchased_at timestamptz not null default now(),
  expires_at timestamptz not null,
  check (used + held <= total)
);

create table subscriptions (                -- dragon boat monthly fee
  child_id uuid not null references children on delete cascade,
  product_id text not null references products,
  paid_until date not null,
  primary key (child_id, product_id)
);

create table credits (                      -- not cash; expires 3 months after refund
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references profiles on delete cascade,
  amount numeric(10,2) not null check (amount >= 0),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table refund_requests (              -- front desk requests, Heads approve
  id uuid primary key default gen_random_uuid(),
  pack_id uuid not null references packs on delete cascade,
  entries int not null,
  amount numeric(10,2) not null,
  status refund_status not null default 'pending',
  requested_by uuid references profiles,
  decided_by uuid references profiles,
  created_at timestamptz not null default now()
);

-- ---------- Bookings ----------
create table bookings (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references sessions on delete cascade,
  child_id uuid not null references children on delete cascade,
  pack_id uuid references packs,           -- null for dragon boat subscription
  status booking_status not null default 'booked',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index one_active_booking on bookings (session_id, child_id) where status in ('booked', 'attended');

create table waitlist (                     -- TBC on the flowchart
  session_id uuid not null references sessions on delete cascade,
  child_id uuid not null references children on delete cascade,
  joined_at timestamptz not null default now(),
  offered_at timestamptz,
  primary key (session_id, child_id)
);

-- ---------- Staff ----------
create table session_logs (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references sessions on delete set null,
  child_id uuid references children on delete set null,
  type log_type not null,
  body text not null,
  author_id uuid not null references profiles,
  reviewed_by uuid references profiles,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create table go_no_go (
  day date primary key,
  weather_ok boolean, lightning_ok boolean, jellyfish_ok boolean,
  decision text check (decision in ('go', 'no_go')),
  decided_by uuid references profiles,
  decided_at timestamptz
);

create table notifications (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references profiles on delete cascade,
  child_id uuid references children on delete cascade,
  body text not null,
  sent_email boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------- Role helpers ----------
create or replace function my_role() returns staff_role language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid()
$$;
create or replace function is_staff() returns boolean language sql stable as $$
  select coalesce(my_role() in ('instructor', 'desk', 'heads'), false)
$$;
create or replace function is_office() returns boolean language sql stable as $$
  select coalesce(my_role() in ('desk', 'heads'), false)
$$;

-- ---------- Booking rules ----------
create or replace function notify(p_child uuid, p_body text) returns void language sql security definer set search_path = public as $$
  insert into notifications (parent_id, child_id, body) select parent_id, id, p_body from children where id = p_child
$$;

-- Book: needs waiver, an entry (or active subscription), a free place, and >= 24h notice.
create or replace function book_session(p_session uuid, p_child uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare s sessions; c children; k session_kinds; v_pack uuid; v_id uuid; v_family family_type;
begin
  select * into c from children where id = p_child;
  if c.parent_id <> auth.uid() and not is_office() then raise exception 'Not your child'; end if;
  if c.waiver_signed_at is null then raise exception 'Sign the waiver before the first booking'; end if;
  select * into s from sessions where id = p_session for update;
  if s.status <> 'open' then raise exception 'Session is cancelled'; end if;
  if s.starts_at - now() < interval '24 hours' then raise exception 'Booking closes 24h before the session'; end if;
  select family into v_family from profiles where id = c.parent_id;
  if s.audience = 'cca' and v_family <> 'shp' then raise exception 'Weekday CCA sessions are for SHP families'; end if;
  if s.age_group not in ('Public', 'Open') and s.age_group <> age_group(c.birth_date) then raise exception 'Wrong age group'; end if;
  if (select count(*) from bookings where session_id = p_session and status in ('booked', 'attended')) >= session_capacity(s) then
    raise exception 'Full: join the waitlist';
  end if;
  select * into k from session_kinds where name = s.kind;
  if k.activity = 'dragon' then
    if not exists (select 1 from subscriptions where child_id = p_child and product_id = 'dragon' and paid_until >= current_date) then
      raise exception 'Dragon boat fee not paid this month';
    end if;
  else
    -- Use a Discover sailing entry first, then the oldest pack that expires soonest.
    select p.id into v_pack from packs p join products pr on pr.id = p.product_id
     where p.child_id = p_child and pr.activity = k.activity and p.expires_at > s.starts_at and p.total - p.used - p.held > 0
     order by (pr.id = 'discover') desc, p.expires_at asc limit 1 for update;
    if v_pack is null then raise exception 'No entries left: buy a pack'; end if;
    update packs set held = held + 1 where id = v_pack;
  end if;
  insert into bookings (session_id, child_id, pack_id) values (p_session, p_child, v_pack) returning id into v_id;
  delete from waitlist where session_id = p_session and child_id = p_child;
  perform notify(p_child, 'Booked: ' || s.kind || ', ' || to_char(s.starts_at at time zone 'Asia/Kuala_Lumpur', 'Dy DD Mon HH24:MI') || '. 1 entry held.');
  return v_id;
end $$;

-- Cancel: parent 24h+ entry back; parent late entry used; club or desk cancel entry back.
create or replace function cancel_booking(p_booking uuid, p_by text default 'parent') returns booking_status
language plpgsql security definer set search_path = public as $$
declare b bookings; s sessions; late boolean; v_status booking_status; nxt uuid;
begin
  select * into b from bookings where id = p_booking for update;
  if b.status <> 'booked' then raise exception 'Booking is not active'; end if;
  if p_by <> 'parent' and not is_office() then raise exception 'Staff only'; end if;
  if p_by = 'parent' and not exists (select 1 from children where id = b.child_id and parent_id = auth.uid()) then raise exception 'Not your booking'; end if;
  select * into s from sessions where id = b.session_id;
  late := p_by = 'parent' and s.starts_at - now() < interval '24 hours';
  v_status := case when late then 'late_cancel' when p_by = 'club' then 'club_cancelled' else 'cancelled' end;
  if b.pack_id is not null then
    update packs set held = held - 1, used = used + (case when late then 1 else 0 end) where id = b.pack_id;
  end if;
  update bookings set status = v_status, updated_at = now() where id = p_booking;
  perform notify(b.child_id, case when late then 'Late cancellation: entry used.' else 'Cancelled: entry returned.' end);
  -- Offer the place to the next in line when there is still 24h+ notice.
  if not late and p_by <> 'club' and s.starts_at - now() >= interval '24 hours' then
    select child_id into nxt from waitlist where session_id = s.id and offered_at is null order by joined_at limit 1;
    if nxt is not null then
      update waitlist set offered_at = now() where session_id = s.id and child_id = nxt;
      perform notify(nxt, 'A place opened in ' || s.kind || '. Accept it from your account.');
    end if;
  end if;
  return v_status;
end $$;

-- Check-in by instructor: attended uses the held entry; reminders at 2 left and 0 left.
create or replace function set_attendance(p_booking uuid, p_present boolean) returns void
language plpgsql security definer set search_path = public as $$
declare b bookings; left_ int; pr text;
begin
  if not is_staff() then raise exception 'Staff only'; end if;
  select * into b from bookings where id = p_booking for update;
  if p_present and b.status = 'booked' then
    update bookings set status = 'attended', updated_at = now() where id = p_booking;
    if b.pack_id is not null then
      update packs set held = held - 1, used = used + 1 where id = b.pack_id returning total - used, product_id into left_, pr;
      if pr = 'discover' then perform notify(b.child_id, 'Thanks for trying Discover sailing! Next step: the Sailing pack.');
      elsif left_ = 2 then perform notify(b.child_id, '2 sessions left: time to top up.');
      elsif left_ = 0 then perform notify(b.child_id, '0 left: buy another 10-session pack for the same activity.');
      end if;
    end if;
  elsif not p_present and b.status = 'attended' then
    update bookings set status = 'booked', updated_at = now() where id = p_booking;
    if b.pack_id is not null then update packs set held = held + 1, used = used - 1 where id = b.pack_id; end if;
  end if;
end $$;

-- Heads: cancel a session (weather / lightning / jellyfish). Entries go back, parents notified.
create or replace function cancel_session(p_session uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare b record;
begin
  if my_role() <> 'heads' then raise exception 'Heads only'; end if;
  update sessions set status = 'cancelled', cancel_reason = p_reason where id = p_session;
  for b in select id from bookings where session_id = p_session and status = 'booked' loop
    perform cancel_booking(b.id, 'club');
  end loop;
  delete from waitlist where session_id = p_session;
end $$;

-- Heads approve a refund: unused entries become credit valid 3 months.
create or replace function approve_refund(p_request uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r refund_requests; v_parent uuid; v_child uuid;
begin
  if my_role() <> 'heads' then raise exception 'Heads only'; end if;
  select * into r from refund_requests where id = p_request and status = 'pending' for update;
  if r.id is null then raise exception 'Request not found'; end if;
  update packs set used = used + r.entries where id = r.pack_id;
  select c.parent_id, c.id into v_parent, v_child from packs p join children c on c.id = p.child_id where p.id = r.pack_id;
  insert into credits (parent_id, amount, expires_at) values (v_parent, r.amount, now() + interval '3 months');
  update refund_requests set status = 'approved', decided_by = auth.uid() where id = p_request;
  perform notify(v_child, 'Refund approved: ' || r.entries || ' unused entries became RM ' || r.amount || ' credit, valid 3 months.');
end $$;

-- ---------- Row level security ----------
alter table profiles enable row level security;
alter table children enable row level security;
alter table products enable row level security;
alter table session_kinds enable row level security;
alter table sessions enable row level security;
alter table payments enable row level security;
alter table packs enable row level security;
alter table subscriptions enable row level security;
alter table credits enable row level security;
alter table refund_requests enable row level security;
alter table bookings enable row level security;
alter table waitlist enable row level security;
alter table session_logs enable row level security;
alter table go_no_go enable row level security;
alter table notifications enable row level security;

-- Public catalogue
create policy "anyone reads products" on products for select using (true);
create policy "anyone reads session kinds" on session_kinds for select using (true);
create policy "anyone reads sessions" on sessions for select using (true);
create policy "office edits products" on products for all using (is_office()) with check (is_office());
create policy "office edits sessions" on sessions for all using (is_office()) with check (is_office());

-- Parents see their own family; staff see what the access table allows
create policy "own profile" on profiles for select using (id = auth.uid() or is_staff());
create policy "update own profile" on profiles for update using (id = auth.uid()) with check (id = auth.uid() and role = (select role from profiles where id = auth.uid()));
create policy "own children" on children for select using (parent_id = auth.uid() or is_staff());
create policy "parent adds children" on children for insert with check (parent_id = auth.uid());
create policy "parent or office edits children" on children for update using (parent_id = auth.uid() or is_office());
create policy "own packs" on packs for select using (exists (select 1 from children c where c.id = child_id and (c.parent_id = auth.uid() or is_staff())));
create policy "own subscriptions" on subscriptions for select using (exists (select 1 from children c where c.id = child_id and (c.parent_id = auth.uid() or is_staff())));
create policy "own bookings" on bookings for select using (exists (select 1 from children c where c.id = child_id and (c.parent_id = auth.uid() or is_staff())));
create policy "own waitlist" on waitlist for select using (exists (select 1 from children c where c.id = child_id and (c.parent_id = auth.uid() or is_staff())));
create policy "parent joins waitlist" on waitlist for insert with check (exists (select 1 from children c where c.id = child_id and c.parent_id = auth.uid()));
create policy "own credits" on credits for select using (parent_id = auth.uid() or is_office());
create policy "own payments" on payments for select using (parent_id = auth.uid() or is_office());
create policy "desk records onsite payments" on payments for insert with check (is_office() and channel = 'onsite');
create policy "own notifications" on notifications for select using (parent_id = auth.uid());
create policy "office sees refunds" on refund_requests for select using (is_office());
create policy "desk requests refunds" on refund_requests for insert with check (is_office());
create policy "staff read logs" on session_logs for select using (is_staff());
create policy "staff write logs" on session_logs for insert with check (is_staff() and author_id = auth.uid());
create policy "heads review logs" on session_logs for update using (my_role() = 'heads');
create policy "staff read go no-go" on go_no_go for select using (is_staff());
create policy "heads decide go no-go" on go_no_go for all using (my_role() = 'heads') with check (my_role() = 'heads');

-- New sign-ups get a parent profile
create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name) values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();
