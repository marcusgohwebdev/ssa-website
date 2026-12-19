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
