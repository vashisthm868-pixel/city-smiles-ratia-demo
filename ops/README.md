# Backups and launch checks

## Scheduled recovery copy

The Mumbai source runs clinic-backup at 02:00 IST. Retry windows at 03:00 and 04:00 skip if verified within four hours. Check the owner panel daily and investigate missing or failed runs immediately. There is no external paging service. A missed night extends the potential loss window beyond a day. Check both projects for pause, request limits, timeouts, disk and outbound usage weekly and before large imports. Every run transfers all pages, including hex encoded files. Deduplication saves destination space only. Retention is seven days with the last two verified snapshots kept at cleanup. The projects share a provider and account. Losing the destination Vault key makes archives unreadable.

Source administrator check

    select status,started,finished,parts from city_internal.backup_runs order by started desc limit 10;

Recovery administrator check

    select id,verified_at from recovery.snapshots where verified_at is not null order by verified_at desc limit 10;

After correcting a fault run select city_internal.run_backup() on the source and check both sides. A queued HTTP request alone is insufficient. Rebuild using matching migrations, deploy backup.mjs and receive.mjs with worker-rpc.mjs in their respective projects, configure destination URL, replace the receiver verifier with the SHA-256 digest of the new ASCII transfer token, and schedule last. Never log the token or commit credentials.

## Isolated recovery drill

Use a disconnected, empty target with matching clinic, access, practice and sync schemas, no staff seed, no workers, schedules, network sends or active logins. Preserve the original source. Use separate administrator connections with verified TLS. Never display records in support tools. In a single target transaction create

    create temp table restore_manifest(m jsonb) on commit drop;
    create temp table restore_pages(rel text,part int,body jsonb,primary key(rel,part)) on commit drop;

In a read-only repeatable-read recovery transaction bind $1 to one verified UUID. Stream the following query results in order to the respective target tables with a private database client using COPY or parameterized inserts. Preserve JSON text without numeric conversion.

    select manifest from recovery.snapshots where id=$1 and verified_at is not null;
    select t,part,recovery.read_page(snapshot,t,part) from recovery.parts where snapshot=$1 order by t,part;

Run ops/restore.sql in the target transaction. It rejects populated clinic tables, checks counts, restores identity counters, disables access and quarantines pending messages. Check balances, attachments, family links, chart numbers and audit history before committing. Roll back on any discrepancy. Reconcile changes after snapshot time. Auth identities, keys, migrations, schedules and public functions are outside the 12-table archive. Re-enrol staff individually with MFA and clinic approval. Review every queue item and suppression before considering activation. Repeat drills after schema changes. tests/recovery.sql checks encrypted pages and tests/practice.mjs exercises the import separately.

## Optional independent copy

The backup.sh job is an optional independent copy for a clinic-managed host. It is not scheduled by this repository. Never store a database password, personal key, patient export or service token in source control. 

1. Choose a private encrypted off-site destination controlled by the clinic. Install compatible PostgreSQL clients and GnuPG. Use a read-only backup service with permission to read the complete private schema, including RLS-protected rows, using a TLS certificate verified for the database hostname. Store credentials in protected PostgreSQL service and password files. Do not use the transaction pooler.
2. Import and verify the recipient public key fingerprint with the clinic. Keep the decryption key separate from the backup machine. Configure PGSERVICE, BACKUP_DIR and RECIPIENT in the dedicated service account environment. Test with a synthetic project first.
3. Run bash ops/backup.sh. The job streams the private schema including documents directly to GPG. A successful archive alone does not prove recoverability. This supplement excludes Auth, public functions, other schemas, secrets and scheduled jobs. The city_internal schema must also be recreated from the matching practice.sql file. Keep versioned migrations and the provider recovery mechanism.
4. On the approved host, a daily cron entry can run at 02:00 IST using the local India timezone with the appropriate environment and absolute path. Use an alert on failure and check for missing archives daily. Configure retention with the clinic.
5. Test a restore on an isolated database without WhatsApp, network workers or scheduling. Review the archive inventory with gpg --decrypt ARCHIVE | pg_restore --list. Use a compatible isolated project and restore only the clinic schema to an empty target with pg_restore --exit-on-error --no-owner --no-privileges. Recreate the version-matched public functions and privileges. Review grants, link fresh verified identities, compare record counts, charts, financial totals and attachments. Quarantine the restored message queue before any reconnection. Never run a restore over a live clinic.
6. Record the most recent successful restore test, backup owner, recovery access and acceptable data-loss window. The automated test in tests/practice.mjs exercises a synthetic PGlite database snapshot. It does not exercise a hosted production backup.

## Switching on booking

Use the site button below only after controlled acceptance testing of appointment.html. The clinic must approve the working hours and dentist names. Confirm that one booking appears in the desk, only the intended staff see it, no second form creates duplicates and the patient can reach the clinic if the site is offline.

```html
<a href="https://city-smiles-ratia-demo.vercel.app/appointment.html?source=website">Book an appointment</a>
```

Use the Google Business Profile booking URL ending in /appointment.html?source=google. Keep the existing booking option until the replacement is verified.
