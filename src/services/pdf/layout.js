/** Rebuilds paragraphs and tables from the loose lines of a PDF page. */
import { hasIndianScript } from './readPdf';

const LINE_HEIGHT = 1.17; // usual height of a line, in font sizes
const START_OF_ITEM = /^(?:\d{1,2}[.)]|[-•*–▪➢])\s|^[A-Z][\w /&()-]{1,32}\s?:/;

const sameStyle = (a, b) => ['font', 'size', 'bold', 'italic', 'underline', 'color'].every((key) => a[key] === b[key]);

/** Adds runs to a paragraph, with a space between two lines of the same sentence. */
function addRuns(target, runs, glue = ' ') {
  runs.forEach((run, i) => {
    const last = target.at(-1);
    const needsSpace = i === 0 && last && !/\s$/.test(last.text) && !/^\s/.test(run.text);
    const text = (needsSpace ? glue : '') + run.text;
    if (last && sameStyle(last, run)) last.text += text;
    else target.push({ ...run, text });
  });
  return target;
}

// ---------- Tables ----------

/** Tables with drawn borders: every group of lines standing next to each other. */
function findGrids({ rules, area }) {
  const inside = (value, from, to) => value >= from - 4 && value <= to + 4;
  const down = rules.down.filter((r) => inside(r.x, area.left, area.right) && r.y1 > area.top && r.y0 < area.bottom);
  const across = rules.across.filter((r) => inside(r.y, area.top, area.bottom) && r.x1 > area.left && r.x0 < area.right);
  const groups = [];
  for (const rule of [...down].sort((a, b) => a.y0 - b.y0)) {
    const group = groups.find((g) => rule.y0 <= g.bottom + 2);
    if (group) {
      group.down.push(rule);
      group.bottom = Math.max(group.bottom, rule.y1);
    } else groups.push({ top: rule.y0, bottom: rule.y1, down: [rule] });
  }
  return groups.map((group) => {
    const xs = [...new Set(group.down.map((r) => r.x).sort((a, b) => a - b).filter((x, i, all) => i === 0 || x - all[i - 1] > 3))];
    const [left, right] = [xs[0], xs.at(-1)];
    const ys = across.filter((r) => r.y >= group.top - 3 && r.y <= group.bottom + 3 && Math.min(r.x1, right) - Math.max(r.x0, left) > (right - left) * 0.6)
      .map((r) => r.y).sort((a, b) => a - b).filter((y, i, all) => i === 0 || y - all[i - 1] > 3);
    return { ...group, xs, ys, left, right };
  }).filter((g) => g.xs.length > 1 && g.right - g.left > 60);
}

/** Column borders for text without drawn lines: the blank gaps that all rows share. */
function findColumns(rows, left, right) {
  const spans = [];
  for (const { x0, x1 } of rows.flat().sort((a, b) => a.x0 - b.x0)) {
    const last = spans.at(-1);
    if (last && x0 < last[1] + 4) last[1] = Math.max(last[1], x1);
    else spans.push([x0, x1]);
  }
  const isShared = rows.every((row) => new Set(row.map((s) => spans.findIndex(([a, b]) => s.x0 >= a && s.x1 <= b))).size === row.length);
  const starts = isShared ? spans.map(([x]) => x)
    : rows.flat().map((s) => s.x0).sort((a, b) => a - b).filter((x, i, all) => i === 0 || x - all[i - 1] > 5);
  return [left, ...starts.slice(1).map((x) => x - 3), right];
}

/** Text of one cell. Short lines are paragraphs of their own, wrapped ones are joined. */
function toCellParagraphs(segments, from, to) {
  const paragraphs = [];
  let previous = null;
  for (const segment of segments) {
    const isWrapped = previous && !START_OF_ITEM.test(segment.text) && previous.x1 > from + (to - from) * 0.7;
    if (isWrapped) addRuns(paragraphs.at(-1).runs, segment.runs);
    else {
      const [before, after] = [segment.x0 - from, to - segment.x1];
      const align = Math.abs(before - after) < 4 && before > 9 ? 'center' : before > 14 && after < 9 ? 'right' : null;
      paragraphs.push({ align, runs: addRuns([], segment.runs) });
    }
    previous = segment;
  }
  return paragraphs;
}

