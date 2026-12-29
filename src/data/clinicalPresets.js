export const CLINICAL_PRESETS = [
  {
    id: 'fatty-liver-gb-stone',
    label: 'Fatty liver & GB stone',
    modality: 'USG',
    summary: 'Grade II steatosis with a 9 mm gallstone',
    transcript:
      'Patient Karan Patel, 36 year old male, Patient ID UHID-408219, referred by Dr. S. Kulkarni, Metro Care Clinic. USG whole abdomen: Liver is mildly enlarged measuring 16.4 cm with diffusely increased echogenicity suggestive of Grade II fatty infiltration, no focal lesion. Gall bladder is distended and shows a solitary mobile echogenic calculus measuring 9 mm with posterior acoustic shadowing; wall thickness is normal, no pericholecystic fluid. Pancreas, spleen, both kidneys, urinary bladder and prostate appear normal. No free fluid in abdomen.',
  },
  {
    id: 'normal-abdomen',
    label: 'Normal USG abdomen',
    modality: 'USG',
    summary: 'Routine unremarkable whole abdomen scan',
    transcript:
      'Patient Vikram Rao, 29 year old male, ID UHID-519034, referred by Dr. P. Menon. Routine USG whole abdomen screening. All solid abdominal organs including liver, gallbladder, pancreas, spleen and both kidneys are normal in size, shape and echotexture. Urinary bladder is adequately distended with normal wall thickness. Prostate normal in size and volume 18 cc. No free fluid or lymphadenopathy.',
  },
  {
    id: 'renal-calculus',
    label: 'Renal calculus & prostate',
    modality: 'USG',
    summary: 'Left pole stone with mild prostatomegaly',
    transcript:
      'Patient Devendra Joshi, 58 year old male, ID UHID-627481, ref by Harbour Urology Center. Left kidney shows a 6 mm calculus in the lower pole calyx with mild hydronephrosis. Right kidney is normal in size and corticomedullary differentiation. Prostate is mildly enlarged measuring 38 cc in volume with smooth contour and intact capsule. Urinary bladder well distended with post-void residual volume of 35 ml. Liver, GB, pancreas and spleen are normal.',
  },
];

export const TAG_LABELS = {
  patient_id: 'Patient ID',
  patient_name: 'Patient Name',
  age: 'Age',
  sex: 'Sex',
  ref_by: 'Referred By',
  reg_date: 'Reg. Date',
  report_date: 'Report Date',
  liver_finding: 'Liver',
  gallbladder_finding: 'Gall Bladder',
  pancreas_finding: 'Pancreas',
  spleen_finding: 'Spleen',
  kidneys_finding: 'Both Kidneys',
  urinary_bladder_finding: 'Urinary Bladder',
  prostate_finding: 'Prostate',
  uterus_finding: 'Uterus',
  ovaries_finding: 'Ovaries',
  additional_finding: 'Additional Findings',
  impression: 'Impression',
  findings: 'Findings',
};

export function formatTagLabel(tag) {
  if (TAG_LABELS[tag]) return TAG_LABELS[tag];
  return tag.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function formatRelativeTime(isoString) {
  if (!isoString) return 'Just now';
  const diffSec = Math.floor((Date.now() - new Date(isoString).getTime()) / 1000);
  if (diffSec < 15) return 'Just now';
  if (diffSec < 60) return `${diffSec} sec ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} minute${diffMin === 1 ? '' : 's'} ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return diffHr === 1 ? '1 hour ago' : `${diffHr} hours ago`;
  if (diffHr < 48) return 'Yesterday';
  return new Date(isoString).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}
