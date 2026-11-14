/* JobMatch ATS — exportação (TXT, DOCX, PDF via impressão, copiar). Sem bibliotecas externas.
 * O .docx é montado à mão: OOXML mínimo compactado num ZIP sem compressão (método "store"). */
(function () {
  'use strict';

  /* ---------- download ---------- */
  function download(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function slug(s) {
    return (window.JobMatch.norm(s || 'curriculo').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'curriculo').slice(0, 40);
  }

  /* ---------- TXT ---------- */
  function exportTxt(text, name) {
    // BOM + CRLF: abre certo no Bloco de Notas do Windows
    var blob = new Blob(['﻿' + text.replace(/\r?\n/g, '\r\n')], { type: 'text/plain;charset=utf-8' });
    download(blob, 'curriculo-ats-' + slug(name) + '.txt');
  }

  /* ---------- copiar ---------- */
  function copyText(text) {
    // a Clipboard API pode ser negada (permissão, iframe, aba sem foco): cai para o método antigo
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return legacyCopy(text);
  }
  function legacyCopy(text) {
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy') ? resolve() : reject(new Error('copy')); } catch (e) { reject(e); }
      ta.remove();
    });
  }

  /* ---------- ZIP (store) ---------- */
  var CRC_TABLE = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(bytes) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function zip(files) { // files: [{name, data: string}]
    var enc = new TextEncoder();
    var parts = [], central = [], offset = 0;
    var DOS_TIME = 0, DOS_DATE = (46 << 9) | (1 << 5) | 1; // 01/01/2026
    files.forEach(function (f) {
      var name = enc.encode(f.name), data = enc.encode(f.data), crc = crc32(data);
      var h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true);
      h.setUint16(8, 0, true); h.setUint16(10, DOS_TIME, true); h.setUint16(12, DOS_DATE, true);
      h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true);
      h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      parts.push(new Uint8Array(h.buffer), name, data);
      var c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
      c.setUint16(10, 0, true); c.setUint16(12, DOS_TIME, true); c.setUint16(14, DOS_DATE, true);
      c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
      c.setUint16(28, name.length, true); c.setUint16(30, 0, true); c.setUint16(32, 0, true);
      c.setUint16(34, 0, true); c.setUint16(36, 0, true); c.setUint32(38, 0, true); c.setUint32(42, offset, true);
      central.push(new Uint8Array(c.buffer), name);
      offset += 30 + name.length + data.length;
    });
    var cdSize = central.reduce(function (s, p) { return s + p.length; }, 0);
    var e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
    e.setUint32(12, cdSize, true); e.setUint32(16, offset, true);
    return new Blob(parts.concat(central, [new Uint8Array(e.buffer)]), {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    });
  }

  /* ---------- DOCX ---------- */
  function xmlEsc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  }
  function para(text, o) {
    o = o || {};
    var pPr = '<w:pPr>' + (o.spaceBefore != null || o.spaceAfter != null
      ? '<w:spacing w:before="' + (o.spaceBefore || 0) + '" w:after="' + (o.spaceAfter != null ? o.spaceAfter : 80) + '"/>' : '') +
      (o.indent ? '<w:ind w:left="360" w:hanging="216"/>' : '') +
      (o.border ? '<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="999999"/></w:pBdr>' : '') +
      (o.center ? '<w:jc w:val="center"/>' : '') + '</w:pPr>';
    var rPr = '<w:rPr>' + (o.bold ? '<w:b/>' : '') + (o.size ? '<w:sz w:val="' + o.size + '"/>' : '') + '</w:rPr>';
    return '<w:p>' + pPr + '<w:r>' + rPr + '<w:t xml:space="preserve">' + xmlEsc(text) + '</w:t></w:r></w:p>';
  }
  function blocksToDocxBody(blocks) {
    return blocks.map(function (b) {
      switch (b.type) {
        case 'name': return para(b.text, { bold: true, size: 32, spaceAfter: 40 });
        case 'headline': return para(b.text, { size: 24, spaceAfter: 40 });
        case 'contact': return para(b.text, { size: 20, spaceAfter: 120 });
        case 'h': return para(b.text, { bold: true, size: 24, spaceBefore: 240, spaceAfter: 80, border: true });
        case 'role': return para(b.text, { bold: true, spaceBefore: 120, spaceAfter: 40 });
        case 'li': return para('- ' + b.text, { indent: true, spaceAfter: 40 });
        default: return para(b.text, { spaceAfter: 80 });
      }
    }).join('');
  }
  function buildDocx(blocks) {
    var W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
    var files = [
      { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
        '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
        '</Types>' },
      { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
        '</Relationships>' },
      { name: 'word/_rels/document.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
        '</Relationships>' },
      { name: 'word/styles.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<w:styles ' + W + '><w:docDefaults><w:rPrDefault><w:rPr>' +
        '<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:lang w:val="pt-BR"/>' +
        '</w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="80" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault>' +
        '</w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>' },
      { name: 'word/document.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<w:document ' + W + '><w:body>' + blocksToDocxBody(blocks) +
        '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="709" w:footer="709" w:gutter="0"/></w:sectPr>' +
        '</w:body></w:document>' }
    ];
    return zip(files);
  }
  function exportDocx(blocks, name) { download(buildDocx(blocks), 'curriculo-ats-' + slug(name) + '.docx'); }

  /* ---------- PDF (impressão do navegador com CSS de print) ---------- */
  function exportPdf(name) {
    var old = document.title;
    document.title = 'curriculo-ats-' + slug(name); // vira o nome sugerido do PDF
    window.print();
    setTimeout(function () { document.title = old; }, 500);
  }

  window.JobMatchExport = { exportTxt: exportTxt, exportDocx: exportDocx, exportPdf: exportPdf, copyText: copyText, buildDocx: buildDocx, slug: slug };
})();
