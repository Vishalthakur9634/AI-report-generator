/** Turns a center's PDF report or letterhead into a Word file, inside the browser. */
import { buildLayout, getStandardLayout } from './layout';
import { findBlankBands, readPdf } from './readPdf';
import { getLetterheadText, getReportPages, suggestArea } from './reportArea';
import { writeDocx } from './writeDocx';

export async function openPdf(file) {
  const pages = await readPdf(file);
  return { pages, suggestion: suggestArea(pages[0], findBlankBands) };
}

/** `useReport` keeps the lines of the old report; otherwise Aarogya's own lines are put on the letterhead. */
export async function convertPdf(pages, area, { useReport }) {
  const blocks = useReport ? buildLayout(getReportPages(pages, area)) : getStandardLayout(area);
  if (blocks.length === 0) throw new Error('There is no text inside the box. Make the box larger, or keep only the letterhead.');
  return writeDocx({ page: pages[0], area, letterhead: getLetterheadText(pages[0], area), blocks });
}
