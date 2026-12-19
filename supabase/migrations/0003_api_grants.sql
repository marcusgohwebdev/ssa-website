-- Newer Supabase projects don't expose new tables to the Data API automatically.
-- Grant the API roles access; row level security still decides which rows each user sees.
grant usage on schema public to anon, authenticated;
grant select on products, session_kinds, sessions to anon;
grant select, insert, update on all tables in schema public to authenticated;
grant execute on all functions in schema public to anon, authenticated;
alter default privileges in schema public grant select, insert, update on tables to authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;
