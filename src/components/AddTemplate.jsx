import React, { useEffect, useRef, useState } from 'react';
import { Check, Loader2, Upload, X } from 'lucide-react';
import { useApp } from './AppContext';
import Field from './Field';
import PdfAreaPicker from './PdfAreaPicker';
import TemplateMapper from './TemplateMapper';
import { useToast } from './ToastContext';

const MAX_SIZE = 10 * 1024 * 1024;
const toName = (file) => (file?.name || '').replace(/\.(docx|pdf)$/i, '').replace(/[_-]+/g, ' ');
const isPdf = (file) => /\.pdf$/i.test(file?.name || '');

/** Makes a template from an old report. A PDF is first turned into a Word file, here in the browser. */
const AddTemplate = ({ onClose, onSaved }) => {
  const { centerApi, refreshTemplates } = useApp();
  const { addToast } = useToast();
  const [file, setFile] = useState(null);
  const [name, setName] = useState('');
  const [modality, setModality] = useState('USG');
  const [isDragging, setIsDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pdf, setPdf] = useState(null); // pages and the suggested report area
  const [analysis, setAnalysis] = useState(null); // the Word file and the lines found in it
  const inputRef = useRef(null);
  const isOpen = useRef(true);

  useEffect(() => {
    isOpen.current = true;
    return () => { isOpen.current = false; };
  }, []);

  const pickFile = (picked) => {
    if (!picked) return;
    if (/\.doc$/i.test(picked.name)) {
      addToast('This is an old Word format (.doc). Open it in Word and save it as a PDF or .docx file.', 'error', 6000);
    } else if (!/\.(docx|pdf)$/i.test(picked.name)) {
      addToast('Choose a PDF or a Word file (.docx).', 'error');
    } else if (picked.size > MAX_SIZE) {
      addToast('The file is larger than 10 MB.', 'error');
    } else {
      setFile(picked);
      setPdf(null);
      if (!name.trim() || name === toName(file)) setName(toName(picked));
    }
  };

  const run = async (task) => {
    setBusy(true);
    try {
      await task();
    } catch (err) {
      if (isOpen.current) addToast(err.message, 'error', 7000);
    } finally {
      setBusy(false);
    }
  };

  const post = (path, fields) => {
    const form = new FormData();
    Object.entries(fields).forEach(([key, value]) => form.append(key, value));
    return centerApi(path, { method: 'POST', body: form });
  };

  const save = async (word, mapping) => {
    const saved = await post('/templates/upload', { name: name.trim(), modality, ...(mapping && { mapping: JSON.stringify(mapping) }), file: word });
    await refreshTemplates();
    addToast([`Created "${saved.name}".`, ...saved.warnings].join(' '), saved.warnings.length ? 'info' : 'success', 7000);
    if (isOpen.current) onSaved(saved);
  };

  /** An old report is first shown line by line. A file that already has tags is saved right away. */
  const checkWord = async (word) => {
    const found = await post('/templates/analyze', { file: word });
    if (found.has_tags) await save(word);
    else setAnalysis({ ...found, word });
  };

  const onSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) return addToast('Give the template a name.', 'error');
    return run(async () => {
      if (!isPdf(file)) return checkWord(file);
      const { openPdf } = await import('../services/pdf').catch(() => { throw new Error('The PDF reader could not be loaded. Check your internet and try again.'); });
      return setPdf(await openPdf(file));
    });
  };

  const usePdf = (area, options) => run(async () => {
    const { convertPdf } = await import('../services/pdf');
    const word = await convertPdf(pdf.pages, area, options);
    setPdf({ ...pdf, suggestion: { ...pdf.suggestion, area } });
    await checkWord(new File([word], 'template.docx', { type: word.type }));
  });

  const title = analysis ? 'Check the lines' : pdf ? 'Mark the report area' : 'Add a template';
  const maxWidth = analysis ? 820 : pdf ? 920 : 480;

  return (
    <div className="modal-overlay">
      <div className="modal-card modal-body" role="dialog" aria-modal="true" aria-label={title} style={{ maxWidth }}>
        <header>
          <h3>{title}</h3>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}><X size={16} /></button>
        </header>

        {analysis && <TemplateMapper analysis={analysis} busy={busy} onBack={() => setAnalysis(null)} onSave={(blocks) => run(() => save(analysis.word, blocks))} />}
        {!analysis && pdf && <PdfAreaPicker {...pdf} busy={busy} onBack={() => setPdf(null)} onContinue={usePdf} />}
        {!analysis && !pdf && (
          <form onSubmit={onSubmit}>
            <Field label="Template name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} placeholder="e.g. Standard Chest X-Ray" />
            <Field label="Modality" as="select" value={modality} onChange={(e) => setModality(e.target.value)}>
              <option value="USG">USG</option>
              <option value="X-RAY">X-Ray</option>
              <option value="CT/MRI">CT / MRI</option>
              <option value="DOPPLER">Doppler</option>
            </Field>
            <span className="field-label">PDF or Word file</span>
            <button
              type="button"
              className={`file-drop ${isDragging || file ? 'active' : ''}`}
              onClick={() => inputRef.current.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                pickFile(e.dataTransfer?.files?.[0]);
              }}
            >
              {file ? <Check size={20} color="var(--brand)" /> : <Upload size={20} color="var(--ink-muted)" />}
              <strong>{file ? file.name : 'Drop a PDF or .docx file, or click to browse'}</strong>
              <small>
                {file ? `${(file.size / 1024).toFixed(1)} KB` : 'An old report or an empty letterhead of this center. Up to 10 MB.'}
              </small>
            </button>
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,.docx"
              aria-label="PDF or Word file"
              hidden
              onChange={(e) => {
                pickFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <footer>
              <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={!file || busy}>
                {busy ? <Loader2 size={14} className="spin-slow" /> : <Upload size={14} />}
                {busy && isPdf(file) ? 'Reading the PDF…' : 'Continue'}
              </button>
            </footer>
          </form>
        )}
      </div>
    </div>
  );
};

export default AddTemplate;