function buildTable({ rows, cols, bounds, borders, drawn }) {
  const width = cols.length - 1;
  const gaps = rows.flat().map((s) => s.x0 - Math.max(...cols.filter((x) => x <= s.x0)));
  return {
    type: 'table', padding: Math.min(10, Math.max(2, Math.min(...gaps))), top: bounds[0][0], bottom: bounds.at(-1)[1], left: cols[0], cols, borders,
    rows: rows.map((segments, n) => {
      const [top, bottom] = bounds[n];
      // Borders missing in this row mean that cells are joined
      const starts = Array.from({ length: width }, (_, i) => i).filter((i) => i === 0
        || (drawn ? drawn.some((r) => Math.abs(r.x - cols[i]) < 3 && r.y0 < (top + bottom) / 2 && r.y1 > (top + bottom) / 2)
          : segments.some((s) => s.x0 >= cols[i] - 2 && s.x0 < cols[i + 1] - 2)));
      return {
        height: bottom - top,
        cells: starts.map((start, i) => {
          const end = starts[i + 1] ?? width;
          const own = segments.filter((s) => (drawn ? (s.x0 + s.x1) / 2 : s.x0 + 2) >= cols[start] && (drawn ? (s.x0 + s.x1) / 2 : s.x0 + 2) < cols[end]);
          return { span: end - start, shade: own[0]?.shade || null, paragraphs: toCellParagraphs(own, cols[start], cols[end]) };
        }),
      };
    }),
  };
}

function gridToTable(grid, lines) {
  const inner = grid.ys.filter((y) => y > grid.top + 3 && y < grid.bottom - 3);
  const drawn = grid.down;
  const hasInnerColumns = grid.xs.length > 2;
  let rows;
  let bounds;
  if (inner.length > 0) {
    const edges = [grid.top, ...inner, grid.bottom];
    bounds = edges.slice(1).map((y, i) => [edges[i], y]);
    rows = bounds.map(([from, to]) => lines.filter((l) => (l.top + l.bottom) / 2 > from && (l.top + l.bottom) / 2 < to).flatMap((l) => l.segments));
  } else {
    rows = lines.map((l) => l.segments);
    bounds = lines.map((l, i) => [i === 0 ? grid.top : (lines[i - 1].bottom + l.top) / 2, i === lines.length - 1 ? grid.bottom : (l.bottom + lines[i + 1].top) / 2]);
  }
  return buildTable({
    rows, bounds, drawn: hasInnerColumns ? drawn : null,
    cols: hasInnerColumns ? grid.xs : findColumns(rows, grid.left, grid.right),
    borders: { outside: true, rows: inner.length > 0, columns: hasInnerColumns },
  });
}

/** Rows without borders, like "Name : X      Age : Y" below each other. Long texts are not a table. */
function takeRows(lines, area) {
  const isRow = (line) => line?.segments.length > 1;
  const isNear = (a, b) => b && b.top - a.bottom < a.size * 1.4;
  let count = 1;
  while (isNear(lines[count - 1], lines[count])
    && (isRow(lines[count]) || (isRow(lines[count + 1]) && isNear(lines[count], lines[count + 1]) && lines[count].x1 - lines[count].x0 < (area.right - area.left) * 0.45))) count += 1;
  const rows = lines.slice(0, count);
  const isLong = rows.some((line) => line.segments.some((s) => s.x1 - s.x0 > (area.right - area.left) * 0.55));
  return isLong ? null : rows;
}

function rowsToTable(lines, area) {
  const left = Math.min(...lines.map((l) => l.x0)) - 3;
  const bounds = lines.map((l, i) => [i === 0 ? l.top : (lines[i - 1].bottom + l.top) / 2, i === lines.length - 1 ? l.bottom : (l.bottom + lines[i + 1].top) / 2]);
  const rows = lines.map((l) => l.segments);
  const cols = findColumns(rows, left, Math.max(area.right, ...lines.map((l) => l.x1 + 12)));
  const table = buildTable({ rows, bounds, cols, borders: {} });
  // Share the empty space on the right, so that a longer name still fits on its line
  const spare = cols.at(-1) - Math.max(...lines.map((l) => l.x1)) - 40;
  if (spare > 40) table.cols = cols.map((x, i) => (i === cols.length - 1 ? x : x + (spare * i) / (cols.length - 1)));
  return table;
}

// ---------- Paragraphs ----------

function toParagraph(line, area) {
  const middle = (line.x0 + line.x1) / 2;
  const width = area.right - area.left;
  const isCentered = Math.abs(middle - (area.left + area.right) / 2) < 5 && line.x1 - line.x0 < width * 0.75;
  const runs = [];
  line.segments.forEach((segment) => addRuns(runs, segment.runs));
  return {
    type: 'text', top: line.top - (line.band?.above || 0), bottom: line.bottom + (line.band?.below || 0), band: line.band, size: line.size, pitch: null, last: line,
    align: isCentered ? 'center' : null, indent: isCentered ? 0 : Math.max(0, line.x0 - area.left),
    shade: line.segments[0].shade, x0: line.x0, runs,
  };
}

/** True when the line goes on with the sentence of the paragraph above it. */
function continues(paragraph, line, area) {
  const { last } = paragraph;
  const pitch = line.baseline - last.baseline;
  return !paragraph.align && line.segments.length === 1 && Math.abs(line.size - paragraph.size) < 0.6
    && pitch < line.size * 1.9 && (paragraph.pitch === null || Math.abs(pitch - paragraph.pitch) < 2)
    && last.x1 > area.right - (area.right - area.left) * 0.2 && last.x1 - paragraph.x0 > (area.right - area.left) * 0.5
    && line.x0 >= paragraph.x0 - 2
    && !START_OF_ITEM.test(line.text) && line.segments[0].shade === paragraph.shade;
}

