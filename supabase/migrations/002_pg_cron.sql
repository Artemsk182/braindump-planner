create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'braindump-pushes',
  '*/10 * * * *',
  $$
  select net.http_post(
    url := '<BACKEND_URL>/internal/cron',
    headers := '{"x-cron-secret": "<CRON_SECRET>", "Content-Type": "application/json"}'::jsonb,
    body := '{}'::jsonb
  );
  $$
);
