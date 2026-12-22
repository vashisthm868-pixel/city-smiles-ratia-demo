# City Smiles Dental Clinic · Ratia

Interactive demonstration of the appointment calendar, patient history, adult tooth chart, treatment notes, billing, reports, inventory and lab orders. Use fictional records only. This project is independent of the clinic's production website.

## Practice desk

[Staff sign-in](https://city-smiles-ratia-demo.vercel.app/staff.html) and [training](https://city-smiles-ratia-demo.vercel.app/staff.html#training) use the same workspace. Training is isolated in memory. The older public demonstration is separate. See SETUP.md for the account, clinical and backup checks required before use.

## Try it

Open the booking page, request an available slot, and review the request with the bell in the same tab. The WhatsApp test opens a prefilled draft for manual sending. Use your own number. Device alerts are local and require browser permission.

## Development

Use Node.js 22 or newer. Run `npm install` and `npm run build` after changing `src/demo.jsx`. Styles and static assets live in `docs/`. Run `python3 -m http.server 8000 --directory docs` to preview the app locally.

## Publishing

The ready-to-serve site is in `docs/`. In GitHub Pages select the main branch and the /docs folder. Append `#booking` or `#whatsapp` to the published URL to open those screens.

## Data and privacy

Demo data is stored in sessionStorage for the current tab. It can be reset from Settings. There is no shared database, real appointment sync, authenticated staff portal, or automatic WhatsApp delivery in this demonstration. Never enter real patient data or use the sample documents for clinical purposes.

Branding and clinic photographs belong to their respective owners.

## Invoice and reminder demo

Open `#reminders` to preview balances, follow-ups, appointment reminders and receipts. Open `#billing` for the invoice list or `#dues` for due balances. Enter the fee, cumulative amount received and due date, then save before printing or sharing the A4 invoice. Marking the balance paid removes it from the reminder queue. Run `node test-billing.mjs` to check the billing rules.

WhatsApp drafts use the active WhatsApp account. Verify the sending number before opening a chat. Use Share message + PDF to select the recipient on supported devices or attach the download manually. The app does not verify the sender, deliver unattended reminders, or send real invoices.

## Separate clinic integration

[Activation and testing guide](SETUP.md) covers the server-backed booking form, staff desk, database migration, PDF delivery, scheduled WhatsApp reminders and deployment settings. Both live-data pages are disabled by default. The demo stays independent.
