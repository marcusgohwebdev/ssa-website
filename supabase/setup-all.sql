-- Ignite @ wavefront: full database setup. Paste into Supabase > SQL Editor > New query, then Run. Run it once only.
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
-- Placeholder prices (RM) and capacities. Confirm with the club before launch.
insert into products (id, name, activity, sessions, monthly, per_rental, once_per_child, price_shp, price_public, validity_months) values
  ('sail', 'Sailing pack', 'sail', 10, false, false, false, 450, 600, 3),
  ('paddle', 'Paddle sports pack', 'paddle', 10, false, false, false, 350, 480, 3),
  ('discover', 'Discover sailing', 'sail', 1, false, false, true, 60, 80, null),
  ('dragon', 'Dragon boat', 'dragon', null, true, false, false, 80, 120, null),
  ('rental', 'Rental', 'rental', null, false, true, false, 30, 40, null);

insert into session_kinds (name, activity, crew_per_boat, children_per_coach) values
  ('Dinghy sailing', 'sail', 1, 6),
  ('Keelboat sailing', 'sail', 4, 8),
  ('Kayak', 'paddle', 1, 8),
  ('Stand up paddle (SUP)', 'paddle', 1, 8),
  ('Dragon boat training (PIPC)', 'dragon', 20, 22);
-- Sample schedule for the next 3 weeks so the booking calendar has something to show.
-- Weekdays 15:30 CCA groups (SHP families); weekends public (open from Jul 2027). Times are Malaysia time.
insert into sessions (starts_at, ends_at, kind, age_group, audience, boats, coaches)
select (d + t.at) at time zone 'Asia/Kuala_Lumpur', (d + t.at + interval '2 hours') at time zone 'Asia/Kuala_Lumpur', t.kind, t.grp,
       case when extract(isodow from d) >= 6 then 'public'::audience else 'cca'::audience end, t.boats, 1
from generate_series(current_date + 1, current_date + 21, interval '1 day') as g(d0)
cross join lateral (select g.d0::date::timestamp as d) dd
join (values
  (1, time '15:30', 'Dinghy sailing', 'U13', 8), (1, time '15:30', 'Kayak', 'U10', 10),
  (2, time '15:30', 'Keelboat sailing', 'U16', 2), (2, time '15:30', 'Stand up paddle (SUP)', 'U13', 8),
  (3, time '15:30', 'Dinghy sailing', 'U10', 8), (3, time '17:00', 'Dragon boat training (PIPC)', 'Open', 1),
  (4, time '15:30', 'Dinghy sailing', 'U13', 8), (4, time '15:30', 'Kayak', 'U16', 10),
  (5, time '15:30', 'Stand up paddle (SUP)', 'U10', 8), (5, time '17:00', 'Dragon boat training (PIPC)', 'Open', 1),
  (6, time '09:00', 'Dinghy sailing', 'Public', 8), (6, time '09:00', 'Stand up paddle (SUP)', 'Public', 8),
  (7, time '09:00', 'Dinghy sailing', 'Public', 8), (7, time '14:00', 'Keelboat sailing', 'Public', 2)
) as t(dow, at, kind, grp, boats) on t.dow = extract(isodow from dd.d);

-- Member area helpers: availability counts, waitlist offers, desk sales, and protecting family type.

-- Parents may edit their name and phone, but not their family type (SHP vs public) or role.
drop policy if exists "update own profile" on profiles;
create policy "update own profile" on profiles for update using (id = auth.uid())
  with check (id = auth.uid()
    and role = (select p.role from profiles p where p.id = auth.uid())
    and family = (select p.family from profiles p where p.id = auth.uid()));
create policy "office edits profiles" on profiles for update using (is_office()) with check (is_office());

-- Places left per session, without exposing other families' bookings.
create or replace function session_availability(p_from timestamptz, p_to timestamptz)
returns table (session_id uuid, capacity int, booked int)
language sql stable security definer set search_path = public as $$
  select s.id, session_capacity(s),
         (select count(*)::int from bookings b where b.session_id = s.id and b.status in ('booked', 'attended'))
  from sessions s where s.starts_at between p_from and p_to
