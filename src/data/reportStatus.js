/** The stages of a report, in order. */
export const STAGES = [
  { status: 'registered', label: 'To report', step: 'Registered', badge: 'neutral' },
  { status: 'draft', label: 'Draft', step: 'Draft', badge: 'neutral' },
  { status: 'review', label: 'Waiting for doctor', step: 'Doctor checks', badge: 'waiting' },
  { status: 'final', label: 'Signed', step: 'Signed', badge: 'ready' },
  { status: 'delivered', label: 'Given to patient', step: 'Given to patient', badge: 'done' },
];

export const getStage = (status) => STAGES.find((stage) => stage.status === status) || STAGES[0];
/** Why a signed report was changed, as the backend stores it. */
export const CORRECTION_REASONS = {
  typing: 'Typing mistake',
  side: 'Wrong side (left or right)',
  measurement: 'Wrong measurement',
  missed: 'Missed or changed finding',
  patient: 'Wrong patient details',
  more_information: 'New information or older scans',
  other: 'Another reason',
};

export const MEDICAL_REGISTER_URL = 'https://www.nmc.org.in/information-desk/indian-medical-register/';

export const isUltrasound = (item) => ['USG', 'DOPPLER'].includes(item?.modality);
export const isSigned = (report) => ['final', 'delivered'].includes(report?.status);

export const getPatientName = (report) =>
  (report.patient_name && report.patient_name !== 'N/A' ? report.patient_name : `${report.modality || 'USG'} report`);

/** "Due in 3 h" or "Late by 20 min". */
export function formatDue(iso) {
  const minutes = Math.round((new Date(iso) - Date.now()) / 60_000);
  const size = Math.abs(minutes);
  const time = size < 60 ? `${size} min` : size < 48 * 60 ? `${Math.round(size / 60)} h` : `${Math.round(size / (24 * 60))} days`;
  return minutes < 0 ? `Late by ${time}` : `Due in ${time}`;
}

export const formatDate = (iso) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
