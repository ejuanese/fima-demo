// ---------- Mano de obra: catálogo de categorías y Factor de Salario Real ----------
// Doc `mo:org` {id:'org', categorias:[{id,clave,nombre,salario}], fsr:{params}, historial:[]}.
// Proyecto: obra.cfg.fsr {param: valor propio}. Insumo vinculado: i.mo={cuad:[{cat,cant}],rend} → precio = Σ cant × salario real / rend.
let MO=null,MO_DRAFT=null;
const MOSEED=()=>({id:'org',fsr:{...E.FSR0,cv:E.FSR0.cv.map(x=>[...x])},historial:[],categorias:[
  ['PEON','Peón',420],['AYUD','Ayudante general',460],['OFALB','Oficial albañil',650],['FIERR','Fierrero',620],['CARP','Carpintero de obra negra',620],
  ['ELEC','Electricista',680],['PLOM','Plomero',650],['CABO','Cabo de oficios',800]].map(([clave,nombre,salario])=>({id:'c-'+clave.toLowerCase(),clave,nombre,salario}))});
const fsrOrg=()=>({...E.FSR0,...((MO&&MO.fsr)||{})});
const fsrDe=o=>({...fsrOrg(),...((o&&o.cfg&&o.cfg.fsr)||{})});
const moCat=id=>(MO&&MO.categorias||[]).find(c=>c.id===id);
const FSRK=[['Días pagados al año',[['anio','Días del año','días'],['agui','Aguinaldo (LFT art. 87, mínimo 15)','días'],['vac','Vacaciones (LFT art. 76, 12 el primer año)','días'],['prima','Prima vacacional (mínimo 25%)','%']]],
  ['Días no laborados',[['dom','Domingos','días'],['fest','Festivos LFT art. 74','días'],['clima','Por mal tiempo / lluvia','días'],['cost','Por costumbre (3 de mayo, 12 dic…)','días'],['enf','Enfermedad','días'],['otros','Otros (permisos)','días']]],
  ['IMSS',[['uma','UMA 2026 (diaria)','$'],['cot','Días cotizados al año','días'],['ef','Enf. y mat. cuota fija (sobre UMA)','%'],['exc','Enf. y mat. excedente 3 UMA','%'],['pd','Prestaciones en dinero','%'],['gmp','Gastos médicos pensionados','%'],['iv','Invalidez y vida','%'],['rt','Riesgos de trabajo (prima)','%'],['gps','Guarderías y prest. sociales','%']]],
  ['Aportaciones e impuestos',[['sar','Retiro (SAR)','%'],['inf','INFONAVIT','%'],['isn','Impuesto sobre nómina','%'],['isnEdo','Estado del ISN','txt']]]];
const FSRL=Object.fromEntries(FSRK.flatMap(g=>g[1]).map(([k,l])=>[k,l]));
function moVinculados(catId){const out=[];S.bases.forEach(b=>b.insumos.forEach(i=>{if(i.mo&&i.mo.cuad&&(!catId||i.mo.cuad.some(q=>q.cat===catId)))out.push([b,i]);}));return out;}
async function moLoad(docs){MO=docs['mo:org']||null;if(!MO){MO=MOSEED();await save('mo',MO,1);}if(!MO.historial)MO.historial=[];if(!MO.categorias)MO.categorias=[];}
const n4=v=>(+v).toFixed(4),pct=v=>(+v).toLocaleString('en-US',{maximumFractionDigits:5})+'%';
// tabla de desglose FSR de una categoría
function fsrTabla(cat,P){const x=E.fsr(cat.salario,P);let g0='';
  return `<table class="fsrt"><tr><th>Concepto</th><th>Base</th><th class="num">Tasa</th><th class="num">Importe anual</th><th class="num">Factor</th></tr>
${x.rows.map(rw=>{const gh=rw.g!==g0?`<tr class="grp"><td colspan="5">${esc(rw.g)}</td></tr>`:'';g0=rw.g;return gh+`<tr><td>${esc(rw.l)}</td><td class="muted">${esc(rw.base)}</td><td class="num">${rw.pct===null?'':pct(rw.pct)}</td><td class="num">${M(rw.anual)}</td><td class="num">${n4(rw.f)}</td></tr>`;}).join('')}
<tr class="tot"><td colspan="3">Total anual / (SD × Tl) = ${M(x.anual)} / (${M(x.sd)} × ${x.tl})</td><td class="num">${M(x.anual)}</td><td class="num"><b>${n4(x.fsr)}</b></td></tr>
<tr class="tot"><td colspan="4">Salario real = ${M(x.sd)} × ${n4(x.fsr)}</td><td class="num"><b>${M(x.sr)}</b></td></tr></table>
<p class="muted" style="font-size:12px">Tp ${x.tp.toFixed(2)} días pagados · Tl ${x.tl} días laborados · factor de integración ${x.fi.toFixed(4)} · SBC ${M(x.sbc)} (${(x.sbc/x.uma).toFixed(2)} UMA${x.sbc>=25*x.uma-0.005?', tope 25 UMA':''}) · cesantía y vejez ${pct(x.cvp)}</p>`;}
// impacto de pasar de MO actual a `nuevo` (org) — o de cambiar la cfg.fsr de una obra
function moImpacto(apply){const pre=S.proyectos.map(p=>[p,calcP(base(p.baseId),p).total]);
  const preI=new Map();S.bases.forEach(b=>b.insumos.forEach(i=>{if(i.mo)preI.set(i,E.costoMO(MO,i.mo,fsrOrg()));}));
  const preC=new Map();const undo=apply();
  const ins=[];S.bases.forEach(b=>b.insumos.forEach(i=>{if(i.mo){const a=preI.get(i),d=E.costoMO(MO,i.mo,fsrOrg());if(a!==d)ins.push({b,i,antes:a,despues:d});}}));
  const proys=pre.map(([p,t])=>({p,antes:t,despues:calcP(base(p.baseId),p).total,ro:soloLectura(p)}));
  undo();return {ins,proys};}
