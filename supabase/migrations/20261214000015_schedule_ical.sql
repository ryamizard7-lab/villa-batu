-- Sinkron kalender tiap 3 jam (FR-07: paling lambat 6 jam).
create extension if not exists pg_net;
select cron.schedule('sinkron-ical', '20 */3 * * *', $$
  select net.http_post(url := 'https://zvoxlshdywgfvxlmchxe.supabase.co/functions/v1/sync-ical', body := '{}'::jsonb, timeout_milliseconds := 60000)
  where exists (select 1 from public.villas where ical_url is not null)
$$);
