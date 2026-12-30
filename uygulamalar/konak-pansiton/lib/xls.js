// Excel 2003 XML (SpreadsheetML) — Excel ve LibreOffice doğrudan açar, ek paket gerekmez.

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function cell(v, style) {
  if (v === null || v === undefined || v === '') return `<Cell${style ? ` ss:StyleID="${style}"` : ''}/>`;
  if (typeof v === 'number' && Number.isFinite(v)) {
    return `<Cell${style ? ` ss:StyleID="${style}"` : ''}><Data ss:Type="Number">${v}</Data></Cell>`;
  }
  return `<Cell${style ? ` ss:StyleID="${style}"` : ''}><Data ss:Type="String">${esc(v)}</Data></Cell>`;
}

/**
 * @param {{name:string, rows:any[][], widths?:number[]}[]} sheets
 */
export function buildXls(sheets) {
  const parts = [];
  parts.push('<?xml version="1.0" encoding="UTF-8"?>');
  parts.push('<?mso-application progid="Excel.Sheet"?>');
  parts.push(
    '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">'
  );
  parts.push(`<Styles>
    <Style ss:ID="Default" ss:Name="Normal"><Font ss:FontName="Calibri" ss:Size="11"/></Style>
    <Style ss:ID="hdr"><Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#6B4A2F" ss:Pattern="Solid"/><Alignment ss:Vertical="Center"/></Style>
    <Style ss:ID="title"><Font ss:FontName="Calibri" ss:Size="14" ss:Bold="1" ss:Color="#6B4A2F"/></Style>
    <Style ss:ID="money"><NumberFormat ss:Format="#,##0.00\\ &quot;₺&quot;"/></Style>
    <Style ss:ID="pct"><NumberFormat ss:Format="0.0&quot;%&quot;"/></Style>
    <Style ss:ID="b"><Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1"/></Style>
  </Styles>`);

  for (const sh of sheets) {
    parts.push(`<Worksheet ss:Name="${esc(sh.name).slice(0, 31)}"><Table>`);
    for (const w of sh.widths || []) parts.push(`<Column ss:AutoFitWidth="0" ss:Width="${w}"/>`);
    for (const row of sh.rows) {
      parts.push('<Row>');
      for (const c of row) {
        if (c && typeof c === 'object' && 'v' in c) parts.push(cell(c.v, c.s));
        else parts.push(cell(c));
      }
      parts.push('</Row>');
    }
    parts.push('</Table></Worksheet>');
  }
  parts.push('</Workbook>');
  return parts.join('\n');
}
