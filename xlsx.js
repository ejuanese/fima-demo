// Mini escritor .xlsx (sin dependencias): hojas con valores, fórmulas (con valor en caché), estilos y niveles de esquema.
(function(){
const enc=s=>new TextEncoder().encode(s);
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
const crc32=b=>{let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=CRC[(c^b[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0;};
function zip(files){const parts=[],cen=[];let off=0;
  for(const [name,data] of files){const nb=enc(name),crc=crc32(data),h=new DataView(new ArrayBuffer(30));
    h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(8,0,true);h.setUint32(14,crc,true);h.setUint32(18,data.length,true);h.setUint32(22,data.length,true);h.setUint16(26,nb.length,true);
    parts.push(new Uint8Array(h.buffer),nb,data);
    const c=new DataView(new ArrayBuffer(46));c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint32(16,crc,true);c.setUint32(20,data.length,true);c.setUint32(24,data.length,true);c.setUint16(28,nb.length,true);c.setUint32(42,off,true);
    cen.push(new Uint8Array(c.buffer),nb);off+=30+nb.length+data.length;}
  const cs=cen.reduce((s,x)=>s+x.length,0),e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,cs,true);e.setUint32(16,off,true);
  const all=[...parts,...cen,new Uint8Array(e.buffer)],out=new Uint8Array(all.reduce((s,x)=>s+x.length,0));let p=0;for(const x of all){out.set(x,p);p+=x.length;}return out;}
const x=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'');
const col=n=>{let s='';n++;while(n){const m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=(n-m-1)/26;}return s;};
// estilos: 0 normal,1 negrita,2 dinero,3 dinero negrita,4 encabezado,5 cantidad,6 %,7 título,8 grupo (negrita, fondo)  9 dinero grupo
const STYF=(FILLS,XTRA)=>`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="3"><numFmt numFmtId="164" formatCode="#,##0.00"/><numFmt numFmtId="165" formatCode="#,##0.0000"/><numFmt numFmtId="166" formatCode="0.00%"/></numFmts>
<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="14"/><name val="Calibri"/></font></fonts>
<fills count="${4+FILLS.length}"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE8E6E1"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF5F4F0"/></patternFill></fill>${FILLS.map(h=>`<fill><patternFill patternType="solid"><fgColor rgb="FF${h}"/></patternFill></fill>`).join('')}</fills>
<borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs>
<cellXfs count="${10+XTRA.length}"><xf/><xf fontId="1" applyFont="1"/><xf numFmtId="164" applyNumberFormat="1"/><xf numFmtId="164" fontId="1" applyNumberFormat="1" applyFont="1"/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="165" applyNumberFormat="1"/><xf numFmtId="166" applyNumberFormat="1"/><xf fontId="2" applyFont="1"/><xf fontId="1" fillId="3" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="1" fillId="3" applyNumberFormat="1" applyFont="1" applyFill="1"/>${XTRA.join('')}</cellXfs></styleSheet>`;
// sheet: {name, cols:[ancho], rows:[{cells:[...], lvl, hidden}] } celda: null | valor | {v,f,s}
function sheetXml(sh,img){let r='';sh.rows.forEach((row,i)=>{const cells=row.cells||row;let c='';
  cells.forEach((cl,j)=>{if(cl==null||cl==='')return;const o=typeof cl==='object'?cl:{v:cl};const ref=col(j)+(i+1),s=o.s?` s="${o.s}"`:'';
    if(o.f!=null)c+=`<c r="${ref}"${s}${typeof o.v==='string'?' t="str"':''}><f>${x(o.f)}</f>${o.v!=null?`<v>${x(o.v)}</v>`:''}</c>`;
    else if(typeof o.v==='number')c+=`<c r="${ref}"${s}><v>${o.v}</v></c>`;
    else if(o.v!=null)c+=`<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${x(o.v)}</t></is></c>`;
    else if(s)c+=`<c r="${ref}"${s}/>`;});
  r+=`<row r="${i+1}"${row.lvl?` outlineLevel="${Math.min(7,row.lvl)}"`:''}${row.hidden?' hidden="1"':''}${row.collapsed?' collapsed="1"':''}>${c}</row>`;});
  const cols=sh.cols?`<cols>${sh.cols.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('')}</cols>`:'';
  const fr=sh.freeze?`<sheetViews><sheetView workbookViewId="0"><pane ySplit="${sh.freeze}" topLeftCell="A${sh.freeze+1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`:'';
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr><outlinePr summaryBelow="0"/></sheetPr>${fr}${cols}<sheetData>${r}</sheetData>${img?'<drawing r:id="rIdD"/>':''}</worksheet>`;}
// img opcional: {data:Uint8Array, ext:'png'|'jpeg', cx, cy (px), col} se pone arriba a la derecha de cada hoja
function drawingXml(img){const E=9525;return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><xdr:oneCellAnchor><xdr:from><xdr:col>${img.col||6}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="${Math.round(img.cx*E)}" cy="${Math.round(img.cy*E)}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="Logo"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rIdI"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${Math.round(img.cx*E)}" cy="${Math.round(img.cy*E)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>`;}
const REL='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">';
// celdas con {fill:'RRGGBB'} (colores de partida): un xf extra por combinación estilo+color
const BASEXF=['<xf/>','<xf fontId="1" applyFont="1"/>','<xf numFmtId="164" applyNumberFormat="1"/>','<xf numFmtId="164" fontId="1" applyNumberFormat="1" applyFont="1"/>','<xf fontId="1" applyFont="1"/>','<xf numFmtId="165" applyNumberFormat="1"/>','<xf numFmtId="166" applyNumberFormat="1"/>','<xf fontId="2" applyFont="1"/>','<xf fontId="1" applyFont="1"/>','<xf numFmtId="164" fontId="1" applyNumberFormat="1" applyFont="1"/>'];
function estilos(sheets){const fills=[],xtra=[],key=new Map();
  sheets.forEach(sh=>sh.rows.forEach(row=>(row.cells||row).forEach(cl=>{if(!cl||typeof cl!=='object'||!cl.fill)return;const h=String(cl.fill).replace('#','').toUpperCase(),k=(cl.s||0)+'|'+h;
    if(!key.has(k)){let fi=fills.indexOf(h);if(fi<0){fills.push(h);fi=fills.length-1;}key.set(k,10+xtra.length);xtra.push(BASEXF[cl.s||0].replace('<xf','<xf fillId="'+(4+fi)+'" applyFill="1"'));}
    cl.s=key.get(k);delete cl.fill;})));
  return STYF(fills,xtra);}
function build(sheets,img){const f=[];
  f.push(['[Content_Types].xml',enc(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${img?`<Default Extension="${img.ext}" ContentType="image/${img.ext}"/>`+sheets.map((_,i)=>`<Override PartName="/xl/drawings/drawing${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`).join(''):''}<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`)]);
  f.push(['_rels/.rels',enc(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`)]);
  f.push(['xl/workbook.xml',enc(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s,i)=>`<sheet name="${x(s.name.replace(/[\\\/?*\[\]:]/g,' ').slice(0,31))}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`)]);
  f.push(['xl/_rels/workbook.xml.rels',enc(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_,i)=>`<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`)]);
  f.push(['xl/styles.xml',enc(estilos(sheets))]);
  sheets.forEach((s,i)=>{f.push([`xl/worksheets/sheet${i+1}.xml`,enc(sheetXml(s,img))]);
    if(img){f.push([`xl/worksheets/_rels/sheet${i+1}.xml.rels`,enc(REL+`<Relationship Id="rIdD" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing${i+1}.xml"/></Relationships>`)]);
      f.push([`xl/drawings/drawing${i+1}.xml`,enc(drawingXml(img))]);f.push([`xl/drawings/_rels/drawing${i+1}.xml.rels`,enc(REL+`<Relationship Id="rIdI" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/logo.${img.ext}"/></Relationships>`)]);}});
  if(img)f.push([`xl/media/logo.${img.ext}`,img.data]);
  return zip(f);}
const X={build,col};
if(typeof module!=='undefined')module.exports=X;else window.XLSX_MINI=X;
})();
