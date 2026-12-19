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
