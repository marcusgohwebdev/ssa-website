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
