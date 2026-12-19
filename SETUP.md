# City Smiles activation

The public demo at / uses fictional browser data. It cannot write to the live database. The separate /appointment.html and /staff.html pages are closed until configured. Do not connect real booking buttons until acceptance testing and clinic approval are complete.

## 1. Dedicated Supabase project

Use a clinic-owned project. Run [clinic.sql](supabase/clinic.sql) once as database owner. It creates a private schema with row-level security, unique occupied slots, a change log and a transactional message queue. Anonymous and authenticated clients cannot execute the server RPC directly. Disable public account creation. Invite each staff member in Supabase Auth, confirm their email and set a password. Add only their Auth user UUIDs to the staff allowlist. Remove departing users from the allowlist and revoke their sessions. This version gives all allowlisted staff the same desk privileges. Verify backups, data retention, clinic privacy notice, incident procedures and access before real patients.

## 2. Production settings in Vercel

Use only the production project city-smiles-ratia-demo on the city-smile team. Keep all values in Vercel environment variables, never in GitHub or chat. Configure one canonical origin. The second Vercel project should stay disabled.

| Setting | Value |
|---|---|
| CLINIC_ORIGIN | https://city-smiles-ratia-demo.vercel.app with no trailing slash |
| SUPABASE_URL | Dedicated project URL with no trailing slash |
| SUPABASE_PUBLISHABLE_KEY | Supabase publishable key |
| SUPABASE_SECRET_KEY | Server-only Supabase secret key with service-role privileges |
| STAFF_USER_IDS | Comma-separated approved staff user UUIDs |
| CRON_SECRET | Random secret of at least 32 characters, also in Supabase Vault |
| TURNSTILE_SITE_KEY and TURNSTILE_SECRET | Cloudflare Turnstile widget for the canonical hostname |
| CLINIC_ENABLED | Keep false until database and staff setup are complete. Set true for controlled testing. |
| WA_ENABLED | Keep false until the sender, templates and webhook are ready. Enabling can release queued messages. |
| WA_PHONE_ID | Meta phone number ID for +91 99916 27080, distinct from the phone digits |
| WA_TOKEN | Private Meta system-user token with WhatsApp messaging and management permissions |
| WA_VERSION | Supported Graph API version including the leading v |
| WA_LANGUAGE | Approved template language, defaults to en_US |
| META_APP_SECRET | Secret used to authenticate incoming webhook signatures |
| WA_VERIFY_TOKEN | Random webhook validation string |
| STAFF_ALERT_PHONE | Optional separate opted-in Indian staff WhatsApp number, country code and digits only. Must differ from sender. |

Redeploy after environment changes. Enable rate limits on public requests and login through the hosting firewall. Test with fictional bookings and consenting test numbers in an isolated project. Never enable WhatsApp with an unreviewed test queue. Clear test data using a fresh production project before go-live.

## 3. WhatsApp Business Platform

The owner must verify the clinic sender with Meta. Check number eligibility before changing any existing WhatsApp account. Do not deregister a working number just to run a test. Use the clinic's WhatsApp Manager to request approval of the following transactional templates. Use a **document header** for invoice, receipt, due and overdue, and no header for the others. Keep placeholders in the specified order. Include the clinic name and opt-out instructions. Meta determines template approval and charges.

| Template | Example body |
|---|---|
| city_smiles_request | City Smiles received your request for {{1}} at {{2}}. Please wait for confirmation. Reply STOP to opt out. |
| city_smiles_confirmation | City Smiles confirms your appointment on {{1}} at {{2}}. Reply STOP to opt out. |
| city_smiles_rescheduled | City Smiles has moved your appointment to {{1}} at {{2}}. Reply STOP to opt out. |
| city_smiles_cancelled | Your City Smiles booking for {{1}} at {{2}} was cancelled. Reply STOP to opt out. |
| city_smiles_tomorrow | City Smiles reminder for {{1}} at {{2}}. Reply STOP to opt out. |
| city_smiles_staff_alert | New booking request at City Smiles for {{1}} at {{2}}. Open the staff desk to review. |
| city_smiles_invoice | City Smiles invoice {{1}} is attached. Total {{2}}, received {{3}}, remaining {{4}}, due {{5}}. Reply STOP to opt out. |
| city_smiles_receipt | City Smiles received payment for {{1}}. Total {{2}}, received {{3}}, balance {{4}}, original due date {{5}}. Receipt attached. Reply STOP to opt out. |
| city_smiles_due | City Smiles payment reminder for {{1}}. Total {{2}}, received {{3}}, balance {{4}}, due {{5}}. See attached invoice. Reply STOP to opt out. |
| city_smiles_overdue | City Smiles follow-up for {{1}}. Total {{2}}, received {{3}}, remaining {{4}}, due date {{5}}. Please contact us if paid. Reply STOP to opt out. |

Set the Meta callback to https://city-smiles-ratia-demo.vercel.app/api/whatsapp and subscribe to messages for the clinic account. Verify the callback before switching on delivery. Incoming STOP, UNSUBSCRIBE or बंद suppresses the patient's messages. Handle staff opt-outs by removing the staff alert setting. A Meta acceptance ID is not proof of delivery. Review delivery failures and uncertain sends in the staff history before contacting anyone manually. No automatic retry after uncertain delivery.

## 4. Schedule and validate

Enable pg_cron and pg_net in Supabase. Store city_smiles_origin and city_smiles_cron_secret in Vault matching CLINIC_ORIGIN and CRON_SECRET. Run [schedule.sql](supabase/schedule.sql) as project owner. The worker checks for queued jobs each minute. Confirm its health and review failed runs before launch. Requests and changes also attempt one immediate dispatch. Appointments confirmed more than a day ahead get a reminder 24 hours before the slot. Unpaid bills trigger an updated PDF on save, plus reminders at 10 AM India time on the due date and three days later if those times are still ahead. The queue checks for payment or withdrawal of consent before sending. Staff record cumulative payments manually. No bank or UPI reconciliation is configured.

Run npm ci, npm test and npm run build locally. Test website, Google and staff bookings, duplicate slots, rescheduling, STOP, billing, partial and full payment, delivery receipts, wrong sender refusal and staff access from another device. Confirm physical PDF printing and delivery on a test handset. PDF is a payment summary, not a GST tax invoice.

## 5. Connect booking buttons only after acceptance

- Website button on citysmilesratia.com should use https://city-smiles-ratia-demo.vercel.app/appointment.html?source=website
- Google Business Profile booking link should use https://city-smiles-ratia-demo.vercel.app/appointment.html?source=google
- Staff sign in at https://city-smiles-ratia-demo.vercel.app/staff.html
- Remove the old parallel booking flow when the clinic approves cutover. Never use the public sample dashboard as a staff login.