function moImpHTML(im){const df=(a,c)=>{const x=E.r(c-a);return `<span class="${x>0?'pos':x<0?'neg':''}">${x>0?'+':''}${M(x)}</span>`;};
  return `<table><tr><th>Insumo / presupuesto</th><th class="num">Antes</th><th class="num">Después</th><th class="num">Dif.</th></tr>
${im.ins.map(x=>`<tr><td>${tag(x.i.clave)} <span class="muted">${esc(x.b.nombre)}</span></td><td class="num">${M(x.antes)}</td><td class="num">${M(x.despues)}</td><td class="num">${df(x.antes,x.despues)}</td></tr>`).join('')||'<tr><td colspan="4" class="muted">Ningún insumo vinculado cambia de precio.</td></tr>'}
${im.proys.map(x=>`<tr class="tot"><td>${esc(x.p.nombre)} · total${x.ro?' <span class="muted">(congelado, no cambia)</span>':''}</td><td class="num">${M(x.antes)}</td><td class="num">${M(x.ro?x.antes:x.despues)}</td><td class="num">${df(x.antes,x.ro?x.antes:x.despues)}</td></tr>`).join('')}</table>`;}
// sincroniza precio guardado de insumos vinculados con el catálogo (org) y deja rastro
function moSync(motivo){const tocadas=new Set();S.bases.forEach(b=>b.insumos.forEach(i=>{if(!i.mo)return;const v=E.costoMO(MO,i.mo,fsrOrg());if(v===null||v===i.precio)return;
  audit(b,i.clave,'Precio (mano de obra'+(motivo?': '+motivo:'')+')',M(i.precio),M(v));i.precio=v;i.fecha=hoy();i.est=false;moProv(i);tocadas.add(b);}));return tocadas;}
function moProv(i){i.proveedores=i.proveedores||[];i.proveedores.forEach(p=>p.actual=false);const n='Catálogo de mano de obra';const ex=i.proveedores.find(p=>p.nombre===n);if(ex){ex.precio=i.precio;ex.fecha=hoy();ex.actual=true;}else i.proveedores.unshift({nombre:n,precio:i.precio,fecha:hoy(),actual:true,nota:'Salario real × cuadrilla / rendimiento'});}
function moCambios(a,z){const out=[];const A=Object.fromEntries(a.categorias.map(c=>[c.id,c])),Z=Object.fromEntries(z.categorias.map(c=>[c.id,c]));
  z.categorias.forEach(c=>{const o=A[c.id];if(!o)out.push([c.nombre,'Categoría nueva','—',c.clave+' · '+M(c.salario)]);else{if(+o.salario!==+c.salario)out.push([c.nombre,'Salario base diario',M(o.salario),M(c.salario)]);if(o.nombre!==c.nombre||o.clave!==c.clave)out.push([c.nombre,'Nombre / clave',o.clave+' · '+o.nombre,c.clave+' · '+c.nombre]);}});
  a.categorias.forEach(c=>{if(!Z[c.id])out.push([c.nombre,'Categoría eliminada',c.clave+' · '+M(c.salario),'—']);});
  Object.keys({...a.fsr,...z.fsr}).forEach(k=>{const x=JSON.stringify(a.fsr[k]),y=JSON.stringify(z.fsr[k]);if(x!==y)out.push(['FSR',k==='cv'?'Cesantía y vejez (tabla)':(FSRL[k]||k),k==='cv'?'tabla':String(a.fsr[k]),k==='cv'?'tabla nueva':String(z.fsr[k])]);});return out;}
