/* CT Measurement Studio — dependency-free Excel/CSV exports. */
(function (root) {
  'use strict';
  const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const encoder = new TextEncoder();
  const modes = { continuous: '连续 CT', single: '单次计时', steps: '分步骤计时' };
  const crcTable = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let n = i;
    for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    crcTable[i] = n >>> 0;
  }
  const finite = value => typeof value === 'number' && Number.isFinite(value);
  const xml = value => String(value == null ? '' : value)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  const text = (value, style = 0) => ({ value: value == null ? '' : String(value), style });
  const number = (value, style = 2) => finite(value) ? { value, style } : text('');
  const source = config => config.isDemo ? '演示数据（非现场实测）' : '现场测量';
  const status = record => record.excluded ? '已剔除' : finite(record.ct) && record.ct > 0 ? '有效' : '无效数据';
  const seq = (record, i) => finite(record.seq) ? record.seq : i + 1;
  function column(index) {
    let label = '';
    for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) label = String.fromCharCode(65 + (n - 1) % 26) + label;
    return label;
  }
  function cell(item, row, col) {
    const v = item && Object.prototype.hasOwnProperty.call(item, 'value') ? item : text(item);
    const attrs = ' r="' + column(col) + row + '" s="' + (v.style || 0) + '"';
    if (finite(v.value)) return '<c' + attrs + '><v>' + v.value + '</v></c>';
    // Inline strings never become Excel formulas, even when the text starts with '='.
    return '<c' + attrs + ' t="inlineStr"><is><t xml:space="preserve">' + xml(v.value) + '</t></is></c>';
  }
  function sheet(rows, widths, options = {}) {
    const maxColumn = Math.max(1, ...rows.map(row => row.length));
    const range = 'A1:' + column(maxColumn - 1) + Math.max(1, rows.length);
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="' + NS + '"><dimension ref="' + range + '"/>' +
      '<sheetViews><sheetView workbookViewId="0">' + (options.freeze ? '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' : '') + '</sheetView></sheetViews>' +
      '<sheetFormatPr defaultRowHeight="20"/><cols>' + widths.map((w, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>').join('') + '</cols>' +
      '<sheetData>' + rows.map((row, i) => '<row r="' + (i + 1) + '"' + (i === 0 ? ' ht="28" customHeight="1"' : '') + '>' + row.map((v, j) => cell(v, i + 1, j)).join('') + '</row>').join('') + '</sheetData>' +
      (options.filter ? '<autoFilter ref="' + range + '"/>' : '') +
      '<pageMargins left="0.35" right="0.35" top="0.5" bottom="0.5" header="0.2" footer="0.2"/></worksheet>';
  }
  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) crc = crcTable[(crc ^ bytes[i]) & 255] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
  }
  function zip(entries) {
    const files = [], central = [];
    let offset = 0;
    for (const [name, content] of entries) {
      const filename = encoder.encode(name), bytes = encoder.encode(content), checksum = crc32(bytes);
      const head = new Uint8Array(30 + filename.length), local = new DataView(head.buffer);
      local.setUint32(0, 0x04034b50, true);
      local.setUint16(4, 20, true); local.setUint16(6, 0x800, true);
      local.setUint16(12, 33, true); // 1980-01-01; deterministic archive timestamp.
      local.setUint32(14, checksum, true); local.setUint32(18, bytes.length, true); local.setUint32(22, bytes.length, true);
      local.setUint16(26, filename.length, true); head.set(filename, 30);
      files.push(head, bytes);
      const record = new Uint8Array(46 + filename.length), view = new DataView(record.buffer);
      view.setUint32(0, 0x02014b50, true); view.setUint16(4, 20, true); view.setUint16(6, 20, true);
      view.setUint16(8, 0x800, true); view.setUint16(14, 33, true);
      view.setUint32(16, checksum, true); view.setUint32(20, bytes.length, true); view.setUint32(24, bytes.length, true);
      view.setUint16(28, filename.length, true); view.setUint32(42, offset, true); record.set(filename, 46);
      central.push(record); offset += head.length + bytes.length;
    }
    const centralSize = central.reduce((sum, bytes) => sum + bytes.length, 0), end = new Uint8Array(22), view = new DataView(end.buffer);
    view.setUint32(0, 0x06054b50, true); view.setUint16(8, entries.length, true); view.setUint16(10, entries.length, true);
    view.setUint32(12, centralSize, true); view.setUint32(16, offset, true);
    return new Blob([...files, ...central, end], { type: MIME });
  }
  const styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<styleSheet xmlns="' + NS + '">' +
    '<numFmts count="2"><numFmt numFmtId="164" formatCode="0.00"/><numFmt numFmtId="165" formatCode="0.00&quot;%&quot;"/></numFmts>' +
    '<fonts count="2"><font><sz val="11"/><color rgb="FF1A1C1D"/><name val="Microsoft YaHei"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Microsoft YaHei"/></font></fonts>' +
    '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF007BC0"/><bgColor indexed="64"/></patternFill></fill></fills>' +
    '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="5">' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center"/></xf>' +
    '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf>' +
    '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
    '<xf numFmtId="1" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
    '<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
    '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  function xlsx(records = [], config = {}, stats = {}) {
    const header = values => values.map(value => text(value, 1));
    const included = records.filter(r => !r.excluded && finite(r.ct) && r.ct > 0);
    const excludedCount = records.filter(r => r.excluded).length;
    const summary = [
      header(['CT Measurement Studio', '测量报告']),
      [text('项目 / 设备'), text(config.project)], [text('工序'), text(config.operation)],
      [text('测量人员'), text(config.operator)], [text('测量模式'), text(modes[config.mode] || config.mode)],
      [text('数据来源'), text(source(config))],
      [text('总记录数'), number(records.length, 3)], [text('有效样本数'), number(included.length, 3)],
      [text('剔除记录数'), number(excludedCount, 3)],
      [text('目标 CT / s'), number(config.target)],
      [text('参考 CT / s（手动设定）'), number(config.baseline)],
      [text('平均 CT / s'), number(stats.mean)], [text('最短 CT / s'), number(stats.min)],
      [text('最长 CT / s'), number(stats.max)], [text('中位数 / s'), number(stats.median)],
      [text('样本标准差 / s（n − 1）'), number(stats.sd)],
      [text('变异系数 / %'), number(stats.cv, 4)],
      [text('目标达成率 / %'), number(stats.passRate, 4)],
      [text('理论小时产能 / pcs·h⁻¹'), number(stats.capacity)],
      [text('相对参考 CT 降幅 / %'), number(stats.improvement, 4)],
      [text('统计范围'), text('有效且未剔除的完整循环；原始记录及剔除状态见测量记录。')],
      [text('参考值说明'), text('参考 CT 为用户设定的对照值，不代表另一组历史实测数据。')],
      [text('产能口径'), text('理论小时产能 = 3600 ÷ 平均 CT，按每循环 1 件；不含停机、换型、报废或 OEE。')],
      [text('达成率口径'), text('CT ≤ 目标 CT 的有效样本数 ÷ 有效样本数。')],
      [text('数据保存提示'), text('本文件为导出快照；继续编辑网页后，请重新导出。')]
    ];
    const raw = [header(['序号', '记录时间（ISO 8601）', '项目 / 设备', '工序', '测量模式', 'CT / s', '统计状态', '备注', '测量人员', '数据来源'])];
    const steps = [header(['循环序号', '步骤序号', '步骤名称', '步骤时间 / s', '循环 CT / s', '统计状态', '记录时间（ISO 8601）'])];
    records.forEach((r, i) => {
      raw.push([number(seq(r, i), 3), text(r.at), text(config.project), text(config.operation), text(modes[config.mode] || config.mode), number(r.ct), text(status(r)), text(r.note), text(config.operator), text(source(config))]);
      (Array.isArray(r.steps) ? r.steps : []).forEach((step, j) => steps.push([number(seq(r, i), 3), number(j + 1, 3), text(step.name), number(step.seconds), number(r.ct), text(status(r)), text(r.at)]));
    });
    const contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + [1, 2, 3].map(i => '<Override PartName="/xl/worksheets/sheet' + i + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('') + '</Types>';
    const relationships = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>';
    const workbook = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="' + NS + '" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets>' + ['汇总', '测量记录', '步骤明细'].map((name, i) => '<sheet name="' + name + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets></workbook>';
    const workbookRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + [1, 2, 3].map(i => '<Relationship Id="rId' + i + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + i + '.xml"/>').join('') + '<Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>';
    return zip([
      ['[Content_Types].xml', contentTypes], ['_rels/.rels', relationships],
      ['xl/workbook.xml', workbook], ['xl/_rels/workbook.xml.rels', workbookRels], ['xl/styles.xml', styles],
      ['xl/worksheets/sheet1.xml', sheet(summary, [34, 96])],
      ['xl/worksheets/sheet2.xml', sheet(raw, [10, 29, 22, 18, 17, 14, 15, 48, 18, 29], { freeze: true, filter: true })],
      ['xl/worksheets/sheet3.xml', sheet(steps, [12, 12, 26, 18, 18, 15, 29], { freeze: true, filter: true })]
    ]);
  }
  function csvField(value) {
    if (finite(value)) return String(value);
    let s = String(value == null ? '' : value).replace(/\u0000/g, '');
    // Spreadsheet programs can interpret leading whitespace + =,+,-,@ as formulas.
    if (/^[\s\uFEFF]*[=+\-@]/.test(s) || /^[\t\r\n]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }
  function csv(records = [], config = {}) {
    const rows = [['序号', '记录时间（ISO 8601）', '项目 / 设备', '工序', '测量模式', 'CT / s', '统计状态', '备注', '测量人员', '数据来源', '步骤明细（秒）']];
    records.forEach((r, i) => rows.push([seq(r, i), r.at, config.project, config.operation, modes[config.mode] || config.mode, finite(r.ct) ? r.ct : '', status(r), r.note, config.operator, source(config), (Array.isArray(r.steps) ? r.steps : []).map(s => s.name + ': ' + (finite(s.seconds) ? s.seconds : '')).join(' | ')]));
    return new Blob(['\uFEFF' + rows.map(row => row.map(csvField).join(',')).join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
  }
  root.CTExport = Object.freeze({ xlsx, csv });
})(typeof window === 'object' ? window : globalThis);
