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
| `/` | Staff | Dictate or type notes, and see open work |
| `/reports` | Staff | All reports by stage, with search |
| `/studio?id=…` | Staff | One report: complete, check, sign and give to the patient |
| `/templates` | Staff | Turn an old Word report into the center's template |
| `/formats` | Staff | The center's approved normal wording |
| `/settings` | Staff | Centers, letterheads and people |
| `/verify/…` | Anyone | Check the code on a printed report |
| `/r/…` | Patients | Read a report from a private link |

The hosting service must answer every address with `index.html` (see `public/_redirects`).
