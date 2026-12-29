/** Writes a Word file from a layout, with the letterhead as pictures behind the page header and footer. */
import JSZip from 'jszip';
import { PX } from './readPdf';

const DOCX_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const OFFICE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006';
const NAMESPACES = [
  ['w', 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'], ['r', OFFICE],
  ['wp', 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing'],
  ['a', 'http://schemas.openxmlformats.org/drawingml/2006/main'], ['pic', 'http://schemas.openxmlformats.org/drawingml/2006/picture'],
].map(([prefix, url]) => `xmlns:${prefix}="${url}"`).join(' ');
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const MAX_PNG = 500 * 1024; // photos and scans are smaller as JPEG

const escapeXml = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const twips = (points) => Math.round(points * 20); // Word's unit for lengths
const emu = (points) => Math.round(points * 12700); // Word's unit for pictures

// ---------- Letterhead pictures ----------

const toBlob = (canvas, type, quality) => new Promise((resolve, reject) => {
  canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The letterhead could not be saved as a picture.'))), type, quality);
});

/** Cuts a part of the page, without the text that belongs to the old report. Returns null for an empty part. */
async function cutPicture(page, removed, x0, y0, x1, y1) {
  const [left, top] = [Math.round(x0 * PX), Math.round(y0 * PX)];
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(x1 * PX) - left;
  canvas.height = Math.round(y1 * PX) - top;
  if (canvas.width < 2 || canvas.height < 2) return null;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(page.canvas, -left, -top);
  removed.forEach((r) => {
    context.fillStyle = r.background;
    context.fillRect(r.x0 * PX - left, r.y0 * PX - top, (r.x1 - r.x0) * PX, (r.y1 - r.y0) * PX);
  });

  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  if (!data.some((value) => value < 245)) return null;
  const png = await toBlob(canvas, 'image/png');
  const isLarge = png.size > MAX_PNG;
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0, blob: isLarge ? await toBlob(canvas, 'image/jpeg', 0.88) : png, extension: isLarge ? 'jpeg' : 'png' };
}

const toGraphic = (id, size) => `<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="letterhead${id}"/><pic:cNvPicPr/></pic:nvPicPr>
<pic:blipFill><a:blip r:embed="rId${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext ${size}/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic>`.replace(/>\n/g, '>');

const toDrawing = ({ id, x, y, width, height, description }) => {
  const size = `cx="${emu(width)}" cy="${emu(height)}"`;
  return `<w:r><w:drawing><wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="${id}" behindDoc="1" locked="1" layoutInCell="1" allowOverlap="1">
<wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="column"><wp:posOffset>${emu(x)}</wp:posOffset></wp:positionH><wp:positionV relativeFrom="paragraph"><wp:posOffset>${emu(y)}</wp:posOffset></wp:positionV>
<wp:extent ${size}/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/><wp:docPr id="${id}" name="Letterhead ${id}" descr="${escapeXml(description)}"/><wp:cNvGraphicFramePr/>
${toGraphic(id, size)}</wp:anchor></w:drawing></w:r>`.replace(/>\n/g, '>');
};

/** A line of the report that stays a picture, in its place in the text. */
const toPictureLine = ({ id, width, height, x, left, before, text }) => {
  const size = `cx="${emu(width)}" cy="${emu(height)}"`;
  return `<w:p><w:pPr><w:spacing w:before="${twips(before)}" w:after="0"/><w:ind w:left="${twips(Math.max(0, x - left))}"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0">
<wp:extent ${size}/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:docPr id="${id}" name="Line ${id}" descr="${escapeXml(text)}"/><wp:cNvGraphicFramePr/>${toGraphic(id, size)}</wp:inline></w:drawing></w:r></w:p>`.replace(/>\n/g, '>');
};

// ---------- Text ----------

const toRun = ({ text, font, size, bold, italic, underline, color }) => {
  const half = Math.max(2, Math.round(size * 2));
  return `<w:r><w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:eastAsia="${font}" w:cs="${font}"/>${bold ? '<w:b/><w:bCs/>' : ''}${italic ? '<w:i/><w:iCs/>' : ''}<w:color w:val="${color}"/>
<w:sz w:val="${half}"/><w:szCs w:val="${half}"/>${underline ? '<w:u w:val="single"/>' : ''}</w:rPr><w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r>`.replace(/>\n/g, '>');
};

const toShade = (shade) => (shade ? `<w:shd w:val="clear" w:color="auto" w:fill="${shade}"/>` : '');

/** Thick borders in the same colour make the band behind a heading as large as it was in the PDF. */
const toBand = (band, shade, align) => {
  const side = (name, size) => (size >= 0.5 ? `<w:${name} w:val="single" w:sz="${Math.min(96, Math.round(size * 8))}" w:space="0" w:color="${shade}"/>` : '');
  return band && shade ? `<w:pBdr>${side('top', band.above)}${align ? '' : side('left', band.left)}${side('bottom', band.below)}</w:pBdr>` : '';
};

/** A heading stays on the same page as the line below it. */
const isHeading = (runs) => runs.every((run) => run.bold) && runs.map((run) => run.text).join('').length < 60;

const toParagraph = ({ runs, align, indent = 0, before = 0, lineHeight = 1, shade, band }) => `<w:p><w:pPr>${isHeading(runs) ? '<w:keepNext/>' : ''}${toBand(band, shade, align)}${toShade(shade)}
<w:spacing w:before="${twips(before)}" w:after="0" w:line="${Math.round(240 * lineHeight)}" w:lineRule="auto"/>${indent > 1 ? `<w:ind w:left="${twips(indent)}"/>` : ''}
${align ? `<w:jc w:val="${align}"/>` : ''}</w:pPr>${runs.map(toRun).join('')}</w:p>`.replace(/>\n/g, '>');

/** An empty line of a fixed height. */
const toSpace = (height, border = '') => `<w:p><w:pPr>${border}<w:spacing w:before="0" w:after="0" w:line="${Math.max(20, twips(height))}" w:lineRule="exact"/></w:pPr></w:p>`;

function toTable({ left, cols, rows, borders, padding }, area) {
  const line = (name, on) => `<w:${name} ${on ? 'w:val="single" w:sz="4" w:space="0" w:color="444444"' : 'w:val="nil"'}/>`;
  const widths = cols.slice(1).map((x, i) => twips(x - cols[i]));
  const body = rows.map(({ height, cells }) => {
    let at = 0;
    const content = cells.map(({ span, shade, paragraphs }) => {
      const width = widths.slice(at, at + span).reduce((a, b) => a + b, 0);
      at += span;
      return `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/>${span > 1 ? `<w:gridSpan w:val="${span}"/>` : ''}${toShade(shade)}<w:vAlign w:val="center"/></w:tcPr>
${paragraphs.map((p) => toParagraph(p)).join('') || '<w:p/>'}</w:tc>`.replace(/>\n/g, '>');
    }).join('');
    return `<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="${twips(height)}" w:hRule="atLeast"/></w:trPr>${content}</w:tr>`;
  }).join('');
  return `<w:tbl><w:tblPr><w:tblW w:w="${widths.reduce((a, b) => a + b, 0)}" w:type="dxa"/><w:tblInd w:w="${twips(left - area.left)}" w:type="dxa"/>
<w:tblBorders>${line('top', borders.outside)}${line('left', borders.outside)}${line('bottom', borders.outside)}${line('right', borders.outside)}${line('insideH', borders.rows)}${line('insideV', borders.columns)}</w:tblBorders>
<w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="${twips(padding)}" w:type="dxa"/><w:right w:w="40" w:type="dxa"/></w:tblCellMar></w:tblPr>
<w:tblGrid>${widths.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${body}</w:tbl>`.replace(/>\n/g, '>');
}

function toBody(blocks, area) {
  const parts = blocks.map((block, i) => {
    // A large gap is a line of its own, so that it is not repeated between all new findings
    if (block.type === 'text') return block.before > 14 ? toSpace(Math.min(36, block.before - 8)) + toParagraph({ ...block, before: 8 }) : toParagraph(block);
    if (block.type === 'picture') return toPictureLine(block);
    if (block.type === 'rule') return toSpace(Math.max(2, block.before), '<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="0" w:color="444444"/></w:pBdr>');
    // Word joins two tables without a line between them
    const needsSpace = block.before >= 1 || blocks[i - 1]?.type === 'table';
    return (needsSpace ? toSpace(block.before) : '') + toTable(block, area);
  });
  return parts.join('') + (['text', 'picture'].includes(blocks.at(-1)?.type) ? '' : toSpace(1));
}

// ---------- File ----------

/**
 * @param page the first page from readPdf
 * @param letterhead the texts from getLetterheadText
 */
export async function writeDocx({ page, area, letterhead, blocks }) {
  const { width, height } = page;
  const { left, right, top, bottom } = area;
  const cuts = await Promise.all([
    [0, 0, width, top], [0, top, left, bottom], [right, top, width, bottom], [0, bottom, width, height],
  ].map((box) => cutPicture(page, letterhead.removed, ...box)));
  // The text of the picture is kept with it, so that the server can search it for an old patient's name
  const describe = (cut) => letterhead.kept.filter((t) => t.y0 < cut.y + cut.height && t.y1 > cut.y && t.x0 < cut.x + cut.width && t.x1 > cut.x).map((t) => t.text).join(' ');
  const pictures = cuts.map((cut, i) => cut && { ...cut, id: i + 1, description: describe(cut) });

  const lines = [];
  for (const block of blocks.filter((b) => b.type === 'picture')) {
    const cut = await cutPicture(block.page, [], block.x0 - 1, block.top - 1.5, block.x1 + 1, block.bottom + 1.5);
    Object.assign(block, cut, { id: 10 + lines.length });
    lines.push(block);
  }

  const zip = new JSZip();
  const relations = (list) => `${XML}<Relationships xmlns="${PACKAGE}/relationships">${list.map(([id, type, target]) => `<Relationship Id="${id}" Type="${OFFICE}/${type}" Target="${target}"/>`).join('')}</Relationships>`;
  const addPart = (name, tag, list, lineHeight, originY) => {
    const drawings = list.map((p) => toDrawing({ ...p, x: p.x - left, y: p.y - originY })).join('');
    zip.file(`word/${name}.xml`, `${XML}<w:${tag} ${NAMESPACES}><w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="${Math.max(20, twips(lineHeight))}" w:lineRule="exact"/></w:pPr>${drawings}</w:p></w:${tag}>`);
    zip.file(`word/_rels/${name}.xml.rels`, relations(list.map((p) => [`rId${p.id}`, 'image', `media/letterhead${p.id}.${p.extension}`])));
    list.forEach((p) => zip.file(`word/media/letterhead${p.id}.${p.extension}`, p.blob));
  };
  // The header is as high as the space above the report area, and the footer as high as the space below it
  addPart('header1', 'hdr', pictures.slice(0, 3).filter(Boolean), top - 0.1, 0);
  addPart('footer1', 'ftr', pictures.slice(3).filter(Boolean), height - bottom, bottom);

  const section = `<w:sectPr><w:headerReference w:type="default" r:id="rId3"/><w:footerReference w:type="default" r:id="rId4"/><w:pgSz w:w="${twips(width)}" w:h="${twips(height)}"${width > height ? ' w:orient="landscape"' : ''}/>
<w:pgMar w:top="${twips(top)}" w:right="${twips(width - right)}" w:bottom="${twips(height - bottom)}" w:left="${twips(left)}" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr>`.replace(/>\n/g, '>');
  zip.file('word/document.xml', `${XML}<w:document ${NAMESPACES}><w:body>${toBody(blocks, area)}${section}</w:body></w:document>`);
  zip.file('word/_rels/document.xml.rels', relations([['rId1', 'styles', 'styles.xml'], ['rId2', 'settings', 'settings.xml'], ['rId3', 'header', 'header1.xml'], ['rId4', 'footer', 'footer1.xml'],
    ...lines.map((l) => [`rId${l.id}`, 'image', `media/line${l.id}.${l.extension}`])]));
  lines.forEach((l) => zip.file(`word/media/line${l.id}.${l.extension}`, l.blob));
  zip.file('word/styles.xml', `${XML}<w:styles ${NAMESPACES}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Arial" w:cs="Arial"/><w:sz w:val="21"/><w:szCs w:val="21"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`);
  zip.file('word/settings.xml', `${XML}<w:settings ${NAMESPACES}><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>`);
  zip.file('_rels/.rels', relations([['rId1', 'officeDocument', 'word/document.xml']]));
  const main = 'application/vnd.openxmlformats-officedocument.wordprocessingml';
  zip.file('[Content_Types].xml', `${XML}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/>${[
    ['document', 'document.main'], ['styles', 'styles'], ['settings', 'settings'], ['header1', 'header'], ['footer1', 'footer'],
  ].map(([part, type]) => `<Override PartName="/word/${part}.xml" ContentType="${main}.${type}+xml"/>`).join('')}</Types>`);
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: DOCX_TYPE });
}
