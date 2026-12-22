# Backups and launch checks

The backup job is an optional independent copy for a clinic-managed host. It is not scheduled by this repository. Never store a database password, personal key, patient export or service token in source control. Use managed backups as the primary recovery path.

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