async function moAplicar(){const N=MO_DRAFT;const ch=moCambios(MO,N);if(!ch.length){MO_DRAFT=null;render();return;}
  if(N.categorias.some(c=>!c.clave||!c.nombre||!(+c.salario>0))){toast('Cada categoría necesita clave, nombre y salario');return;}
  const {tl}=E.fsrDias({...E.FSR0,...N.fsr});if(!(tl>0)){toast('Días laborados no válidos');return;}
  const im=moImpacto(()=>{const prev=MO;MO=N;return ()=>{MO=prev;};});
  dialog(`<h2 class="paco-dialog-title">Aplicar cambios de mano de obra</h2><div class="card"><table><tr><th>Qué</th><th>Cambio</th><th>Antes</th><th>Después</th></tr>${ch.map(c=>`<tr><td>${esc(c[0])}</td><td>${esc(c[1])}</td><td>${esc(c[2])}</td><td>${esc(c[3])}</td></tr>`).join('')}</table></div>
<h2 style="font-size:16px">Dónde impacta</h2><div class="card">${moImpHTML(im)}</div><p class="note">Los proyectos con FSR propio usan sus parámetros, pero sí toman los salarios nuevos.</p>`,async()=>{
    const tot0=S.proyectos.map(p=>calcP(base(p.baseId),p).total);
    ch.forEach(c=>MO_DRAFT.historial.unshift({fecha:hoy(),quien:QUIEN,item:c[0],que:c[1],antes:c[2],despues:c[3]}));
    const prev=MO;MO=MO_DRAFT;if(!await save('mo',MO)){MO=prev;return;}MO_DRAFT=null;
    for(const b of moSync())await save('base',b,1);
    S.proyectos.forEach((p,n)=>{const t=calcP(base(p.baseId),p).total;if(t!==tot0[n]&&!soloLectura(p)){logP(p,'Mano de obra','Salarios / FSR recalculado',M(tot0[n]),M(t));save('proy',p,1);}});
    toast('Mano de obra actualizada y recalculada');render();},'Aplicar');}
