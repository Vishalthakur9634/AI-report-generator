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
| `/templates` | Staff | Turn an old PDF or Word report into the center's template |
| `/formats` | Staff | The center's approved normal wording |
| `/settings` | Staff | Centers, letterheads, people and the doctor's registration number |
| `/verify/…` | Anyone | Check the code on a printed report |
| `/r/…` | Patients | Read a report from a private link |

## Templates from a PDF

`src/services/pdf` reads the PDF in the browser with pdf.js and writes a Word file, which then goes the same way as an
uploaded Word report. The PDF itself is not sent anywhere.

- The admin marks the report area with a box. Everything outside the box stays a picture of the letterhead. Everything
  inside is rebuilt as text and tables with the same fonts, colours and places.
- Page numbers, print dates and patient details outside the box are removed from the picture when the PDF has text.
- A scan or an empty letterhead has no report text to read. It keeps the letterhead and gets Aarogya's standard report
  lines. On a scan, nobody but the admin can see whether a patient's name is left outside the box.
- Pictures inside the box, such as scan images, signatures and watermarks, are left out. Lines in Hindi and other
  Indian scripts are kept as pictures, because a PDF does not give their letters correctly.
- Only the first five pages are read. A PDF with a password has to be saved without it first.

`vite.config.js` serves the fonts and picture decoders of pdf.js under `/pdfjs/`.

## Dictation and unsaved work

- Voice dictation needs Chrome or Edge, which send the sound to Google or Microsoft to turn it into text. It goes on
  through pauses, and stops after a minute of silence or when another report is opened. A pause becomes a comma.
  "Full stop", "comma" and "next line" can be said.
- Notes, edits and Form F entries that are not saved yet are kept in the browser's session storage. They survive a
  reload and an expired login. Logging out removes them, and so does closing the tab.

The hosting service must answer every address with `index.html` (see `public/_redirects`).