$$;

-- Join the waitlist (only when the session is full).
create or replace function join_waitlist(p_session uuid, p_child uuid) returns void
language plpgsql security definer set search_path = public as $$
declare s sessions;
begin
  if not exists (select 1 from children where id = p_child and parent_id = auth.uid()) then raise exception 'Not your child'; end if;
  select * into s from sessions where id = p_session;
  if (select count(*) from bookings where session_id = p_session and status in ('booked', 'attended')) < session_capacity(s) then
    raise exception 'There are places left: book instead';
  end if;
  insert into waitlist (session_id, child_id) values (p_session, p_child) on conflict do nothing;
  perform notify(p_child, 'On the waitlist for ' || s.kind || '. You will be offered a place if someone cancels 24h+ before.');
end $$;

-- Decline an offered place: the next in line is offered it.
create or replace function decline_offer(p_session uuid, p_child uuid) returns void
language plpgsql security definer set search_path = public as $$
declare nxt uuid; s sessions;
begin
  if not exists (select 1 from children where id = p_child and parent_id = auth.uid()) then raise exception 'Not your child'; end if;
  delete from waitlist where session_id = p_session and child_id = p_child;
  select * into s from sessions where id = p_session;
  select child_id into nxt from waitlist where session_id = p_session and offered_at is null order by joined_at limit 1;
  if nxt is not null and s.starts_at - now() >= interval '24 hours' then
    update waitlist set offered_at = now() where session_id = p_session and child_id = nxt;
    perform notify(nxt, 'A place opened in ' || s.kind || '. Accept it from your account.');
  end if;
end $$;

-- Front desk sale (on-site card terminal or DuitNow QR, no cash). Online checkout arrives with the payment gateway.
create or replace function record_desk_sale(p_child uuid, p_product text, p_method text) returns uuid
language plpgsql security definer set search_path = public as $$
declare c children; pr products; fam family_type; amt numeric; v_pay uuid;
begin
  if not is_office() then raise exception 'Front desk only'; end if;
  if p_method not in ('Card terminal', 'DuitNow QR') then raise exception 'On-site payments are card terminal or DuitNow QR'; end if;
  select * into c from children where id = p_child;
  select * into pr from products where id = p_product and active;
  if pr.id is null then raise exception 'Unknown product'; end if;
  select family into fam from profiles where id = c.parent_id;
  amt := case when fam = 'shp' then pr.price_shp else pr.price_public end;
  if pr.once_per_child and exists (select 1 from packs where child_id = p_child and product_id = pr.id) then
    raise exception '% is one time only', pr.name;
  end if;
  insert into payments (parent_id, product_id, amount, method, channel, status, revenue_tag)
    values (c.parent_id, pr.id, amt, p_method, 'onsite', 'paid', pr.id) returning id into v_pay;
  if pr.sessions is not null then
    insert into packs (child_id, product_id, total, payment_id, expires_at)
      values (p_child, pr.id, pr.sessions, v_pay, now() + make_interval(months => coalesce(pr.validity_months, 3)));
  elsif pr.monthly then
    insert into subscriptions (child_id, product_id, paid_until) values (p_child, pr.id, (current_date + interval '1 month')::date)
      on conflict (child_id, product_id) do update set paid_until = greatest(subscriptions.paid_until, current_date) + interval '1 month';
  end if;
  perform notify(p_child, 'Payment received: ' || pr.name || ', RM ' || amt || '. Receipt sent by email.');
  return v_pay;
end $$;

-- Newer Supabase projects don't expose new tables to the Data API automatically.
-- Grant the API roles access; row level security still decides which rows each user sees.
grant usage on schema public to anon, authenticated;
grant select on products, session_kinds, sessions to anon;
grant select, insert, update on all tables in schema public to authenticated;
grant execute on all functions in schema public to anon, authenticated;
alter default privileges in schema public grant select, insert, update on tables to authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;

