(function(){
const r=x=>Math.round((x+(x>=0?1e-9:-1e-9))*100)/100;
const E={r};
E.uid=()=>Math.random().toString(36).slice(2,10);
// Tipos de recurso (como Opus). El tipo vive en i.tipo; si falta, lo dice el primer carácter de la clave.
E.TIPOS={MAT:'Materiales',MO:'Mano de obra',HER:'Herramienta',EQ:'Equipo',AUX:'Auxiliares',FLE:'Fletes',TRA:'Trabajos',SUB:'Subcontrato',CAR:'Cargo %',CON:'Concepto'};
E.TIPOS_INS=['MAT','MO','HER','EQ','AUX','FLE','TRA','SUB','CAR'];
E.TIPO_DESC={MAT:'Materiales que se compran',MO:'Jornales por categoría con FSR (cuadrilla y rendimiento)',HER:'Herramienta menor y equipo de seguridad',EQ:'Maquinaria y equipo (renta u hora-máquina)',AUX:'Básicos con receta (morteros, concretos hechos en obra)',FLE:'Acarreos y fletes',TRA:'Destajos y trabajos a precio unitario (ej. muro de block $/m2)',SUB:'Subcontratos por partida',CAR:'Porcentaje sobre la mano de obra y trabajos'};
E.PREFIJO={MAT:'1',MO:'2',EQ:'3',AUX:'4',CON:'5',HER:'6',SUB:'7',FLE:'8',TRA:'9',CAR:'%'};
const PRE={'1':'MAT','2':'MO','3':'EQ','4':'AUX','5':'CON','6':'HER','7':'SUB','8':'FLE','9':'TRA','%':'CAR'};
E.tipoClave=clave=>PRE[String(clave||'')[0]]||'?';
E.TMAP={}; // clave -> tipo explícito de las bases indexadas (para tag() sin base)
E.tipoI=i=>(i&&E.TIPOS[i.tipo]&&i.tipo)||E.tipoClave(i&&i.clave);
E.tipo=(clave,base)=>{if(base){const i=E.ins(base,clave);if(i)return E.tipoI(i);if(E.con(base,clave))return 'CON';}return E.TMAP[clave]||E.tipoClave(clave);};
// índices clave->objeto (miles de insumos); se rehacen si cambia la longitud del arreglo
const IX=new WeakMap();
const idx=(arr,tipos)=>{let m=IX.get(arr);if(!m||m.n!==arr.length){m={n:arr.length,map:new Map()};for(const x of arr){if(!m.map.has(x.clave))m.map.set(x.clave,x);if(tipos&&x.tipo&&E.TIPOS[x.tipo])E.TMAP[x.clave]=x.tipo;}IX.set(arr,m);}return m.map;};
const look=(arr,clave,tipos)=>{if(!arr)return undefined;const m=idx(arr,tipos);let x=m.get(clave);if(x&&x.clave===clave)return x;x=arr.find(y=>y.clave===clave);if(x)m.set(clave,x);return x;};
// búsqueda por palabras (sin acentos; todas las palabras deben aparecer en clave o descripción)
E.norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
E.match=q=>{const w=E.norm(q).split(/\s+/).filter(Boolean);if(!w.length)return ()=>true;return x=>{const h=x._s||E.norm((x.clave||'')+' '+(x.desc||x.nombre||''));return w.every(t=>h.includes(t));};};
// ordena resultados: clave exacta, clave que empieza, luego el resto
E.rank=(q,list)=>{const n=E.norm(q).trim();if(!n)return list;const sc=x=>{const c=E.norm(x.clave);return c===n?0:c.startsWith(n)?1:c.includes(n)?2:3;};return list.map((x,k)=>[sc(x),k,x]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(z=>z[2]);};
E.UDM=[['pza','Pieza'],['mL','Metro lineal'],['m2','Metro cuadrado'],['m3','Metro cúbico'],['kg','Kilogramo'],['hr','Hora'],['jor','Jornal'],['servicio','Servicio'],['(%)tr','Porcentaje de trabajos']];
E.CATS={'Materiales':['Acero de Refuerzo','Agregados','Cementantes','Cimbra','Impermeabilizantes','Prefabricados'],'MO':['Albañilería'],'Auxiliares':['Comisiones','EPP','Herramientas','IMSS'],'Subcontratos':['Acabados','Concreto','Impermeabilización','Louver'],'Indirectos':['Obra'],'Por asignar':['Sin receta']};
E.ins=(base,clave)=>look(base.insumos,clave,true);
E.con=(base,clave)=>look(base.conceptos,clave);
// costo unitario de un insumo (auxiliar con receta = su costo directo)
E.costo=(base,clave,seen)=>{const i=E.ins(base,clave);
  if(!i){const c=E.con(base,clave);if(!c)return 0;seen=seen||new Set();if(seen.has(clave))return 0;seen.add(clave);const v=E.cdMatriz(base,c.lineas,seen);seen.delete(clave);return v;} // concepto dentro de concepto (Opus)
  if(i.receta&&i.receta.length){seen=seen||new Set();if(seen.has(clave))return 0;seen.add(clave);const v=E.cdMatriz(base,i.receta,seen);seen.delete(clave);return v;}
  return +i.precio||0;};
// base de los cargos %: mano de obra y trabajos (destajos)
E.esTrab=l=>l.tipo==='MO'||l.tipo==='TRA'||!!(l.ins&&l.ins.trab);
E.esPct=(base,clave)=>{const i=E.ins(base,clave);return i&&i.udm==='(%)tr';};
// lineas con importe. % de trabajos se calcula sobre la suma de MO de la misma matriz
E.lineas=(base,lineas,seen)=>{
  const out=lineas.map(l=>{const ins=E.ins(base,l.clave);return {...l,ins,tipo:ins?E.tipoI(ins):(E.con(base,l.clave)?'CON':E.tipoClave(l.clave))};});
  let trab=0;
  out.forEach(l=>{if(!(l.ins&&l.ins.udm==='(%)tr')){l.costo=E.costo(base,l.clave,seen);l.importe=r(l.cantidad*l.costo);if(E.esTrab(l))trab+=l.importe;}});
  trab=r(trab);
  out.forEach(l=>{if(l.importe===undefined){l.costo=trab;l.importe=r(l.cantidad*trab);l.pct=true;}});
  return out;};
E.cdMatriz=(base,lineas,seen)=>r(E.lineas(base,lineas,seen).reduce((s,l)=>s+l.importe,0));
E.cdConcepto=(base,clave)=>{const c=E.con(base,clave);return c?E.cdMatriz(base,c.lineas):0;};
E.pie=(cd,p)=>{const io=r(cd*p.io/100),ic=r(cd*p.ic/100),sub=r(cd+io+ic),fin=r(sub*p.fin/100),util=r(sub*p.util/100),adic=r(sub*p.adic/100);
  return {cd,io,ic,sub,fin,util,adic,pu:r(sub+fin+util+adic)};};
E.PIE0={io:5,ic:5,fin:0,util:12,adic:0,iva:16};
E.pieBase=b=>({...E.PIE0,...(E.PIEORG||{}),...((b&&b.pie)||{})});
E.fsc=p=>(1+(p.io+p.ic)/100)*(1+(p.fin+p.util+p.adic)/100);
E.walk=(nodes,fn,depth=0,parent=null)=>nodes.forEach(n=>{fn(n,depth,parent);if(n.hijos)E.walk(n.hijos,fn,depth+1,n);});
E.prof=nodes=>{let d=0;E.walk(nodes||[],(n,k)=>{if(n.tipo==='grupo'&&k+1>d)d=k+1;});return d;};
// calcula importes en el árbol; devuelve total. Como Opus: importe = redondeo(cantidad a 2 decimales × PU, 2)
E.calcular=(base,proy)=>{const cache={};
  const pu=clave=>cache[clave]??(cache[clave]=E.pie(E.cdConcepto(base,clave),proy.pie));
  const rec=n=>{if(n.tipo==='concepto'){const p=pu(n.clave);n._pu=p.pu;n._cd=p.cd;const q=r(+n.cantidad||0);n._imp=r(q*p.pu);n._cdImp=r(q*p.cd);return n._imp;}
    n._imp=r(n.hijos.reduce((s,h)=>s+rec(h),0));n._cdImp=r(n.hijos.reduce((s,h)=>s+h._cdImp,0));return n._imp;};
  const total=r(proy.arbol.reduce((s,n)=>s+rec(n),0));
  const iva=r(total*proy.pie.iva/100);
  const cd=r(proy.arbol.reduce((s,n)=>s+n._cdImp,0));const pf=E.pie(cd,proy.pie);const ivaCD=r(pf.pu*proy.pie.iva/100);
  return {total,iva,conIva:r(total+iva),pus:cache,cd,alFinal:{...pf,total:pf.pu,iva:ivaCD,conIva:r(pf.pu+ivaCD),dif:r(pf.pu-total)}};};
// explosión: abre matrices (y auxiliares con receta) y suma por insumo.
// Regla de redondeo (como Opus): cada línea vale su importe redondeado de la matriz; un auxiliar/concepto anidado
// reparte su importe entre su receta en proporción; al final los centavos se asignan por residuo mayor para que
// la suma cuadre exacto con el costo directo del árbol de partidas (Σ cantidad × CD unitario, redondeado por concepto).
E.explosion=(base,proy)=>{const acc={};
  const abrir=(lineas,mult,depth,escala)=>{const ls=E.lineas(base,lineas);const tot=ls.reduce((s,l)=>s+l.importe,0);
    const f=escala===undefined?1:(tot?escala/tot:0);
    ls.forEach(l=>{const imp=mult*l.importe*f;
    if(l.pct){const a=acc[l.clave]||(acc[l.clave]={clave:l.clave,cantidad:0,importe:0,pct:true});a.importe+=imp;return;}
    const i=l.ins;if(i&&i.receta&&i.receta.length&&depth<8){abrir(i.receta,mult*l.cantidad,depth+1,mult*l.importe*f/(mult*l.cantidad||1));return;}
    if(!i&&depth<8){const c=E.con(base,l.clave);if(c){abrir(c.lineas,mult*l.cantidad,depth+1,mult*l.importe*f/(mult*l.cantidad||1));return;}}
    const a=acc[l.clave]||(acc[l.clave]={clave:l.clave,cantidad:0,importe:0});a.cantidad+=mult*l.cantidad;a.importe+=imp;});};
  let meta=0;
  E.walk(proy.arbol,n=>{if(n.tipo==='concepto'){const c=E.con(base,n.clave);if(c){abrir(c.lineas,n.cantidad,0);meta+=E.r(E.r(+n.cantidad||0)*E.cdMatriz(base,c.lineas));}}});
  const vals=Object.values(acc);const T=Math.round(meta*100);
  const fl=vals.map(a=>Math.floor(a.importe*100+1e-6));let rest=T-fl.reduce((s,x)=>s+x,0);
  const ord=vals.map((a,k)=>k).sort((x,y)=>(vals[y].importe*100-fl[y])-(vals[x].importe*100-fl[x]));
  for(let k=0;rest>0&&ord.length;k++,rest--)fl[ord[k%ord.length]]++;
  for(let k=ord.length-1;rest<0&&ord.length;k--,rest++)fl[ord[(k+ord.length)%ord.length]]--;
  const filas=vals.map((a,k)=>({...a,importe:fl[k]/100,ins:E.ins(base,a.clave)}));
  const cargos=E.r(filas.filter(f=>f.pct).reduce((s,f)=>s+f.importe,0));
  return {filas,cargos,cd:E.r(meta)};};
// dónde se usa una clave (matrices de conceptos y recetas de auxiliares, directo o anidado)
E.usos=(base,clave)=>{const dir=[];
  base.conceptos.forEach(c=>{if(c.lineas.some(l=>l.clave===clave))dir.push({tipo:'concepto',clave:c.clave});});
  base.insumos.forEach(i=>{if(i.receta&&i.receta.some(l=>l.clave===clave))dir.push({tipo:'auxiliar',clave:i.clave});});
  return dir;};
E.conceptosAfectados=(base,clave,seen=new Set())=>{
  E.usos(base,clave).forEach(u=>{if(seen.has(u.clave))return;seen.add(u.clave);if(u.tipo==='auxiliar')E.conceptosAfectados(base,u.clave,seen);});
  return [...seen].filter(k=>E.con(base,k));};
// desglose del costo directo por tipo (abre auxiliares con receta y conceptos anidados)
E.desglose=(base,lineas,mult=1,acc={MAT:0,MO:0,EQ:0,SUB:0,OTR:0},depth=0)=>{E.lineas(base,lineas).forEach(l=>{
  const i=l.ins;if(!l.pct&&i&&i.receta&&i.receta.length&&depth<8){E.desglose(base,i.receta,mult*l.cantidad,acc,depth+1);return;}
  if(!l.pct&&!i&&depth<8){const c=E.con(base,l.clave);if(c){E.desglose(base,c.lineas,mult*l.cantidad,acc,depth+1);return;}}
  const k=l.pct?'EQ':({TRA:'MO',HER:'EQ'})[l.tipo]||(['MAT','MO','EQ','SUB'].includes(l.tipo)?l.tipo:'OTR');acc[k]+=mult*l.importe;});
  if(!depth)Object.keys(acc).forEach(k=>acc[k]=r(acc[k]));return acc;};
// ---------- Mano de obra: Factor de Salario Real (LFT 2023, LSS, INFONAVIT, ISN) ----------
// P: parámetros. Días pagados Tp = año + aguinaldo + vacaciones×prima. Días laborados Tl = año − domingos − festivos − vacaciones − clima − costumbre − otros.
// Cuotas anuales sobre SBC (SD × factor de integración, tope 25 UMA) por días cotizados; ISN sobre lo pagado (SD × Tp). FSR = Σ anual / (SD × Tl).
E.FSR0={anio:365,agui:15,vac:12,prima:25,dom:53,fest:6,clima:3,cost:3,enf:2,otros:0,cot:365,uma:117.31,
  ef:20.40,exc:1.10,pd:0.70,gmp:1.05,iv:1.75,rt:7.58875,gps:1.00,
  cv:[[1,3.150],[1.5,3.676],[2,4.851],[2.5,5.556],[3,6.026],[3.5,6.361],[4,6.613],[null,7.513]],
  sar:2,inf:5,isn:3,isnEdo:'Yucatán'};
E.cvPct=(P,sbcUma)=>{for(const[h,p]of P.cv){if(h===null||h===''||sbcUma<=+h+1e-9)return +p;}return +P.cv[P.cv.length-1][1];};
E.fsrDias=P=>{const tp=+P.anio+ +P.agui+ +P.vac*(+P.prima)/100;const tl=+P.anio-P.dom-P.fest-P.vac-P.clima-P.cost-(+P.enf||0)-(+P.otros||0);return {tp,tl};};
E.fsr=(sd,P)=>{P={...E.FSR0,...(P||{})};sd=+sd||0;const {tp,tl}=E.fsrDias(P);const fi=Math.round(tp/(+P.anio)*1e4)/1e4;
  const uma=+P.uma,sbc=Math.min(sd*fi,25*uma),cot=+P.cot,cvp=E.cvPct(P,uma?sbc/uma:0);
  const den=sd*tl,rows=[];const row=(g,k,l,base,pct,anual)=>rows.push({g,k,l,base,pct,anual,f:den?anual/den:0});
  row('Prestaciones','ps','Salario base, aguinaldo y prima vacacional (Tp / Tl)','SD × '+tp.toFixed(2)+' días',null,sd*tp);
  row('IMSS','ef','Enfermedad y maternidad, cuota fija','UMA',+P.ef,cot*P.ef/100*uma);
  row('IMSS','exc','Enfermedad y maternidad, excedente de 3 UMA','SBC − 3 UMA',+P.exc,cot*P.exc/100*Math.max(0,sbc-3*uma));
  row('IMSS','pd','Enfermedad y maternidad, prestaciones en dinero','SBC',+P.pd,cot*P.pd/100*sbc);
  row('IMSS','gmp','Enfermedad y maternidad, gastos médicos pensionados','SBC',+P.gmp,cot*P.gmp/100*sbc);
  row('IMSS','iv','Invalidez y vida','SBC',+P.iv,cot*P.iv/100*sbc);
  row('IMSS','rt','Riesgos de trabajo (prima de la empresa)','SBC',+P.rt,cot*P.rt/100*sbc);
  row('IMSS','gps','Guarderías y prestaciones sociales','SBC',+P.gps,cot*P.gps/100*sbc);
  row('IMSS','cv','Cesantía en edad avanzada y vejez (patrón, '+(uma?(sbc/uma).toFixed(2):'0')+' UMA)','SBC',cvp,cot*cvp/100*sbc);
  row('Aportaciones','sar','Retiro (SAR)','SBC',+P.sar,cot*P.sar/100*sbc);
  row('Aportaciones','inf','INFONAVIT','SBC',+P.inf,cot*P.inf/100*sbc);
  row('Impuesto','isn','Impuesto sobre nómina'+(P.isnEdo?' ('+P.isnEdo+')':''),'SD × Tp',+P.isn,P.isn/100*sd*tp);
  const fsr=Math.round(rows.reduce((s,x)=>s+x.f,0)*1e4)/1e4;
  return {sd,tp,tl,fi,sbc,uma,cvp,rows,anual:rows.reduce((s,x)=>s+x.anual,0),fsr,sr:r(sd*fsr)};};
// MO: {categorias:[{id,clave,nombre,salario}], fsr:{...params}}; un insumo vinculado lleva i.mo={cuad:[{cat,cant}],rend}
E.salReal=(MO,catId,P)=>{const c=(MO&&MO.categorias||[]).find(x=>x.id===catId);return c?E.fsr(c.salario,P).sr:0;};
E.costoMO=(MO,mo,P)=>{if(!mo||!mo.cuad||!mo.cuad.length)return null;const rend=+mo.rend||1;return r(mo.cuad.reduce((s,q)=>s+(+q.cant||0)*E.salReal(MO,q.cat,P),0)/rend);};
// devuelve base con precios de insumos MO recalculados (no muta). P = parámetros FSR efectivos.
E.conMO=(base,MO,P)=>{if(!MO||!base.insumos.some(i=>i.mo))return base;let ch=false;const ins=base.insumos.map(i=>{if(!i.mo)return i;const v=E.costoMO(MO,i.mo,P);if(v===null||v===i.precio)return i;ch=true;return {...i,precio:v};});return ch?{...base,insumos:ins}:base;};
// insumos de mano de obra que parecen destajo (precio por m2/mL/m3… sin cuadrilla vinculada): candidatos a Trabajos. No se convierten solos.
E.candTrab=base=>base.insumos.filter(i=>E.tipoI(i)==='MO'&&!i.mo&&!(i.receta&&i.receta.length)&&!['jor','hr','(%)tr'].includes(i.udm));
const _NFM=new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});E.money=v=>(v<0?'−':'')+'$'+_NFM.format(Math.abs(+v||0));
// colores de partida: el propio o el heredado (más claro) de la partida padre
E.PALETA=[['#2563eb','Azul'],['#0891b2','Cian'],['#0d9488','Verde azulado'],['#16a34a','Verde'],['#ca8a04','Ocre'],['#ea580c','Naranja'],['#dc2626','Rojo'],['#db2777','Rosa'],['#7c3aed','Morado'],['#64748b','Gris']];
E.colorNom=h=>(E.PALETA.find(x=>x[0]===h)||[0,h||'sin color'])[1];
E.mix=(hex,a)=>{const h=String(hex||'').replace('#','');if(h.length!==6)return '';return h.match(/../g).map(x=>Math.round(parseInt(x,16)*a+255*(1-a)).toString(16).padStart(2,'0')).join('').toUpperCase();};
E.colores=arbol=>{const m=new Map();const rec=(ns,her)=>ns.forEach(n=>{const c=n.tipo==='grupo'&&n.color?{hex:n.color,own:true}:her?{hex:her.hex,own:false}:null;if(c)m.set(n.id,c);if(n.hijos)rec(n.hijos,c);});rec(arbol||[],null);return m;};
E.tinte=c=>c?E.mix(c.hex,c.own?.22:.10):'';
if(typeof module!=='undefined')module.exports=E;else window.FE=E;
})();
