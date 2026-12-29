/**
 * Reads a PDF in the browser: the text with its place, font and colour, the
 * drawn lines, and a picture of the first page. Nothing is sent anywhere.
 * All lengths are in points (1/72 inch), measured from the top left corner.
 */
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.min.mjs';
import PdfWorker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker';

const DPI = 200;
export const PX = DPI / 72; // picture pixels in one point
const [A4, LETTER] = [[595.3, 841.9], [612, 792]];
const MAX_PAGES = 5;
/** Hindi and other Indian scripts come out of a PDF with broken letters, so these lines are kept as pictures. */
export const hasIndianScript = (line) => /[\u0900-\u0dff]/.test(line.text);
const INK = 230; // anything darker than this is not paper

const assets = new URL(`${import.meta.env.BASE_URL}pdfjs/`, window.location.href).href; // see vite.config.js

const getLuma = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
const toHex = (rgb) => rgb.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();

// ---------- Drawn lines ----------

/** Joins line pieces of neighbouring pixel rows (or columns) into one line. */
function joinRuns(rows, maxThickness) {
  const done = [];
  let open = [];
  rows.forEach((runs, at) => {
    const next = [];
    for (const [from, to] of runs) {
      const same = open.find((r) => !next.includes(r) && Math.abs(r.from - from) <= 4 && Math.abs(r.to - to) <= 4);
      if (same) {
        same.end = at + 1;
        next.push(same);
      } else {
        const rule = { from, to, start: at, end: at + 1 };
        done.push(rule);
        next.push(rule);
      }
    }
    open = next;
  });
  return done.filter((r) => r.end - r.start <= maxThickness);
}

/** Finds straight lines, which are table borders, underlines or separators. */
function findRules({ data, width, height }) {
  const ink = new Uint8Array(width * height);
  for (let i = 0; i < ink.length; i += 1) {
    ink[i] = getLuma(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]) < INK ? 1 : 0;
  }
  // A line has paper on both sides. The coloured parts between the letters of a filled band do not.
  const isLine = (isInk, outer) => ({ from, to, start, end }) => [start - 2, end + 1].every((a) => {
    let count = 0;
    for (let i = 0; i < 40; i += 1) if (a >= 0 && a < outer && isInk(a, Math.floor(from + ((to - from) * i) / 40))) count += 1;
    return count < 24;
  });
  const scan = (outer, inner, isInk, minLength) => {
    const rows = [];
    for (let a = 0; a < outer; a += 1) {
      const runs = [];
      let from = -1;
      for (let b = 0; b <= inner; b += 1) {
        const on = b < inner && isInk(a, b);
        if (on && from === -1) from = b;
        else if (!on && from !== -1) {
          if (b - from >= minLength) runs.push([from, b]);
          from = -1;
        }
      }
      rows.push(runs);
    }
    return joinRuns(rows, 3.5 * PX).filter(isLine(isInk, outer));
  };
  const across = scan(height, width, (y, x) => ink[y * width + x], 14 * PX);
  const down = scan(width, height, (x, y) => ink[y * width + x], 15 * PX);
  return {
    across: across.map((r) => ({ x0: r.from / PX, x1: r.to / PX, y: (r.start + r.end) / 2 / PX })),
    down: down.map((r) => ({ y0: r.from / PX, y1: r.to / PX, x: (r.start + r.end) / 2 / PX })),
  };
}

/** Finds the empty bands of a page between two x positions, as [from, to] pairs from top to bottom. */
export function findBlankBands({ canvas, height }, left, right) {
  const x = Math.round(left * PX);
  const width = Math.round((right - left) * PX);
  const { data } = canvas.getContext('2d').getImageData(x, 0, width, canvas.height);
  const bands = [];
  let from = 0;
  for (let y = 0; y <= canvas.height; y += 1) {
    let count = y === canvas.height ? Infinity : 0;
    for (let i = y * width * 4; count <= 2 && i < (y + 1) * width * 4; i += 4) {
      if (getLuma(data[i], data[i + 1], data[i + 2]) < INK) count += 1;
    }
    if (count > 2) {
      if (y > from) bands.push([from / PX, Math.min(y / PX, height)]);
      from = y + 1;
    }
  }
  return bands;
}

