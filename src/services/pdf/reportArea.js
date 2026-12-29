/**
 * The report area is the box on the page that is written anew for every
 * patient. Everything outside it is the center's letterhead and stays a picture.
 */
const LABEL = [
  "(?:patient|pt)(?:'?s)?\\.?\\s*(?:name|id|no)", 'name(?:\\s*of\\s*(?:the\\s*)?patient)?', 'age(?:\\s*[/&]\\s*(?:sex|gender))?', 'sex', 'gender',
  'uhid(?:\\s*no)?', 'ref(?:erred|erring|d)?\\.?\\s*(?:by|dr|doctor|physician)',
].join('|');
const DETAIL = new RegExp(`(?:^|\\s)(?:${LABEL})\\.?\\s*(?::|[-–]\\s|$)`, 'i');
const OTHER_LABEL = '(?:lab|reg(?:istration)?|case|bill|opd|ipd|mrn?|sr|serial|receipt|report|study|scan|sample|date|time)\\b\\.?\\s*(?:no|id|date|time|number|on)?\\.?\\s*';
const OTHER_DETAIL = new RegExp(`\\b${OTHER_LABEL}:|^${OTHER_LABEL}$`, 'i');
const LICENCE = /p\.?n\.?d\.?t|nabh|nabl|\biso\b|licen[cs]e/i;
const PRINTED = /\bpage\s*\d+|(?:print|report|generat|scan|date|time)\w*.{0,20}\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}/i;
const STUDY = /\b(?:USG|ultrasound|sonograph\w*|x[\s-]?ray|radiograph|n?cct|hrct|ct|mri|doppler)\b/i;
const NOT_A_TITLE = /\||@|cent(?:er|re)|hospital|diagnostic|clinic|imaging|\blab|·|•/i;
const SIGNED = /\bdr\b|\bm\.?\s?d\b|\bdmrd\b|\bdnb\b|consultant|radiologist|sonologist|technician|signature/i;
const FOOTER = /@|www\.|https?:|\+91|\b(?:phone|ph|tel|mob(?:ile)?|fax|e-?mail|timings?|not valid|medico|disclaimer|computer generated|nagar|road)\b|\b\d{6}\b|\bpage\s*\d+/i;

const isDetail = (line) => line.segments.some((s) => DETAIL.test(s.text));
const isTitle = (line) => line.text.length < 90 && STUDY.test(line.text) && !NOT_A_TITLE.test(line.text);
const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

/** The part of the text whose middle is inside the area. */
export function getLinesInside(page, area) {
  return page.lines.filter((line) => (line.top + line.bottom) / 2 > area.top && (line.top + line.bottom) / 2 < area.bottom)
    .map((line) => ({ ...line, segments: line.segments.filter((s) => (s.x0 + s.x1) / 2 > area.left && (s.x0 + s.x1) / 2 < area.right) }))
    .filter((line) => line.segments.length > 0)
    .map((line) => ({ ...line, x0: line.segments[0].x0, x1: line.segments.at(-1).x1, text: line.segments.map((s) => s.text).join('  ') }));
}

export const hasTextInside = (page, area) => getLinesInside(page, area).length > 2;

/** Text of the letterhead, split into what stays and what belongs to the old report, like a patient ID or page number. */
export function getLetterheadText(page, area) {
  const inside = new Set(getLinesInside(page, area).flatMap((line) => line.segments));
  const kept = [];
  const removed = [];
  for (const line of page.lines) {
    line.segments.forEach((segment, i) => {
      if (inside.has(segment)) return;
      // The value of "Patient ID :" can be the next part of the line
      const before = line.segments[i - 1];
      const isValue = before && !inside.has(before) && DETAIL.test(before.text) && /(?::|name|id|no\.?|age|sex|gender|by)\s*$/i.test(before.text);
      const isOld = DETAIL.test(segment.text) || (PRINTED.test(segment.text) && !LICENCE.test(segment.text)) || isValue;
      (isOld ? removed : kept).push({ text: segment.text, x0: segment.x0 - 1, x1: segment.x1 + 1, y0: line.top - 1, y1: line.bottom + 1, background: `#${segment.shade || 'FFFFFF'}` });
    });
  }
  return { kept, removed };
}

function findFirstLine({ lines, rules, height }) {
  let first = lines.findIndex((line) => line.top < height * 0.6 && isDetail(line));
  if (first === -1) return lines.findIndex((line) => line.top < height * 0.6 && isTitle(line));
  // "Lab No: 12", the study title or another row of the same table can come before the name
  while (first > 0) {
    const line = lines[first - 1];
    const inTable = rules.down.some((r) => r.y0 <= line.top + 2 && r.y1 >= lines[first].bottom - 2 && r.y1 - r.y0 < height * 0.5);
    if (!inTable && !isTitle(line) && (!line.segments.some((s) => OTHER_DETAIL.test(s.text)) || LICENCE.test(line.text))) break;
    first -= 1;
  }
  return first;
}

/** Index of the first line of the page footer; lines.length when there is none. */
function findFooter({ lines, height }, first) {
  let start = lines.length;
  for (let i = lines.length - 1; i > first; i -= 1) {
    const line = lines[i];
    if (line.top < height * 0.65 || SIGNED.test(line.text) || isDetail(line)) break;
    if (FOOTER.test(line.text) || line.top > height * 0.94) start = i;
  }
  while (start < lines.length && start - 1 > first) {
    const line = lines[start - 1];
    if (line.top < height * 0.7 || SIGNED.test(line.text) || lines[start].top - line.bottom > 4) break;
    start -= 1;
  }
  return start;
}

