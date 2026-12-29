/** The four stages of a report, in order. */
export const STAGES = [
  { status: 'draft', label: 'Draft', step: 'Draft', badge: 'neutral' },
  { status: 'review', label: 'Waiting for doctor', step: 'Doctor checks', badge: 'waiting' },
  { status: 'final', label: 'Signed', step: 'Signed', badge: 'ready' },
  { status: 'delivered', label: 'Given to patient', step: 'Given to patient', badge: 'done' },
];

export const getStage = (status) => STAGES.find((stage) => stage.status === status) || STAGES[0];
export const isSigned = (report) => ['final', 'delivered'].includes(report?.status);

export const getPatientName = (report) =>
  (report.patient_name && report.patient_name !== 'N/A' ? report.patient_name : `${report.modality || 'USG'} report`);

export const formatDate = (iso) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