function moView(r,m){if(!MO){m.innerHTML='<p class="muted">Cargando…</p>';return;}const ed=puedeBase(),dis=ed?'':'disabled';const N=MO_DRAFT||structuredClone(MO);const P={...E.FSR0,...N.fsr};
  const tab=['catalogo','fsr','historial'].includes(r.tab)?r.tab:'catalogo';const ch=MO_DRAFT?moCambios(MO,MO_DRAFT):[];
  const cat=N.categorias.find(c=>c.id===r.cat)||N.categorias[0];
  let h=`<div class="crumb">Presupuestos · ${esc(ORG)}</div><h1>Mano de obra</h1>
<p class="note">Categorías de la organización con su salario base diario y Factor de Salario Real (FSR). Los insumos de mano de obra vinculados toman su costo de aquí: cambiar un salario o un parámetro recalcula todas las matrices.</p>
<div class="tabs">${[['catalogo','Catálogo ('+N.categorias.length+')'],['fsr','Factor de salario real'],['historial','Historial ('+MO.historial.length+')']].map(([k,l])=>`<button class="${k===tab?'on':''}" data-mt="${k}">${l}</button>`).join('')}</div>
${ch.length?`<div class="card pend"><b>${ch.length} cambio${ch.length>1?'s':''} sin aplicar.</b> <span class="muted">${ch.slice(0,3).map(c=>esc(c[0]+': '+c[1])).join(' · ')}${ch.length>3?' …':''}</span><span class="grow"></span><button class="paco-button ghost" id="mo-desc">Descartar</button><button class="paco-button primary" id="mo-apl">Ver impacto y aplicar</button></div>`:''}`;
  if(tab==='catalogo'){const vinc=c=>moVinculados(c.id).length;
    h+=`<div class="bar">${lupa({q:r.q},'Buscar categoría por clave o nombre')}<span class="muted" id="mo-nq"></span></div><div class="card no-lock" style="overflow-x:auto"><table class="motab"><tr><th>Clave</th><th>Categoría</th><th class="num">Salario base diario</th><th class="num">FSR</th><th class="num">Salario real</th><th class="num">Insumos vinculados</th><th></th></tr>
${N.categorias.map((c,k)=>{const x=E.fsr(c.salario,P),v=vinc(c);return `<tr><td><input class="paco-field mono" style="width:90px" data-ck="${k}" data-f="clave" value="${esc(c.clave)}" ${dis}></td><td><input class="paco-field" data-ck="${k}" data-f="nombre" value="${esc(c.nombre)}" ${dis}></td>
<td class="num"><input class="paco-field num" style="width:110px;text-align:right" type="number" step="0.01" min="0" data-ck="${k}" data-f="salario" value="${c.salario}" ${dis}></td><td class="num">${n4(x.fsr)}</td><td class="num"><b>${M(x.sr)}</b></td>
<td class="num">${v||'<span class="muted">—</span>'}</td><td style="white-space:nowrap"><button class="paco-button ghost sm" data-go="${G({v:'mo',tab:'fsr',cat:c.id})}">Desglose</button>${ed?` <button class="paco-button ghost sm" data-jor="${esc(c.id)}" title="Crea un insumo jornal vinculado en la base">+ Insumo jornal</button> <button class="paco-button ghost sm" data-cx="${k}" ${v?`disabled title="Vinculada a ${v} insumo${v>1?'s':''}"`:''}>Quitar</button>`:''}</td></tr>`;}).join('')}</table></div>
${ed?`<div class="bar"><button class="paco-button" id="mo-add">+ Categoría</button><span class="muted" style="font-size:12.5px">Salarios capturados como ejemplo para Mérida; ajústalos a tu nómina. Salario mínimo general 2026: $315.04.</span></div>`:''}
<h2>Insumos vinculados</h2><div class="card">${(()=>{const L=moVinculados();return L.length?`<table><tr><th>Insumo</th><th>Base</th><th>Cuadrilla</th><th class="num">Rendimiento</th><th class="num">Precio</th></tr>${L.map(([b,i])=>`<tr><td><a href="#" data-go="${G({v:'insumo',baseId:b.id,clave:i.clave})}">${tag(i.clave)}</a> ${esc(i.desc)}</td><td>${esc(b.nombre)}</td><td>${i.mo.cuad.map(q=>qn(q.cant)+' '+esc(moCat(q.cat)?.nombre||'¿?')).join(' + ')}</td><td class="num">${qn(i.mo.rend)} ${esc(i.udm)}/jor</td><td class="num">${M(i.precio)}</td></tr>`).join('')}</table>`:'<p class="muted" style="margin:0">Aún no hay insumos vinculados. Abre un insumo de mano de obra y usa «Costo desde mano de obra», o crea un insumo jornal desde el catálogo. Los insumos a destajo existentes conservan su precio hasta que los vincules.</p>';})()}</div>`;}
  if(tab==='fsr'){const inp=(k,l,u)=>`<tr><td>${esc(l)}</td><td class="num">${u==='txt'?`<input class="paco-field" style="width:120px" data-fp="${k}" value="${esc(P[k])}" ${dis}>`:`<input class="paco-field num" type="number" step="any" min="0" data-fp="${k}" value="${P[k]}" ${dis}> ${u}`}</td></tr>`;
    const {tp,tl}=E.fsrDias(P);
    h+=`<div class="fsrw"><div class="no-lock">${FSRK.map(([g,ks])=>`<section class="card cfgs"><h3>${g}</h3><table class="cfgt">${ks.map(([k,l,u])=>inp(k,l,u)).join('')}${g==='Días pagados al año'?`<tr class="tot"><td>Tp días pagados</td><td class="num">${tp.toFixed(2)}</td></tr>`:g==='Días no laborados'?`<tr><td class="muted">Vacaciones (de arriba)</td><td class="num muted">${P.vac} días</td></tr><tr class="tot"><td>Tl días laborados</td><td class="num">${tl}</td></tr>`:''}</table></section>`).join('')}
<section class="card cfgs"><h3>Cesantía y vejez patronal 2026</h3><p class="muted">Por rango de SBC en UMA (reforma LSS 2020, transitorio 2023–2030).</p><table class="cfgt"><tr><th class="num">Hasta (UMA)</th><th class="num">Cuota</th></tr>${P.cv.map(([a,p],i)=>`<tr><td class="num">${a===null?'4.01 en adelante':`<input class="paco-field num" type="number" step="0.01" data-cv="${i},0" value="${a}" ${dis}>`}</td><td class="num"><input class="paco-field num" type="number" step="0.001" data-cv="${i},1" value="${p}" ${dis}> %</td></tr>`).join('')}</table></section></div>
<div><section class="card cfgs"><div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><h3 style="margin:0">Desglose del FSR</h3><select class="paco-field" id="mo-cat" style="max-width:260px">${N.categorias.map(c=>`<option value="${esc(c.id)}" ${c===cat?'selected':''}>${esc(c.clave)} · ${esc(c.nombre)} · ${M(c.salario)}</option>`).join('')}</select></div>
${cat?fsrTabla(cat,P):'<p class="muted">Sin categorías.</p>'}</section>
<section class="card cfgs"><h3>Todas las categorías</h3><table class="cfgt"><tr><th>Categoría</th><th class="num">SD</th><th class="num">SBC</th><th class="num">FSR</th><th class="num">Salario real</th></tr>${N.categorias.map(c=>{const x=E.fsr(c.salario,P);return `<tr ${c===cat?'class="tot"':''}><td>${esc(c.nombre)}</td><td class="num">${M(c.salario)}</td><td class="num">${M(x.sbc)}</td><td class="num">${n4(x.fsr)}</td><td class="num">${M(x.sr)}</td></tr>`;}).join('')}</table>
<p class="muted" style="font-size:12px">El FSR varía por categoría porque la cuota fija del IMSS es sobre UMA y la de cesantía y vejez sube con el SBC. Los proyectos pueden tener parámetros propios en su Configuración.</p></section></div></div>`;}
  if(tab==='historial')h+=`<div class="card"><table><tr><th>Fecha</th><th>Quién</th><th>Qué</th><th>Cambio</th><th>Antes</th><th>Después</th></tr>${MO.historial.map(x=>`<tr><td>${fmtF(x.fecha)}</td><td>${esc(x.quien)}</td><td>${esc(x.item)}</td><td>${esc(x.que)}</td><td>${esc(x.antes)}</td><td>${esc(x.despues)}</td></tr>`).join('')||'<tr><td colspan="6" class="muted">Sin cambios todavía.</td></tr>'}</table></div><p class="note">El historial nunca se borra. El de cada insumo vinculado está en su ficha.</p>`;
  m.innerHTML=h;
  {const qi=m.querySelector('#q');if(qi){const flt=()=>{const QM=E.match(qi.value);let n=0;m.querySelectorAll('table.motab tr').forEach((tr,k)=>{if(!k)return;const ins=tr.querySelectorAll('input[data-f]');if(!ins.length)return;const ok=QM({clave:ins[0].value,desc:ins[1]?ins[1].value:''});tr.hidden=!ok;if(ok)n++;});const c=m.querySelector('#mo-nq');if(c)c.textContent=qi.value?n+' de '+N.categorias.length:'';history.replaceState({r:{...r,q:qi.value}},'');};qi.oninput=flt;flt();}}
  m.querySelectorAll('[data-mt]').forEach(x=>x.onclick=()=>go({v:'mo',tab:x.dataset.mt,cat:r.cat},true));
  const sel=m.querySelector('#mo-cat');if(sel)sel.onchange=()=>go({v:'mo',tab:'fsr',cat:sel.value},true);
  const dz=()=>{MO_DRAFT=N;render();};
  const d=m.querySelector('#mo-desc');if(d)d.onclick=()=>{MO_DRAFT=null;render();};
  const a=m.querySelector('#mo-apl');if(a)a.onclick=moAplicar;
  if(!ed)return;
  m.querySelectorAll('[data-ck]').forEach(x=>x.onchange=()=>{const c=N.categorias[+x.dataset.ck],f=x.dataset.f;if(f==='salario'){const v=E.r(+x.value);if(!(v>0)){toast('Salario no válido');x.value=c.salario;return;}c.salario=v;}else c[f]=f==='clave'?x.value.trim().toUpperCase():x.value.trim();dz();});
  m.querySelectorAll('[data-fp]').forEach(x=>x.onchange=()=>{const k=x.dataset.fp;if(k==='isnEdo'){N.fsr[k]=x.value.trim();dz();return;}const v=+x.value;if(x.value===''||!(v>=0)){toast('Valor no válido');x.value=P[k];return;}N.fsr={...P,...N.fsr,[k]:v};dz();});
  m.querySelectorAll('[data-cv]').forEach(x=>x.onchange=()=>{const[i,j]=x.dataset.cv.split(',').map(Number);const v=+x.value;if(!(v>=0)){x.value=P.cv[i][j];return;}N.fsr={...P,...N.fsr,cv:P.cv.map(z=>[...z])};N.fsr.cv[i][j]=v;dz();});
  const ad=m.querySelector('#mo-add');if(ad)ad.onclick=()=>{N.categorias.push({id:'c-'+E.uid(),clave:'CAT'+(N.categorias.length+1),nombre:'Categoría nueva',salario:+(CFG.smg||315.04)});dz();};
  m.querySelectorAll('[data-cx]').forEach(x=>x.onclick=()=>{N.categorias.splice(+x.dataset.cx,1);dz();});
  m.querySelectorAll('[data-jor]').forEach(x=>x.onclick=()=>moJornal(x.dataset.jor));}
