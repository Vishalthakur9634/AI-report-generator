# Aarogya: Website

The website for doctors, typists and patients. Built with React and Vite. It needs the backend, whose README explains
the whole flow of a report.

## Setup

```bash
npm install
npm run dev      # set VITE_API_URL in .env.development.local if the backend is not on port 5000
npm run lint
npm run build    # set VITE_API_URL to the public backend address
```

## Pages

| Address | For | Purpose |
| --- | --- | --- |
| `/` | Staff | Dictate or type notes, and see what to do next |
| `/register` | Front desk | Enter a patient before the scan |
| `/reports` | Staff | All reports by stage. Search by name, ID or mobile number, and filter by day |
| `/studio?id=…` | Staff | One report: complete, check, sign and give to the patient |
| `/insights` | Doctors, admins | Delays, corrections, referring doctors and the monthly Form F list |
| `/templates` | Staff | Turn an old Word report into the center's template |
| `/formats` | Staff | The center's approved normal wording |
| `/settings` | Staff | Centers, letterheads, people and the doctor's registration number |
| `/verify/…` | Anyone | Check the code on a printed report |
| `/r/…` | Patients | Read a report from a private link |

## Dictation and unsaved work

- Voice dictation needs Chrome or Edge, which send the sound to Google or Microsoft to turn it into text. It goes on
  through pauses, and stops after a minute of silence or when another report is opened. A pause becomes a comma.
  "Full stop", "comma" and "next line" can be said.
- Notes, edits and Form F entries that are not saved yet are kept in the browser's session storage. They survive a
  reload and an expired login. Logging out removes them, and so does closing the tab.

The hosting service must answer every address with `index.html` (see `public/_redirects`).