-- Keelboat sailing is not bookable for now, and Discover sailing entries only cover dinghy sessions.
alter table session_kinds add column if not exists bookable boolean not null default true;
update session_kinds set bookable = false where name = 'Keelboat sailing';

create or replace function book_session(p_session uuid, p_child uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare s sessions; c children; k session_kinds; v_pack uuid; v_id uuid; v_family family_type;
begin
  select * into c from children where id = p_child;
  if c.parent_id <> auth.uid() and not is_office() then raise exception 'Not your child'; end if;
  if c.waiver_signed_at is null then raise exception 'Sign the waiver before the first booking'; end if;
  select * into s from sessions where id = p_session for update;
  select * into k from session_kinds where name = s.kind;
  if not k.bookable then raise exception '% is not available yet', k.name; end if;
  if s.status <> 'open' then raise exception 'Session is cancelled'; end if;
  if s.starts_at - now() < interval '24 hours' then raise exception 'Booking closes 24h before the session'; end if;
  select family into v_family from profiles where id = c.parent_id;
  if s.audience = 'cca' and v_family <> 'shp' then raise exception 'Weekday CCA sessions are for SHP families'; end if;
  if s.age_group not in ('Public', 'Open') and s.age_group <> age_group(c.birth_date) then raise exception 'Wrong age group'; end if;
  if (select count(*) from bookings where session_id = p_session and status in ('booked', 'attended')) >= session_capacity(s) then
    raise exception 'Full: join the waitlist';
  end if;
  if k.activity = 'dragon' then
    if not exists (select 1 from subscriptions where child_id = p_child and product_id = 'dragon' and paid_until >= current_date) then
      raise exception 'Dragon boat fee not paid this month';
    end if;
  else
    -- Discover sailing entries are used first, and only for dinghy sessions; then the pack that expires soonest.
    select p.id into v_pack from packs p join products pr on pr.id = p.product_id
     where p.child_id = p_child and pr.activity = k.activity and p.expires_at > s.starts_at and p.total - p.used - p.held > 0
       and (pr.id <> 'discover' or k.name = 'Dinghy sailing')
     order by (pr.id = 'discover') desc, p.expires_at asc limit 1 for update;
    if v_pack is null then raise exception 'No entries left: buy a pack'; end if;
    update packs set held = held + 1 where id = v_pack;
  end if;
  insert into bookings (session_id, child_id, pack_id) values (p_session, p_child, v_pack) returning id into v_id;
  delete from waitlist where session_id = p_session and child_id = p_child;
  perform notify(p_child, 'Booked: ' || s.kind || ', ' || to_char(s.starts_at at time zone 'Asia/Kuala_Lumpur', 'Dy DD Mon HH24:MI') || '. 1 entry held.');
  return v_id;
end $$;

-- Staff dashboard: no-shows, headcounts, go / no-go, refund requests and decisions, staff roles.

alter type booking_status add value if not exists 'no_show';

-- Instructor marks a no-show: the held entry is used, like a late cancellation.
create or replace function mark_no_show(p_booking uuid) returns void
language plpgsql security definer set search_path = public as $$
declare b bookings;
begin
  if not is_staff() then raise exception 'Staff only'; end if;
  select * into b from bookings where id = p_booking for update;
  if b.status <> 'booked' then raise exception 'Booking is not active'; end if;
  update bookings set status = 'no_show', updated_at = now() where id = p_booking;
  if b.pack_id is not null then update packs set held = held - 1, used = used + 1 where id = b.pack_id; end if;
  perform notify(b.child_id, 'Marked absent from today''s session: entry used.');
end $$;

-- Safety headcount when boats go out and come back.
create or replace function set_headcount(p_session uuid, p_out int, p_back int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Staff only'; end if;
  update sessions set headcount_out = p_out, headcount_back = p_back where id = p_session;
end $$;

-- Heads record the day's go / no-go. No-go cancels every open session that day and returns entries.
create or replace function decide_day(p_day date, p_weather boolean, p_lightning boolean, p_jellyfish boolean, p_go boolean, p_reason text default null)
returns int language plpgsql security definer set search_path = public as $$
declare s record; n int := 0;
begin
  if my_role() <> 'heads' then raise exception 'Heads only'; end if;
  insert into go_no_go (day, weather_ok, lightning_ok, jellyfish_ok, decision, decided_by, decided_at)
    values (p_day, p_weather, p_lightning, p_jellyfish, case when p_go then 'go' else 'no_go' end, auth.uid(), now())
    on conflict (day) do update set weather_ok = excluded.weather_ok, lightning_ok = excluded.lightning_ok,
      jellyfish_ok = excluded.jellyfish_ok, decision = excluded.decision, decided_by = excluded.decided_by, decided_at = excluded.decided_at;
  if not p_go then
    for s in select id from sessions where status = 'open' and (starts_at at time zone 'Asia/Kuala_Lumpur')::date = p_day loop
      perform cancel_session(s.id, coalesce(nullif(p_reason, ''), 'No-go: conditions not safe'));
      n := n + 1;
    end loop;
  end if;
  return n;
end $$;

-- Front desk requests a refund of unused entries; the amount is the price paid per entry.
create or replace function request_refund(p_pack uuid, p_entries int) returns uuid
language plpgsql security definer set search_path = public as $$
declare p packs; v_price numeric; v_id uuid;
begin
  if not is_office() then raise exception 'Front desk only'; end if;
  select * into p from packs where id = p_pack;
  if p.id is null then raise exception 'Pack not found'; end if;
  if p_entries < 1 or p_entries > p.total - p.used - p.held then raise exception 'Only % unused entries can be refunded', p.total - p.used - p.held; end if;
  if exists (select 1 from refund_requests where pack_id = p_pack and status = 'pending') then raise exception 'A refund for this pack is already waiting for approval'; end if;
  select coalesce((select amount from payments where id = p.payment_id),
                  (select case when pr.family = 'shp' then x.price_shp else x.price_public end
                     from products x, children c join profiles pr on pr.id = c.parent_id where x.id = p.product_id and c.id = p.child_id))
    into v_price;
  insert into refund_requests (pack_id, entries, amount, requested_by)
    values (p_pack, p_entries, round(v_price / p.total * p_entries, 2), auth.uid()) returning id into v_id;
  return v_id;
end $$;

create or replace function reject_refund(p_request uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if my_role() <> 'heads' then raise exception 'Heads only'; end if;
  update refund_requests set status = 'rejected', decided_by = auth.uid() where id = p_request and status = 'pending';
  if not found then raise exception 'Request not found'; end if;
end $$;

-- Heads give a person a staff role by email (they must have logged in once).
create or replace function set_staff_role(p_email text, p_role staff_role) returns text
language plpgsql security definer set search_path = public, auth as $$
declare v_id uuid; v_name text;
begin
  if my_role() <> 'heads' then raise exception 'Heads only'; end if;
  select id into v_id from auth.users where lower(email) = lower(trim(p_email));
  if v_id is null then raise exception 'No account with that email yet. Ask them to log in once first.'; end if;
  if v_id = auth.uid() then raise exception 'You cannot change your own role'; end if;
  update profiles set role = p_role where id = v_id returning full_name into v_name;
  return coalesce(nullif(v_name, ''), p_email);
end $$;

-- Staff list with emails, for the rota and roles screens.
create or replace function staff_list() returns table (id uuid, full_name text, email text, role staff_role)
language sql stable security definer set search_path = public, auth as $$
  select p.id, p.full_name, u.email::text, p.role from profiles p join auth.users u on u.id = p.id
  where p.role <> 'parent' and is_office() order by p.role, p.full_name
$$;

grant execute on all functions in schema public to anon, authenticated;
