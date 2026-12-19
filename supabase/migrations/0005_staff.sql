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
