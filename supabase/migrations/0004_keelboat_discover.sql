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
