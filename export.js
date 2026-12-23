// Arma los libros de Excel (presupuesto, explosión, tarjeta de concepto). b = base efectiva del proyecto.
(function(){
const GR=[['MAT','Materiales'],['MO','Mano de obra'],['TRA','Trabajos (destajos)'],['HER','Herramienta'],['CAR','Cargos %'],['EQ','Equipo'],['FLE','Fletes'],['AUX','Auxiliares'],['SUB','Subcontratos'],['CON','Conceptos']];
const H=a=>({cells:a.map(v=>({v,s:4}))});
const org=()=>{const c=window.FIMA_CFG||{};return [{cells:[{v:c.nombre||'',s:7}]},{cells:[[c.rfc?'RFC '+c.rfc:'',c.direccion||''].filter(Boolean).join(' · ')]}];};
const enc=(E,p,b,t)=>[...org(),{cells:[{v:t,s:1}]},{cells:['Proyecto',{v:p.nombre,s:1}]},{cells:['Base de datos',b.nombre||'']},{cells:['Versión',String(p.version??'')+(p.estatus?' · '+p.estatus:'')]},{cells:[]}];
function presupuesto(E,b,p,o){const isO=(o&&o.isO)||(()=>true);const COL=window.FIMA_XCOLOR?E.colores(p.arbol):null;const c=E.calcular(b,p),rows=enc(E,p,b,'Presupuesto');
  rows.push(H(['Nivel','Clave','Descripción','UdM','Cantidad','PU','Importe']));
  const rec=(n,d)=>{const i=rows.length,R=i+1;
    if(n.tipo==='concepto'){const cc=E.con(b,n.clave);const cf=COL&&COL.get(n.id);rows.push({lvl:d,cells:[cf?{v:'',fill:E.mix(cf.hex,.55)}:'',n.clave,cc?.desc||'¿clave inexistente?',cc?.udm||'',{v:+n.cantidad||0,s:5},{v:n._pu,s:2},{f:`ROUND(ROUND(E${R},2)*F${R},2)`,v:n._imp,s:2}]});return R;}
    const fl=COL&&COL.get(n.id)?E.tinte(COL.get(n.id)):undefined;const row={lvl:d,cells:[{v:d+1,s:8,fill:fl},{v:n.pc||'',s:8,fill:fl},{v:n.nombre,s:8,fill:fl},{s:8,fill:fl},{s:8,fill:fl},{s:8,fill:fl},null]};rows.push(row);
    if(!isO(n)){row.cells[6]={v:n._imp,s:9,fill:fl};return R;}const ch=(n.hijos||[]).map(h=>rec(h,d+1));row.cells[6]={f:ch.length?ch.map(k=>'G'+k).join('+'):'0',v:n._imp,s:9,fill:fl};return R;};
  const top=p.arbol.map(n=>rec(n,0));rows.push({cells:[]});
  const T=rows.length+1;rows.push({cells:['','','Total sin IVA','','','',{f:top.length?top.map(k=>'G'+k).join('+'):'0',v:c.total,s:3}]});
  rows.push({cells:['','','IVA','','',{v:p.pie.iva/100,s:6},{f:`ROUND(G${T}*F${T+1},2)`,v:c.iva,s:2}]});
  rows.push({cells:['','','Total con IVA','','','',{f:`G${T}+G${T+1}`,v:c.conIva,s:3}]});
  return {name:'Presupuesto',cols:[7,16,60,9,13,14,16],freeze:8,rows};}
function presupuestoCD(E,b,p,o){const isO=(o&&o.isO)||(()=>true);const COL=window.FIMA_XCOLOR?E.colores(p.arbol):null;const c=E.calcular(b,p),a=c.alFinal,pi=p.pie,rows=enc(E,p,b,'Presupuesto · costo directo + factor al final');
  rows.push(H(['Nivel','Clave','Descripción','UdM','Cantidad','PU (CD)','Importe (CD)']));
  const rec=(n,d)=>{const R=rows.length+1;
    if(n.tipo==='concepto'){const cc=E.con(b,n.clave);const cf=COL&&COL.get(n.id);rows.push({lvl:d,cells:[cf?{v:'',fill:E.mix(cf.hex,.55)}:'',n.clave,cc?.desc||'¿clave inexistente?',cc?.udm||'',{v:+n.cantidad||0,s:5},{v:n._cd,s:2},{f:`ROUND(E${R}*F${R},2)`,v:n._cdImp,s:2}]});return R;}
    const fl=COL&&COL.get(n.id)?E.tinte(COL.get(n.id)):undefined;const row={lvl:d,cells:[{v:d+1,s:8,fill:fl},{v:n.pc||'',s:8,fill:fl},{v:n.nombre,s:8,fill:fl},{s:8,fill:fl},{s:8,fill:fl},{s:8,fill:fl},null]};rows.push(row);
    if(!isO(n)){row.cells[6]={v:n._cdImp,s:9,fill:fl};return R;}const ch=(n.hijos||[]).map(h=>rec(h,d+1));row.cells[6]={f:ch.length?ch.map(k=>'G'+k).join('+'):'0',v:n._cdImp,s:9,fill:fl};return R;};
  const top=p.arbol.map(n=>rec(n,0));rows.push({cells:[]});
  const L=(t,pct,f,v,s)=>{const R=rows.length+1;rows.push({cells:['','',t,'','',pct===null?'':{v:pct/100,s:6},{f:f(R),v,s:s||2}]});return R;};
  const C=L('Costo directo',null,()=>top.length?top.map(k=>'G'+k).join('+'):'0',a.cd,3);
  const io=L('Indirectos de oficina',pi.io,R=>`ROUND(G${C}*F${R},2)`,a.io),ic=L('Indirectos de campo',pi.ic,R=>`ROUND(G${C}*F${R},2)`,a.ic);
  const S=L('Subtotal',null,()=>`G${C}+G${io}+G${ic}`,a.sub,3);
  const fi=L('Financiamiento',pi.fin,R=>`ROUND(G${S}*F${R},2)`,a.fin),ut=L('Utilidad',pi.util,R=>`ROUND(G${S}*F${R},2)`,a.util),ad=L('Cargos adicionales',pi.adic,R=>`ROUND(G${S}*F${R},2)`,a.adic);
  const T=L('Total sin IVA',null,()=>`G${S}+G${fi}+G${ut}+G${ad}`,a.total,3);
  const I=L('IVA',pi.iva,R=>`ROUND(G${T}*F${R},2)`,a.iva);L('Total con IVA',null,()=>`G${T}+G${I}`,a.conIva,3);
  rows.push({cells:[]});const FR=rows.length+1;rows.push({cells:['','','Factor de sobrecosto (Total sin IVA / Costo directo)','','','',{f:`ROUND(G${T}/G${C},4)`,v:a.cd?E.r(a.total/a.cd*1e4)/1e4:0,s:5}]});
  rows.push({cells:['','',`Con sobrecosto integrado en cada PU el total sin IVA es ${c.total.toFixed(2)}; la diferencia (${a.dif.toFixed(2)}) es redondeo de PU por concepto.`]});
  return {name:'Presupuesto CD',cols:[7,16,60,9,13,14,16],freeze:8,rows};}
function explosion(E,b,p){const x=E.explosion(b,p),rows=enc(E,p,b,'Explosión de insumos');
  rows.push(H(['Clave','Insumo','UdM','Cantidad','Precio','Importe','Categoría']));const ini=rows.length+1;
  const fil=x.filas.filter(f=>!f.pct).sort((a,z)=>z.importe-a.importe);
  fil.forEach(f=>{const R=rows.length+1,pr=f.ins?+f.ins.precio:(f.cantidad?f.importe/f.cantidad:0);
    rows.push({cells:[f.clave,f.ins?.desc||f.clave,f.ins?.udm||'',{v:f.cantidad,s:5},{v:pr,s:2},{f:`ROUND(D${R}*E${R},2)`,v:E.r(f.cantidad*pr),s:2},[f.ins?.cat,f.ins?.sub].filter(Boolean).join(' › ')]});});
  const fin=rows.length;rows.push({cells:['','Insumos','','','',{f:`SUM(F${ini}:F${fin})`,s:3}]});const RI=rows.length;
  const car=x.filas.filter(f=>f.pct);const c0=rows.length+1;
  car.forEach(f=>rows.push({cells:[f.clave,(f.ins?.desc||f.clave)+' (cargo %)','%','','',{v:f.importe,s:2}]}));
  rows.push({cells:['','Cargos % sobre trabajos','','','',{f:car.length?`SUM(F${c0}:F${rows.length})`:'0',v:x.cargos,s:3}]});const RC=rows.length;
  rows.push({cells:['','Costo directo','','','',{f:`F${RI}+F${RC}`,s:3}]});
  return {name:'Explosión',cols:[16,55,9,15,13,16,32],freeze:8,rows};}
function concepto(E,b,p,clave){const c=E.con(b,clave);if(!c)return null;const rows=enc(E,p,b,'Tarjeta del concepto');
  rows.push({cells:['Concepto',{v:c.clave,s:1}]},{cells:['Descripción',c.desc]},{cells:['UdM',c.udm]},{cells:[]});
  rows.push(H(['Clave','Descripción','UdM','Cant./rend.','Precio','Importe']));
  const L=E.lineas(b,c.lineas),lin=[],trab=[],pend=[];
  const add=l=>{const R=rows.length+1;const cell={cells:[l.clave,l.ins?.desc||'¿clave inexistente?',l.pct?'%':(l.ins?.udm||''),{v:l.cantidad,s:5},{v:l.costo,s:2},{f:`ROUND(D${R}*E${R},2)`,v:l.importe,s:2}]};rows.push(cell);lin.push(R);
    if(l.pct)pend.push(cell);else if(E.esTrab(l))trab.push(R);};
  GR.forEach(([t,n])=>{const g=L.filter(l=>l.tipo===t);if(!g.length)return;rows.push({cells:[{v:n,s:8},{s:8},{s:8},{s:8},{s:8},{v:E.r(g.reduce((s,l)=>s+l.importe,0)),s:9}]});const gr=rows[rows.length-1],a=rows.length+1;g.forEach(add);gr.cells[5].f=`SUM(F${a}:F${rows.length})`;});
  L.filter(l=>!GR.some(([t])=>t===l.tipo)).forEach(add);
  pend.forEach(cl=>{cl.cells[4]={f:trab.length?`ROUND(${trab.map(k=>'F'+k).join('+')},2)`:'0',v:cl.cells[4].v,s:2};});
  const cd=E.r(L.reduce((s,l)=>s+l.importe,0)),pp=E.pie(cd,p.pie);
  rows.push({cells:[]});const C=rows.length+1;
  rows.push({cells:['','Costo directo','','','',{f:lin.length?lin.map(k=>'F'+k).join('+'):'0',v:cd,s:3}]});
  rows.push({cells:[]},H(['','Pie de precio','','','Tasa','Importe']));
  const P=k=>rows.length+1;
  const r1=P();rows.push({cells:['','Indirectos oficina','','',{v:p.pie.io/100,s:6},{f:`ROUND(F${C}*E${r1},2)`,v:pp.io,s:2}]});
  const r2=P();rows.push({cells:['','Indirectos campo','','',{v:p.pie.ic/100,s:6},{f:`ROUND(F${C}*E${r2},2)`,v:pp.ic,s:2}]});
  const rs=P();rows.push({cells:['','Subtotal','','','',{f:`F${C}+F${r1}+F${r2}`,v:pp.sub,s:3}]});
  const r3=P();rows.push({cells:['','Financiamiento','','',{v:p.pie.fin/100,s:6},{f:`ROUND(F${rs}*E${r3},2)`,v:pp.fin,s:2}]});
  const r4=P();rows.push({cells:['','Utilidad','','',{v:p.pie.util/100,s:6},{f:`ROUND(F${rs}*E${r4},2)`,v:pp.util,s:2}]});
  const r5=P();rows.push({cells:['','Cargos adicionales','','',{v:p.pie.adic/100,s:6},{f:`ROUND(F${rs}*E${r5},2)`,v:pp.adic,s:2}]});
  const ru=P();rows.push({cells:['','Precio unitario (PU)','','','',{f:`F${rs}+F${r3}+F${r4}+F${r5}`,v:pp.pu,s:3}]});
  let cant=0;E.walk(p.arbol,n=>{if(n.tipo==='concepto'&&n.clave===clave)cant+=+n.cantidad||0;});
  if(cant){rows.push({cells:[]});const rq=rows.length+1;rows.push({cells:['','En este presupuesto',c.udm,{v:cant,s:5},{f:`F${ru}`,v:pp.pu,s:2},{f:`ROUND(D${rq}*E${rq},2)`,v:E.r(cant*pp.pu),s:3}]});}
  return {name:clave,cols:[16,55,9,14,14,16],rows};}
const XP={presupuesto,presupuestoCD,explosion,concepto};
if(typeof module!=='undefined')module.exports=XP;else window.FX=XP;
})();