// ---------- Colours ----------

/** The colour behind a text is the usual one around it; the text colour is the one furthest from that. */
function readColors({ data, width, height }, { x0, x1, top, bottom }) {
  const left = Math.max(0, Math.round((x0 - 1) * PX));
  const right = Math.min(width - 1, Math.round((x1 + 1) * PX));
  const up = Math.max(0, Math.round(top * PX));
  const down = Math.min(height - 1, Math.round(bottom * PX));
  const at = (x, y) => { const i = (y * width + x) * 4; return [data[i], data[i + 1], data[i + 2]]; };
  const counts = new Map();
  const pixels = [];
  for (let y = up; y <= down; y += 1) {
    for (let x = left; x <= right; x += 1) {
      const rgb = at(x, y);
      const key = rgb.join();
      counts.set(key, (counts.get(key) || 0) + 1);
      pixels.push(rgb);
    }
  }
  if (pixels.length === 0) return { color: '000000', shade: null };
  const back = [...counts].reduce((a, b) => (b[1] > a[1] ? b : a))[0].split(',').map(Number);
  const distance = (rgb) => Math.abs(rgb[0] - back[0]) + Math.abs(rgb[1] - back[1]) + Math.abs(rgb[2] - back[2]);
  const text = pixels.reduce((a, b) => (distance(b) > distance(a) ? b : a));
  const isGray = (rgb) => Math.max(...rgb) - Math.min(...rgb) < 14;
  return {
    color: getLuma(...text) < 75 && isGray(text) ? '000000' : toHex(text),
    shade: getLuma(...back) > 247 || (getLuma(...back) > 232 && isGray(back)) ? null : toHex(back),
  };
}

// ---------- Text ----------

const FONTS = [
  [/times|tinos|liberation\s?serif|nimbusrom/i, 'Times New Roman'], [/arial\s?narrow/i, 'Arial Narrow'],
  [/arial|helvetica|arimo|liberation\s?sans|nimbussan/i, 'Arial'], [/calibri|carlito/i, 'Calibri'], [/cambria|caladea/i, 'Cambria'],
  [/verdana/i, 'Verdana'], [/tahoma/i, 'Tahoma'], [/georgia/i, 'Georgia'], [/garamond/i, 'Garamond'], [/bookman/i, 'Bookman Old Style'],
  [/trebuchet/i, 'Trebuchet MS'], [/century\s?gothic/i, 'Century Gothic'], [/segoe/i, 'Segoe UI'], [/courier|cousine/i, 'Courier New'],
  [/mangal|devanagari|nirmala/i, 'Nirmala UI'],
];

function readFont(page, fontName, styles) {
  let name = '';
  let font = {};
  try {
    font = page.commonObjs.get(fontName) || {};
    name = String(font.name || '').replace(/^[A-Z]{6}\+/, '');
  } catch {
    // The font was not needed to draw the page
  }
  const generic = styles[fontName]?.fontFamily || '';
  const fallback = /mono/i.test(generic) ? 'Courier New' : /sans/i.test(generic) || !/serif/i.test(generic) ? 'Arial' : 'Times New Roman';
  return {
    font: FONTS.find(([pattern]) => pattern.test(name.replace(/[-_]/g, ' ')))?.[1] || fallback,
    bold: Boolean(font.bold || font.black) || /bold|black|heavy|semibold|demi/i.test(name),
    italic: Boolean(font.italic) || /italic|oblique/i.test(name),
  };
}

const ruler = document.createElement('canvas').getContext('2d');

