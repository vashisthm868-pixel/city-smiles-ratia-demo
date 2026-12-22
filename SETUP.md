# City Smiles activation

The public demo at / uses fictional browser data. It cannot write to the live database. The separate /appointment.html and /staff.html pages are closed until configured. Do not connect real booking buttons until acceptance testing and clinic approval are complete.

## 1. Dedicated Supabase project

Use a clinic-owned project. The Mumbai database already has [clinic.sql](supabase/clinic.sql) and [access.sql](supabase/access.sql). Do not re-run these migrations. It creates a private schema with row-level security, unique occupied slots, a change log and a transactional message queue. Anonymous and authenticated clients cannot execute the server RPC directly. Disable public account creation. Invite each staff member in Supabase Auth, confirm their email and set a password. Only clinic-approved, verified email addresses in the private city_smiles.staff_access table can sign in. The first address is reserved. No invitation was sent. Remove departing users from the allowlist and revoke their sessions. This version gives all allowlisted staff the same desk privileges. Verify backups, data retention, clinic privacy notice, incident procedures and access before real patients.

## 2. Supabase function secrets

The city-clinic Edge Function is the server. Vercel forwards /api/clinic and /api/whatsapp to the function. Supabase provides its database keys at runtime. Staff access lives in the database. The worker credential was generated in Vault. Only the production domain city-smiles-ratia-demo.vercel.app is allowed for patient and staff traffic. Never paste secrets in GitHub or chat.

Set the following under Supabase > Edge Functions > Secrets. Keep disabled during setup.

| Setting | Value |
|---|---|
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

Verify the clinic endpoint after updating secrets. Enable rate limits on public requests and login through the hosting firewall. Test with fictional bookings and consenting test numbers in an isolated project. Never enable WhatsApp with an unreviewed test queue. Clear test data using a fresh production project before go-live.

## 3. WhatsApp Business Platform

The owner must verify the clinic sender with Meta. Check number eligibility before changing any existing WhatsApp account. Do not deregister a working number just to run a test. Use the clinic's WhatsApp Manager to request approval of the following transactional templates. Use a **document header** for invoice, receipt, due and overdue, and no header for the others. Keep placeholders in the specified order. Include the clinic name and opt-out instructions. Meta determines template approval and charges.

| Template | Example body |
|---|---|
| city_smiles_request | City Smiles received your request for {{1}} at {{2}}. Please wait for confirmation. Reply STOP to opt out. |
| city_smiles_confirmation | City Smiles confirms your appointment on {{1}} at {{2}}. Reply STOP to opt out. |
| city_smiles_rescheduled | City Smiles has moved your appointment to {{1}} at {{2}}. Reply STOP to opt out. |
| city_smiles_cancelled | Your City Smiles booking for {{1}} at {{2}} was cancelled. Reply STOP to opt out. |
| city_smiles_tomorrow | City Smiles reminder for {{1}} at {{2}}. Reply STOP to opt out. |
| city_smiles_followup | City Smiles follow-up due on {{1}}. Please call +91 99916 27080 to arrange a visit if needed. Reply STOP to opt out. |
| city_smiles_staff_alert | New booking request at City Smiles for {{1}} at {{2}}. Open the staff desk to review. |
| city_smiles_invoice | City Smiles invoice {{1}} is attached. Total {{2}}, received {{3}}, remaining {{4}}, due {{5}}. Reply STOP to opt out. |
| city_smiles_receipt | City Smiles received payment for {{1}}. Total {{2}}, received {{3}}, balance {{4}}, original due date {{5}}. Receipt attached. Reply STOP to opt out. |
| city_smiles_due | City Smiles payment reminder for {{1}}. Total {{2}}, received {{3}}, balance {{4}}, due {{5}}. See attached invoice. Reply STOP to opt out. |
| city_smiles_overdue | City Smiles follow-up for {{1}}. Total {{2}}, received {{3}}, remaining {{4}}, due date {{5}}. Please contact us if paid. Reply STOP to opt out. |

Set the Meta callback to https://city-smiles-ratia-demo.vercel.app/api/whatsapp and subscribe to messages for the clinic account. Verify the callback before switching on delivery. Incoming STOP, UNSUBSCRIBE or बंद suppresses the patient's messages. Handle staff opt-outs by removing the staff alert setting. A Meta acceptance ID is not proof of delivery. Review delivery failures and uncertain sends in the staff history before contacting anyone manually. No automatic retry after uncertain delivery.

## 4. Schedule and validate

Cron, pg_net and the worker secret in Vault are provisioned. [schedule.sql](supabase/schedule.sql) defines the recurring job. The worker checks for queued jobs each minute. Confirm its health and review failed runs before launch. Requests and changes also attempt one immediate dispatch. Appointments confirmed more than a day ahead get a reminder 24 hours before the slot. Unpaid bills trigger an updated PDF on save, plus reminders at 10 AM India time on the due date and three days later when the reminder is more than 12 hours after the latest bill update. The queue checks for payment or withdrawal of consent before sending. Staff record cumulative payments manually. No bank or UPI reconciliation is configured.

Run npm ci, npm test and npm run build locally. Test website, Google and staff bookings, duplicate slots, rescheduling, STOP, billing, partial and full payment, delivery receipts, wrong sender refusal and staff access from another device. Confirm physical PDF printing and delivery on a test handset. PDF is a payment summary, not a GST tax invoice.

## 5. Connect booking buttons only after acceptance

- Website button on citysmilesratia.com should use https://city-smiles-ratia-demo.vercel.app/appointment.html?source=website
- Google Business Profile booking link should use https://city-smiles-ratia-demo.vercel.app/appointment.html?source=google
- Staff sign in at https://city-smiles-ratia-demo.vercel.app/staff.html
- Remove the old parallel booking flow when the clinic approves cutover. Never use the public sample dashboard as a staff login.

## Edge deployment

Deploy supabase/edge.mjs as index.mjs with server/desk.mjs, server/webhook.mjs and server/clinic.mjs in a server subfolder. Resolve pdf-lib with npm:pdf-lib@1.17.1 for Deno. This function verifies staff bearer tokens itself, authenticates the worker against Vault and checks the webhook signature. The gateway JWT check is off for public slots, booking and Meta callback verification. Keep separate copies in sync on server changes.


## Staff follow-up workflow

After saving the first bill, open Follow-up on the completed visit. Pick a clinic-approved future date within two years. The desk keeps the entry open until someone closes or moves it. Opted-in patients get one reminder at 10 AM IST. A later confirmed or completed visit with matching name and phone suppresses the reminder. Check shared family phones manually. No appointment is created by a reminder.

Use Past unclosed visits to check attendance. Confirm with staff before rescheduling or cancelling. Delivery issues lists failed and uncertain sends. Verify the conversation before marking an issue reviewed. Marking reviewed sends nothing. Inspect WhatsApp history for status and payment history for cumulative changes. Expired reminder jobs are discarded after their scheduled day or at 6 PM IST. Invoice and receipt jobs expire after 24 hours. Reconcile old bills at activation.

The public preview is a schedule illustration. The service uses the actual save time, consent, delivery state and a final database check before sending. Test in a controlled clinic session before routing real patients. Verify all templates including the follow-up template and signed callbacks. Use a single consenting test recipient. Check the attachment on a phone, record a partial payment, check the revised PDF, then pay in full and confirm the due jobs are gone.
