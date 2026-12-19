-- Enable pg_cron and pg_net first. Set city_smiles_origin (no trailing slash)
-- and city_smiles_cron_secret in Vault before running this once.
select cron.schedule('city-smiles-outbox','* * * * *',$job$
 select net.http_post(
  url := (select decrypted_secret from vault.decrypted_secrets where name='city_smiles_origin') || '/api/clinic',
  headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='city_smiles_cron_secret')),
  body := '{}'::jsonb, timeout_milliseconds:=50000
 ) where exists (select 1 from city_smiles.queue where (state='waiting' and run_at<=now()) or (state='sending' and changed<now()-interval '10 minutes'));
$job$);