/** How far the coloured band behind a line goes up, down and left, for example behind a heading. */
function readBand({ data, width, height }, shade, { x0, top, bottom }) {
  const x = Math.max(0, Math.round((x0 - 1.5) * PX));
  const isBand = (y, at = x) => y >= 0 && y < height && at >= 0 && toHex([0, 1, 2].map((c) => data[(Math.round(y) * width + at) * 4 + c])) === shade;
  let [from, to] = [top * PX, bottom * PX];
  while (top * PX - from < 20 * PX && isBand(from - 1)) from -= 1;
  while (to - bottom * PX < 20 * PX && isBand(to + 1)) to += 1;
  let left = x;
  while (x - left < 12 * PX && isBand((top + bottom) / 2 * PX, left - 1)) left -= 1;
  return { above: top - from / PX, below: to / PX - bottom, left: x0 - left / PX };
}

/** Splits "Name: X        Age: 40" where somebody used a row of spaces to make columns. */
function splitAtSpaces(item) {
  if (!/\S\s{3,}\S/.test(item.text)) return [item];
  ruler.font = `${item.bold ? 'bold ' : ''}20px ${item.font === 'Times New Roman' ? 'serif' : 'sans-serif'}`;
  const measure = (text) => ruler.measureText(text).width;
  const scale = (item.x1 - item.x0) / measure(item.text);
  return Array.from(item.text.matchAll(/\S+(?:\s{1,2}\S+)*/g), (match) => {
    const x0 = item.x0 + measure(item.text.slice(0, match.index)) * scale;
    return { ...item, text: match[0], x0, x1: x0 + measure(match[0]) * scale };
  });
}

async function readText(page, viewport, unit) {
  const { items, styles } = await page.getTextContent();
  const fonts = new Map();
  const found = [];
  for (const item of items) {
    if (!item.str?.trim()) continue;
    const [a, b, c, d, x, y] = pdfjs.Util.transform(viewport.transform, item.transform);
    if (Math.abs(b) > Math.abs(a) * 0.05) continue; // slanted text is a watermark or a stamp
    if (!fonts.has(item.fontName)) fonts.set(item.fontName, readFont(page, item.fontName, styles));
    // Spaces at the ends would make the text look wider than it is
    const x0 = x / PX;
    found.push(...splitAtSpaces({
      // eslint-disable-next-line no-control-regex
      text: item.str.replace(/[\u0000-\u0008\u000b-\u001f\ufffe\uffff]/g, '').replace(/[\u00a0\u2002-\u200a]/g, ' '),
      x0, x1: x0 + item.width * unit, baseline: y / PX, size: Math.hypot(c, d) / PX, ...fonts.get(item.fontName),
    }));
  }
  // Some programs print a text twice to make it look bold
  return found.filter((item, i) => {
    const twin = found.slice(Math.max(0, i - 8), i).find((o) => o.text === item.text && Math.abs(o.x0 - item.x0) < 1 && Math.abs(o.baseline - item.baseline) < 1);
    if (twin) twin.bold = true;
    return !twin;
  });
}

