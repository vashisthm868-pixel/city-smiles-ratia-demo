# City Smiles Dental Clinic · Ratia

Interactive demonstration of the appointment calendar, patient history, adult tooth chart, treatment notes, billing, reports, inventory and lab orders. Use fictional records only. This project is independent of the clinic's production website.

## Try it

Open the booking page, request an available slot, and review the request with the bell in the same tab. The WhatsApp test opens a prefilled draft for manual sending. Use your own number. Device alerts are local and require browser permission.

## Development

Use Node.js 22 or newer. Run `npm install` and `npm run build` after changing `src/demo.jsx`. Styles and static assets live in `docs/`. Run `python3 -m http.server 8000 --directory docs` to preview the app locally.

## Publishing

The ready-to-serve site is in `docs/`. In GitHub Pages select the main branch and the /docs folder. Append `#booking` or `#whatsapp` to the published URL to open those screens.

## Data and privacy

Demo data is stored in sessionStorage for the current tab. It can be reset from Settings. There is no shared database, real appointment sync, authenticated staff portal, or automatic WhatsApp delivery in this demonstration. Never enter real patient data or use the sample documents for clinical purposes.

Branding and clinic photographs belong to their respective owners.