/** Suggests the report area of the first page. `hasReport` is false for a scan or an empty letterhead. */
export function suggestArea(page, findBlankBands) {
  const { lines, rules, width, height } = page;
  const first = findFirstLine(page);
  if (first === -1) {
    const [from, to] = findBlankBands(page, width * 0.15, width * 0.85).reduce((a, b) => (b[1] - b[0] > a[1] - a[0] ? b : a), [0, 0]);
    // A blank part further down can be the space below an old report, which must not become letterhead
    const isEmpty = to - from > height * 0.45 && from < height * 0.32;
    // On a scan, the letterhead often ends with a line, or the patient table starts with one
    const long = rules.across.filter((r) => r.x1 - r.x0 > width * 0.6);
    const upper = long.find((r) => r.y > height * 0.08 && r.y < height * 0.3);
    const lower = long.findLast((r) => r.y > height * 0.8 && r.y < height * 0.95);
    const startsTable = upper && rules.down.some((r) => Math.abs(r.y0 - upper.y) < 4);
    return {
      hasReport: false,
      isEmpty,
      area: {
        left: 36, right: width - 36,
        top: isEmpty ? Math.max(from + 6, 24) : upper ? upper.y + (startsTable ? -4 : 4) : height * 0.2,
        bottom: isEmpty ? Math.min(to - 6, height - 24) : lower ? lower.y - 4 : height * 0.88,
      },
    };
  }

  const footer = findFooter(page, first);
  const body = lines.slice(first, footer);
  const outer = rules.down.filter((r) => r.y1 - r.y0 > height * 0.5); // a frame around the whole page
  const isTable = (y) => rules.down.some((r) => !outer.includes(r) && r.y0 <= y + 3 && r.y1 >= body[0].bottom - 2);

  const above = lines.slice(0, first).reduce((max, line) => Math.max(max, line.bottom), 0);
  const border = rules.across.find((r) => r.y > above && r.y <= body[0].top + 2 && r.x1 - r.x0 > width * 0.4 && isTable(r.y));
  const separator = rules.across.findLast((r) => r.y > above && r.y < body[0].top && r.x1 - r.x0 > width * 0.4 && r !== border && r.y < (border?.y ?? Infinity));
  const top = border ? Math.max(border.y - 3, (separator?.y ?? 0) + 2) : separator ? separator.y + 2.5 : Math.max(body[0].top - 8, (above + body[0].top) / 2);

  const left = clamp(Math.min(...body.map((l) => l.x0), ...rules.down.filter((r) => isTable(r.y0) && r.y0 >= top - 4 && r.y0 < body.at(-1).bottom).map((r) => r.x)) - 2, 14, width * 0.3);
  const frame = outer.filter((r) => r.x > width * 0.7).map((r) => r.x - 4);
  const right = Math.min(Math.max(...body.map((l) => l.x1 + 2), width - left), width - 14, ...frame);

  const end = body.at(-1).bottom;
  let bottom = height - 30;
  if (footer < lines.length) {
    const line = rules.across.find((r) => r.y > end + 2 && r.y < lines[footer].top && r.x1 - r.x0 > width * 0.4);
    bottom = line ? line.y - 3 : Math.max(end + 2, lines[footer].top - 4);
  } else {
    // A footer without text, for example a coloured band or a picture of the address
    const blank = findBlankBands(page, left + 2, right - 2).findLast(([from, to]) => to - from > 12 && from > end - 2);
    if (blank && blank[1] < height - 12) bottom = blank[1] - 3;
  }
  return { hasReport: true, isEmpty: false, area: { left, right, top, bottom: clamp(bottom, end + 2, height - 14) } };
}

// Aarogya adds these lines to every signed report by itself
const OWN_SIGNATURE = /^signed by .{3,80} on \d{1,2}\/\d{1,2}\/\d{4}|\bcode [\dA-Z]{4}-[\dA-Z]{4}-[\dA-Z]{4}\b/i;

/** Lines of all pages that belong to the report, without the rows that are printed again on every page. */
export function getReportPages(pages, area) {
  const [first] = pages;
  const key = (line) => `${Math.round(line.baseline / 4)}|${line.text.replace(/\W+/g, '')}`;
  const near = (line) => [-1, 0, 1].map((d) => `${Math.round(line.baseline / 4) + d}|${line.text.replace(/\W+/g, '')}`);
  const printed = new Set(first.lines.map(key));
  const isRepeated = (line) => near(line).some((k) => printed.has(k));

  return pages.map((page, n) => {
    if (n === 0) return { ...page, area, lines: getLinesInside(page, area).filter((line) => !OWN_SIGNATURE.test(line.text)) };
    const hasLetterhead = page.lines.some((line) => line.bottom < area.top && isRepeated(line));
    const own = hasLetterhead ? area : { ...area, top: 14, bottom: Math.max(area.bottom, page.height - 14) };
    return { ...page, area: own, lines: getLinesInside(page, own).filter((line) => !isRepeated(line) && !OWN_SIGNATURE.test(line.text) && !/^\W*page\s*\d+/i.test(line.text)) };
  });
}