/** Makes lines out of the loose pieces of text. A wide gap or a table border starts a new part. */
function toLines(items, rules, image) {
  const rows = [];
  for (const item of [...items].sort((a, b) => a.baseline - b.baseline || a.x0 - b.x0)) {
    const row = rows.slice(-4).find((r) => Math.abs(r.baseline - item.baseline) < Math.max(r.size, item.size) * 0.35);
    if (row) {
      row.items.push(item);
      if (item.size > row.size) Object.assign(row, { size: item.size, baseline: item.baseline });
    } else rows.push({ baseline: item.baseline, size: item.size, items: [item] });
  }

  return rows.map(({ baseline, size, items: parts }) => {
    const top = baseline - size * 0.93;
    const bottom = baseline + size * 0.24;
    const borders = rules.down.filter((r) => r.y0 <= top + 2 && r.y1 >= bottom - 2);
    const segments = [];
    parts.sort((a, b) => a.x0 - b.x0).forEach((item) => {
      const last = segments.at(-1);
      const gap = last ? item.x0 - last.x1 : Infinity;
      const isDivided = last && borders.some((r) => r.x > last.x1 - 1.5 && r.x < item.x0 + 1.5);
      const underline = rules.across.some((r) => r.y > item.baseline && r.y < item.baseline + item.size * 0.32 + 1
        && Math.min(r.x1, item.x1) - Math.max(r.x0, item.x0) > (item.x1 - item.x0) * 0.85 && r.x1 - r.x0 < item.x1 - item.x0 + 160);
      const { color, shade } = readColors(image, { x0: item.x0, x1: item.x1, top: item.baseline - item.size * 0.8, bottom: item.baseline + item.size * 0.2 });
      const run = { text: item.text, font: item.font, size: item.size, bold: item.bold, italic: item.italic, underline, color };
      if (gap > size * 1.4 || isDivided) segments.push({ x0: item.x0, x1: item.x1, shade, runs: [run] });
      else {
        if (gap > size * 0.12 && !/\s$/.test(last.runs.at(-1).text) && !/^\s/.test(run.text)) run.text = ` ${run.text}`;
        last.runs.push(run);
        last.x1 = Math.max(last.x1, item.x1);
      }
    });
    segments.forEach((s) => { s.text = s.runs.map((r) => r.text).join('').trim(); });
    const { shade } = segments[0];
    const band = shade && segments.length === 1 ? readBand(image, shade, { x0: segments[0].x0, top, bottom }) : null;
    return { baseline, size, top, bottom, band, x0: segments[0].x0, x1: Math.max(...segments.map((s) => s.x1)), segments, text: segments.map((s) => s.text).join('  ') };
  });
}

// ---------- Pages ----------

async function readPage(page, isFirst) {
  const plain = page.getViewport({ scale: 1 });
  // Scanner apps often save one point per pixel, which would be a page as large as a poster
  const unit = plain.width > 900 || plain.width < 380 ? A4[0] / plain.width : 1;
  const viewport = page.getViewport({ scale: unit * PX });
  // A scan is often a little larger than its paper, and would then need a second page for the footer
  const size = [plain.width * unit, plain.height * unit];
  const [width, height] = [A4, LETTER].find((paper) => paper.every((side, i) => Math.abs(side - size[i]) < 14)) || size;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * PX);
  canvas.height = Math.round(height * PX);
  await page.render({ canvas, viewport, background: '#ffffff' }).promise;

  const image = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
  const rules = findRules(image);
  const lines = toLines(await readText(page, viewport, unit), rules, image);
  return { width, height, lines, rules, ...((isFirst || lines.some(hasIndianScript)) && { canvas }) };
}

/** Opens a PDF file and returns its first pages. */
export async function readPdf(file) {
  const worker = new PdfWorker();
  const task = pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    worker: pdfjs.PDFWorker.create({ port: worker }),
    wasmUrl: `${assets}wasm/`,
    standardFontDataUrl: `${assets}standard_fonts/`,
    iccUrl: `${assets}iccs/`,
    fontExtraProperties: true, // gives the names of the fonts
    verbosity: pdfjs.VerbosityLevel.ERRORS,
  });
  try {
    const pdf = await task.promise;
    const pages = [];
    for (let n = 1; n <= Math.min(pdf.numPages, MAX_PAGES); n += 1) {
      const page = await pdf.getPage(n);
      pages.push(await readPage(page, n === 1));
      page.cleanup();
    }
    return pages;
  } catch (err) {
    if (err?.name === 'PasswordException') {
      throw new Error('This PDF is locked with a password. Open it, save a copy without the password, and choose that copy.', { cause: err });
    }
    throw new Error('This PDF could not be read. Open it, save it as a PDF again, and choose the new file.', { cause: err });
  } finally {
    await task.destroy().catch(() => {});
    worker.terminate();
  }
}