// crea un insumo "jornal" vinculado a una categoría en la base elegida
function moJornal(catId){const c=moCat(catId);if(!c){toast('Aplica primero la categoría nueva');return;}
  dialog(`<h2 class="paco-dialog-title">Insumo jornal · ${esc(c.nombre)}</h2><div class="fld"><label>Base de datos</label><select class="paco-field" name="b">${S.bases.map(b=>`<option value="${b.id}">${esc(b.nombre)}</option>`).join('')}</select></div><div class="fld"><label>Clave</label><input class="paco-field mono" name="clave" value="2JOR-${esc(c.clave)}"></div><p class="note">Precio = salario real ${M(E.salReal(MO,c.id,fsrOrg()))} por jornal.</p>`,async fd=>{
    const b=base(fd.b),clave=(fd.clave||'').trim().toUpperCase();if(!/^2/.test(clave)){toast('La clave de mano de obra empieza con 2');return false;}if(E.ins(b,clave)||E.con(b,clave)){toast('Esa clave ya existe en '+b.nombre);return false;}
    const i={clave,desc:'Jornal '+c.nombre.toLowerCase(),udm:'jor',cat:'MO',sub:'',precio:0,fecha:hoy(),proveedores:[],mo:{cuad:[{cat:c.id,cant:1}],rend:1},creado:{quien:QUIEN,fecha:hoy(),nota:'Desde el catálogo de mano de obra'}};
    i.precio=E.costoMO(MO,i.mo,fsrOrg());moProv(i);b.insumos.push(i);await save('base',b);toast('Insumo '+clave+' creado');render();},'Crear');}