/** Turns the pages from getReportPages into a list of paragraphs, tables and separator lines. */
export function buildLayout(pages) {
  const blocks = [];
  pages.forEach((page, n) => {
    const { lines, area, rules } = page;
    const grids = findGrids(page);
    const inGrid = (line) => grids.find((g) => (line.top + line.bottom) / 2 > g.top && (line.top + line.bottom) / 2 < g.bottom);
    const own = [];
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      const grid = inGrid(line);
      if (grid) {
        const group = lines.filter((l) => inGrid(l) === grid);
        own.push(gridToTable(grid, group));
        i += group.length - 1;
        continue;
      }
      if (hasIndianScript(line)) {
        const last = own.at(-1);
        if (last?.type === 'picture' && line.top - last.bottom < line.size) Object.assign(last, { bottom: line.bottom, x0: Math.min(last.x0, line.x0), x1: Math.max(last.x1, line.x1), text: `${last.text} ${line.text}` });
        else own.push({ type: 'picture', page, left: area.left, top: line.top, bottom: line.bottom, x0: line.x0, x1: line.x1, text: line.text });
        continue;
      }
      const rows = line.segments.length > 1 ? takeRows(lines.slice(i).filter((l) => !inGrid(l)), area) : null;
      const previous = own.at(-1);
      if (rows) {
        own.push(rowsToTable(rows, area));
        i += rows.length - 1;
      } else if (previous?.type === 'text' && continues(previous, line, area)) {
        addRuns(previous.runs, line.segments[0].runs);
        Object.assign(previous, { pitch: line.baseline - previous.last.baseline, last: line, bottom: line.bottom });
      } else own.push(toParagraph(line, area));
    }

    // Long lines that are neither a table border nor an underline separate two parts of the report
    const isUnderline = (r) => lines.some((l) => r.y > l.baseline && r.y < l.bottom + 2 && l.segments.some((s) => Math.abs(s.x0 - r.x0) < 6 && Math.abs(s.x1 - r.x1) < 6));
    for (const rule of rules.across) {
      const isLong = Math.min(rule.x1, area.right) - Math.max(rule.x0, area.left) > (area.right - area.left) * 0.4;
      const isBorder = grids.some((g) => rule.y >= g.top - 4 && rule.y <= g.bottom + 4);
      if (isLong && !isBorder && !isUnderline(rule) && rule.y > area.top && rule.y < area.bottom) own.push({ type: 'rule', top: rule.y - 1, bottom: rule.y + 1 });
    }
    own.sort((a, b) => a.top - b.top).forEach((block, i) => {
      const start = i === 0 ? (n === 0 ? area.top : block.top - 6) : own[i - 1].bottom;
      const height = block.type === 'text' && block.pitch ? block.pitch - block.size * LINE_HEIGHT : 0;
      blocks.push({ ...block, before: Math.min(60, Math.max(0, block.top - start - height / 2)), lineHeight: block.pitch ? Math.max(1, block.pitch / (block.size * LINE_HEIGHT)) : 1 });
    });
  });
  return blocks;
}

/** Aarogya's own report lines, for a letterhead without a report on it. */
export function getStandardLayout(area) {
  const base = { font: 'Arial', size: 10.5, bold: false, italic: false, underline: false, color: '000000' };
  const run = (text, style) => ({ ...base, ...style, text });
  const text = (runs, extra) => ({ type: 'text', size: 10.5, align: null, indent: 0, shade: null, before: 0, lineHeight: 1.15, runs, ...extra });
  const width = area.right - area.left;
  const cols = [0, 0.18, 0.52, 0.69, 1].map((part) => area.left + width * part);
  const rows = [
    ['Patient Name', '{patient_name}', 'Age / Sex', '{age} / {sex}'],
    ['Patient ID', '{patient_id}', 'Reg. Date', '{reg_date}'],
    ['Ref. By', '{ref_by}', 'Report Date', '{report_date}'],
  ];
  return [
    {
      type: 'table', padding: 5, before: 4, left: cols[0], cols, borders: { outside: true, rows: true, columns: true },
      rows: rows.map((cells) => ({ height: 19, cells: cells.map((value, i) => ({ span: 1, shade: null, paragraphs: [{ align: null, runs: [run(value, { bold: i % 2 === 0 })] }] })) })),
    },
    text([run('{study_title}', { size: 13, bold: true, underline: true })], { size: 13, align: 'center', before: 14 }),
    text([run('{#sections}')]),
    text([run('{label}: ', { bold: true }), run('{text}')], { before: 6 }),
    text([run('{/sections}')]),
    text([run('IMPRESSION:', { bold: true, underline: true })], { before: 12 }),
    text([run('{impression}')], { before: 4 }),
  ];
}