// ficha de insumo: tarjeta de vínculo con el catálogo
function moInsumoCard(b,i){if(E.tipo(i.clave)!=='MO'||(i.receta&&i.receta.length))return '';
  if(!i.mo)return `<div class="card mocard"><b>Costo desde mano de obra</b> <span class="muted">Este insumo tiene precio capturado a mano.</span>${puedeBase()?' <button class="paco-button sm" id="mo-link">Vincular al catálogo</button>':''}</div>`;
  return `<div class="card mocard"><b>Costo desde mano de obra</b> <span class="pill">Vinculado</span><table style="margin-top:6px"><tr><th>Categoría</th><th class="num">Cantidad</th><th class="num">Salario real</th><th class="num">Importe</th></tr>${i.mo.cuad.map(q=>{const s=E.salReal(MO,q.cat,fsrOrg());return `<tr><td>${esc(moCat(q.cat)?.nombre||'¿categoría borrada?')}</td><td class="num">${qn(q.cant)}</td><td class="num">${M(s)}</td><td class="num">${M(q.cant*s)}</td></tr>`;}).join('')}
<tr class="tot"><td colspan="3">÷ rendimiento ${qn(i.mo.rend)} ${esc(i.udm)} por jornada</td><td class="num">${M(E.costoMO(MO,i.mo,fsrOrg()))}</td></tr></table>${puedeBase()?'<div class="bar"><button class="paco-button sm" id="mo-link">Editar cuadrilla</button><button class="paco-button ghost sm" id="mo-unl">Desvincular</button></div>':''}</div>`;}
function moInsumoBind(b,i){const l=document.getElementById('mo-link');if(l)l.onclick=()=>moLink(b,i);const u=document.getElementById('mo-unl');if(u)u.onclick=async()=>{if(!confirm('¿Desvincular? El precio queda fijo en '+M(i.precio)+'.'))return;audit(b,i.clave,'Desvinculado de mano de obra',i.mo.cuad.map(q=>q.cant+' '+(moCat(q.cat)?.clave||'?')).join(' + ')+' / '+i.mo.rend,'precio fijo '+M(i.precio));delete i.mo;await save('base',b);render();};}
function moLink(b,i){const cu=i.mo?structuredClone(i.mo):{cuad:[{cat:MO.categorias[0]?.id,cant:1}],rend:1};
  const d=dialog(`<h2 class="paco-dialog-title">Cuadrilla · ${esc(i.clave)}</h2><p class="note">${esc(i.desc)} · hoy ${M(i.precio)} / ${esc(i.udm)}. Precio = Σ cantidad × salario real ÷ rendimiento.</p><div id="mo-cq"></div><div class="bar"><button class="paco-button ghost sm" type="button" id="mo-cqa">+ Categoría</button></div>
<div class="fld" style="max-width:240px"><label>Rendimiento (${esc(i.udm)} por jornada)</label><input class="paco-field" name="rend" type="number" step="any" min="0" value="${cu.rend}"></div>
<p>Precio nuevo: <b id="mo-pn"></b></p><h2 style="font-size:16px">Dónde impacta</h2><div id="imp" class="card"></div>`,async fd=>{
    cu.rend=+fd.rend;if(!(cu.rend>0)||!cu.cuad.length||cu.cuad.some(q=>!moCat(q.cat)||!(q.cant>0))){toast('Revisa cuadrilla y rendimiento');return false;}
    const v=E.costoMO(MO,cu,fsrOrg()),tot0=S.proyectos.filter(x=>x.baseId===b.id).map(x=>calcP(b,x).total);const txt=cu.cuad.map(q=>q.cant+' '+moCat(q.cat).clave).join(' + ')+' / '+cu.rend;
    audit(b,i.clave,i.mo?'Cuadrilla de mano de obra':'Vinculado a mano de obra',i.mo?i.mo.cuad.map(q=>q.cant+' '+(moCat(q.cat)?.clave||'?')).join(' + ')+' / '+i.mo.rend:'precio fijo',txt);
    if(v!==i.precio)audit(b,i.clave,'Precio',M(i.precio),M(v));
    i.mo=cu;i.precio=v;i.fecha=hoy();i.est=false;moProv(i);
    S.proyectos.filter(x=>x.baseId===b.id).forEach((x,n)=>{const t=calcP(b,x).total;if(t!==tot0[n]&&!soloLectura(x)){logP(x,i.clave,'Precio de insumo recalculado',M(tot0[n]),M(t));save('proy',x);}});
    await save('base',b);toast('Insumo vinculado al catálogo');render();},'Aplicar');
  const draw=()=>{d.querySelector('#mo-cq').innerHTML=`<table class="cfgt"><tr><th>Categoría</th><th class="num">Cantidad</th><th></th></tr>${cu.cuad.map((q,k)=>`<tr><td><select class="paco-field" data-qc="${k}">${MO.categorias.map(c=>`<option value="${esc(c.id)}" ${c.id===q.cat?'selected':''}>${esc(c.nombre)} · ${M(E.salReal(MO,c.id,fsrOrg()))}</option>`).join('')}</select></td><td class="num"><input class="paco-field num" type="number" step="any" min="0" data-qn="${k}" value="${q.cant}"></td><td><button class="paco-button ghost sm" type="button" data-qx="${k}">Quitar</button></td></tr>`).join('')}</table>`;
    d.querySelectorAll('[data-qc]').forEach(x=>x.onchange=()=>{cu.cuad[+x.dataset.qc].cat=x.value;upd();});d.querySelectorAll('[data-qn]').forEach(x=>x.oninput=()=>{cu.cuad[+x.dataset.qn].cant=+x.value;upd();});
    d.querySelectorAll('[data-qx]').forEach(x=>x.onclick=()=>{cu.cuad.splice(+x.dataset.qx,1);draw();upd();});};
  const upd=()=>{cu.rend=+d.querySelector('[name=rend]').value||0;const v=cu.rend>0?E.costoMO(MO,cu,fsrOrg())||0:0;d.querySelector('#mo-pn').textContent=M(v)+' / '+i.udm;
    const om=i.mo;delete i.mo;let im;try{im=impacto(b,i.clave,v);}finally{if(om)i.mo=om;}const df=(a,c)=>{const x=E.r(c-a);return `<span class="${x>0?'pos':x<0?'neg':''}">${x>0?'+':''}${M(x)}</span>`;};
    d.querySelector('#imp').innerHTML=`<table><tr><th>Matriz / presupuesto</th><th class="num">Antes</th><th class="num">Después</th><th class="num">Dif.</th></tr>${im.mat.map(x=>`<tr><td>${tag(x.clave)} <span class="muted">PU</span></td><td class="num">${M(x.antes)}</td><td class="num">${M(x.despues)}</td><td class="num">${df(x.antes,x.despues)}</td></tr>`).join('')}${im.proys.map(x=>`<tr class="tot"><td>${esc(x.nombre)} · total</td><td class="num">${M(x.antes)}</td><td class="num">${M(x.despues)}</td><td class="num">${df(x.antes,x.despues)}</td></tr>`).join('')||'<tr><td class="muted">No se usa en ningún concepto.</td></tr>'}</table>`;};
  d.querySelector('#mo-cqa').onclick=()=>{cu.cuad.push({cat:MO.categorias[0]?.id,cant:1});draw();upd();};d.querySelector('[name=rend]').oninput=upd;draw();upd();}
// Configuración del proyecto: parámetros FSR propios (heredado/propio)
function moObraSection(o,ed){const own=(o.cfg&&o.cfg.fsr)||{},g=fsrOrg(),v=fsrDe(o),dis=ed?'':'disabled';const ks=['clima','cost','enf','otros','rt','isn','isnEdo','uma'];
  const her=k=>k in own?`<span class="pill adj">Propio del proyecto</span>${ed?` <button class="lnk" data-frs="${k}">Restablecer</button>`:''}`:'<span class="pill inh">Heredado de la organización</span>';
  const c0=MO.categorias[0];
  return `<section class="card cfgs"><h3>Factor de salario real</h3><p class="muted">Parámetros que suelen cambiar por obra (estado del ISN, clima, prima de riesgo). El resto se hereda de Mano de obra.</p>
<table class="cfgt"><tr><th>Parámetro</th><th class="num">Proyecto</th><th class="num">Organización</th><th></th></tr>${ks.map(k=>`<tr><td>${esc(FSRL[k])}</td><td class="num">${k==='isnEdo'?`<input class="paco-field" style="width:110px" data-fo="${k}" value="${esc(v[k])}" ${dis}>`:`<input class="paco-field num" type="number" step="any" min="0" data-fo="${k}" value="${v[k]}" ${dis}>`}</td><td class="num muted">${esc(g[k])}</td><td>${her(k)}</td></tr>`).join('')}
${c0?`<tr class="tot"><td>FSR ${esc(c0.nombre)}</td><td class="num">${n4(E.fsr(c0.salario,v).fsr)}</td><td class="num muted">${n4(E.fsr(c0.salario,g).fsr)}</td><td></td></tr>`:''}</table></section>`;}
function moObraBind(o,m,ed){if(!ed)return;const put=async(k,val)=>{const im=moImpacto(()=>{const prev=o.cfg;o.cfg={...(o.cfg||{}),fsr:{...((o.cfg&&o.cfg.fsr)||{})}};if(val===undefined)delete o.cfg.fsr[k];else o.cfg.fsr[k]=val;const nw=o.cfg;o.cfg=prev;const ap=()=>{o.cfg=nw;return ()=>{o.cfg=prev;};};return ap();});
    const ps=presDe(o).filter(p=>!soloLectura(p));const t0=ps.map(p=>calcP(base(p.baseId),p).total);
    o.cfg={...(o.cfg||{}),fsr:{...((o.cfg&&o.cfg.fsr)||{})}};const a=fsrDe(o)[k];if(val===undefined)delete o.cfg.fsr[k];else o.cfg.fsr[k]=val;if(!Object.keys(o.cfg.fsr).length)delete o.cfg.fsr;if(!Object.keys(o.cfg).length)delete o.cfg;
    for(const[n,p]of ps.entries()){const t=calcP(base(p.baseId),p).total;logP(p,'FSR del proyecto',FSRL[k]||k,String(a),String(fsrDe(o)[k])+(val===undefined?' (organización)':''));if(t!==t0[n])logP(p,'FSR del proyecto','Total recalculado',M(t0[n]),M(t));await save('proy',p,1);}
    await save('obra',o);toast(im.proys.filter(x=>x.p.obraId===o.id&&!x.ro&&x.antes!==x.despues).length?'FSR del proyecto aplicado y recalculado':'FSR del proyecto guardado');render();};
  m.querySelectorAll('[data-fo]').forEach(x=>x.onchange=()=>{const k=x.dataset.fo,g=fsrOrg()[k];if(k==='isnEdo'){const s=x.value.trim();put(k,s===g?undefined:s);return;}const v=+x.value;if(x.value===''||!(v>=0)){toast('Valor no válido');return;}put(k,v===+g?undefined:v);});
  m.querySelectorAll('[data-frs]').forEach(x=>x.onclick=()=>put(x.dataset.frs,undefined));}
