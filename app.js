const E=window.FE, $=s=>document.querySelector(s);
let QUIEN='Laura Méndez';
// ---------- usuarios y roles (prototipo: sin login, 'Ver como' simula al usuario) ----------
const ROLES=['Presupuestador','Revisor','Cliente'];
const ROLDESC={Admin:'Administra usuarios y bases de la organización; edita todo',Presupuestador:'Edita presupuesto y bases',Revisor:'Comenta y aprueba; no edita',Cliente:'Solo lectura; puede exportar'};
let USR={id:'org',lista:[]};const YOK='fima-demo:yo:v1';
const USEED=[{id:'u-admin',nombre:'Laura Méndez',correo:'laura.mendez@constructora-ejemplo.mx',admin:true},{id:'u-pres',nombre:'Andrea Torres',correo:'andrea.torres@constructora-ejemplo.mx'},{id:'u-rev',nombre:'Jorge Salas',correo:'jorge.salas@constructora-ejemplo.mx'},{id:'u-cli',nombre:'Sofía Rivas',correo:'sofia.rivas@losarcos-ejemplo.mx'}];
const ESEED={'u-pres':'Presupuestador','u-rev':'Revisor','u-cli':'Cliente'};
const UL=()=>(USR&&USR.lista)||[];
const usr=id=>UL().find(u=>u.id===id);
const yo=()=>usr(localStorage.getItem(YOK))||UL().find(u=>u.admin)||UL()[0]||{id:'',nombre:QUIEN};
const setYo=id=>{localStorage.setItem(YOK,id);QUIEN=yo().nombre;};
const esAdmin=()=>!!yo().admin;
const rolEn=obraId=>{if(esAdmin())return'Admin';const o=S.obras.find(x=>x.id===obraId);return (o&&o.equipo||{})[yo().id]||null;};
const rolP=p=>p?rolEn(p.obraId):null;
const puedeEditarP=p=>['Admin','Presupuestador'].includes(rolP(p));
const puedeEstatus=p=>['Admin','Presupuestador','Revisor'].includes(rolP(p));
const DECISION=['Aprobado','Contratado','Rechazado'];
const estPermitido=(p,e)=>{const r=rolP(p);if(r==='Admin'||r==='Revisor')return true;if(r!=='Presupuestador')return false;return !DECISION.includes(e)&&!DECISION.includes(p.estatus);};
const puedeBase=()=>esAdmin()||S.obras.some(o=>(o.equipo||{})[yo().id]==='Presupuestador');
const veObra=o=>esAdmin()||!!(o.equipo||{})[yo().id];
let S={bases:[],proyectos:[],obras:[]}, trick=null, sel=null, msel=new Set(), anchor=null, selP=null;
const CLIPK='fima-demo:clip:v1';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const M=E.money, hoy=()=>new Date().toISOString().slice(0,10);
const fmtF=f=>{if(!f)return'';const[y,m,d]=f.split('-');return +d+['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'][+m-1]+y.slice(2);};
const dias=f=>Math.floor((Date.now()-new Date(f+'T12:00'))/864e5);
const tag=c=>{const t=E.tipo(c);return `<span class="tag t-${t}">${t}</span><span class="mono">${esc(c)}</span>`;};
const qn=v=>(+v).toLocaleString('en-US',{maximumFractionDigits:6});
function toast(msg){const t=document.createElement('div');t.className='paco-toast';t.textContent=msg;t.style.cssText='position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:99';document.body.append(t);setTimeout(()=>t.remove(),2200);}

// ---------- persistencia ----------
// Cola local de guardados (IndexedDB): un documento se guarda aquí ANTES de enviarlo y se borra sólo cuando el servidor confirma.
// Si el envío falla (red, servidor reiniciado, documento enorme), al volver a abrir la app se reenvía solo.
const PQ={db:null,open(){return this.db||(this.db=new Promise((ok,ko)=>{try{const q=indexedDB.open('fima-pending',1);q.onupgradeneeded=()=>q.result.createObjectStore('docs');q.onsuccess=()=>ok(q.result);q.onerror=()=>ko(q.error);}catch(e){ko(e);}}));},
  async op(m,f){try{const d=await this.open();return await new Promise((ok,ko)=>{const t=d.transaction('docs',m),st=t.objectStore('docs'),q=f(st);t.oncomplete=()=>ok(q&&q.result);t.onerror=()=>ko(t.error);});}catch(e){console.warn('cola local',e);return null;}},
  put(k,v){return this.op('readwrite',st=>st.put({v,t:Date.now()},k));},del(k){return this.op('readwrite',st=>st.delete(k));},
  async all(){const d=await this.op('readonly',st=>st.getAllKeys());const out=[];for(const k of d||[]){const x=await this.op('readonly',st=>st.get(k));if(x)out.push([k,x]);}return out;}};
async function sendDoc(key,value){const C=20000;if(value.length<=C)return trick.sendEvent('save_state',{key,value});const n=Math.ceil(value.length/C),up=E.uid()+E.uid();let r;
  for(let i=0;i<n;i++){let t=0;for(;;){try{r=await trick.sendEvent('save_state',{key,value:value.slice(i*C,(i+1)*C),upload:up,part:i,parts:n});break;}catch(e){if(++t>=3)throw e;await new Promise(z=>setTimeout(z,800*t));}}if(r&&r.ok===false)return r;}return r;}
async function save(kind,obj,silent){const key=kind+':'+obj.id,val=JSON.stringify(obj);const big=val.length>200000;if(big)await PQ.put(key,val);
  try{const r=await sendDoc(key,val);
  if(r&&r.ok===false){if(big)await PQ.del(key);if(!silent){toast(r.error||'Sin permiso');await load();render();}return false;}if(big)await PQ.del(key);return true;}catch(e){toast('No se pudo guardar; se reintentará al volver a abrir');console.error(e);return false;}}
async function pendientes(){const L=await PQ.all();if(!L.length)return;let ok=0;
  const orden=k=>k.startsWith('base:')?0:k.startsWith('obra:')?1:2;L.sort((a,b)=>orden(a[0])-orden(b[0]));
  for(const[k,x]of L){toast('Guardando en el servidor lo que quedó pendiente…');try{const r=await sendDoc(k,x.v);if(r&&r.ok===false){console.warn('pendiente rechazado',k,r);continue;}await PQ.del(k);ok++;}catch(e){console.error('pendiente',k,e);}}
  if(ok){await load();render();toast(ok+' documento(s) pendientes guardados');}}
async function drop(kind,id){try{await trick.sendEvent('save_state',{key:kind+':'+id,value:''});}catch(e){}}
async function load(){let docs={};try{const r=await trick.query('get_state');docs=r.docs||{};}catch(e){console.error(e);}
  const bases=[],proys=[],obras=[],cots={};for(const[k,v]of Object.entries(docs)){if(!v||typeof v!=='object')continue;if(k.startsWith('base:'))bases.push(v);if(k.startsWith('proy:'))proys.push(v);if(k.startsWith('obra:'))obras.push(v);if(k.startsWith('cot:'))cots[v.token]=v;}COTS=cots;
  CFG={...CFG0(),...(docs['config:org']||{})};aplicarCfg();
  await moLoad(docs);
  USR=docs['usuarios:org']&&docs['usuarios:org'].lista?docs['usuarios:org']:null;
  if(!bases.length){const s=window.buildSeed(E);S=s;for(const b of s.bases)await save('base',b);for(const o of s.obras)await save('obra',o);for(const p of s.proyectos){if(soloLectura(p)&&!p.congelado)congelar(p,p.fecha);await save('proy',p);}}
  else{S={bases:bases.sort((a,b)=>(a.orden||0)-(b.orden||0)),proyectos:proys,obras};await migrar();}
  if(!USR){USR={id:'org',lista:USEED.map(u=>({...u,activo:true,alta:'2026-12-15'}))};const o=S.obras.find(x=>x.clave==='CE-01')||S.obras[0];
    if(o&&!o.equipo){o.equipo={...ESEED};await save('obra',o,1);}await save('usuarios',USR,1);}
  QUIEN=yo().nombre;}
// datos de versiones anteriores: cada presupuesto sin proyecto se cuelga de uno
async function migrar(){for(const b of S.bases)if(!b.cats){catsOf(b);await save('base',b,1);}
for(const p of S.proyectos){let ch=false;
    if(!p.obraId||!S.obras.some(o=>o.id===p.obraId)){const clave=(p.nombre||'P').split(' ')[0];let o=S.obras.find(x=>x.clave===clave);
      if(!o){const sd=p.id==='ce01'?window.buildSeed(E).obras[0]:{id:E.uid(),clave,nombre:p.nombre||clave,cliente:'',ubicacion:'',creado:{quien:QUIEN,fecha:hoy()}};o=sd;S.obras.push(o);await save('obra',o);}
      p.obraId=o.id;ch=true;}
    if(!p.estatus){p.estatus=p.id==='ce01'?'Aprobado':'Borrador';ch=true;}
    if(p.vigente===undefined){p.vigente=!S.proyectos.some(x=>x!==p&&x.obraId===p.obraId&&x.vigente);ch=true;}
    if(!p.fecha){p.fecha=p.id==='ce01'?'2026-12-10':hoy();ch=true;}
    if(!p.historial)p.historial=[];
    if(soloLectura(p)&&!p.congelado){congelar(p,p.fecha);ch=true;}
    if(p.paquetes){const o=obra(p.obraId);if(o){o.paquetes=o.paquetes||[];for(const q of p.paquetes)if(!o.paquetes.some(x=>x.id===q.id)){if(q.ganador)q.presId=p.id;o.paquetes.push(q);}await save('obra',o,1);}delete p.paquetes;ch=true;}
    if(ch)await save('proy',p,1);}}
const obra=id=>S.obras.find(o=>o.id===id);
const presDe=o=>S.proyectos.filter(p=>p.obraId===o.id).sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||''));
const ESTATUS={'Borrador':'gris','En revisión':'amar','Enviado al cliente':'azul','Aprobado':'verde','Rechazado':'rojo','Contratado':'morado'};
const pillE=e=>`<span class="est est-${ESTATUS[e]||'gris'}">${esc(e||'Borrador')}</span>`;
const soloLectura=p=>p.estatus==='Aprobado'||p.estatus==='Contratado';
// congelado: al aprobar/contratar se guarda copia de matrices e insumos usados
function snapBase(b,p){const ins=new Map(),con=new Map();const cp=x=>JSON.parse(JSON.stringify(x));
  const addI=k=>{if(ins.has(k))return;const i=E.ins(b,k);if(!i)return;ins.set(k,cp(i));(i.receta||[]).forEach(l=>addI(l.clave));};
  E.walk(p.arbol,n=>{if(n.tipo==='concepto'&&!con.has(n.clave)){const c=E.con(b,n.clave);if(c){con.set(n.clave,cp(c));c.lineas.forEach(l=>addI(l.clave));}}});
  return {insumos:[...ins.values()],conceptos:[...con.values()]};}
const congelado=p=>soloLectura(p)&&p.congelado;
const efBase=(b,p)=>{const x=efBase0(b,p);const o=p&&obra(p.obraId);return MO?E.conMO(x,MO,fsrDe(o)):x;};
const efBase0=(b,p)=>{const ov=p&&p.overrides;if(!ov||!Object.keys(ov).length)return b;return {...b,insumos:p.subIns&&p.subIns.length?[...b.insumos,...p.subIns]:b.insumos,conceptos:b.conceptos.map(c=>ov[c.clave]?{...c,...ov[c.clave]}:c)};};
const baseDe=p=>{const b=S.bases.find(x=>x.id===p.baseId)||S.bases[0];return congelado(p)?{...b,insumos:p.congelado.insumos,conceptos:p.congelado.conceptos}:efBase(b,p);};
function congelar(p,fecha){const b=S.bases.find(x=>x.id===p.baseId)||S.bases[0];p.congelado={fecha:fecha||hoy(),...snapBase(efBase(b,p),p)};p.congelado.total=E.calcular(baseDe(p),p).total;}
const calcP=(b,p)=>E.calcular(congelado(p)?baseDe(p):efBase(b,p),p);
const base=id=>S.bases.find(b=>b.id===id)||S.bases[0];
const proy=id=>S.proyectos.find(p=>p.id===id);
function audit(b,clave,que,antes,despues){(b.historial[clave]=b.historial[clave]||[]).unshift({fecha:hoy(),quien:QUIEN,que,antes:String(antes??'—'),despues:String(despues??'—')});}

// ---------- navegación ----------
const route=()=>history.state?.r||{v:'proyectos'};
function go(r,replace){if(!replace)history.replaceState({...history.state,r:{...route(),y:scrollY}},'');history[replace?'replaceState':'pushState']({r},'');render();scrollTo(0,0);}
window.addEventListener('popstate',()=>{render();scrollTo(0,route().y||0);});
document.addEventListener('click',e=>{const a=e.target.closest('[data-go]');if(a){e.preventDefault();go(JSON.parse(a.dataset.go));}});
const G=r=>esc(JSON.stringify(r));

const ORG='Constructora Ejemplo',SEEDNAME='de ejemplo';
const SUB=[['Proyectos','proyectos'],['Categorías','categorias'],['Insumos','insumosorg']];
const CATV=['bases','insumos','insumo','matriz','conceptos','nuevoConcepto','proveedores','categorias','mo','trabajos'];
const CATTABS=[['Conceptos','conceptos'],['Insumos','insumos'],['Bases de datos','bases'],['Proveedores','proveedores'],['Mano de obra','mo'],['Trabajos','trabajos'],['Clasificación FIMA','categorias']];
function nav(){const r=route(),bId=r.baseId||S.bases[0]?.id;
  const IC={Proyectos:'▤','Catálogos':'◰','Bases de datos':'◫',Insumos:'▭',Matrices:'▥',Conceptos:'◰',Proveedores:'◌','Categorías':'⌗','Mano de obra':'⚒',Trabajos:'⚑',Usuarios:'◉','Configuración':'⚙'};const it=(l,rr,on,cls='')=>{const ic=`<i class="ico${cls?' sico':''}">${IC[l]||'·'}</i>`;return rr?`<button class="navi ${cls} ${on?'on':''}" data-go='${G(rr)}' title="${l}">${ic}${l}</button>`:`<button class="navi off ${cls}" data-go='${G({v:'fima',m:l})}'>${ic}${l}</button>`;};
  let h=`<button class="sbt sbt-rail" data-sbt title="Expandir menú ( [ )" aria-label="Expandir menú">»</button><div class="org"><span class="orgmark">${ORG.slice(0,2)}</span><span><b>${ORG}</b><small>Cambiar organización</small></span><button class="sbt sbt-in" data-sbt title="Plegar menú ( [ )" aria-label="Plegar menú">«</button></div><button class="navi off" data-go='${G({v:'fima',m:'Discover'})}'><i class="ico">◎</i>Discover</button>`;
  h+=`<div class="navsec"><i class="ico">◇</i>Presupuestos <span class="nuevo">nuevo</span></div>`;
  SUB.forEach(([l,v])=>h+=it(l,v==='proyectos'||v==='mo'?{v}:{v,baseId:bId},r.v===v||(v==='categorias'&&r.v==='categorias')||(v==='proyectos'&&(r.v==='proy'||r.v==='obra'))||(r.v==='insumo'&&v==='insumos')||(r.v==='matriz'&&v==='matrices')||(r.v==='nuevoConcepto'&&v==='conceptos')||(r.v==='mo'&&v==='mo')||(r.v==='insumo'&&v==='insumosorg'),'sub'));
  h+=`<div class="navsec"><i class="ico">◉</i>Organización</div>`+it('Usuarios',{v:'usuarios'},r.v==='usuarios','sub')+it('Configuración',{v:'config'},r.v==='config','sub');
  const me=yo();h+=`<div class="vercomo"><label for="vcomo">Ver como</label><select class="paco-field" id="vcomo" aria-label="Ver como">${USR.lista.filter(u=>u.activo!==false).map(u=>`<option value="${esc(u.id)}" ${u.id===me.id?'selected':''}>${esc(u.nombre)}${u.admin?' · Admin':''}</option>`).join('')}</select><small>${esc(rolTxt())}</small></div>`;
  $('nav.side').innerHTML=h;$('#vcomo').onchange=e=>{setYo(e.target.value);toast('Viendo como '+yo().nombre);render();};
  const opts=[...SUB.map(([l,v])=>[l,v==='proyectos'||v==='mo'?{v}:{v,baseId:bId}]),['Usuarios',{v:'usuarios'}],['Configuración',{v:'config'}]];
  $('.mobnav').innerHTML=`<select class="paco-field" aria-label="Sección">${opts.map(([l,rr])=>`<option value='${G(rr)}' ${rr.v===r.v||false?'selected':''}>${l}</option>`).join('')}</select>`;
  $('.mobnav select').onchange=e=>go(JSON.parse(e.target.value));}
const TODAS='*',isAll=r=>r.baseId===TODAS,bs=r=>isAll(r)?S.bases:[base(r.baseId)];
const bcol=(r,b)=>isAll(r)?`<td><span class="pill">${esc(b.nombre)}</span></td>`:'',bth=r=>isAll(r)?'<th>Base</th>':'';
const crumbB=r=>isAll(r)?'Todas las bases':esc(base(r.baseId).nombre);
function baseSel(r){return `<label class="basesel" style="display:flex;align-items:center;gap:8px;font-weight:600">Base de datos <select class="paco-field" style="max-width:260px" aria-label="Base"><option value="${TODAS}" ${isAll(r)?'selected':''}>Todas las bases</option>${S.bases.map(b=>`<option value="${b.id}" ${!isAll(r)&&b.id===base(r.baseId).id?'selected':''}>${esc(b.nombre)}</option>`).join('')}</select></label>`;}
function bindBaseSel(r){const s=document.querySelector('#view select[aria-label=Base]');if(s)s.onchange=()=>go({...r,baseId:s.value},true);}

function render(){const r=route();document.body.classList.toggle('pub',r.v==='cot');if(r.v==='cot'){cotPage(r,$('#view'));return;}nav();if(r.v!=='config')CFG_DRAFT=null;if(r.v!=='mo')MO_DRAFT=null;const m=$('#view');
  const V={categorias,insumosorg:insumosOrg,usuarios,config:configView,bases,insumos,insumo,matrices:conceptos,matriz,conceptos,nuevoConcepto,proveedores,proyectos,obra:obraView,proy:proyecto,fima,mo:moView,trabajos:trabajosView};
  (V[r.v]||proyecto)(r,m);lock();}
function rolTxt(){const r=route();if(esAdmin())return 'Admin (organización)';if(r.v==='proy'){const p=proy(r.proyId);return 'En este proyecto: '+(rolP(p)||'sin acceso');}if(r.v==='obra')return 'En este proyecto: '+(rolEn(r.obraId)||'sin acceso');
  const rs=[...new Set(S.obras.map(o=>(o.equipo||{})[yo().id]).filter(Boolean))];return rs.length?rs.join(' / ')+' según proyecto':'Sin proyectos asignados';}
// oculta/inhabilita controles de edición según el rol (el backend también lo valida)
const EDIT_SEL='#addb,#addcot,#cab,#cgb,#ed,#mkrec,#opus,#addp0,#addp,#ap,#cnv,#fcsave,#nb,#ni,#np,#npr,#nv,#mkv,#addc,#adds,#crs,#del,#down,#dup,#mvd,#mvu,#ps,#ren,#reset,#up,#edo,#cp,[data-del],[data-dup],[data-vig],[data-cot],[data-usar],[data-rm],[data-x],#knb,#nok,[data-go*="nuevoConcepto"],[data-edit],#ntra,[data-pasar],[data-edtra]';
const INP_SEL='input.cant,#cdesc,#cudm,input[data-k],input[data-pk],.card td input,.card td select';
let lockOn=false;
function lock(){const r=route();let ok=true,est=true;
  if(r.v==='proy'){const p=proy(r.proyId);ok=puedeEditarP(p);est=puedeEstatus(p);}else if(r.v==='obra')ok=['Admin','Presupuestador'].includes(rolEn(r.obraId));else if(r.v==='usuarios'||r.v==='config')ok=esAdmin();else if(r.v==='proyectos')ok=puedeBase();else ok=puedeBase();
  lockOn=!ok;document.body.classList.toggle('ro-user',!ok);const e=$('#est');if(e&&!est){e.disabled=true;e.title='Tu rol no cambia el estatus';}else if(e&&r.v==='proy'){const p=proy(r.proyId);if(rolP(p)==='Presupuestador'&&DECISION.includes(p.estatus)){e.disabled=true;e.title='Presupuesto '+p.estatus.toLowerCase()+': solo el Revisor o un Admin lo regresa a Borrador';}else if(rolP(p)==='Presupuestador')e.title='Aprobar, rechazar o contratar: solo el Revisor del proyecto o un Admin';}
  if(ok)return;document.querySelectorAll(EDIT_SEL).forEach(x=>{if(x.closest('nav.side'))return;x.style.display='none';});
  document.querySelectorAll(INP_SEL).forEach(x=>{if(x.closest('.no-lock'))return;x.disabled=true;x.title='Solo lectura para tu rol';});}
new MutationObserver(()=>{if(lockOn)queueMicrotask(lock);}).observe(document.documentElement,{childList:true,subtree:true});

// ---------- Bases ----------
function usadaEn(b){return [...new Set(S.proyectos.filter(p=>p.baseId===b.id).map(p=>obra(p.obraId)?.clave||p.nombre.split(' ')[0]))];}
// ---------- Catálogos (encabezado común) ----------
function catWrap(r,m){const tab=r.v;
  m.querySelectorAll(':scope > .crumb').forEach(x=>x.remove());const h=m.querySelector(':scope > h1');if(h)h.remove();
  const head=document.createElement('div');head.className='cat-top';
  head.innerHTML=`<div class="cat-h"><div><h1>Catálogos</h1><p class="cat-sub">Conceptos con su matriz, insumos y bases de datos de la organización. Lo que cambies aquí lo usan todos los presupuestos de la base.</p></div>
<div class="cat-act"><button class="paco-button" id="ccsv">Importar CSV</button><button class="cat-new" id="cnew">+ Nuevo</button></div></div>
<div class="tabs cat-tabs" role="tablist">${CATTABS.map(([l,v])=>`<button role="tab" class="${v===tab?'on':''}" data-go='${G(v==='mo'?{v}:{v,baseId:r.baseId||S.bases[0]?.id})}'>${l}</button>`).join('')}</div><div class="cat-tools"></div>`;
  m.prepend(head);const tools=head.querySelector('.cat-tools');
  const lp=m.querySelector('.lupa');if(lp){tools.append(lp);}const bsel=m.querySelector('.basesel');if(bsel)tools.append(bsel);
  if(!tools.children.length)tools.remove();
  const prim=[...m.querySelectorAll('.paco-button.primary')].find(x=>!head.contains(x)&&/^\s*\+/.test(x.textContent));
  const nb=head.querySelector('#cnew');if(prim){prim.style.display='none';nb.onclick=()=>prim.click();}else nb.remove();
  head.querySelector('#ccsv').onclick=()=>importarCSV(r);}
function parseCSV(t){const rows=[];let row=[],c='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch==='"'){if(t[i+1]==='"'){c+='"';i++;}else q=false;}else c+=ch;}else if(ch==='"')q=true;else if(ch===','||ch===';'){row.push(c);c='';}else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&t[i+1]==='\n')i++;row.push(c);c='';if(row.some(x=>x.trim()))rows.push(row);row=[];}else c+=ch;}row.push(c);if(row.some(x=>x.trim()))rows.push(row);return rows;}
function importarCSV(r){const v=r.v==='insumos'?'insumos':r.v==='conceptos'?'conceptos':null;
  if(!v){toast('Importar CSV está en Conceptos e Insumos');return;}if(lockOn){toast('Solo lectura para tu rol');return;}
  const b=base(r.baseId===TODAS?S.bases[0]?.id:r.baseId);const inp=document.createElement('input');inp.type='file';inp.accept='.csv,text/csv';
  inp.onchange=async()=>{const t=await inp.files[0].text();let rows=parseCSV(t);if(!rows.length)return;const hd=rows[0].map(x=>x.trim().toLowerCase());const col=(...n)=>hd.findIndex(h=>n.some(k=>h.startsWith(k)));
    let ic=col('clave'),id=col('desc'),iu=col('u'),ip=col('precio','pu','costo');if(ic<0){ic=0;id=1;iu=2;ip=3;}else rows=rows.slice(1);
    let nuevos=0,act=0;for(const x of rows){const k=(x[ic]||'').trim().toUpperCase();if(!k)continue;const d=(x[id]||'').trim(),u=(x[iu]||'').trim(),pr=+String(x[ip]||'').replace(/[$,\s]/g,'');
      if(v==='insumos'){const i=E.ins(b,k);if(i){if(pr>0&&!i.receta&&!i.mo&&pr!==i.precio){audit(b,k,'Precio (CSV)',i.precio,pr);i.precio=pr;i.fecha=hoy();act++;}}else{b.insumos.push({clave:k,desc:d||k,udm:u||'pza',cat:'',sub:'',precio:pr>0?pr:0,fecha:hoy(),proveedores:[],creado:{quien:QUIEN,fecha:hoy(),nota:'Importado de CSV'}});audit(b,k,'Creado (CSV)','—',d);nuevos++;}}
      else{if(E.con(b,k)||E.ins(b,k))continue;b.conceptos.push({clave:k,desc:d||k,udm:u||'pza',lineas:[],creado:{quien:QUIEN,fecha:hoy(),nota:'Importado de CSV · matriz vacía'}});audit(b,k,'Creado (CSV)','—',d);nuevos++;}}
    await save('base',b);toast(`${nuevos} nuevos${act?' · '+act+' precios actualizados':''} en ${b.nombre}`);render();};inp.click();}
// ¿qué presupuestos usan cada insumo? (directo, dentro de conceptos o auxiliares)
let USOC=null;
function usoMapa(b){const key=b.id+'|'+S.proyectos.length+'|'+JSON.stringify(S.proyectos.map(p=>p.historial?.length||0));if(USOC&&USOC.key===key&&USOC.b===b)return USOC.m;
  const m=new Map();for(const p of S.proyectos.filter(p=>p.baseId===b.id)){const pb=baseDe(p),seen=new Set();
    const ex=k=>{if(seen.has(k))return;seen.add(k);if(!m.has(k))m.set(k,new Set());m.get(k).add(p);const c=E.con(pb,k);const i=c?null:E.ins(pb,k);(c?c.lineas:(i&&i.receta)||[]).forEach(l=>ex(l.clave));};
    E.walk(p.arbol||[],n=>{if(n.clave)ex(n.clave);});}
  USOC={key,b,m};return m;}
const presLbl=p=>{const o=obra(p.obraId);return (o?o.clave:p.nombre.split(' ')[0])+(p.version?' · '+p.version:'');};
function usadoHTML(b,clave){const ps=[...(usoMapa(b).get(clave)||[])];if(!ps.length)return '<span class="muted">—</span>';
  return '<span class="muted" style="font-size:12px">Usado en: </span>'+ps.map(p=>`<a href="#" class="ulink" data-go='${G({v:'proy',proyId:p.id,tab:'presupuesto'})}'>${esc(presLbl(p))}</a>`).join(', ');}
// ---------- Bases de datos ----------
function usadaEn(b){return [...new Set(S.proyectos.filter(p=>p.baseId===b.id).map(p=>obra(p.obraId)?.clave||p.nombre.split(' ')[0]))];}
function keepScroll(fn){const y=scrollY;fn();scrollTo(0,y);}
function bases(r,m){const QM=(r.q||'').toLowerCase();const list=S.bases.filter(b=>!QM||(b.nombre+' '+(b.nota||'')).toLowerCase().includes(QM));
  m.innerHTML=`<div class="crumb">Bases de datos</div><h1>Bases de datos</h1><div class="bar">${lupa(r,'Buscar base')}<button class="paco-button primary" id="nb">+ Nueva base</button></div>
<div class="xrows">${list.map(b=>{const op=r.open===b.id;const us=usadaEn(b);return `<div class="xrow ${op?'open':''}"><div class="xhead" data-xo="${b.id}" role="button" tabindex="0" aria-expanded="${op}"><span class="chev">›</span><b class="xname">${esc(b.nombre)}</b><span class="cnt">${b.conceptos.length} conceptos</span><span class="cnt">${b.insumos.length} insumos</span><span class="grow"></span><button class="paco-button xedit" data-edit="${b.id}">Editar</button></div>
${op?`<div class="xbody"><div class="muted" style="font-size:12px;margin-bottom:8px">${esc(b.nota||'')}${us.length?' · Se usa en '+us.map(esc).join(', '):' · No la usa ningún proyecto'}</div><div class="xchips">${b.conceptos.slice(0,40).map(c=>`<a href="#" class="xchip" data-go='${G({v:'conceptos',baseId:b.id,q:c.clave,open:c.clave})}' title="${esc(c.desc)}">${esc(c.clave)} · ${esc(c.desc.slice(0,38))}${c.desc.length>38?'…':''}</a>`).join('')}${b.conceptos.length>40?`<a href="#" class="xchip" data-go='${G({v:'conceptos',baseId:b.id})}'>+${b.conceptos.length-40} más</a>`:''}${b.conceptos.length?'':'<span class="muted">Sin conceptos</span>'}</div>
<div class="bar" style="margin:10px 0 0"><button class="paco-button ghost" data-dup="${b.id}">Duplicar</button>${us.length?'':`<button class="paco-button ghost" data-del="${b.id}">Borrar</button>`}</div></div>`:''}</div>`;}).join('')||'<p class="muted">Nada con esa búsqueda.</p>'}</div>
<p class="note">Las bases son de la organización. Cada presupuesto toma conceptos de una base; duplicar copia insumos y conceptos (con su matriz) sin tocar la original.</p>`;
  bindLupa(r);
  m.querySelectorAll('[data-xo]').forEach(x=>{const t=()=>keepScroll(()=>{history.replaceState({r:{...r,open:r.open===x.dataset.xo?null:x.dataset.xo}},'');render();});x.onclick=e=>{if(e.target.closest('button'))return;t();};x.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();t();}};});
  $('#nb').onclick=async()=>{const n=prompt('Nombre de la base nueva');if(!n)return;const b={id:E.uid(),nombre:n,nota:'capturada a mano',orden:S.bases.length,creado:{quien:QUIEN,fecha:hoy()},insumos:[],conceptos:[],historial:{}};S.bases.push(b);await save('base',b);render();};
  m.querySelectorAll('[data-edit]').forEach(x=>x.onclick=()=>{const b=base(x.dataset.edit);dialog(`<h3>Editar base</h3><div class="fld"><label>Nombre</label><input class="paco-field" name="nombre" value="${esc(b.nombre)}" required></div><div class="fld"><label>Nota</label><input class="paco-field" name="nota" value="${esc(b.nota||'')}"></div>`,async fd=>{if(!fd.nombre.trim())return false;b.nombre=fd.nombre.trim();b.nota=fd.nota;await save('base',b);render();});});
  m.querySelectorAll('[data-dup]').forEach(x=>x.onclick=async()=>{const o=base(x.dataset.dup);const c=JSON.parse(JSON.stringify(o));c.id=E.uid();c.nombre='Copia de '+o.nombre;c.nota='duplicada de '+o.nombre+' el '+fmtF(hoy());c.orden=S.bases.length;c.creado={quien:QUIEN,fecha:hoy()};S.bases.push(c);await save('base',c);toast('Base duplicada');render();});
  m.querySelectorAll('[data-del]').forEach(x=>x.onclick=async()=>{if(!confirm('¿Borrar esta base?'))return;S.bases=S.bases.filter(b=>b.id!==x.dataset.del);await drop('base',x.dataset.del);render();});}

// ---------- Trabajos (destajos / subcontratos a precio unitario) ----------
function trabajosView(r,m){const QM=E.match(r.q);
  const all=bs(r).flatMap(b=>b.insumos.filter(i=>E.tipoI(i)==='TRA'&&QM(i)).map(i=>[b,i]));const list=r.q?E.rank(r.q,all.map(([b,i])=>({clave:i.clave,b,i}))).map(x=>[x.b,x.i]):all;
  const sug=bs(r).flatMap(b=>E.candTrab(b).filter(QM).map(i=>[b,i]));
  const row=([b,i],btn)=>{const pa=i.proveedores.find(p=>p.actual);return `<tr class="click" data-go="${G({v:'insumo',baseId:b.id,clave:i.clave})}">${bcol(r,b)}<td class="n" style="white-space:nowrap">${tag(i.clave)}</td><td>${esc(i.desc)}</td><td>${esc(i.udm)}</td><td class="num" style="white-space:nowrap">${M(E.costo(b,i.clave))}</td><td class="hide-m">${i.cat?esc(i.cat)+(i.sub?' › '+esc(i.sub):''):'<span class="muted">—</span>'}</td><td>${pa?esc(pa.nombre):'<span class="muted">Sin proveedor</span>'}</td><td style="white-space:nowrap">${btn?`<button class="paco-button" data-pasar="${esc(b.id)}|${esc(i.clave)}">Pasar a Trabajos</button>`:`<button class="paco-button ghost" data-edtra="${esc(b.id)}|${esc(i.clave)}">Editar</button>`}</td></tr>`;};
  const th=`<tr>${bth(r)}<th>Clave</th><th>Descripción</th><th>UdM</th><th class="num">Precio unitario</th><th class="hide-m">Categoría</th><th>Proveedor</th><th></th></tr>`;
  m.innerHTML=`<div class="crumb">${crumbB(r)} › Trabajos</div><h1>Trabajos</h1><p class="muted">Destajos y subcontratos a precio unitario (ej. muro de block $/m2). Se usan en las matrices como un insumo más.</p>
<div class="bar">${baseSel(r)}${lupa(r,'Buscar clave o trabajo')}<span class="grow"></span><button class="paco-button primary" id="ntra" ${isAll(r)?'disabled title="Elige una base"':''}>+ Trabajo</button></div>
<div class="card" style="overflow-x:auto"><table class="instab">${th}${list.map(x=>row(x)).join('')||`<tr><td colspan=8 class="muted">${r.q?'Nada con esa búsqueda.':'Aún no hay trabajos en esta base.'}</td></tr>`}</table></div><p class="note">${list.length} trabajos.</p>
${sug.length?`<h2 style="font-size:18px;margin-top:24px">Sugeridos · ${sug.length}</h2><p class="note">Insumos de mano de obra con precio por m2, mL, m3… y sin cuadrilla vinculada: parecen destajos. No se convierten solos; al pasarlo la clave no cambia y queda en el Historial.</p><div class="card" style="overflow-x:auto"><table class="instab">${th}${sug.map(x=>row(x,1)).join('')}</table></div>`:''}`;
  bindBaseSel(r);bindLupa(r);const nb=$('#ntra');if(nb)nb.onclick=()=>editTrabajo(base(r.baseId),null);
  const pick=v=>{const[bid,k]=v.split('|');const b=base(bid);return [b,E.ins(b,k)];};
  m.querySelectorAll('[data-edtra]').forEach(x=>x.onclick=e=>{e.stopPropagation();const[b,i]=pick(x.dataset.edtra);editTrabajo(b,i);});
  m.querySelectorAll('[data-pasar]').forEach(x=>x.onclick=async e=>{e.stopPropagation();const[b,i]=pick(x.dataset.pasar);if(!i)return;if(!confirm('¿Pasar '+i.clave+' a Trabajos? La clave no cambia.'))return;
    audit(b,i.clave,'Tipo',E.TIPOS[E.tipoI(i)],E.TIPOS.TRA);i.tipo='TRA';E.TMAP[i.clave]='TRA';await save('base',b);toast(i.clave+' ahora es Trabajo');render();});}
function editTrabajo(b,i){const nuevo=!i;i=i||{clave:'',desc:'',udm:'m2',cat:'',sub:'',precio:0,proveedores:[]};const pa=i.proveedores.find(p=>p.actual);
  const d=dialog(`<h2 class="paco-dialog-title">${nuevo?'Nuevo trabajo':'Editar '+esc(i.clave)}</h2>
<div class="fld"><label>Clave</label>${nuevo?`<input class="paco-field" name="clave" required placeholder="${esc(claveSug(b,E.PREFIJO.TRA,'FAM'))}" value="${E.PREFIJO.TRA}">`:`<input class="paco-field" value="${esc(i.clave)}" disabled>`}</div>
<div class="fld"><label>Descripción</label><input class="paco-field" name="desc" required value="${esc(i.desc)}" placeholder="Muro de block 15 cm, mano de obra a destajo"></div>
<div class="grid2"><div class="fld"><label>UdM · del catálogo</label><select class="paco-field" name="udm" data-udmnew>${[...(E.UDM.some(u=>u[0]===i.udm)||!i.udm?[]:[[i.udm,'']]),...E.UDM.filter(u=>u[0]!=='(%)tr')].map(([u,n])=>`<option value="${esc(u)}" ${u===i.udm?'selected':''}>${esc(u)}${n?' · '+esc(n):''}</option>`).join('')}<option value="__new">＋ Nueva UdM…</option></select></div>
<div class="fld"><label>Precio unitario</label><input class="paco-field" name="precio" type="number" step="0.01" min="0" value="${i.precio||0}"></div></div>
<div class="fld"><label>Proveedor / destajista</label><input class="paco-field" name="prov" list="provs" value="${esc(pa?.nombre||'')}"><datalist id="provs">${provCat(b).map(n=>`<option value="${esc(n)}">`).join('')}</datalist></div>${catFields(i,b)}`,async fd=>{
    const p=+fd.precio||0,prov=(fd.prov||'').trim();
    if(nuevo){const c=(fd.clave||'').trim().toUpperCase();if(!c||c===E.PREFIJO.TRA){toast('Pon una clave');return false;}if(E.ins(b,c)||E.con(b,c)){toast('Esa clave ya existe');return;}
      b.insumos.push({clave:c,tipo:'TRA',desc:fd.desc,udm:fd.udm,cat:fd.cat,sub:fd.sub,precio:p,fecha:hoy(),receta:null,proveedores:prov||p>0?[{nombre:prov||'Captura',precio:p,fecha:hoy(),actual:true}]:[],creado:{quien:QUIEN,fecha:hoy(),nota:'Capturado a mano (Trabajos)'}});E.TMAP[c]='TRA';audit(b,c,'Creado','—',fd.desc);}
    else{for(const[k,l]of[['desc','Descripción'],['udm','UdM'],['cat','Categoría'],['sub','Subcategoría']])if((i[k]||'')!==fd[k]){audit(b,i.clave,l,i[k]||'vacía',fd[k]||'vacía');i[k]=fd[k];}
      const ap=pa?.nombre||'—';if(p!==i.precio){audit(b,i.clave,'Precio',M(i.precio),M(p));i.precio=p;i.fecha=hoy();i.est=false;}
      if(prov&&prov!==ap){audit(b,i.clave,'Proveedor actual',ap,prov);i.proveedores.forEach(x=>x.actual=false);const ex=i.proveedores.find(x=>x.nombre===prov);if(ex){ex.actual=true;ex.precio=p;ex.fecha=hoy();}else i.proveedores.push({nombre:prov,precio:p,fecha:hoy(),actual:true});}
      else{const cur=i.proveedores.find(x=>x.actual);if(cur&&cur.precio!==p){cur.precio=p;cur.fecha=hoy();}}}
    await save('base',b);render();});
  bindCat(d,i,b);}

// ---------- Insumos ----------
const alts=i=>i.proveedores.filter(p=>!p.actual);
const difP=(i,q)=>i.precio?(q.precio-i.precio)/i.precio*100:0;
function cotCell(i,q){const d=difP(i,q);return `<div style="font-size:12px">${esc(q.nombre)}</div><b>${M(q.precio)}</b> <span class="${d<0?'neg':d>0?'pos':'muted'}" style="font-size:12px">${d>0?'+':''}${d.toFixed(1)}%</span>`;}
const provCat=b=>[...new Set(S.bases.flatMap(x=>x.insumos.flatMap(y=>y.proveedores.map(p=>p.nombre))))].sort();
function insumos(r,m){const b=base(r.baseId);const PR=r.v==='proy';const f=r.f||(PR?'MAT':'todos'),q=(r.q||'').toLowerCase();
  const nT={};bs(r).forEach(b=>b.insumos.forEach(i=>{const t=E.tipoI(i);nT[t]=(nT[t]||0)+1;}));const nCand=bs(r).reduce((s,b)=>s+E.candTrab(b).length,0);
  const TN={SUB:'Subcontratos',CAR:'Cargos'};const F=PR?[...['MAT','MO','TRA','HER','EQ','AUX','FLE','SUB','CAR'].map(t=>[t,(TN[t]||E.TIPOS[t])+(nT[t]?' · '+nT[t]:'')]),['todos','Todos']]:[['todos','Todos'],...E.TIPOS_INS.map(t=>[t,E.TIPOS[t]+(nT[t]?' · '+nT[t]:'')]),...(nCand?[['candtra','¿Trabajos? · '+nCand]]:[]),['sincat','Sin categoría'],['sinprov','Sin proveedor'],['viejo','Precio de más de '+CFG.diasViejo+' días']];
  const fc=r.fc||'';const QM=E.match(r.q),cand=new Set(bs(r).flatMap(b=>E.candTrab(b)));const ok=i=>{if(fc&&!((i.cat||'')+' › '+(i.sub||'')).startsWith(fc))return false;if(!QM(i))return false;const t=E.tipoI(i);if(f==='candtra')return cand.has(i);
    if(f==='todos')return true;if(f==='sincat')return !i.cat||!i.sub||i.cat==='Por asignar';if(f==='sinprov')return !i.proveedores.some(p=>p.actual&&p.nombre!=='Lista de precios 2026');if(f==='viejo')return dias(i.fecha)>CFG.diasViejo;return t===f;};
  const all=bs(r).flatMap(b=>b.insumos.filter(ok).map(i=>[b,i])),LIM=r.all?1e9:300,list=(r.q?E.rank(r.q,all.map(([b,i])=>({clave:i.clave,b,i}))).map(x=>[x.b,x.i]):all).slice(0,LIM),tot=bs(r).reduce((s,b)=>s+b.insumos.length,0);
  m.innerHTML=`<div class="crumb">${crumbB(r)} › Insumos</div><h1>Insumos</h1>
<div class="bar">${baseSel(r)}${lupa(r,'Buscar clave o palabra')}<select class="paco-field no-lock" id="fcat" aria-label="Categoría" style="max-width:260px"><option value="">Todas las categorías</option>${catsOf(bs(r)[0]).map(c=>`<option value="${esc(c.nombre)} › " ${fc===c.nombre+' › '?'selected':''}>${esc(c.nombre)}</option>${c.subs.map(sb=>`<option value="${esc(c.nombre+' › '+sb.nombre)}" ${fc===c.nombre+' › '+sb.nombre?'selected':''}>&nbsp;&nbsp;${esc(sb.nombre)}</option>`).join('')}`).join('')}</select><span class="grow"></span><button class="paco-button primary" id="ni">+ Insumo</button></div>
<div class="bar">${F.map(([k,l])=>`<button class="chip ${f===k?'on':''}" data-f="${k}">${l}</button>`).join('')}${PR&&f==='MO'?'<span class="grow"></span><button class="paco-button" id="fsrcalc">⚒ Salarios y FSR</button>':''}</div>
<div class="card" style="overflow-x:auto"><table class="instab"><tr>${bth(r)}<th>Clave</th><th>Descripción</th><th>UdM</th><th class="hide-m">Categoría › Sub</th><th>Proveedor actual</th><th class="num">Precio</th><th>Cotización 2</th><th>Cotización 3</th><th>Usado en</th><th class="hide-m">Último cambio</th></tr>
${list.map(([b,i])=>{const pa=i.proveedores.find(p=>p.actual);const h=(b.historial[i.clave]||[])[0];const rec=i.receta&&i.receta.length;
return `<tr class="click" data-go="${G({v:'insumo',baseId:b.id,clave:i.clave})}">${bcol(r,b)}<td class="n" style="white-space:nowrap">${tag(i.clave)}</td><td>${esc(i.desc)} ${i.est?'<span class="pill warn" title="Precio estimado, no viene en el texto del APU">est.</span>':''}</td><td>${esc(i.udm)}</td><td class="hide-m">${i.cat?esc(i.cat)+' › '+esc(i.sub):'<span class="pill warn">Sin categoría</span>'}</td>
<td>${rec?'Receta':i.sinReceta?'<span class="muted">Sin receta</span>':pa?esc(pa.nombre):'<span class="muted">Sin proveedor</span>'}</td><td class="num" style="white-space:nowrap">${i.udm==='(%)tr'?'<span class="muted">% de trabajos</span>':M(E.costo(b,i.clave))}<div class="muted" style="font-size:11px">${rec?'con receta':fmtF(i.fecha)}</div></td>${[0,1].map(k=>{const q=rec?null:alts(i)[k];return `<td style="white-space:nowrap">${q?cotCell(i,q):'<span class="muted">—</span>'}</td>`;}).join('')}<td class="usado">${usadoHTML(b,i.clave)}</td>
<td class="hide-m muted" style="font-size:12px">${h?esc(h.quien)+' · '+fmtF(h.fecha):esc(i.creado?.quien||'')+' · '+fmtF(i.creado?.fecha||i.fecha)}</td></tr>`;}).join('')||'<tr><td colspan=11 class="muted">Nada con ese filtro.</td></tr>'}</table></div>
${all.length>list.length?`<div class="bar"><button class="paco-button ghost" id="vermas">Mostrar los ${all.length} resultados</button><span class="muted">Se muestran ${list.length}; afina la búsqueda para encontrar más rápido.</span></div>`:''}${f==='candtra'?'<p class="note">Insumos de mano de obra con precio por m2, mL, m3… y sin cuadrilla vinculada. En Opus serían <b>Trabajos</b> (destajo). No se convierten solos: abre cada uno y cambia su tipo si aplica.</p>':''}<p class="note">${all.length} de ${tot} insumos${isAll(r)?' en '+S.bases.length+' bases':''}. "est." = precio estimado para el prototipo; el texto del APU no lo trae.</p>`;
  bindBaseSel(r);{const fs=$('#fcat');if(fs)fs.onchange=()=>go({...r,fc:fs.value},true);}m.querySelectorAll('[data-f]').forEach(x=>x.onclick=()=>go({...r,f:x.dataset.f},true));
  bindLupa(r);
  $('#ni').onclick=()=>editInsumo(b,null);{const fb=$('#fsrcalc');if(fb)fb.onclick=()=>go({v:'mo'});}const vm=$('#vermas');if(vm)vm.onclick=()=>go({...r,all:1},true);}

function catFields(i,b){return `<div class="grid2"><div class="fld"><label>Categoría FIMA</label><select class="paco-field" name="cat">${['',...catsOf(b).map(c=>c.nombre)].map(c=>`<option ${c===(i.cat||'')?'selected':''}>${c}</option>`).join('')}</select></div>
<div class="fld"><label>Subcategoría</label><select class="paco-field" name="sub"></select></div></div>`;}
function bindCat(d,i,b){const CM=catMap(b);const c=d.querySelector('[name=cat]'),s=d.querySelector('[name=sub]');const fill=v=>{s.innerHTML=['',...(CM[c.value]||[])].map(x=>`<option ${x===v?'selected':''}>${x}</option>`).join('');};fill(i.sub||'');c.onchange=()=>fill('');}
function dialog(html,onOk,okLabel='Guardar'){const d=document.createElement('dialog');d.className='paco-dialog paco-sheet';
  d.innerHTML=`<form method="dialog"><div class="dlgbody">${html}</div><div class="paco-dialog-actions"><button class="paco-button" value="cancel" type="submit">Cancelar</button>${okLabel?`<button class="paco-button primary" value="ok" type="submit">${okLabel}</button>`:''}</div></form>`;
  document.body.append(d);if(window.PacoSheets)try{PacoSheets.bind(d);}catch(e){}
  d.addEventListener('close',async()=>{if(d.returnValue==='ok'&&onOk){const FD=new FormData(d.querySelector('form'));const fd=Object.fromEntries(FD);Object.defineProperties(fd,{get:{value:k=>FD.get(k)},getAll:{value:k=>FD.getAll(k)}});await onOk(fd,d);}d.remove();});d.showModal();return d;}

function editInsumo(b,i){const nuevo=!i;i=i||{clave:'',desc:'',udm:'pza',cat:'',sub:'',precio:0};
  const d=dialog(`<h2 class="paco-dialog-title">${nuevo?'Nuevo insumo':'Editar '+esc(i.clave)}</h2>
<div class="fld"><label>Tipo</label><select class="paco-field" name="tipo">${E.TIPOS_INS.map(t=>`<option value="${t}" ${!nuevo&&E.tipoI(i)===t?'selected':''}>${E.TIPOS[t]} · ${E.TIPO_DESC[t]}</option>`).join('')}</select>${!nuevo&&E.tipoI(i)==='MO'&&E.candTrab(b).includes(i)?'<p class="note">Tiene precio por '+esc(i.udm)+' y no tiene cuadrilla: parece un destajo. Si lo es, cámbialo a <b>Trabajos</b>; la clave no cambia.</p>':''}</div>
${nuevo?`<div class="fld"><label>Clave (sugerida por el tipo; puedes usar la tuya)</label><input class="paco-field" name="clave" required placeholder="1BLOCK-20"></div>`:''}
<div class="fld"><label>Descripción</label><input class="paco-field" name="desc" required value="${esc(i.desc)}"></div>
<div class="grid2"><div class="fld"><label>UdM · del catálogo</label><select class="paco-field" name="udm" data-udmnew>${[...(E.UDM.some(u=>u[0]===i.udm)||!i.udm?[]:[[i.udm,'']]),...E.UDM].map(([u,n])=>`<option value="${esc(u)}" ${u===i.udm?'selected':''}>${esc(u)}${n?' · '+esc(n):''}</option>`).join('')}<option value="__new">＋ Nueva UdM…</option></select></div>
${nuevo?`<div class="fld"><label>Precio</label><input class="paco-field" name="precio" type="number" step="0.01" min="0" value="0"></div>`:''}</div>${catFields(i,b)}`,async fd=>{
    if(nuevo){let c=fd.clave.trim().toUpperCase();if(!c){toast('Pon una clave');return false;}if(E.ins(b,c)||E.con(b,c)){toast('Esa clave ya existe');return;}
      b.insumos.push({clave:c,tipo:fd.tipo,desc:fd.desc,udm:fd.udm,cat:fd.cat,sub:fd.sub,precio:+fd.precio||0,fecha:hoy(),receta:null,proveedores:fd.precio>0?[{nombre:'Captura',precio:+fd.precio,fecha:hoy(),actual:true}]:[],creado:{quien:QUIEN,fecha:hoy(),nota:'Capturado a mano'}});
      audit(b,c,'Creado','—',fd.desc);}
    else{if(fd.tipo&&fd.tipo!==E.tipoI(i)){if(i.mo&&fd.tipo!=='MO'&&!confirm(i.clave+' tiene cuadrilla vinculada al catálogo de mano de obra. ¿Cambiar el tipo de todos modos? (se quita el vínculo)'))return false;audit(b,i.clave,'Tipo',E.TIPOS[E.tipoI(i)],E.TIPOS[fd.tipo]);i.tipo=fd.tipo;E.TMAP[i.clave]=fd.tipo;if(fd.tipo!=='MO')delete i.mo;}for(const[k,l]of[['desc','Descripción'],['udm','UdM'],['cat','Categoría'],['sub','Subcategoría']])if((i[k]||'')!==fd[k]){audit(b,i.clave,l,i[k]||'vacía',fd[k]||'vacía');i[k]=fd[k];}}
    await save('base',b);render();});
  bindCat(d,i,b);
  const t=d.querySelector('[name=tipo]'),c=d.querySelector('[name=clave]');if(t&&c){const fix=()=>{if(!c)return;const p=E.PREFIJO[t.value];if(!c.value||/^[0-9%]/.test(c.value))c.value=p+c.value.replace(/^[0-9%]/,'');};t.onchange=()=>{fix();c.placeholder=claveSug(b,E.PREFIJO[t.value],'FAM');};fix();c.placeholder=claveSug(b,E.PREFIJO[t.value],'FAM');}}

function impactoPrecio(b,clave,nuevo){const i=E.ins(b,clave);const antes=i.precio;const out={mat:[],proys:[]};
  const afect=E.conceptosAfectados(b,clave);
  const ps=S.proyectos.filter(p=>p.baseId===b.id);
  const before=afect.map(k=>[k,E.pie(E.cdConcepto(b,k),(ps[0]?ps[0].pie:E.pieBase(b))).pu]);
  const pt=ps.map(p=>calcP(b,p).total);
  i.precio=nuevo;
  before.forEach(([k,v],n)=>{const a=E.pie(E.cdConcepto(b,k),(ps[0]?ps[0].pie:E.pieBase(b))).pu;out.mat.push({clave:k,antes:v,despues:a});});
  ps.forEach((p,n)=>out.proys.push({nombre:p.nombre,antes:pt[n],despues:calcP(b,p).total}));
  i.precio=antes;return out;}
function actualizarPrecio(b,i,v0,prov0){if(i.mo){toast('El precio viene del catálogo de mano de obra; cambia la cuadrilla o desvincúlalo');go({v:'insumo',baseId:b.id,clave:i.clave});return;}
  const d=dialog(`<h2 class="paco-dialog-title">Nuevo precio · ${esc(i.clave)}</h2><p class="note">${esc(i.desc)} · hoy ${M(i.precio)} / ${esc(i.udm)}</p>
<div class="grid2"><div class="fld"><label>Proveedor</label><input class="paco-field" name="prov" list="provs" value="${esc(prov0??i.proveedores.find(p=>p.actual)?.nombre??'')}"><datalist id="provs">${provCat(b).map(n=>`<option value="${esc(n)}">`).join('')}</datalist></div>
<div class="fld"><label>Precio nuevo</label><input class="paco-field" name="precio" type="number" step="0.01" min="0" value="${v0??i.precio}"></div></div>
<h2 style="font-size:16px">Dónde impacta</h2><div id="imp" class="card"></div>`,async fd=>{
    const p=+fd.precio;if(!(p>=0))return;const prov=(fd.prov||'').trim()||'Sin proveedor';
    const antesP=i.precio,antesProv=i.proveedores.find(x=>x.actual)?.nombre||'—';
    if(p!==antesP)audit(b,i.clave,'Precio',M(antesP),M(p));
    if(prov!==antesProv)audit(b,i.clave,'Proveedor actual',antesProv,prov);
    const tot0=S.proyectos.filter(x=>x.baseId===b.id).map(x=>calcP(b,x).total);
    i.precio=p;i.fecha=hoy();i.est=false;i.proveedores.forEach(x=>x.actual=false);
    const ex=i.proveedores.find(x=>x.nombre===prov);if(ex){if(ex.precio!==p){ex.precio=p;ex.fecha=hoy();}ex.actual=true;i.fecha=ex.fecha;}else i.proveedores.push({nombre:prov,precio:p,fecha:hoy(),actual:true});
    S.proyectos.filter(x=>x.baseId===b.id).forEach((x,n)=>{const t=calcP(b,x).total;if(t!==tot0[n]&&!soloLectura(x)){x.historial.unshift({fecha:hoy(),quien:QUIEN,item:i.clave,que:'Precio de insumo recalculado',antes:M(tot0[n]),despues:M(t)});save('proy',x);}});
    await save('base',b);toast('Precio actualizado y recalculado');render();},'Aplicar');
  const upd=()=>{const v=+d.querySelector('[name=precio]').value;const im=impactoPrecio(b,i.clave,v);const df=(a,c)=>{const x=E.r(c-a);return `<span class="${x>0?'pos':x<0?'neg':''}">${x>0?'+':''}${M(x)}</span>`;};
    d.querySelector('#imp').innerHTML=`<table><tr><th>Matriz / presupuesto</th><th class="num">Antes</th><th class="num">Después</th><th class="num">Dif.</th></tr>${im.mat.map(x=>`<tr><td>${tag(x.clave)} <span class="muted">PU</span></td><td class="num">${M(x.antes)}</td><td class="num">${M(x.despues)}</td><td class="num">${df(x.antes,x.despues)}</td></tr>`).join('')}${im.proys.map(x=>`<tr class="tot"><td>${esc(x.nombre)} · total</td><td class="num">${M(x.antes)}</td><td class="num">${M(x.despues)}</td><td class="num">${df(x.antes,x.despues)}</td></tr>`).join('')||'<tr><td class="muted">No se usa en ningún concepto.</td></tr>'}</table>`;};
  d.querySelector('[name=precio]').oninput=upd;upd();}

function editCot(b,i,q){const nueva=!q;q=q||{nombre:'',precio:'',fecha:hoy(),nota:''};
  dialog(`<h2 class="paco-dialog-title">${nueva?'Nueva cotización':'Editar cotización'} · ${esc(i.clave)}</h2>${q.actual?'<p class="note">Es el proveedor actual: cambiar el precio aquí no cambia el presupuesto; usa "Actualizar precio".</p>':''}
<div class="fld"><label>Proveedor · del catálogo o nuevo</label><input class="paco-field" name="nombre" list="provc" required value="${esc(q.nombre)}"><datalist id="provc">${provCat(b).map(n=>`<option value="${esc(n)}">`).join('')}</datalist></div>
<div class="grid2"><div class="fld"><label>Precio / ${esc(i.udm)}</label><input class="paco-field" name="precio" type="number" step="0.01" min="0" required value="${q.precio}" ${q.actual?'disabled':''}></div><div class="fld"><label>Fecha</label><input class="paco-field" name="fecha" type="date" value="${esc(q.fecha||hoy())}"></div></div>
<div class="fld"><label>Notas</label><input class="paco-field" name="nota" value="${esc(q.nota||'')}" placeholder="Flete incluido, vigencia, mínimo…"></div>`,async fd=>{
    const n=(fd.nombre||'').trim();if(!n){toast('Falta el proveedor');return;}
    if(i.proveedores.some(p=>p!==q&&p.nombre===n)){toast('Ese proveedor ya tiene cotización');return;}
    const p=q.actual?q.precio:+fd.precio;if(!(p>=0)){toast('Precio no válido');return;}
    const antes=nueva?'—':q.nombre+' · '+M(q.precio);
    if(q.actual&&q.nombre!==n)audit(b,i.clave,'Proveedor actual',q.nombre,n);
    Object.assign(q,{nombre:n,precio:p,fecha:fd.fecha||hoy(),nota:fd.nota||''});if(nueva){q.actual=false;i.proveedores.push(q);}
    audit(b,i.clave,nueva?'Cotización agregada':'Cotización editada',antes,n+' · '+M(p));await save('base',b);render();});}
function hist(b,clave,creado){const h=b.historial[clave]||[];
  return `<div class="card"><table><tr><th>Fecha</th><th>Quién</th><th>Qué cambió</th><th>Antes</th><th>Después</th></tr>${h.map(x=>`<tr><td>${fmtF(x.fecha)}</td><td>${esc(x.quien)}</td><td>${esc(x.que)}</td><td>${esc(x.antes)}</td><td>${esc(x.despues)}</td></tr>`).join('')}
<tr><td>${fmtF(creado?.fecha)}</td><td>${esc(creado?.quien||'')}</td><td>Creado</td><td>—</td><td>${esc(creado?.nota||'')}</td></tr></table></div>`;}
function insumo(r,m){const b=base(r.baseId);const i=E.ins(b,r.clave);if(!i){go({v:'insumos',baseId:b.id},true);return;}
  const usos=E.usos(b,i.clave);const rec=i.receta&&i.receta.length;
  m.innerHTML=`<div class="crumb">${esc(b.nombre)} › Insumos › ${esc(i.clave)}</div><h1>${tag(i.clave)} ${esc(i.desc)}</h1>
<div class="kpis"><div class="kpi"><span>Tipo</span><b style="font-size:18px">${E.TIPOS[E.tipo(i.clave)]}</b></div><div class="kpi"><span>UdM</span><b style="font-size:18px">${esc(i.udm)}</b></div><div class="kpi"><span>Categoría › Subcategoría</span><b style="font-size:18px">${i.cat?esc(i.cat)+' › '+esc(i.sub):'Sin asignar'}</b></div><div class="kpi"><span>${rec?'Costo de su receta':'Precio actual'} · ${fmtF(i.fecha)}</span><b>${i.udm==='(%)tr'?'% trabajos':M(E.costo(b,i.clave))}</b></div></div>
<div class="bar">${rec||i.mo?'':`<button class="paco-button primary" id="ap">Actualizar precio</button>`}<button class="paco-button" id="ed">Editar datos</button>${rec?`<button class="paco-button" data-go="${G({v:'matriz',baseId:b.id,clave:i.clave})}">Ver receta</button>`:i.cat==='Por asignar'||E.tipo(i.clave)==='AUX'?`<button class="paco-button" id="mkrec">Capturar receta</button>`:''}</div>
<p class="note">Se usa en ${usos.length} matri${usos.length===1?'z':'ces'}: ${usos.map(u=>`<a href="#" data-go="${G({v:'matriz',baseId:b.id,clave:u.clave})}">${esc(u.clave)}</a>`).join(', ')||'ninguna'}.</p>
${rec?'':`<h2>Cotizaciones</h2><div class="card" style="overflow-x:auto"><table><tr><th>Proveedor</th><th class="num">Precio</th><th class="num">vs actual</th><th>Fecha</th><th>Notas</th><th></th></tr>${[...i.proveedores].sort((a,c)=>c.actual-a.actual).map(p=>{const k=i.proveedores.indexOf(p),d=difP(i,p);return `<tr><td>${esc(p.nombre)} ${p.actual?'<span class="pill">Actual</span>':''}</td><td class="num">${M(p.precio)}</td><td class="num">${p.actual?'':`<span class="${d<0?'neg':d>0?'pos':'muted'}">${d>0?'+':''}${d.toFixed(1)}%</span>`}</td><td>${fmtF(p.fecha)}</td><td class="muted" style="font-size:12px">${esc(p.nota||'')}</td><td style="white-space:nowrap">${p.actual?'':`<button class="paco-button primary" data-usar="${k}">Usar este</button> `}<button class="paco-button" data-cot="${k}">Editar</button>${p.actual?'':` <button class="paco-button ghost" data-del="${k}" aria-label="Quitar">Quitar</button>`}</td></tr>`;}).join('')||'<tr><td class="muted" colspan=6>Sin proveedor</td></tr>'}</table></div>
<div class="bar">${i.proveedores.length<3?'<button class="paco-button" id="addcot">+ Cotización</button>':'<span class="muted" style="font-size:13px">Máximo 3 cotizaciones; quita una para agregar otra.</span>'}</div>`}
${moInsumoCard(b,i)}<h2>Historial del insumo</h2>${hist(b,i.clave,i.creado)}<p class="note">El historial nunca se borra.</p>`;
  moInsumoBind(b,i);const ap=$('#ap');if(ap)ap.onclick=()=>actualizarPrecio(b,i);
  m.querySelectorAll('[data-usar]').forEach(x=>x.onclick=()=>{const q=i.proveedores[+x.dataset.usar];actualizarPrecio(b,i,q.precio,q.nombre);});
  m.querySelectorAll('[data-cot]').forEach(x=>x.onclick=()=>editCot(b,i,i.proveedores[+x.dataset.cot]));
  m.querySelectorAll('[data-del]').forEach(x=>x.onclick=async()=>{const q=i.proveedores[+x.dataset.del];if(!confirm('¿Quitar la cotización de '+q.nombre+'?'))return;i.proveedores.splice(+x.dataset.del,1);audit(b,i.clave,'Cotización quitada',q.nombre+' · '+M(q.precio),'—');await save('base',b);render();});
  const ac=$('#addcot');if(ac)ac.onclick=()=>editCot(b,i,null);$('#ed').onclick=()=>editInsumo(b,i);
  const mk=$('#mkrec');if(mk)mk.onclick=async()=>{i.receta=[];audit(b,i.clave,'Receta','sin receta','receta vacía');await save('base',b);go({v:'matriz',baseId:b.id,clave:i.clave});};}

// ---------- Matrices ----------

// ---------- Búsqueda (lupa) y typeahead ----------
const lupa=(r,ph)=>`<label class="lupa"><span aria-hidden="true">⌕</span><input class="paco-field no-lock" type="search" id="q" placeholder="${ph||'Buscar clave o palabra'}" value="${esc(r.q||'')}" autocomplete="off"></label>`;
function bindLupa(r){const qi=$('#q');if(!qi)return;qi.oninput=()=>{history.replaceState({r:{...r,q:qi.value,all:0}},'');clearTimeout(qi._t);qi._t=setTimeout(()=>{render();const n=$('#q');if(n){n.focus();n.setSelectionRange(n.value.length,n.value.length);}},200);};}
const LIMQ=300;const masBtn=(n,m)=>n>m?`<div class="bar"><button class="paco-button ghost" id="vermas">Mostrar los ${n} resultados</button><span class="muted">Se muestran ${m}; escribe clave o palabra para encontrar más rápido.</span></div>`:'';
function taHTML(id,ph,name){return `<span class="ta"><span class="ta-i" aria-hidden="true">⌕</span><input class="paco-field ta-q" id="${id}_q" placeholder="${ph}" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-label="${ph}"><input type="hidden" id="${id}" ${name?`name="${name}"`:''}><div class="ta-l" role="listbox" hidden></div></span>`;}
// items: ()=>[{clave,desc,udm,...}] · busca por clave o palabras; ↑↓ Enter; muestra 40 mejores de miles
function taBind(root,id,items,onPick){const q=root.querySelector('#'+id+'_q'),h=root.querySelector('#'+id);if(!q)return;const L=q.parentElement.querySelector('.ta-l');let res=[],k=0,tot=0;
  const paint=()=>{L.hidden=false;q.setAttribute('aria-expanded','true');L.innerHTML=res.length?res.map((x,j)=>`<div class="ta-o ${j===k?'on':''}" role="option" data-j="${j}">${tag(x.clave)}<span class="ta-d">${esc(x.desc||'')}</span><span class="ta-u muted">${esc(x.udm||'')}${x.precio!=null&&x.udm!=='(%)tr'?' · '+M(x.precio):''}</span></div>`).join('')+(tot>res.length?`<div class="ta-m muted">${tot-res.length} más · sigue escribiendo</div>`:''):'<div class="ta-m muted">Sin resultados</div>';const o=L.querySelector('.on');if(o)o.scrollIntoView({block:'nearest'});};
  const show=()=>{const v=q.value.trim();const all=items().filter(E.match(v));tot=all.length;res=E.rank(v,all).slice(0,40);k=0;paint();};
  const close=()=>{L.hidden=true;q.setAttribute('aria-expanded','false');};
  const pick=j=>{const x=res[j];if(!x)return;h.value=x.clave;q.value=x.clave+' · '+(x.desc||'');close();onPick&&onPick(x);};
  q.oninput=()=>{h.value='';show();};q.onfocus=()=>{if(!h.value)show();};q.onblur=()=>setTimeout(close,150);
  q.onkeydown=e=>{if(e.key==='Escape'&&!L.hidden){e.stopPropagation();e.preventDefault();close();return;}if(L.hidden&&e.key==='ArrowDown'){show();e.preventDefault();return;}if(L.hidden)return;
    if(e.key==='ArrowDown'){k=Math.min(k+1,res.length-1);paint();e.preventDefault();}else if(e.key==='ArrowUp'){k=Math.max(k-1,0);paint();e.preventDefault();}else if(e.key==='Enter'){e.preventDefault();pick(k);}};
  L.onmousedown=e=>{const o=e.target.closest('[data-j]');if(o){e.preventDefault();pick(+o.dataset.j);}};}
const GRUPOS=[['MAT','Materiales'],['MO','Mano de obra'],['TRA','Trabajos (destajos)'],['HER','Herramienta'],['CAR','Cargos %'],['EQ','Equipo'],['FLE','Fletes'],['AUX','Auxiliares'],['SUB','Subcontratos'],['CON','Conceptos']];
function matriz(r,m){const b=base(r.baseId);if(E.con(b,r.clave)){go({v:'conceptos',baseId:b.id,q:r.clave,open:r.clave},true);return;}const c=E.ins(b,r.clave);if(!c){go({v:'conceptos',baseId:b.id},true);return;}
  const esCon=!!E.con(b,r.clave);const lin=esCon?c.lineas:c.receta||[];const L=E.lineas(b,lin);const cd=E.r(L.reduce((s,l)=>s+l.importe,0));
  const p=S.proyectos.find(x=>x.baseId===b.id);const pie=p?p.pie:E.pieBase(b);
  const usos=[];if(esCon&&p)E.walk(p.arbol,(n,d,par)=>{if(n.clave===c.clave)usos.push(`${par?par.nombre:''} (${qn(n.cantidad)} ${c.udm})`);});
  E.usos(b,c.clave).forEach(u=>usos.push('dentro de '+u.clave));
  b.insumos.filter(a=>a.receta&&JSON.stringify(a.receta)===JSON.stringify(lin)&&a.clave!==c.clave).forEach(a=>E.usos(b,a.clave).forEach(u=>usos.push(`dentro de ${u.clave} vía ${a.clave}`)));
  const fila=(l,k)=>`<tr><td style="white-space:nowrap">${l.ins?.receta?`<a href="#" data-go="${G({v:'matriz',baseId:b.id,clave:l.clave})}">${tag(l.clave)}</a>`:`<a href="#" data-go="${G({v:'insumo',baseId:b.id,clave:l.clave})}">${tag(l.clave)}</a>`}</td><td>${esc(l.ins?.desc||'¿clave inexistente?')}${l.ins?.sinReceta?' <span class="pill warn">sin receta</span>':''}</td><td>${esc(l.ins?.udm||'')}</td>
<td class="num"><input class="cant" type="number" step="any" data-k="${k}" value="${l.cantidad}"></td><td class="num">${M(l.costo)}</td><td class="num">${M(l.importe)}</td><td><button class="tog" title="Quitar" data-rm="${k}">✕</button></td></tr>`;
  let body='';GRUPOS.forEach(([t,n])=>{const g=L.map((l,k)=>[l,k]).filter(([l])=>l.tipo===t);if(!g.length)return;body+=`<tr class="g1"><td colspan=5><b>${n}</b></td><td class="num"><b>${M(g.reduce((s,[l])=>s+l.importe,0))}</b></td><td></td></tr>`+g.map(([l,k])=>fila(l,k)).join('');});
  const pp=E.pie(cd,pie);
  m.innerHTML=`<div class="crumb">${esc(b.nombre)} › Matrices › ${esc(c.clave)}</div><h1>${tag(c.clave)} ${esc(c.desc)}</h1>
<p class="note">UdM: ${esc(c.udm)}${usos.length?' · se usa en '+usos.map(esc).join(', '):''}${usos.length>1?' · <span class="pill warn">'+usos.length+' usos</span>':''}</p>
<div class="card"><table><tr><th>Clave</th><th>Descripción</th><th>UdM</th><th class="num">Cantidad</th><th class="num">Costo</th><th class="num">Importe</th><th></th></tr>${body||'<tr><td colspan=7 class="muted">Sin líneas. Agrega insumos o auxiliares.</td></tr>'}
<tr class="tot"><td colspan=5>Costo directo · ${L.length} líneas</td><td class="num">${M(cd)}</td><td></td></tr></table></div>
<div class="bar">${taHTML('addk','+ Insumo: clave o palabra…')}<input class="cant" id="addq" type="number" step="any" value="1" aria-label="Cantidad"><button class="paco-button" id="addb">Agregar</button></div>
<p class="note">Los cargos % (herramienta, EPP, IMSS) se calculan sobre el total de trabajos de esta matriz. La tasa va en la línea.</p>
${esCon?`<h2>Pie de precio${p?' de '+esc(p.nombre.split(' ')[0]):''}</h2><div class="card" style="max-width:420px"><table>
<tr><td>Costo directo</td><td class="num">${M(pp.cd)}</td></tr><tr><td>Indirectos oficina ${pie.io}%</td><td class="num">${M(pp.io)}</td></tr><tr><td>Indirectos campo ${pie.ic}%</td><td class="num">${M(pp.ic)}</td></tr><tr><td>Subtotal</td><td class="num">${M(pp.sub)}</td></tr><tr><td>Financiamiento ${pie.fin}%</td><td class="num">${M(pp.fin)}</td></tr><tr><td>Utilidad ${pie.util}%</td><td class="num">${M(pp.util)}</td></tr><tr><td>Cargos adicionales ${pie.adic}%</td><td class="num">${M(pp.adic)}</td></tr><tr class="tot"><td>PU</td><td class="num">${M(pp.pu)}</td></tr></table></div>`:''}
<h2>Historial</h2>${hist(b,c.clave,c.creado)}`;
  const commit=async(que,a,d)=>{audit(b,c.clave,que,a,d);await save('base',b);render();};
  m.querySelectorAll('input.cant[data-k]').forEach(x=>x.onchange=()=>{const l=lin[+x.dataset.k];const v=+x.value;if(!(v>=0)){x.value=l.cantidad;return;}const a=l.cantidad;l.cantidad=v;commit('Cantidad de '+l.clave,a,v);});
  m.querySelectorAll('[data-rm]').forEach(x=>x.onclick=()=>{const l=lin[+x.dataset.rm];if(!confirm('¿Quitar '+l.clave+' de la matriz?'))return;lin.splice(+x.dataset.rm,1);commit('Línea quitada',l.clave+' × '+l.cantidad,'—');});
  taBind(m,'addk',()=>b.insumos.filter(i=>i.clave!==c.clave),()=>{const q=$('#addq');q.focus();q.select();});$('#addq').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('#addb').click();}};
  $('#addb').onclick=()=>{const k=$('#addk').value,q=+$('#addq').value;if(!k){toast('Busca y elige un insumo');$('#addk_q').focus();return;}if(!(q>0))return;lin.push({clave:k,cantidad:q});commit('Línea agregada','—',k+' × '+q);};}

// ---------- Conceptos ----------

// ---------- Conceptos (cada uno con su matriz / APU) ----------
function matrizInline(b,c,pie){const lin=c.lineas;const L=E.lineas(b,lin);const cd=E.r(L.reduce((s,l)=>s+l.importe,0));const pp=E.pie(cd,pie);
  const rend=l=>(['MO','EQ','TRA'].includes(l.tipo)&&l.cantidad>0)?`${qn(E.r(1/l.cantidad))} <span class="muted">${esc(c.udm)}/${esc(l.ins?.udm||'')}</span>`:'<span class="muted">—</span>';
  const fila=(l,k)=>`<tr><td style="white-space:nowrap">${l.ins?.receta?`<a href="#" data-go="${G({v:'matriz',baseId:b.id,clave:l.clave})}">${tag(l.clave)}</a>`:`<a href="#" data-go="${G({v:'insumo',baseId:b.id,clave:l.clave})}">${tag(l.clave)}</a>`}</td><td>${esc(l.ins?.desc||'¿clave inexistente?')}</td><td>${esc(l.ins?.udm||'')}</td>
<td class="num"><input class="cant" type="number" step="any" data-k="${k}" value="${l.cantidad}" aria-label="Cantidad ${esc(l.clave)}"></td><td class="num hide-m">${rend(l)}</td><td class="num">${M(l.costo)}</td><td class="num">${M(l.importe)}</td><td><button class="tog" title="Quitar" data-rm="${k}">✕</button></td></tr>`;
  let body='';GRUPOS.forEach(([t,n])=>{const g=L.map((l,k)=>[l,k]).filter(([l])=>l.tipo===t);if(!g.length)return;body+=`<tr class="g1"><td colspan=6><b>${n}</b></td><td class="num"><b>${M(g.reduce((s,[l])=>s+l.importe,0))}</b></td><td></td></tr>`+g.map(([l,k])=>fila(l,k)).join('');});
  return `<div class="xbody mx"><div class="grid2 mxhead"><div class="fld"><label>Descripción</label><input class="paco-field" id="cdesc" value="${esc(c.desc)}"></div><div class="fld"><label>Unidad</label><input class="paco-field" id="cudm" value="${esc(c.udm)}" style="max-width:120px"></div></div>
<div style="overflow-x:auto"><table class="mt2"><tr><th>Insumo</th><th>Descripción</th><th>UdM</th><th class="num">Cantidad</th><th class="num hide-m">Rendimiento</th><th class="num">Costo</th><th class="num">Importe</th><th></th></tr>${body||'<tr><td colspan=8 class="muted">Matriz vacía. Agrega insumos o auxiliares.</td></tr>'}
<tr class="tot"><td colspan=6>Costo directo · ${L.length} líneas</td><td class="num">${M(cd)}</td><td></td></tr>
<tr><td colspan=6 class="muted">Pie de precio (FSC ${E.fsc(pie).toFixed(4)}): indirectos ${pie.io}% + ${pie.ic}%, financiamiento ${pie.fin}%, utilidad ${pie.util}%, adicionales ${pie.adic}%</td><td class="num"><b>${M(pp.pu)}</b></td><td></td></tr></table></div>
<div class="bar" style="margin:10px 0 0">${taHTML('addk','+ Insumo: clave o palabra…')}<input class="cant" id="addq" type="number" step="any" value="1" aria-label="Cantidad"><button class="paco-button" id="addb">Agregar</button></div>
<details class="mas"><summary>Historial</summary>${hist(b,c.clave,c.creado)}</details></div>`;}
function conceptos(r,m){const QM=E.match(r.q);
  const all=bs(r).flatMap(b=>b.conceptos.filter(QM).map(c=>[b,c]));const ord=r.q?E.rank(r.q,all.map(x=>({clave:x[1].clave,x}))).map(y=>y.x):all;const list=ord.slice(0,r.all?1e9:LIMQ);
  const b0=base(isAll(r)?S.bases[0]?.id:r.baseId);const pieOf=b=>{const p=S.proyectos.find(x=>x.baseId===b.id);return p?p.pie:E.pieBase(b);};
  const CMT=r._p?cmtPorClave(r._p):null;const okey=(b,c)=>b.id+':'+c.clave,isOpen=(b,c)=>r.open===c.clave&&(isAll(r)?r.ob===b.id||!r.ob:true);
  m.innerHTML=`<div class="crumb">Conceptos</div><h1>Conceptos</h1><div class="bar">${lupa(r,'Buscar clave o palabra')}${baseSel(r)}<button class="paco-button primary" data-go="${G({v:'nuevoConcepto',baseId:b0.id})}">+ Nuevo concepto</button></div>
<div class="card ctw"><table class="ctab2"><thead><tr><th class="cc-ch"></th><th class="cc-k">Clave</th><th>Descripción</th>${isAll(r)?'<th>Base</th>':''}<th class="cc-u">Unidad</th><th class="num cc-n">Insumos</th><th class="num cc-m">CD</th><th class="num cc-m">PU</th>${CMT?'<th class="num cc-n">Com.</th>':''}<th class="cc-e"></th></tr></thead><tbody>${list.map(([b,c])=>{const pie=pieOf(b);const cd=E.cdConcepto(b,c.clave);const op=isOpen(b,c);const nc=CMT?(CMT[c.clave]||0):0;return `<tr class="xhead ${op?'open':''}" data-xo="${esc(okey(b,c))}" role="button" tabindex="0" aria-expanded="${op}"><td class="cc-ch"><span class="chev">›</span></td><td class="mono">${esc(c.clave)}</td><td class="cc-d">${esc(c.desc)}</td>${isAll(r)?`<td class="muted">${esc(b.nombre)}</td>`:''}<td>${esc(c.udm)}</td><td class="num">${c.lineas.length}</td><td class="num muted">${M(cd)}</td><td class="num"><b>${M(E.pie(cd,pie).pu)}</b></td>${CMT?`<td class="num">${nc||''}</td>`:''}<td class="cc-e"><button class="paco-button xedit" data-xed="${esc(okey(b,c))}">Editar</button></td></tr>${op?`<tr class="xopen"><td colspan="${9+(isAll(r)?1:0)+(CMT?1:0)}">${matrizInline(b,c,pie)}</td></tr>`:''}`;}).join('')||`<tr><td colspan="9" class="muted">${r.q?'Nada con esa búsqueda.':'Esta base aún no tiene conceptos.'}</td></tr>`}</tbody></table></div>${masBtn(ord.length,list.length)}
<p class="note">${ord.length} conceptos${r.q?' con «'+esc(r.q)+'»':''}. Abre un concepto para ver y editar su matriz (insumos, cantidades, rendimientos e importes). PU con el pie de precio ${(()=>{const p=S.proyectos.find(x=>x.baseId===b0.id);return p?'de '+esc(p.nombre.split(' ')[0]):'por omisión';})()}.</p>`;
  bindBaseSel(r);bindLupa(r);const vm=$('#vermas');if(vm)vm.onclick=()=>go({...r,all:1},true);
  const tog=(k,force)=>{const [bid,...cl]=k.split(':');const clave=cl.join(':');keepScroll(()=>{history.replaceState({r:{...r,open:(r.open===clave&&!force)?null:clave,ob:bid}},'');render();});};
  m.querySelectorAll('[data-xo]').forEach(x=>{x.onclick=e=>{if(e.target.closest('button,a'))return;tog(x.dataset.xo);};x.onkeydown=e=>{if(e.target!==x)return;if(e.key==='Enter'||e.key===' '){e.preventDefault();tog(x.dataset.xo);}};});
  m.querySelectorAll('[data-xed]').forEach(x=>x.onclick=()=>{tog(x.dataset.xed,true);const d=$('#cdesc');if(d)d.focus();});
  const row=list.find(([b,c])=>isOpen(b,c));if(!row)return;const [b,c]=row;const lin=c.lineas;
  const commit=async(que,a,d)=>{audit(b,c.clave,que,a,d);await save('base',b);keepScroll(render);};
  const ds=$('#cdesc'),us=$('#cudm');ds.onchange=()=>{const v=ds.value.trim();if(!v||v===c.desc){ds.value=c.desc;return;}const a=c.desc;c.desc=v;commit('Descripción',a,v);};
  us.onchange=()=>{const v=us.value.trim();if(!v||v===c.udm){us.value=c.udm;return;}const a=c.udm;c.udm=v;commit('Unidad',a,v);};
  m.querySelectorAll('.mx input.cant[data-k]').forEach(x=>x.onchange=()=>{const l=lin[+x.dataset.k];const v=+x.value;if(!(v>=0)){x.value=l.cantidad;return;}const a=l.cantidad;l.cantidad=v;commit('Cantidad de '+l.clave,a,v);});
  m.querySelectorAll('.mx [data-rm]').forEach(x=>x.onclick=()=>{const l=lin[+x.dataset.rm];if(!confirm('¿Quitar '+l.clave+' de la matriz?'))return;lin.splice(+x.dataset.rm,1);commit('Línea quitada',l.clave+' × '+l.cantidad,'—');});
  taBind(m,'addk',()=>b.insumos,()=>{const q=$('#addq');q.focus();q.select();});$('#addq').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('#addb').click();}};
  $('#addb').onclick=()=>{const k=$('#addk').value,q=+$('#addq').value;if(!k){toast('Busca y elige un insumo');$('#addk_q').focus();return;}if(!(q>0))return;lin.push({clave:k,cantidad:q});commit('Línea agregada','—',k+' × '+q);};}
function nuevoConcepto(r,m){const b=base(r.baseId);
  const TP=[...E.TIPOS_INS.filter(t=>t!=='CAR'),'CON'].map(t=>[t,E.TIPOS[t]]);
  m.innerHTML=`<div class="crumb">${esc(b.nombre)} › <b>Nuevo concepto</b></div>
<form id="fc" class="fform"><div class="fhead"><button type="button" class="back" data-go='${G({v:'conceptos',baseId:b.id})}'>‹ Volver</button><div class="fid"><span class="mono big" id="fcid">5…</span><span class="muted" id="fcsub">Concepto · m2</span></div><span class="grow"></span><span class="faltan" id="fcf"></span><button class="paco-button primary" id="fcsave">Guardar</button></div>
<div class="fbody"><div class="fld"><label>Tipo <em>*</em></label><div class="tipos">${TP.map(([t,n])=>`<span class="tipo ${t==='CON'?'on':'off'}"><i></i>${n}</span>`).join('')}</div></div>
<div class="fld"><label>Clave <em>*</em> <span class="muted">· empieza con 5 · formato ${esc(claveSug(b,'5','MB'))}</span></label><input class="paco-field" name="clave" required value="5"></div>
<div class="fld"><label>Descripción <em>*</em></label><input class="paco-field" name="desc" required placeholder="Muro de block hueco de concreto 15x20x40"></div>
<div class="fld"><label>UdM <em>*</em> <span class="muted">· del catálogo de unidades de la base</span></label><select class="paco-field" name="udm" data-udmnew>${E.UDM.filter(u=>u[0]!=='(%)tr').map(([u,n])=>`<option value="${esc(u)}" ${u==='m2'?'selected':''}>${esc(u)} · ${esc(n)}</option>`).join('')}<option value="__new">＋ Nueva UdM…</option></select></div>
<div class="fld"><label>Matriz <em>*</em> <span class="muted">· copiar de un concepto o empezar vacía</span></label>${taHTML('copia','Matriz vacía · o busca un concepto para copiar','copia')}<div class="mprev" id="mprev"></div></div>
<details class="mas"><summary>Más detalles</summary><p class="note">Categoría y subcategoría FIMA salen de cada insumo de la matriz.</p></details>
<div class="shared"><b>Compartido en la base</b><span class="muted">Lo pueden usar todos los proyectos que usan ${esc(b.nombre)}.</span></div></div></form>`;
  const F=$('#fc');const upd=()=>{const fd=Object.fromEntries(new FormData(F));$('#fcid').textContent=(fd.clave||'5').toUpperCase();$('#fcsub').textContent='Concepto · '+fd.udm;
    const miss=[fd.clave.trim().length>1,fd.desc.trim(),fd.udm,true].filter(x=>x).length;$('#fcf').innerHTML=miss<4?`! ${miss}/4`:'';$('#fcsave').classList.toggle('ready',miss===4);
    const src=fd.copia?E.con(b,fd.copia):null;$('#mprev').innerHTML=src?`<table class="mt">${E.lineas(b,src.lineas).slice(0,8).map(l=>`<tr><td>${tag(l.clave)} <span class="muted">· ${esc(l.cantidad)}</span></td><td class="num">${M(l.importe)}</td></tr>`).join('')}<tr class="tot"><td>Costo directo · ${src.lineas.length} líneas</td><td class="num">${M(E.cdConcepto(b,src.clave))}</td></tr></table>`:'';};
  F.oninput=upd;F.onchange=upd;taBind(F,'copia',()=>b.conceptos,upd);upd();
  $('#fc').onsubmit=async e=>{e.preventDefault();const fd=Object.fromEntries(new FormData(e.target));let k=fd.clave.trim().toUpperCase();if(k[0]!=='5')k='5'+k;
    if(k.length<2||E.con(b,k)||E.ins(b,k)){toast('Clave vacía o repetida');return;}
    const src=fd.copia?E.con(b,fd.copia):null;b.conceptos.push({clave:k,desc:fd.desc,udm:fd.udm,lineas:src?JSON.parse(JSON.stringify(src.lineas)):[],creado:{quien:QUIEN,fecha:hoy(),nota:src?'Copiado de '+src.clave:'Capturado a mano'}});
    audit(b,k,'Creado','—',fd.desc);await save('base',b);go({v:'conceptos',baseId:b.id,q:k,open:k},true);};}

// ---------- Proveedores ----------
function proveedores(r,m){const b=base(r.baseId);const P={};bs(r).forEach(b=>b.insumos.forEach(i=>i.proveedores.forEach(p=>{(P[p.nombre]=P[p.nombre]||{n:0,act:0,cot:0,ult:'',bases:new Set()});P[p.nombre].bases.add(b.nombre);P[p.nombre].n++;if(p.actual)P[p.nombre].act++;else P[p.nombre].cot++;if(p.fecha>P[p.nombre].ult)P[p.nombre].ult=p.fecha;})));
  m.innerHTML=`<div class="crumb">${crumbB(r)} › Proveedores</div><h1>Proveedores</h1><div class="bar">${baseSel(r)}<span class="grow"></span><button class="paco-button" disabled>Mandar a cotizar · Próximamente</button></div>
<div class="card"><table><tr>${bth(r)}<th>Proveedor</th><th class="num">Proveedor actual de</th><th class="num">En cotizaciones</th><th class="num">Total insumos</th><th>Último precio</th></tr>${Object.entries(P).sort((a,b)=>b[1].act-a[1].act||b[1].n-a[1].n).map(([n,x])=>`<tr>${isAll(r)?`<td>${[...x.bases].map(esc).join(', ')}</td>`:''}<td>${esc(n)}</td><td class="num">${x.act}</td><td class="num">${x.cot}</td><td class="num">${x.n}</td><td>${fmtF(x.ult)}</td></tr>`).join('')}</table></div>
<p class="note">Los proveedores se dan de alta al actualizar el precio o capturar una cotización en la ficha del insumo. "En cotizaciones" = insumos donde tiene precio pero no es el actual.</p>`;bindBaseSel(r);}

// ---------- Proyectos ----------
function proyectos(r,m){m.innerHTML=`<div class="crumb">Proyectos · Constructora Ejemplo</div><h1>Proyectos</h1>
<div class="bar"><span class="grow"></span><button class="paco-button" id="opus">Importar de Opus</button><input type="file" id="opusf" accept=".bak,.zip" hidden><button class="paco-button primary" id="np">+ Proyecto</button></div>
<div class="card"><table><tr><th>Clave</th><th>Nombre</th><th class="hide-m">Cliente</th><th class="hide-m">Ubicación</th><th class="num">Presup.</th><th class="num">Total del vigente</th></tr>
${S.obras.filter(veObra).map(o=>{const ps=presDe(o),v=ps.find(p=>p.vigente);return `<tr class="click" data-go="${G({v:'obra',obraId:o.id})}"><td class="mono"><b>${esc(o.clave)}</b></td><td>${esc(o.nombre)}</td><td class="hide-m">${esc(o.cliente)}</td><td class="hide-m">${esc(o.ubicacion)}</td><td class="num">${ps.length}</td><td class="num">${v?M(calcP(base(v.baseId),v).total)+'<div class="muted" style="font-size:11px">'+esc(v.version)+'</div>':'<span class="muted">sin vigente</span>'}</td></tr>`;}).join('')||'<tr><td colspan=6 class="muted">Sin proyectos.</td></tr>'}</table></div>`;
  $('#opus').onclick=()=>dialog(`<h2 class="paco-dialog-title">Importar de Opus</h2><p>La importación de respaldos de Opus (.bak / .zip) necesita el servidor y está disponible en la versión completa.</p><p class="note">Esta demo corre solo en tu navegador, con datos de ejemplo.</p>`,null,'');$('#opusf').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)importarOpus(f);};
  $('#np').onclick=()=>dialog(`<h2 class="paco-dialog-title">Nuevo proyecto</h2><div class="grid2"><div class="fld"><label>Clave</label><input class="paco-field" name="clave" required placeholder="E61S"></div><div class="fld"><label>Nombre</label><input class="paco-field" name="nombre" required></div></div>
<div class="grid2"><div class="fld"><label>Cliente</label><input class="paco-field" name="cliente"></div><div class="fld"><label>Ubicación</label><input class="paco-field" name="ubicacion"></div></div>`,async fd=>{
    const clave=(fd.clave||'').trim().toUpperCase(),nombre=(fd.nombre||'').trim();if(!clave||!nombre){toast('Falta clave o nombre');return;}if(S.obras.some(o=>o.clave===clave)){toast('Esa clave ya existe');return;}
    const o={id:E.uid(),clave,nombre,cliente:(fd.cliente||'').trim(),ubicacion:(fd.ubicacion||'').trim(),equipo:esAdmin()?{}:{[yo().id]:'Presupuestador'},creado:{quien:QUIEN,fecha:hoy()}};S.obras.push(o);await save('obra',o);go({v:'obra',obraId:o.id});},'Crear');}
function obraView(r,m){const o=obra(r.obraId);if(!o||!veObra(o)){go({v:'proyectos'},true);return;}const ps=presDe(o);const tab=['config','paquetes'].includes(r.tab)?r.tab:'presupuestos';
  const head=`<div class="crumb"><a href="#" data-go="${G({v:'proyectos'})}">Proyectos</a> › ${esc(o.clave)}</div><h1>${esc(o.clave)} · ${esc(o.nombre)}</h1>
<p class="note">${[o.cliente&&'Cliente: '+esc(o.cliente),o.ubicacion&&'Ubicación: '+esc(o.ubicacion)].filter(Boolean).join(' · ')||'Sin cliente ni ubicación'} · <a href="#" id="edo">Editar</a></p>
<div class="tabs">${[['presupuestos','Presupuestos ('+ps.length+')'],['paquetes','Paquetes ('+(o.paquetes||[]).length+')'],['config','Configuración']].map(([k,l])=>`<button class="${k===tab?'on':''}" data-ot="${k}">${l}</button>`).join('')}</div>`;
  const bindHead=()=>{m.querySelectorAll('[data-ot]').forEach(x=>x.onclick=()=>go({v:'obra',obraId:o.id,tab:x.dataset.ot},true));
  $('#edo').onclick=e=>{e.preventDefault();dialog(`<h2 class="paco-dialog-title">Editar ${esc(o.clave)}</h2><div class="fld"><label>Nombre</label><input class="paco-field" name="nombre" required value="${esc(o.nombre)}"></div><div class="grid2"><div class="fld"><label>Cliente</label><input class="paco-field" name="cliente" value="${esc(o.cliente)}"></div><div class="fld"><label>Ubicación</label><input class="paco-field" name="ubicacion" value="${esc(o.ubicacion)}"></div></div>`,async fd=>{o.nombre=fd.nombre.trim()||o.nombre;o.cliente=fd.cliente.trim();o.ubicacion=fd.ubicacion.trim();await save('obra',o);render();});};};
  if(tab==='config'){obraConfig(o,m,head);bindHead();return;}
  if(tab==='paquetes'){obraPaq(o,m,head,r);bindHead();return;}
  m.innerHTML=head+`<div class="bar"><b>Presupuestos</b><span class="grow"></span><button class="paco-button primary" id="npr">+ Presupuesto</button></div>
<div class="card"><table><tr><th>Versión</th><th>Estatus</th><th class="num">Total sin IVA</th><th class="hide-m">Fecha</th><th></th></tr>
${ps.map(p=>{const b=base(p.baseId);return `<tr class="click" data-go="${G({v:'proy',proyId:p.id,tab:'presupuesto'})}"><td><b>${esc(p.version)}</b>${p.vigente?' <span class="pill">Vigente</span>':''}<div class="muted" style="font-size:12px">${esc(p.nombre)}</div></td><td>${pillE(p.estatus)}</td><td class="num">${M(calcP(b,p).total)}</td><td class="hide-m">${fmtF(p.fecha)}</td><td class="num">${p.vigente?'':`<button class="paco-button ghost" data-vig="${p.id}">Marcar vigente</button>`}</td></tr>`;}).join('')||'<tr><td colspan=5 class="muted">Este proyecto aún no tiene presupuestos.</td></tr>'}</table></div>
<p class="note">Solo un presupuesto por proyecto es el vigente; es el que cuenta en la lista de proyectos.</p>`;
  m.querySelectorAll('[data-vig]').forEach(x=>x.onclick=async e=>{e.stopPropagation();await marcarVigente(proy(x.dataset.vig));render();});
  bindHead();
  $('#npr').onclick=()=>nuevoPresupuesto(o);}
// ---------- Configuración del proyecto: hereda de la organización, se sobrescribe campo por campo ----------
const PKS=[['io','Indirectos de oficina','Costo directo'],['ic','Indirectos de campo','Costo directo'],['fin','Financiamiento','Subtotal (CD + indirectos)'],['util','Utilidad','Subtotal (CD + indirectos)'],['adic','Cargos adicionales','Subtotal (CD + indirectos)']];
const orgVal=()=>({...E.pieBase(null),vista:'sc'});
function cfgObra(o){const c=(o&&o.cfg)||{},g=orgVal(),v={},src={};['io','ic','fin','util','adic','iva','vista'].forEach(k=>{const own=c[k]!==undefined&&c[k]!==null&&c[k]!=='';v[k]=own?c[k]:g[k];src[k]=own?'proyecto':'org';});
  const bOk=c.baseId&&base(c.baseId);v.baseId=bOk?c.baseId:(S.bases[0]||{}).id;src.baseId=bOk?'proyecto':'org';v.pie={io:+v.io,ic:+v.ic,fin:+v.fin,util:+v.util,adic:+v.adic,iva:+v.iva};return {v,src,g};}
function pieProyecto(o,b){const x=cfgObra(o);return {...E.pieBase(b),...Object.fromEntries(Object.entries(x.v.pie).filter(([k])=>x.src[k]==='proyecto'))};}
function obraConfig(o,m,head){const ed=['Admin','Presupuestador'].includes(rolEn(o.id));const {v,src,g}=cfgObra(o);const dis=ed?'':'disabled';
  const her=k=>src[k]==='proyecto'?`<span class="pill adj">Propio del proyecto</span>${ed?` <button class="lnk" data-rs="${k}" title="Volver al valor de la organización">Restablecer</button>`:''}`:'<span class="pill inh">Heredado de la organización</span>';
  const fila=(k,l,s)=>`<tr><td>${l}${s?`<div class="muted" style="font-size:11.5px">sobre ${s}</div>`:''}</td><td class="num"><input class="paco-field num" type="number" step="0.01" min="0" data-pk="${k}" value="${v[k]}" ${dis}> %</td><td class="num muted">${g[k]}%</td><td>${her(k)}</td></tr>`;
  const nOwn=Object.values(src).filter(x=>x==='proyecto').length;const ps=presDe(o);const dist=ps.filter(p=>!soloLectura(p)&&[...PKS.map(x=>x[0]),'iva'].some(k=>+p.pie[k]!==+v.pie[k]));
  m.innerHTML=head+`<p class="note">${ed?'Los valores se heredan de la Configuración de la organización hasta que los cambies aquí. Los presupuestos nuevos de '+esc(o.clave)+' toman estos valores.':'Solo lectura: solo Admin o Presupuestador del proyecto cambian la configuración.'} ${nOwn?`<b>${nOwn} valor${nOwn>1?'es':''} propio${nOwn>1?'s':''}.</b>`:'Todo heredado.'}</p>
<div class="cfg no-lock">
<section class="card cfgs"><h3>Pie de precio (factor de sobrecosto)</h3><p class="muted">Se aplica sobre el costo directo de cada concepto. Interruptor CD/SC y exportaciones usan el factor del presupuesto.</p>
<table class="cfgt"><tr><th>Cargo</th><th class="num">Proyecto</th><th class="num">Organización</th><th></th></tr>${PKS.map(([k,l,s])=>fila(k,l,s)).join('')}
<tr class="tot"><td>Factor de sobrecosto</td><td class="num" id="pc-fsc">${E.fsc(v.pie).toFixed(4)}</td><td class="num muted">${E.fsc(g).toFixed(4)}</td><td></td></tr></table></section>
<section class="card cfgs"><h3>Impuestos</h3><p class="muted">IVA que se suma al total de los presupuestos de este proyecto (p. ej. 8% en zona fronteriza).</p>
<table class="cfgt"><tr><th></th><th class="num">Proyecto</th><th class="num">Organización</th><th></th></tr>${fila('iva','IVA')}</table></section>
${moObraSection(o,ed)}
<section class="card cfgs"><h3>Vista</h3>
<table class="cfgt"><tr hidden><td>Datos por omisión</td><td><select class="paco-field" id="pc-base" ${dis}>${S.bases.map(b=>`<option value="${b.id}" ${b.id===v.baseId?'selected':''}>${esc(b.nombre)}</option>`).join('')}</select></td><td>${her('baseId')}</td></tr>
<tr><td>Vista de precios al abrir</td><td><select class="paco-field" id="pc-vista" ${dis}><option value="sc" ${v.vista==='sc'?'selected':''}>Con sobrecosto (SC)</option><option value="cd" ${v.vista==='cd'?'selected':''}>Costo directo (CD)</option></select></td><td>${her('vista')}</td></tr></table></section>
</div>
${ps.length?`<p class="note">${dist.length?`${dist.length} presupuesto${dist.length>1?'s':''} editable${dist.length>1?'s':''} con un pie de precio distinto al del proyecto (${dist.map(p=>esc(p.version)).join(', ')}).${ed?' <button class="paco-button ghost sm" id="pc-apl">Aplicar a esos presupuestos</button>':''}`:'Los presupuestos editables del proyecto usan este pie de precio.'} Los aprobados o contratados no cambian.</p>`:`<p class="note">Este proyecto aún no tiene presupuestos; el primero que crees tomará estos valores.</p>`}
${ed&&nOwn?'<div class="bar"><span class="grow"></span><button class="paco-button ghost" id="pc-rsall">Restablecer todo a la organización</button></div>':''}`;
  moObraBind(o,m,ed);if(!ed)return;
  const put=async(k,val,lbl)=>{o.cfg={...(o.cfg||{})};if(val===undefined)delete o.cfg[k];else o.cfg[k]=val;if(!Object.keys(o.cfg).length)delete o.cfg;await save('obra',o);render();};
  m.querySelectorAll('[data-pk]').forEach(x=>x.onchange=()=>{const k=x.dataset.pk,n=+x.value;if(!(n>=0)){x.value=v[k];toast('Valor no válido');return;}put(k,+n===+g[k]?undefined:n);});
  m.querySelectorAll('[data-pk]').forEach(x=>x.oninput=()=>{const t={...v.pie};m.querySelectorAll('[data-pk]').forEach(y=>{if(y.dataset.pk in t)t[y.dataset.pk]=+y.value;});$('#pc-fsc').textContent=E.fsc(t).toFixed(4);});
  $('#pc-base').onchange=e=>put('baseId',e.target.value===(S.bases[0]||{}).id?undefined:e.target.value);
  $('#pc-vista').onchange=e=>put('vista',e.target.value==='sc'?undefined:e.target.value);
  m.querySelectorAll('[data-rs]').forEach(x=>x.onclick=()=>{put(x.dataset.rs,undefined);toast('Restablecido al valor de la organización');});
  const ra=$('#pc-rsall');if(ra)ra.onclick=async()=>{delete o.cfg;await save('obra',o);toast('Configuración del proyecto restablecida');render();};
  const ap=$('#pc-apl');if(ap)ap.onclick=async()=>{for(const p of dist){const B=base(p.baseId),np=pieProyecto(o,B);[...PKS,['iva','IVA']].forEach(([k,l])=>{if(+p.pie[k]!==+np[k]){logP(p,'Pie de precio',l,p.pie[k]+'%',np[k]+'% (proyecto)');p.pie[k]=np[k];}});await save('proy',p);}toast('Pie de precio aplicado a '+dist.length+' presupuesto'+(dist.length>1?'s':''));render();};}
async function marcarVigente(p){for(const x of S.proyectos.filter(x=>x.obraId===p.obraId&&x.vigente&&x!==p)){x.vigente=false;logP(x,'Presupuesto','Vigente','sí','no');await save('proy',x);}
  if(!p.vigente){p.vigente=true;logP(p,'Presupuesto','Vigente','no','sí');await save('proy',p);}toast('Versión '+p.version+' es la vigente');}
function duplicarPres(src,o,version,baseId){const c=JSON.parse(JSON.stringify(src));c.id=E.uid();c.obraId=o.id;c.version=version;c.nombre=o.clave+' · '+o.nombre+' · '+version;c.estatus='Borrador';c.vigente=false;c.fecha=hoy();delete c.congelado;delete c.desde;if(congelado(src))c.desde={id:src.id,version:src.version,estatus:src.estatus,total:calcP(null,src).total};
  if(baseId&&baseId!==c.baseId){c.baseId=baseId;}const idm={};E.walk(c.arbol,n=>{const nid=E.uid();idm[n.id]=nid;n.id=nid;});(c.comentarios||[]).forEach(x=>{if(x.ref&&idm[x.ref.id])x.ref={...x.ref,id:idm[x.ref.id]};});c.historial=[];c.creado={quien:QUIEN,fecha:hoy(),nota:'Duplicado de la versión '+src.version};return c;}
function nuevoPresupuesto(o,desde){const ps=S.proyectos;const v0=fmtF(hoy());
  const d=dialog(`<h2 class="paco-dialog-title">Nuevo presupuesto · ${esc(o.clave)}</h2>
<div class="fld"><label>Versión</label><input class="paco-field" name="version" required value="${esc(v0)}"></div>
<div class="fld"><label>Empezar</label><select class="paco-field" name="origen"><option value="">En blanco</option>${ps.map(p=>`<option value="${p.id}" ${desde&&desde.id===p.id?'selected':''}>Copiar de ${esc(obra(p.obraId)?.clave||'')} · ${esc(p.version)} (${esc(p.estatus)})</option>`).join('')}</select></div>
<div class="fld" hidden><label>Datos</label><select class="paco-field" name="baseId">${S.bases.map(b=>`<option value="${b.id}" ${b.id===cfgObra(o).v.baseId?'selected':''}>${esc(b.nombre)}</option>`).join('')}</select></div>
<p class="note">En blanco toma el pie de precio de la configuración del proyecto (FSC ${E.fsc(cfgObra(o).v.pie).toFixed(4)}, IVA ${cfgObra(o).v.iva}%). Copiar trae partidas, conceptos, insumos, cantidades y pie de precio del presupuesto elegido; lo que edites aquí no cambia el original. Queda en Borrador.</p>`,async fd=>{
    const version=(fd.version||'').trim()||v0;let p;
    if(fd.origen){const sp=proy(fd.origen),ob=base(sp.baseId);const nb=JSON.parse(JSON.stringify(ob));nb.id=E.uid();nb.nombre='Datos de '+o.clave+' · '+version;nb.nota='copiados de '+(obra(sp.obraId)?.clave||'')+' · '+sp.version+' el '+fmtF(hoy());nb.orden=S.bases.length;nb.creado={quien:QUIEN,fecha:hoy()};S.bases.push(nb);await save('base',nb);p=duplicarPres(sp,o,version,nb.id);}
    else p={id:E.uid(),obraId:o.id,nombre:o.clave+' · '+o.nombre+' · '+version,baseId:fd.baseId,version,estatus:'Borrador',vigente:false,fecha:hoy(),pie:pieProyecto(o,base(fd.baseId)),historial:[],arbol:[],creado:{quien:QUIEN,fecha:hoy(),nota:'En blanco'}};
    if(!S.proyectos.some(x=>x.obraId===o.id))p.vigente=true;
    S.proyectos.push(p);await save('proy',p);go({v:'proy',proyId:p.id,tab:'presupuesto'});},'Crear');
  const og=d.querySelector('[name=origen]'),bs_=d.querySelector('[name=baseId]');const sync=()=>{const s=proy(og.value);bs_.value=s?s.baseId:cfgObra(o).v.baseId;};og.onchange=sync;sync();}
function usuarios(r,m){const adm=esAdmin();
  const rolesDe=u=>S.obras.filter(o=>(o.equipo||{})[u.id]).map(o=>`<span class="pill">${esc(o.clave)} · ${esc(o.equipo[u.id])}</span>`).join(' ');
  m.innerHTML=`<div class="crumb">Organización · ${ORG}</div><h1>Usuarios</h1>
<div class="bar"><span class="muted">Admin es de la organización. Presupuestador, Revisor y Cliente se asignan por proyecto (pestaña Equipo del presupuesto).</span><span class="grow"></span>${adm?'<button class="paco-button primary" id="nu" data-edit>+ Usuario</button>':''}</div>
<div class="card"><table><tr><th>Nombre</th><th>Correo</th><th>Organización</th><th>Roles por proyecto</th><th class="hide-m">Alta</th></tr>
${USR.lista.map(u=>`<tr><td><b>${esc(u.nombre)}</b>${u.id===yo().id?' <span class="muted">(tú)</span>':''}</td><td class="mono">${esc(u.correo)}</td><td>${u.admin?'<span class="est est-morado">Admin</span>':'<span class="muted">Usuario</span>'}</td><td>${rolesDe(u)||(u.admin?'<span class="muted">todos (Admin)</span>':'<span class="muted">sin proyectos</span>')}</td><td class="hide-m">${fmtF(u.alta)}</td></tr>`).join('')}</table></div>
<div class="card"><table><tr><th>Rol</th><th>Qué puede hacer</th></tr>${Object.entries(ROLDESC).map(([k,v])=>`<tr><td><b>${k}</b></td><td>${v}</td></tr>`).join('')}</table></div>
${adm?'':'<p class="note ro">Solo un Admin da de alta usuarios.</p>'}`;
  const nu=$('#nu');if(nu)nu.onclick=()=>dialog(`<h2 class="paco-dialog-title">Alta de usuario</h2><div class="fld"><label>Nombre</label><input class="paco-field" name="nombre" required></div><div class="fld"><label>Correo</label><input class="paco-field" name="correo" type="email" required></div><label style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="admin" value="1"> Admin de la organización</label>`,async fd=>{
    const nombre=(fd.nombre||'').trim(),correo=(fd.correo||'').trim().toLowerCase();if(!nombre||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)){toast('Falta nombre o correo válido');return;}
    if(USR.lista.some(u=>u.correo===correo)){toast('Ese correo ya existe');return;}
    USR.lista.push({id:'u-'+E.uid(),nombre,correo,admin:!!fd.admin,activo:true,alta:hoy(),creado:{quien:QUIEN,fecha:hoy()}});if(await save('usuarios',USR)){toast('Usuario '+nombre+' dado de alta');render();}},'Dar de alta');}
function tEquipo(el,p){const o=obra(p.obraId);const eq=o.equipo||{};const adm=esAdmin();
  const libres=USR.lista.filter(u=>!u.admin&&!eq[u.id]&&u.activo!==false);
  el.innerHTML=`<p class="note">El equipo es del proyecto ${esc(o.clave)}: aplica a todas sus versiones de presupuesto. ${adm?'':'Solo un Admin asigna roles.'}</p>
<div class="card no-lock"><table><tr><th>Usuario</th><th>Correo</th><th>Rol en ${esc(o.clave)}</th><th></th></tr>
${USR.lista.filter(u=>u.admin).map(u=>`<tr><td><b>${esc(u.nombre)}</b></td><td class="mono">${esc(u.correo)}</td><td><span class="est est-morado">Admin</span> <span class="muted">(organización)</span></td><td></td></tr>`).join('')}
${Object.entries(eq).filter(([id])=>usr(id)).map(([id,rol])=>{const u=usr(id);return `<tr><td><b>${esc(u.nombre)}</b></td><td class="mono">${esc(u.correo)}</td><td>${adm?`<select class="paco-field" data-rol="${esc(id)}" style="max-width:200px">${ROLES.map(x=>`<option ${x===rol?'selected':''}>${x}</option>`).join('')}</select>`:esc(rol)}</td><td class="num">${adm?`<button class="paco-button ghost" data-qt="${esc(id)}">Quitar</button>`:''}</td></tr>`;}).join('')}</table></div>
${adm&&libres.length?`<div class="bar no-lock"><select class="paco-field" id="equ" style="max-width:240px">${libres.map(u=>`<option value="${esc(u.id)}">${esc(u.nombre)}</option>`).join('')}</select><select class="paco-field" id="eqr" style="max-width:200px">${ROLES.map(x=>`<option>${x}</option>`).join('')}</select><button class="paco-button primary" id="eqa">Asignar</button></div>`:''}
<div class="card"><table><tr><th>Rol</th><th>Qué puede hacer</th></tr>${Object.entries(ROLDESC).map(([k,v])=>`<tr><td><b>${k}</b></td><td>${v}</td></tr>`).join('')}</table></div>`;
  const put=async(id,rol,txt)=>{const a=eq[id]||'—';o.equipo={...eq};if(rol)o.equipo[id]=rol;else delete o.equipo[id];if(await save('obra',o)){logP(p,'Equipo',usr(id).nombre,a,rol||'quitado');await save('proy',p,1);toast(txt);render();}};
  el.querySelectorAll('[data-rol]').forEach(x=>x.onchange=()=>put(x.dataset.rol,x.value,'Rol actualizado'));
  el.querySelectorAll('[data-qt]').forEach(x=>x.onclick=()=>put(x.dataset.qt,null,'Quitado del equipo'));
  const a=$('#eqa');if(a)a.onclick=()=>put($('#equ').value,$('#eqr').value,'Asignado');}
function fima(r,m){m.innerHTML=`<div class="crumb">FIMA</div><h1>${esc(r.m||'FIMA')}</h1><p class="note">Este módulo vive en FIMA. En el prototipo solo está el módulo de Presupuestos.</p>`;}

function findNode(arr,id,par=null){for(let i=0;i<arr.length;i++){const n=arr[i];if(n.id===id)return{n,arr,i,par};if(n.hijos){const f=findNode(n.hijos,id,n);if(f)return f;}}return null;}
function proyecto(r,m){const p=proy(r.proyId);if(!p){go({v:'proyectos'},true);return;}const b=baseDe(p);if(r.tab==='paquetes'){go({v:'obra',obraId:p.obraId,tab:'paquetes'},true);return;}const tab=r.tab||'presupuesto';const o=obra(p.obraId)||{clave:'',nombre:''};{const sk='fima-demo:vista-p:'+p.id;if(!sessionStorage.getItem(sk)){sessionStorage.setItem(sk,1);localStorage.setItem(VK,cfgObra(obra(p.obraId)).v.vista);}}if(!rolP(p)){m.innerHTML=`<h1>Sin acceso</h1><p class="note">${esc(QUIEN)} no tiene rol en el proyecto ${esc(o.clave)}. Un Admin lo asigna en la pestaña Equipo.</p>`;return;}if(selP!==p.id){selP=p.id;msel.clear();sel=null;anchor=null;}const ro=soloLectura(p)||!puedeEditarP(p);if(soloLectura(p)&&!p.congelado){congelar(p);save('proy',p,1);}
  const T=[['presupuesto','Partidas'],['conceptos','Conceptos'],['comentarios','Comentarios'+(()=>{const k=(p.comentarios||[]).filter(x=>!x.resuelto).length;return k?' ('+k+')':'';})()],['pie','Pie de precio'],['explosion','Explosión'],['reportes','Reportes'],['historial','Historial'],['equipo','Equipo'],...(p.importacion?[['importacion','Reporte de importación']]:[])];
  const c=E.calcular(b,p);
  const lockT=[soloLectura(p)?`Presupuesto ${p.estatus.toLowerCase()}: solo lectura. Para cambiarlo, crea una nueva versión.`:!puedeEditarP(p)?`Como ${rolP(p)} ves este presupuesto en solo lectura${rolP(p)==='Revisor'?'; puedes comentar y cambiar el estatus (aprobar/rechazar)':'; puedes exportar a Excel'}.`:'',
    congelado(p)?(()=>{const vivo=E.calcular(efBase(base(p.baseId),p),JSON.parse(JSON.stringify(p))).total,df=E.r(vivo-c.total);return `Precios congelados al aprobar · ${fmtF(p.congelado.fecha)}${Math.abs(df)>=0.005?` · con precios actuales de la base sería ${M(vivo)} (${df>0?'+':''}${M(df)})`:''}`;})():''].filter(Boolean).join('\n');
  const desdeC=!ro&&p.desde?(()=>{const df=E.r(c.total-p.desde.total);return `<span class="pill dchip ${df>0?'pos':df<0?'neg':''}" title="Precios actuales de la base · vs versión ${esc(p.desde.version)} (${esc((p.desde.estatus||'aprobada').toLowerCase())}) ${M(p.desde.total)}">vs ${esc(p.desde.version)} ${df>0?'+':''}${M(df)}</span>`;})():'';
  m.innerHTML=`<div class="phd"><button class="sbt" data-sbt title="Mostrar/ocultar menú ( [ )" aria-label="Mostrar u ocultar menú">☰</button><div class="ptitle" title="${esc(p.nombre)}"><a href="#" class="pt-root" data-go="${G({v:'proyectos'})}">Proyectos</a><span class="pt-sep"> › </span><a href="#" class="pt-o" data-go="${G({v:'obra',obraId:o.id})}">${esc(o.clave)} · ${esc(o.nombre)}</a> <span class="muted">v${esc(String(p.version).replace(/^v/i,''))}</span></div>
<span class="estpill">${pillE(p.estatus)}</span><select class="paco-field sm" id="est" aria-label="Estatus" title="Estatus">${Object.keys(ESTATUS).map(e=>`<option ${e===p.estatus?'selected':''} ${e!==p.estatus&&!estPermitido(p,e)?'disabled title="Solo el Revisor del proyecto o un Admin"':''}>${e}${e!==p.estatus&&!estPermitido(p,e)&&puedeEstatus(p)?' (solo Revisor/Admin)':''}</option>`).join('')}</select>${p.vigente?'<span class="pill">Vigente</span>':`<button class="paco-button ghost sm" id="mkv">Marcar vigente</button>`}${lockT?`<span class="lockc" title="${esc(lockT)}" aria-label="${esc(lockT)}" tabindex="0">🔒<span class="lkt">${congelado(p)?' Congelado':' Solo lectura'}</span></span>`:''}${desdeC}
<span class="grow"></span><span class="tots"><span>Sin IVA <b id="ktot">${M(c.total)}</b></span><span>IVA ${p.pie.iva}% <b>${M(c.iva)}</b></span><span>Total <b>${M(c.conIva)}</b></span><span title="Base: ${esc(b.nombre)}">FSC <b>${E.fsc(p.pie).toFixed(4)}</b></span></span><span class="pill">${esc(rolP(p))}</span>${soloLectura(p)&&puedeEditarP(p)?'<button class="paco-button primary sm" id="nv">Crear nueva versión</button>':''}</div>
<div class="tabrow"><div class="tabs">${T.map(([k,l])=>`<button class="${k===tab?'on':''}" data-t="${k}">${l}</button>`).join('')}</div><div id="tbar" class="tbar"></div></div><div id="tab"></div>`;
  m.querySelectorAll('[data-t]').forEach(x=>x.onclick=()=>go({v:r.v,proyId:p.id,tab:x.dataset.t},true));
  ({presupuesto:tPres,conceptos:tConceptosP,insumos:tInsumosP,pie:tPie,explosion:tExp,reportes:tRep,historial:tHist,comentarios:tComent,equipo:tEquipo,importacion:tImport})[tab]($('#tab'),p,b,c,r);fitGrid();
  $('#est').onchange=async e=>{const a=p.estatus,n=e.target.value;if(a===n)return;if(!estPermitido(p,n)){toast('Solo el Revisor del proyecto o un Admin puede aprobar');e.target.value=a;return;}logP(p,'Presupuesto','Estatus',a,n);p.estatus=n;if(soloLectura(p)&&!p.congelado){congelar(p);logP(p,'Presupuesto','Precios congelados','—',M(p.congelado.total));}else if(!soloLectura(p)&&p.congelado){delete p.congelado;logP(p,'Presupuesto','Precios congelados','sí','no (vuelve a la base)');}await save('proy',p);toast('Estatus: '+n);render();};
  const mk=$('#mkv');if(mk)mk.onclick=async()=>{await marcarVigente(p);render();};
  const nv=$('#nv');if(nv)nv.onclick=()=>nuevoPresupuesto(o,p);
  if(ro)$('#view').querySelectorAll('input.cant,#addg,#up,#down,#mvu,#mvd,#del,#addc,#ps,#dup,#col,#mva,#cpa').forEach(x=>{x.disabled=true;x.title='Solo lectura';});}
function logP(p,item,que,a,d){p.historial.unshift({fecha:hoy(),quien:QUIEN,item,que,antes:String(a),despues:String(d)});}
// Proyectos grandes (importados de Opus, miles de renglones) abren con las partidas contraídas: pintar todo de golpe tarda.
const _gp=new WeakMap();const granP=p=>{let x=_gp.get(p.arbol);if(x===undefined){let k=0;E.walk(p.arbol||[],()=>{k++;});x=k>600;_gp.set(p.arbol,x);}return x;};
const OK_='fima-demo:open:';const opMap=p=>{try{return JSON.parse(localStorage.getItem(OK_+p.id)||'{}');}catch(e){return {};}};const opSet=(p,m)=>{try{localStorage.setItem(OK_+p.id,JSON.stringify(m));}catch(e){}};const abreN=(p,n)=>{n.abierto=true;const m=opMap(p);if(granP(p)){if(m[n.id]!==true){m[n.id]=true;opSet(p,m);}}else if(n.id in m){delete m[n.id];opSet(p,m);}};const VK='fima-demo:vista:v1';const vista=()=>localStorage.getItem(VK)==='cd'?'cd':'sc';
function abiertoFn(p){const OM=opMap(p),BIG=granP(p);return n=>n.id in OM?!!OM[n.id]:n.abierto!==false&&!BIG;}
function tPres(el,p,b,c,r){const rows=[];const CD=vista()==='cd';document.documentElement.classList.toggle('vcd',CD);const IMP=n=>CD?n._cdImp:n._imp,TOT=CD?c.cd:c.total;const lvl=r.lvl;
  const nConc=n=>{let k=0;E.walk(n.hijos||[],x=>{if(x.tipo==='concepto')k++;});return k;};
  const usos={};E.walk(p.arbol,n=>{if(n.tipo==='concepto')usos[n.clave]=(usos[n.clave]||0)+1;});
  // muro dentro de la escalera vía auxiliar con misma receta
  {const byL=new Map();b.conceptos.forEach(cc=>{const k=JSON.stringify(cc.lineas);(byL.get(k)||byL.set(k,[]).get(k)).push(cc.clave);});b.insumos.forEach(a=>{if(!a.receta)return;const m=byL.get(JSON.stringify(a.receta));if(m&&E.usos(b,a.clave).length)m.forEach(k=>usos[k]=(usos[k]||0)+1);});}
  const isO=abiertoFn(p);const NUM={};const rec=(nodes,d,pre)=>{const w=nodes.length>99?3:2;nodes.forEach((n,i)=>{const no=(pre?pre+'.':'')+String(i+1).padStart(w,'0');NUM[n.id]=no;rows.push([n,d]);if(n.hijos&&isO(n))rec(n.hijos,d+1,no);});};rec(p.arbol,0,'');
  let selG=false,selD=0;rows.forEach(([n,d])=>{if(n.id===sel&&n.tipo==='grupo'){selG=true;selD=d;}});const grupos=[];E.walk(p.arbol,n=>{if(n.tipo==='grupo')grupos.push(n);});
  const pct=v=>TOT?(v/TOT*100).toFixed(1)+'%':'';
  const COL=E.colores(p.arbol);const cst=n=>{const k=COL.get(n.id);return k?` style="--pc:${k.hex};--pa:${k.own?(n.tipo==='grupo'?'22%':'10%'):'9%'}"`:'';};const ccl=n=>{const k=COL.get(n.id);return k?(n.tipo==='grupo'?(k.own?' pcol':' pcol pinh'):' pcc'):'';};
  const IB=(id,ic,t,on=true,cls='')=>`<button class="ib ${cls}" id="${id}" ${on?'':'disabled'} title="${t}" aria-label="${t}">${ic}</button>`;const cp=clip();
  $('#tbar').innerHTML=`<span class="vtog" role="group" aria-label="Vista de precios"><button class="ib txt ${CD?'on':''}" data-vista="cd" title="Costo directo: PU e importes sin sobrecosto; el factor se aplica al final">CD</button><button class="ib txt ${CD?'':'on'}" data-vista="sc" title="PU con indirectos, financiamiento, utilidad y cargos integrados (FSC ${E.fsc(p.pie).toFixed(4)})">SC</button></span><i class="sep"></i><button class="ib txt" id="xall" title="Expandir todas las partidas">Expandir todo</button><button class="ib txt" id="call" title="Contraer todas las partidas">Contraer todo</button><span class="lvls" title="Niveles: colapsar/expandir">${Array.from({length:8},(_,k)=>k+1).map(k=>`<button class="ib" data-lvl="${k}" title="Mostrar nivel ${k}">${k}</button>`).join('')}</span><i class="sep"></i>
<button class="ib txt pri" id="addp" title="Nueva partida (nivel 1)">+ Partida</button><button class="ib txt${sel?'':' soft'}" id="adds" title="${sel?(selG&&selD>=7?'Máximo 8 niveles de partidas':'Subpartida dentro de la partida seleccionada'):'Selecciona una partida para agregarle una subpartida'}">+ Sub</button>${IB('ren','✎','Renombrar partida (doble clic en el nombre)',selG)}${IB('up','⇤','Subir nivel (sacar de la partida)',!!sel)}${IB('down','⇥','Bajar nivel (meter en la partida de arriba)',!!sel)}${IB('mvu','↑','Mover arriba',!!sel)}${IB('mvd','↓','Mover abajo',!!sel)}${IB('del','🗑','Quitar del presupuesto',!!sel)}${IB('col','🎨','Color de la partida (las subpartidas lo heredan más claro)',selG)}<i class="sep"></i>
${msel.size?`<span class="muted nsel" id="nsel">${msel.size} sel.</span>`:''}${IB('cp','⎘','Copiar filas marcadas (Ctrl/⌘+C; Shift para rango)',msel.size>0)}${IB('dup','⧉','Duplicar filas marcadas',msel.size>0)}${IB('cpa','⇢','Copiar a partida… (con sus cantidades)',msel.size>0)}${IB('mva','↪','Mover a partida…',msel.size>0)}<button class="ib ${cp?'txt':''}" id="ps" ${cp?'':'disabled'} title="${cp?'Pegar (Ctrl/⌘+V) · Portapapeles: '+esc(clipDesc(cp)):'Pegar (nada copiado)'}" aria-label="Pegar">📋${cp?' '+cp.n:''}</button>${msel.size?IB('clr','✕','Limpiar selección'):''}<i class="sep"></i>
<button class="ib txt" id="addc" ${grupos.length?'':'disabled'} title="Agregar concepto de la base">+ Concepto</button><button class="ib" id="ftog" title="Mostrar/ocultar el pie (totales y cadena de costo directo)" aria-label="Mostrar u ocultar pie">Σ</button><details class="xmenu"><summary class="ib txt" title="Exportar (Excel, FIMA Control)"><span class="xl">Exportar ▾</span><span class="xi">⤓ ▾</span></summary><div class="xm"><button id="xlsP">Excel · con sobrecosto integrado</button><button id="xlsPcd">Excel · costo directo + factor al final</button><button id="pdfP">PDF · imprimir presupuesto</button><label class="xmc"><input type="checkbox" id="xcol" ${xColor()?'checked':''}> Colores de partida en Excel y PDF</label><button disabled>Exportar a FIMA Control · Próximamente</button><button id="reset">Restaurar datos ${typeof SEEDNAME!=='undefined'?SEEDNAME:'semilla'}</button></div></details>`;
  const FOOT=()=>{const a=c.alFinal,pi=p.pie;return CD?`<tr class="t1 ftc fcd"><td colspan="10"><div class="chain">${[['Costo directo',a.cd],['+ Ind. oficina '+pi.io+'%',a.io],['+ Ind. campo '+pi.ic+'%',a.ic],['+ Financ. '+pi.fin+'%',a.fin],['+ Utilidad '+pi.util+'%',a.util],['+ Cargos '+pi.adic+'%',a.adic]].map(([l,v])=>`<span>${l} <b>${M(v)}</b></span>`).join('')}</div><div class="chain c2">${Math.abs(a.dif)>=0.005?`<span class="muted rnd" title="Con sobrecosto el factor se aplica a cada PU y se redondea a centavos antes de multiplicar por la cantidad (como Opus): ${M(c.total)}. Aplicado una vez al total no se acumulan esos centavos.">redondeo vs. integrado ${a.dif>0?'+':''}${M(a.dif)}</span>`:''}${[['= Sin IVA (×'+E.fsc(pi).toFixed(4)+')',a.total],['IVA '+pi.iva+'%',a.iva],['Total',a.conIva]].map(([l,v])=>`<span class="kt">${l} <b>${M(v)}</b></span>`).join('')}</div></td></tr>`:`<tr class="t1 ftc"><td colspan="10" class="num">Sin IVA <b>${M(c.total)}</b> · IVA ${p.pie.iva}% <b>${M(c.iva)}</b> · Total <b>${M(c.conIva)}</b></td></tr>`;};
  el.innerHTML=`${(()=>{const ind=d=>`style="padding-left:${6+d*16}px"`;const ckb=n=>`<td class="ckc">${n.tipo==='grupo'?`<button class="og" data-tg="${n.id}" tabindex="-1" title="${isO(n)?'Contraer':'Expandir'}" aria-label="${isO(n)?'Contraer':'Expandir'}">${isO(n)?'−':'+'}</button>`:'<span class="og0"></span>'}<input type="checkbox" class="ck" data-ck="${n.id}" ${msel.has(n.id)?'checked':''} aria-label="Seleccionar"></td>`;
  const body=rows.map(([n,d])=>{const cls=`${sel===n.id?'sel':''} ${msel.has(n.id)?'msel':''}`;
    if(n.tipo==='grupo'){const ng=n.hijos.filter(h=>h.tipo==='grupo').length,nc=nConc(n);const o_=isO(n);return `<tr class="grp lv${Math.min(d+1,8)} g${Math.min(d,1)} gd${Math.min(d,6)} ${cls}${ccl(n)}"${cst(n)} data-d="${d+1}" data-sel="${n.id}" data-id="${n.id}">${ckb(n)}<td class="nob mono">${NUM[n.id]}</td><td class="mono">${esc(n.pc||'')}</td><td ${ind(d)} title="${esc(n.nombre)}"><button class="tog" data-tg="${n.id}" tabindex="-1" aria-label="${o_?'Contraer':'Expandir'}">${o_?'▾':'▸'}</button><span class="gname" data-ren="${n.id}" data-tgn="${n.id}" title="Clic para contraer/expandir · doble clic para renombrar">${esc(n.nombre)}</span> <span class="muted cnt">${ng?ng+' subpartida'+(ng===1?'':'s'):nc+' concepto'+(nc===1?'':'s')}</span></td><td></td><td></td><td></td><td class="num">${n2(IMP(n))}</td><td class="num pctc">${pct(IMP(n))}<button class="rmb" data-rmenu="${n.id}" tabindex="-1" title="Más acciones" aria-label="Más acciones">⋯</button></td>${cCnt(p,'partida',n.id)}</tr>`;}
    const cc=E.con(b,n.clave);return `<tr class="cpt ${cls}${ccl(n)}"${cst(n)} data-sel="${n.id}" data-id="${n.id}">${ckb(n)}<td class="nob mono">${NUM[n.id]}</td><td><a href="#" tabindex="-1" data-go="${G({v:'matriz',baseId:b.id,clave:n.clave})}"><span class="mono pck">${esc(n.clave)}</span></a></td><td ${ind(d)} title="${esc(cc?.desc||'')}">${esc(cc?.desc||'¿concepto no está en la base?')}${usos[n.clave]>1?` <span class="enp">en ${usos[n.clave]} partidas</span>`:''}</td><td class="udm">${esc(cc?.udm||'')}</td><td class="num ${soloLectura(p)||!puedeEditarP(p)?'':'edt'}" ${soloLectura(p)||!puedeEditarP(p)?'':'title="Clic para cambiar la cantidad"'}>${n2(n.cantidad)}</td><td class="num puc" title="Abrir tarjeta del concepto (Enter)">${n2(CD?n._cd:n._pu)}${p.overrides&&p.overrides[n.clave]&&!soloLectura(p)?' <span class="pill adj" title="Matriz ajustada en este proyecto">aj.</span>':''}</td><td class="num">${n2(IMP(n))}</td><td><button class="rmb" data-rmenu="${n.id}" tabindex="-1" title="Más acciones" aria-label="Más acciones">⋯</button></td>${cCnt(p,'concepto',n.id)}</tr>`;}).join('')||`<tr><td colspan=10 class="empty"><b>Empieza agregando una partida</b><br><span class="muted">Una partida agrupa conceptos (p. ej. P01 Preliminares). Dentro puedes crear subpartidas.</span><br><button class="paco-button primary" id="addp0">+ Partida</button></td></tr>`;
  const ft=(l,v,c)=>`<tr class="${c||''}"><td></td><td></td><td></td><td>${l}</td><td></td><td></td><td></td><td class="num">${v}</td><td></td><td></td></tr>`;
  const a=c.alFinal,pi=p.pie;const fc=(l,v,k)=>`<tr class="${k||''} ftc"><td colspan="7" class="num">${l}</td><td class="num">${v}</td><td></td><td></td></tr>`;
  const foot=FOOT();
  return grid('pres',[['',''],['No.','nob'],['Clave',''],['Descripción',''],['UdM',''],['Cantidad','num'],[CD?'PU (CD)':'PU','num'],[CD?'Importe (CD)':'Importe','num'],['%','num'],['Com.','ccn']],body,foot);})()}
`;
  const persist=()=>{save('proy',p);render();};
  // #2: edición de cantidad sin render completo. Recalcula el concepto y su cadena de padres con las mismas
  // fórmulas de E.calcular (el PU ya está en c.pus) y parcha solo esas filas, los % visibles, el pie y la cabecera.
  const parche=n=>{if(p.desde||congelado(p)||window.FIMA_FULL)return null;const pu=c.pus[n.clave];if(!pu)return null;
    const path=[];const dn=(ns,acc)=>{for(const x of ns){if(x===n){path.push(...acc);return true;}if(x.hijos&&dn(x.hijos,[...acc,x]))return true;}return false;};if(!dn(p.arbol,[]))return null;
    const q=E.r(+n.cantidad||0);n._imp=E.r(q*pu.pu);n._cdImp=E.r(q*pu.cd);
    for(let k=path.length-1;k>=0;k--){const g=path[k];g._imp=E.r(g.hijos.reduce((s,h)=>s+h._imp,0));g._cdImp=E.r(g.hijos.reduce((s,h)=>s+h._cdImp,0));}
    const total=E.r(p.arbol.reduce((s,x)=>s+x._imp,0)),iva=E.r(total*p.pie.iva/100),cd=E.r(p.arbol.reduce((s,x)=>s+x._cdImp,0)),pf=E.pie(cd,p.pie),ivaCD=E.r(pf.pu*p.pie.iva/100);
    Object.assign(c,{total,iva,conIva:E.r(total+iva),cd,alFinal:{...pf,total:pf.pu,iva:ivaCD,conIva:E.r(pf.pu+ivaCD),dif:E.r(pf.pu-total)}});
    if(window.FIMA_CHECK){const z=E.calcular(b,JSON.parse(JSON.stringify(p)));if(z.total!==c.total||z.cd!==c.cd){console.warn('parche≠calcular',z.total,c.total);return null;}}
    const TT=CD?c.cd:c.total,pc=v=>TT?(v/TT*100).toFixed(1)+'%':'';const tb=el.querySelector('[data-grid=pres] table');if(!tb)return null;
    [n,...path].forEach(x=>{const tr=tb.querySelector(`tr[data-id="${x.id}"]`);if(tr)tr.cells[7].textContent=n2(IMP(x));});
    const ids=new Map();E.walk(p.arbol,x=>ids.set(x.id,x));
    for(const tr of tb.tBodies[0].rows){const x=ids.get(tr.dataset.id);if(!x)continue;const t=tr.cells[8];if(x.tipo==='grupo'){const bt=t.querySelector('.rmb');t.textContent=pc(IMP(x));if(bt)t.append(bt);}}
    if(tb.tFoot)tb.tFoot.innerHTML=FOOT();
    const kt=document.querySelector('.phd .tots');if(kt)kt.innerHTML=`<span>Sin IVA <b id="ktot">${M(c.total)}</b></span><span>IVA ${p.pie.iva}% <b>${M(c.iva)}</b></span><span>Total <b>${M(c.conIva)}</b></span><span title="Base: ${esc(b.nombre)}">FSC <b>${E.fsc(p.pie).toFixed(4)}</b></span>`;
    return n2(n.cantidad);};
  const setAll=f=>{const m={};E.walk(p.arbol,(n,d)=>{if(n.tipo==='grupo')m[n.id]=f(n,d);});opSet(p,m);render();};
  $('#tbar').querySelectorAll('[data-lvl]').forEach(x=>x.onclick=()=>{const k=+x.dataset.lvl;setAll((n,d)=>d<k-1);});
  $('#xall').onclick=()=>setAll(()=>true);$('#call').onclick=()=>setAll(()=>false);
  const tgl=id=>{const f=findNode(p.arbol,id);if(!f)return;const m=opMap(p);m[id]=!isO(f.n);opSet(p,m);render();};
  el.querySelectorAll('[data-tg]').forEach(x=>x.onclick=e=>{e.stopPropagation();tgl(x.dataset.tg);});
  let tgT=null;el.querySelectorAll('[data-tgn]').forEach(x=>{x.onclick=e=>{if(e.shiftKey||e.ctrlKey||e.metaKey)return;e.stopPropagation();clearTimeout(tgT);if(e.detail>1)return;tgT=setTimeout(()=>tgl(x.dataset.tgn),230);};x.addEventListener('dblclick',()=>clearTimeout(tgT));});
  const vis=rows.map(([n])=>n.id);
  const pick=(id,e,ck)=>{if(e.shiftKey&&anchor&&vis.includes(anchor)){const a=vis.indexOf(anchor),z=vis.indexOf(id);vis.slice(Math.min(a,z),Math.max(a,z)+1).forEach(k=>msel.add(k));}
    else if(ck||e.ctrlKey||e.metaKey){msel.has(id)?msel.delete(id):msel.add(id);anchor=id;}
    else{if(sel===id&&msel.size<=1){sel=null;msel.clear();render();return;}msel=new Set([id]);anchor=id;}
    sel=id;render();};
  el.querySelectorAll('tr[data-sel]').forEach(x=>x.onclick=e=>{if(e.target.closest('input,a,button'))return;if(e.target.closest('td.edt')&&!e.shiftKey&&!e.metaKey&&!e.ctrlKey)return;if(e.target.closest('td.puc')){const n=findNode(p.arbol,x.dataset.sel)?.n;if(n){sel=n.id;abrirCard(p,n.clave);}return;}if(e.shiftKey)getSelection()?.removeAllRanges();pick(x.dataset.sel,e,false);});
  el.querySelectorAll('[data-cmb]').forEach(x=>x.onclick=e=>{e.stopPropagation();e.preventDefault();abrirHilo(p,x.dataset.cmt,x.dataset.cmb);});if(CJUMP&&CJUMP.pid===p.id){const j=CJUMP;CJUMP=null;setTimeout(()=>{el.querySelector(`tr[data-id="${j.id}"]`)?.scrollIntoView({block:'center'});abrirHilo(p,j.tipo,j.id);},30);}
  el.querySelectorAll('[data-ck]').forEach(x=>x.onclick=e=>{e.stopPropagation();e.preventDefault();pick(x.dataset.ck,e,true);});
  $('#cp').onclick=()=>copiar(p);$('#dup').onclick=()=>duplicarSel(p);$('#ps').onclick=()=>pegar(p);const cl=$('#clr');if(cl)cl.onclick=()=>{msel.clear();sel=null;render();};
  bindGrid(el,'pres',{first:2,last:8,
    open:(id,c)=>{const n=findNode(p.arbol,id)?.n;if(n&&n.tipo==='concepto'&&(c===6||c===2||c===3)){abrirCard(p,n.clave);return true;}return false;},
    canEdit:(id,c)=>c===5&&!soloLectura(p)&&findNode(p.arbol,id)?.n.tipo==='concepto',
    value:id=>findNode(p.arbol,id).n.cantidad,
    commit:(id,col,v)=>{const f=findNode(p.arbol,id);if(!(v>=0)){toast('Cantidad no válida');render();return;}if(v===f.n.cantidad){render();return;}logP(p,f.n.clave,'Cantidad',f.n.cantidad,v);f.n.cantidad=v;save('proy',p);const h=parche(f.n);if(h==null){render();return;}return h;},
    onMove:id=>{sel=id;el.querySelectorAll('tr.sel').forEach(t=>t.classList.remove('sel'));el.querySelector(`tr[data-id="${id}"]`)?.classList.add('sel');const n=findNode(p.arbol,id)?.n,g=n?.tipo==='grupo';let dd=0;E.walk(p.arbol,(x,k)=>{if(x.id===id)dd=k;});
      [['up',1],['down',1],['mvu',1],['mvd',1],['del',1],['ren',g],['adds',g],['col',g]].forEach(([k,on])=>{const bt=el.querySelector('#'+k);if(bt)bt.disabled=!on;});}});
  const S_=()=>sel&&findNode(p.arbol,sel);
  $('#up').onclick=()=>{const f=S_();if(!f||!f.par)return;const gp=findNode(p.arbol,f.par.id);f.arr.splice(f.i,1);gp.arr.splice(gp.i+1,0,f.n);logP(p,f.n.clave||f.n.nombre,'Subir nivel',f.par.nombre,gp.par?gp.par.nombre:'raíz');persist();};
  $('#down').onclick=()=>{const f=S_();if(!f)return;const prev=f.arr.slice(0,f.i).reverse().find(x=>x.tipo==='grupo');if(!prev){toast('Necesita una partida arriba para bajar de nivel');return;}f.arr.splice(f.i,1);prev.hijos.push(f.n);abreN(p,prev);logP(p,f.n.clave||f.n.nombre,'Bajar nivel',f.par?f.par.nombre:'raíz',prev.nombre);persist();};
  $('#mvu').onclick=()=>{const f=S_();if(!f||f.i===0)return;f.arr.splice(f.i,1);f.arr.splice(f.i-1,0,f.n);persist();};
  $('#mvd').onclick=()=>{const f=S_();if(!f||f.i>=f.arr.length-1)return;f.arr.splice(f.i,1);f.arr.splice(f.i+1,0,f.n);persist();};
  $('#del').onclick=()=>{const f=S_();if(!f)return;const k=f.n.tipo==='grupo'?nConc(f.n):0;if(!confirm(f.n.tipo==='grupo'?(k?'La partida '+f.n.nombre+' tiene '+k+' concepto'+(k===1?'':'s')+'. ¿Eliminarla con todo su contenido?':'¿Eliminar la partida '+f.n.nombre+'?'):'¿Quitar '+f.n.clave+' del presupuesto?'))return;f.arr.splice(f.i,1);logP(p,f.n.clave||f.n.nombre,'Eliminado',f.n.cantidad??'grupo','—');msel.delete(f.n.id);sel=null;persist();};
  const fP=(t,g)=>`<h2 class="paco-dialog-title">${t}</h2><div class="grid2"><div class="fld" style="max-width:120px"><label>Clave (opcional)</label><input class="paco-field" name="pc" maxlength="12" placeholder="P01" value="${esc(g?.pc||'')}"></div><div class="fld"><label>Nombre *</label><input class="paco-field" name="nombre" placeholder="Preliminares" value="${esc(g?.nombre||'')}"></div></div>`;
  const nuevaP=(padre)=>{const d=dialog(fP(padre?'Subpartida en '+esc(padre.nombre):'Partida nueva'),fd=>{const n=(fd.nombre||'').trim();if(!n){toast('Ponle nombre');return false;}const g={id:E.uid(),tipo:'grupo',nombre:n,pc:(fd.pc||'').trim(),hijos:[],abierto:true};if(padre){padre.hijos.push(g);abreN(p,padre);}else p.arbol.push(g);sel=g.id;msel=new Set([g.id]);logP(p,(g.pc?g.pc+' ':'')+n,padre?'Subpartida nueva':'Partida nueva','—',n);persist();},'Agregar');setTimeout(()=>d?.querySelector?.('[name=nombre]')?.focus(),30);};
  const renP=id=>{const f=findNode(p.arbol,id);if(!f||f.n.tipo!=='grupo'||soloLectura(p))return;const g=f.n;dialog(fP('Renombrar partida',g),fd=>{const n=(fd.nombre||'').trim();if(!n){toast('Ponle nombre');return false;}const a=(g.pc?g.pc+' ':'')+g.nombre;g.nombre=n;g.pc=(fd.pc||'').trim();logP(p,a,'Renombrada',a,(g.pc?g.pc+' ':'')+n);persist();});};
  $('#addp').onclick=()=>nuevaP(null);const a0=$('#addp0');if(a0)a0.onclick=()=>nuevaP(null);
  $('#adds').onclick=()=>{const f=S_();if(!f){toast('Selecciona primero una partida (clic en su fila) y luego + Sub');return;}const g=f.n.tipo==='grupo'?f.n:f.par;if(!g){toast('Este concepto está en la raíz: selecciona una partida');return;}let dg=0;E.walk(p.arbol,(x,k)=>{if(x.id===g.id)dg=k;});if(dg+1>=8){toast('Máximo 8 niveles de partidas: no se puede crear un nivel 9');return;}nuevaP(g);};
  $('#ren').onclick=()=>sel&&renP(sel);el.querySelectorAll('[data-ren]').forEach(x=>x.ondblclick=e=>{e.stopPropagation();renP(x.dataset.ren);});
  $('#addc').onclick=()=>pickConceptos(p,b);
  $('#xcol').onchange=e=>{localStorage.setItem('fima-demo:xcolor',e.target.checked?'1':'0');window.FIMA_XCOLOR=e.target.checked;};
  $('#col').onclick=()=>colorPartida(p);$('#cpa').onclick=()=>aPartida(p,false);$('#mva').onclick=()=>aPartida(p,true);
  el.querySelectorAll('[data-rmenu]').forEach(x=>x.onclick=e=>{e.stopPropagation();const r=x.getBoundingClientRect();rowMenu(p,x.dataset.rmenu,r.left,r.bottom);});
  el.querySelectorAll('tr[data-sel]').forEach(x=>x.oncontextmenu=e=>{if(e.target.closest('input'))return;e.preventDefault();rowMenu(p,x.dataset.sel,e.clientX,e.clientY);});
  $('#xlsP').onclick=()=>xls(p.nombre+' · presupuesto',[FX.presupuesto(E,b,p,{isO:abiertoFn(p)})]);
  $('#pdfP').onclick=()=>pdfPres(p,b,c,{isO:abiertoFn(p),cd:vista()==='cd'});
  $('#xlsPcd').onclick=()=>xls(p.nombre+' · presupuesto CD',[FX.presupuestoCD(E,b,p,{isO:abiertoFn(p)})]);
  $('#tbar').querySelectorAll('[data-vista]').forEach(x=>x.onclick=()=>{localStorage.setItem(VK,x.dataset.vista);render();});
  $('#reset').onclick=async()=>{if(!confirm('¿Borrar todos los cambios y volver a los datos de ejemplo?'))return;await trick.sendEvent('reset_seed',{});sel=null;await load();render();toast('Datos de ejemplo restaurados');};}
// ---------- copiar / pegar partidas ----------
const clip=()=>{try{return JSON.parse(localStorage.getItem(CLIPK))}catch(e){return null}};
const clipDesc=c=>c.n+' fila'+(c.n>1?'s':'')+' de '+c.origen;
const cpy=x=>JSON.parse(JSON.stringify(x));
function topSel(p){const out=[];const rec=(ns,dentro)=>ns.forEach(n=>{const s=!dentro&&msel.has(n.id);if(s)out.push(n);if(n.hijos)rec(n.hijos,dentro||s);});rec(p.arbol,false);return out;}
const limpia=n=>{const c=cpy(n);E.walk([c],x=>{x.id=E.uid();delete x._imp;delete x._cdImp;delete x._pu;delete x._cd;});return c;};
function copiar(p){const ns=topSel(p);if(!ns.length){toast('Marca filas para copiar');return;}const b=baseDe(p),o=obra(p.obraId)||{clave:''};
  // lleva las definiciones de conceptos e insumos (con sus recetas) por si el destino usa otra base
  const con=new Map(),ins=new Map();const addI=k=>{if(ins.has(k))return;const i=E.ins(b,k);if(!i)return;ins.set(k,cpy(i));(i.receta||[]).forEach(l=>addI(l.clave));};
  E.walk(ns,n=>{if(n.tipo==='concepto'&&!con.has(n.clave)){const c=E.con(b,n.clave);if(c){con.set(n.clave,cpy(c));c.lineas.forEach(l=>addI(l.clave));}}});
  const c={n:ns.length,origen:o.clave+' · '+p.version,proyId:p.id,baseId:p.baseId,baseNombre:base(p.baseId).nombre,nodos:ns.map(limpia),conceptos:[...con.values()],insumos:[...ins.values()]};
  try{localStorage.setItem(CLIPK,JSON.stringify(c));}catch(e){toast('No se pudo copiar');return;}
  toast(ns.length+' fila'+(ns.length>1?'s':'')+' copiada'+(ns.length>1?'s':'')+'. Ve al presupuesto destino y pega.');render();}
function insertar(p,nodos){const f=sel&&findNode(p.arbol,sel);if(f&&f.n.tipo==='grupo'&&nodos.every(n=>n.tipo==='concepto')){f.n.hijos.push(...nodos);abreN(p,f.n);return f.n.nombre;}if(f)f.arr.splice(f.i+1,0,...nodos);else p.arbol.push(...nodos);return f&&f.par?f.par.nombre:'raíz';}
async function pegar(p){const c=clip();if(!c){toast('No hay nada copiado');return;}if(soloLectura(p)){toast('Presupuesto '+p.estatus.toLowerCase()+': solo lectura');return;}
  const b=base(p.baseId);const faltan=c.conceptos.filter(x=>!E.con(b,x.clave));const nodos=c.nodos.map(limpia);
  const fin=async extra=>{const dst=insertar(p,nodos);let nc=0;E.walk(nodos,n=>{if(n.tipo==='concepto')nc++;});const t0=calcP(b,p);
    logP(p,nodos.map(n=>n.nombre||n.clave).join(', ').slice(0,80),'Pegado desde '+c.origen+' en '+dst,'—',nc+' concepto'+(nc===1?'':'s')+(extra?' · '+extra:''));
    msel=new Set(nodos.map(n=>n.id));sel=nodos[nodos.length-1].id;anchor=sel;await save('proy',p);render();toast('Pegado: '+nodos.length+' fila'+(nodos.length>1?'s':'')+(extra?' · '+extra:''));};
  if(!faltan.length){await fin('');return;}
  const ins=new Map(c.insumos.map(i=>[i.clave,i]));const nI=new Map(),dup=[];
  const need=k=>{if(nI.has(k))return;const i=ins.get(k);if(!i)return;const t=E.ins(b,k);if(t){if(JSON.stringify([t.desc,t.udm,t.precio])!==JSON.stringify([i.desc,i.udm,i.precio]))dup.push(k);(t.receta?[]:i.receta||[]);return;}nI.set(k,i);(i.receta||[]).forEach(l=>need(l.clave));};
  faltan.forEach(x=>x.lineas.forEach(l=>need(l.clave)));const dupU=[...new Set(dup)];
  dialog(`<h2 class="paco-dialog-title">Conceptos de otra base</h2><p>${faltan.length} concepto${faltan.length>1?'s':''} de lo copiado no est${faltan.length>1?'án':'á'} en <b>${esc(b.nombre)}</b> (vienen de ${esc(c.baseNombre)}).</p>
<div class="card" style="max-height:200px;overflow:auto"><table>${faltan.map(x=>`<tr><td style="white-space:nowrap">${tag(x.clave)}</td><td>${esc(x.desc)}</td></tr>`).join('')}</table></div>
<p class="note">Traer a la base destino copia cada concepto con su matriz y ${nI.size} insumo${nI.size===1?'':'s'} que faltan, con las mismas claves.${dupU.length?` <span class="pill warn">${dupU.length} clave${dupU.length>1?'s':''} ya existe${dupU.length>1?'n':''} con otros datos</span>: se queda la versión de ${esc(b.nombre)} (${dupU.map(esc).join(', ')}).`:''}</p>`,async()=>{
    const fecha=hoy(),nota='Traído de '+c.baseNombre+' al pegar en '+c.origen.split(' ')[0]+'→'+(obra(p.obraId)?.clave||'');
    nI.forEach(i=>{const x=cpy(i);x.creado={quien:QUIEN,fecha,nota};b.insumos.push(x);audit(b,x.clave,'Creado','—',nota);});
    faltan.forEach(cc=>{const x=cpy(cc);x.creado={quien:QUIEN,fecha,nota};b.conceptos.push(x);audit(b,x.clave,'Creado','—',nota);});
    dupU.forEach(k=>audit(b,k,'Clave duplicada al pegar','versión de '+c.baseNombre,'se conservó la de '+b.nombre));
    await save('base',b);await fin(faltan.length+' concepto'+(faltan.length>1?'s':'')+' y '+nI.size+' insumos traídos a '+b.nombre+(dupU.length?' · duplicadas: '+dupU.join(', '):''));},'Traer a la base destino');}
async function duplicarSel(p){if(soloLectura(p)){toast('Solo lectura');return;}const ns=topSel(p);if(!ns.length)return;const nuevos=[];
  ns.forEach(n=>{const f=findNode(p.arbol,n.id);const c=limpia(n);let j=f.i+1;while(j<f.arr.length&&nuevos.includes(f.arr[j]))j++;f.arr.splice(j,0,c);nuevos.push(c);});
  logP(p,ns.map(n=>n.nombre||n.clave).join(', ').slice(0,80),'Duplicado','—',ns.length+' fila'+(ns.length>1?'s':''));msel=new Set(nuevos.map(n=>n.id));sel=nuevos[nuevos.length-1].id;await save('proy',p);render();toast('Duplicado');}
document.addEventListener('keydown',e=>{if(!(e.ctrlKey||e.metaKey)||e.altKey)return;if(e.target.closest&&e.target.closest('input,textarea,select,dialog'))return;const r=route();if(r.v!=='proy'||(r.tab||'presupuesto')!=='presupuesto')return;const p=proy(r.proyId);if(!p)return;
  const k=e.key.toLowerCase();if(k==='c'&&msel.size&&!getSelection()?.toString()){e.preventDefault();copiar(p);}else if(k==='v'&&clip()){e.preventDefault();pegar(p);}else if(k==='d'&&msel.size){e.preventDefault();duplicarSel(p);}});

// ---------- colores de partida, copiar/mover a partida, menú de fila ----------
const xColor=()=>localStorage.getItem('fima-demo:xcolor')!=='0';window.FIMA_XCOLOR=xColor();
const gPath=(p,id)=>{const out=[];const rec=(ns,pa)=>ns.forEach(n=>{if(n.tipo!=='grupo')return;const q=[...pa,(n.pc?n.pc+' ':'')+n.nombre];if(n.id===id)out.push(...q);rec(n.hijos||[],q);});rec(p.arbol,[]);return out.join(' › ');};
function colorPartida(p,ids){if(soloLectura(p)||!puedeEditarP(p)){toast('Solo lectura');return;}
  let gs=(ids||[...msel,sel]).filter(Boolean).map(id=>findNode(p.arbol,id)?.n).filter(n=>n&&n.tipo==='grupo');gs=[...new Set(gs)];if(!gs.length){toast('Selecciona una partida');return;}
  const cur=gs[0].color||'';
  const d=dialog(`<h2 class="paco-dialog-title">Color · ${gs.length>1?gs.length+' partidas':esc(gs[0].nombre)}</h2><div class="pal">${[['','Sin color'],...E.PALETA].map(([h,l])=>`<label class="sw" title="${l}"><input type="radio" name="color" value="${h}" ${h===cur?'checked':''}><i style="${h?'background:'+h:''}" class="${h?'':'none'}"></i><span>${l}</span></label>`).join('')}</div><p class="note">Las subpartidas y conceptos heredan el color en un tono más claro, salvo que tengan el suyo. Se ve en el presupuesto y en los reportes; en Excel y PDF es opcional (menú Exportar).</p>`,async fd=>{
    const h=fd.color||'';gs.forEach(g=>{if((g.color||'')===h)return;logP(p,(g.pc?g.pc+' ':'')+g.nombre,'Color',E.colorNom(g.color),E.colorNom(h));if(h)g.color=h;else delete g.color;});await save('proy',p);render();},'Aplicar');}
function aPartida(p,mover,ids){if(soloLectura(p)||!puedeEditarP(p)){toast('Solo lectura');return;}
  if(ids){msel=new Set(ids);}const ns=topSel(p);if(!ns.length){toast('Marca filas primero');return;}
  const dentro=new Set();E.walk(ns,n=>dentro.add(n.id));
  const ops=[];E.walk(p.arbol,(n,d)=>{if(n.tipo==='grupo'&&!(mover&&dentro.has(n.id)))ops.push([n,d]);});
  if(!ops.length){toast('No hay partidas destino');return;}
  const nc=ns.filter(n=>n.tipo==='concepto').length,ng=ns.length-nc;
  const qué=[nc?nc+' concepto'+(nc>1?'s':''):'',ng?ng+' partida'+(ng>1?'s':''):''].filter(Boolean).join(' y ');
  const COL=E.colores(p.arbol);
  dialog(`<h2 class="paco-dialog-title">${mover?'Mover':'Copiar'} ${qué} a partida</h2><div class="card" style="max-height:150px;overflow:auto"><table>${ns.map(n=>`<tr><td style="white-space:nowrap">${n.tipo==='concepto'?tag(n.clave):'<b>'+esc(n.pc||'')+'</b>'}</td><td>${esc(n.tipo==='concepto'?(E.con(baseDe(p),n.clave)?.desc||''):n.nombre)}</td><td class="num">${n.tipo==='concepto'?n2(n.cantidad):''}</td></tr>`).join('')}</table></div>
<div class="fld"><label>Partida destino</label><select class="paco-field" name="dst" size="${Math.min(10,Math.max(4,ops.length))}" required>${ops.map(([g,d],k)=>{const c=COL.get(g.id);return `<option value="${g.id}" ${k===0?'selected':''} style="padding-left:${6+d*14}px${c?';border-left:4px solid '+c.hex:''}">${esc((g.pc?g.pc+' · ':'')+g.nombre)}</option>`;}).join('')}</select></div>
<p class="note">${mover?'Se quitan de donde están y':'Se copian con sus cantidades;'} quedan al final de la partida destino. Queda en el Historial.</p>`,async fd=>{
    const dst=findNode(p.arbol,fd.dst)?.n;if(!dst)return false;const de=[...new Set(ns.map(n=>{const f=findNode(p.arbol,n.id);return f&&f.par?((f.par.pc?f.par.pc+' ':'')+f.par.nombre):'raíz';}))].join(', ');
    let nuevos;if(mover){ns.forEach(n=>{const f=findNode(p.arbol,n.id);if(f)f.arr.splice(f.i,1);});dst.hijos.push(...ns);nuevos=ns;}else{nuevos=ns.map(limpia);dst.hijos.push(...nuevos);}
    abreN(p,dst);const nom=(dst.pc?dst.pc+' ':'')+dst.nombre;
    logP(p,ns.map(n=>n.tipo==='concepto'?n.clave+' × '+n2(n.cantidad):n.nombre).join(', ').slice(0,120),mover?'Movido a partida':'Copiado a partida',de,nom);
    msel=new Set(nuevos.map(n=>n.id));sel=nuevos[nuevos.length-1].id;anchor=sel;await save('proy',p);render();toast((mover?'Movido':'Copiado')+' a '+nom+': '+qué);},mover?'Mover':'Copiar');}
function rowMenu(p,id,x,y){document.querySelector('.rmenu')?.remove();const n=findNode(p.arbol,id)?.n;if(!n)return;
  if(!msel.has(id)){msel=new Set([id]);sel=id;anchor=id;render();}
  const ro=soloLectura(p)||!puedeEditarP(p),k=msel.size,cp=clip();
  const it=[['copy','Copiar'+(k>1?' '+k+' filas':'')+'  (Ctrl+C)',1],['paste',cp?'Pegar aquí  (Ctrl+V) · '+clipDesc(cp):'Pegar (nada copiado)',!ro&&!!cp],['-'],['cpa','Copiar a partida…',!ro],['mva','Mover a partida…',!ro],['dup','Duplicar',!ro],['-'],...(n.tipo==='grupo'?[['col','Color de partida…',!ro]]:[]),...(n.tipo==='concepto'?[['card','Abrir tarjeta del concepto',1]]:[])];
  const m=document.createElement('div');m.className='rmenu';m.setAttribute('role','menu');
  m.innerHTML=it.map(([a,l,on])=>a==='-'?'<hr>':`<button role="menuitem" data-a="${a}" ${on?'':'disabled'}>${esc(l)}</button>`).join('');
  document.body.append(m);const W=m.offsetWidth,H=m.offsetHeight;m.style.left=Math.max(4,Math.min(x,innerWidth-W-6))+'px';m.style.top=Math.max(4,Math.min(y,innerHeight-H-6))+'px';
  const close=()=>{m.remove();document.removeEventListener('mousedown',out,true);document.removeEventListener('keydown',esc_,true);};
  const out=e=>{if(!m.contains(e.target))close();};const esc_=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}};
  setTimeout(()=>{document.addEventListener('mousedown',out,true);document.addEventListener('keydown',esc_,true);},0);
  m.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{close();const pp=proy(p.id)||p;({copy:()=>copiar(pp),paste:()=>{sel=id;pegar(pp);},cpa:()=>aPartida(pp,false),mva:()=>aPartida(pp,true),dup:()=>duplicarSel(pp),col:()=>colorPartida(pp,[...msel]),card:()=>abrirCard(pp,n.clave)})[b.dataset.a]();});
  m.querySelector('button:not([disabled])')?.focus();}
function tPie(el,p,b,c){const pi=p.pie;const F=[['io','Indirectos de oficina','Costo directo'],['ic','Indirectos de campo','Costo directo'],['fin','Financiamiento','Subtotal (CD + indirectos)'],['util','Utilidad','Subtotal (CD + indirectos)'],['adic','Cargos adicionales','Subtotal (CD + indirectos)'],['iva','IVA','Total del presupuesto']];
  const ed=puedeEditarP(p)&&!soloLectura(p);const B=base(p.baseId),OB=obra(p.obraId),pb=pieProyecto(OB,B);const dif=F.some(([k])=>+pb[k]!==+pi[k]);const a=c.alFinal;
  const muro=b.conceptos[0]&&(E.con(b,'5MB15-001-PB')||b.conceptos[0]);const pp=muro?E.pie(E.cdConcepto(b,muro.clave),pi):null;
  const fs=E.fsc(pi);
  el.innerHTML=`<div class="fscbig"><span>Factor de sobrecosto de este proyecto</span><b>${fs.toFixed(4)}</b><span class="muted">(1 + ${E.r(pi.io+pi.ic)}%) × (1 + ${E.r(pi.fin+pi.util+pi.adic)}%) · se aplica sobre el costo directo</span></div>
<div class="card" style="max-width:640px"><table><tr><th>Cargo</th><th class="num">%</th><th>Se aplica sobre</th><th class="num muted">Proyecto</th></tr>${F.map(([k,l,s])=>`<tr><td>${l}</td><td class="num"><input class="cant pie-in" type="number" step="0.01" min="0" data-k="${k}" value="${pi[k]}" ${ed?'':'disabled title="Solo lectura"'}></td><td class="muted">${s}</td><td class="num muted">${pb[k]}%</td></tr>`).join('')}
<tr class="tot"><td>Factor de sobrecosto</td><td class="num">${fs.toFixed(4)}</td><td></td><td class="num muted">${E.fsc(pb).toFixed(4)}</td></tr></table></div>
<p class="note">Este pie de precio es de este proyecto (versión ${esc(p.version)}). Los presupuestos nuevos copian el de la <a href="#" data-go="${G({v:'obra',obraId:p.obraId,tab:'config'})}">configuración del proyecto</a>; cambiarlo aquí no toca el proyecto ni otras versiones. ${soloLectura(p)?'Congelado: el presupuesto está '+esc(p.estatus.toLowerCase())+'.':!puedeEditarP(p)?'Solo Admin o Presupuestador lo editan.':''}</p>
${ed&&dif?'<div class="bar"><button class="paco-button ghost" id="pieb">Restablecer al del proyecto</button></div>':''}
<h2>Aplicado al presupuesto</h2><div class="card" style="max-width:520px"><table><tr><td>Costo directo</td><td class="num">${M(a.cd)}</td></tr><tr><td>Indirectos oficina ${pi.io}%</td><td class="num">${M(a.io)}</td></tr><tr><td>Indirectos campo ${pi.ic}%</td><td class="num">${M(a.ic)}</td></tr><tr><td>Subtotal</td><td class="num">${M(a.sub)}</td></tr><tr><td>Financiamiento ${pi.fin}%</td><td class="num">${M(a.fin)}</td></tr><tr><td>Utilidad ${pi.util}%</td><td class="num">${M(a.util)}</td></tr><tr><td>Cargos adicionales ${pi.adic}%</td><td class="num">${M(a.adic)}</td></tr><tr class="tot"><td>Sin IVA, factor al final</td><td class="num">${M(a.total)}</td></tr><tr><td>Sin IVA, sobrecosto en cada PU</td><td class="num">${M(c.total)}</td></tr><tr><td class="muted">Diferencia por redondeo de PU</td><td class="num muted">${a.dif>0?'+':''}${M(a.dif)}</td></tr></table></div>
<p class="note">Con sobrecosto integrado el factor se aplica a cada concepto en cascada y el PU se redondea a centavos antes de multiplicar por la cantidad (como Opus); por eso difiere unos centavos de aplicar el factor una sola vez al costo directo total.</p>
${pp?`<h2>${esc(muro.desc)}, por ${esc(muro.udm)}</h2><div class="card" style="max-width:420px"><table><tr><td>Costo directo</td><td class="num">${M(pp.cd)}</td></tr><tr><td>Indirectos oficina ${pi.io}%</td><td class="num">${M(pp.io)}</td></tr><tr><td>Indirectos campo ${pi.ic}%</td><td class="num">${M(pp.ic)}</td></tr><tr><td>Subtotal</td><td class="num">${M(pp.sub)}</td></tr><tr><td>Financiamiento ${pi.fin}%</td><td class="num">${M(pp.fin)}</td></tr><tr><td>Utilidad ${pi.util}%</td><td class="num">${M(pp.util)}</td></tr><tr><td>Cargos adicionales ${pi.adic}%</td><td class="num">${M(pp.adic)}</td></tr><tr class="tot"><td>PU</td><td class="num">${M(pp.pu)}</td></tr></table></div>`:''}`;
  el.querySelectorAll('[data-k]').forEach(x=>x.onchange=()=>{const v=+x.value;if(!(v>=0)||!ed){x.value=pi[x.dataset.k];return;}if(v===+pi[x.dataset.k])return;logP(p,'Pie de precio',x.closest('tr').firstChild.textContent,pi[x.dataset.k]+'%',v+'%');pi[x.dataset.k]=v;save('proy',p);render();});
  const rb=$('#pieb');if(rb)rb.onclick=()=>{F.forEach(([k,l])=>{if(+pi[k]!==+pb[k]){logP(p,'Pie de precio',l,pi[k]+'%',pb[k]+'% (proyecto)');pi[k]=pb[k];}});save('proy',p);toast('Pie de precio restablecido');render();};}
function tExp(el,p,b,c,r){const x=E.explosion(b,p);const modo=r.modo||'importe';
  const fil=x.filas.filter(f=>!f.pct);const tIns=E.r(fil.reduce((s,f)=>s+f.importe,0));const cd=E.r(tIns+x.cargos);
  let body='';
  if(modo==='categoria'){const g={};fil.forEach(f=>{const k=(f.ins?.cat||'Sin categoría')+' › '+(f.ins?.sub||'—');(g[k]=g[k]||[]).push(f);});x.filas.filter(f=>f.pct).forEach(f=>{const k=(f.ins?.cat||'')+' › '+(f.ins?.sub||'');(g[k]=g[k]||[]).push(f);});
    body=Object.entries(g).sort((a,b)=>b[1].reduce((s,f)=>s+f.importe,0)-a[1].reduce((s,f)=>s+f.importe,0)).map(([k,fs])=>`<tr class="grp g1" data-id="g:${esc(k)}"><td></td><td>${esc(k)}</td><td></td><td></td><td></td><td class="num">${n2(fs.reduce((s,f)=>s+f.importe,0))}</td></tr>`+fs.map(row).join('')).join('');}
  else if(modo==='partida'){const parts=[];const rec=(ns,path)=>{const own=ns.filter(n=>n.tipo==='concepto');if(own.length)parts.push({nom:path.length?path.join(' / '):'Conceptos sueltos',ns:own});ns.filter(n=>n.tipo==='grupo').forEach(g=>rec(g.hijos||[],[...path,g.nombre]));};rec(p.arbol,[]);
    body=parts.map((pt,j)=>{const e=E.explosion(b,{arbol:pt.ns});if(!(e.cd>0)&&!e.filas.length)return '';const fs=e.filas.filter(f=>!f.pct).sort((a,b)=>b.importe-a.importe);
      return `<tr class="grp g1" data-id="g:p${j}"><td></td><td>${esc(pt.nom)}</td><td></td><td></td><td></td><td class="num">${n2(e.cd)}</td></tr>`+fs.map(f=>row(f,j)).join('')+(e.cargos?`<tr data-id="p${j}|%" ><td></td><td class="muted">Cargos % sobre trabajos (herramienta, EPP, IMSS)</td><td class="udm">%</td><td></td><td></td><td class="num">${n2(e.cargos)}</td></tr>`:'');}).join('');}
  else body=[...fil].sort((a,b)=>b.importe-a.importe).map(row).join('')+`<tr class="grp g1" data-id="g:cargos"><td></td><td>Cargos % sobre trabajos (herramienta, EPP, IMSS)</td><td></td><td></td><td></td><td class="num">${n2(x.cargos)}</td></tr>`;
  function row(f,j){return `<tr data-id="${j===undefined?'':'p'+j+'|'}${esc(f.clave)}" title="Enter o doble clic abre el insumo"><td>${tag(f.clave)}</td><td title="${esc(f.ins?.desc||f.clave)}">${esc(f.ins?.desc||f.clave)}${f.ins?.sinReceta?' <span class="pill warn">sin receta</span>':''}</td><td class="udm">${f.pct?'%':esc(f.ins?.udm||'')}</td><td class="num" title="${f.pct?'':qn(E.r(f.cantidad))}">${f.pct?'':n2(f.cantidad)}</td><td class="num">${f.pct?'':n2(f.ins?.precio)}</td><td class="num">${n2(f.importe)}</td></tr>`;}
  el.innerHTML=`<div class="bar"><button class="chip ${modo==='importe'?'on':''}" data-m="importe">Por importe</button><button class="chip ${modo==='categoria'?'on':''}" data-m="categoria">Por categoría</button><button class="chip ${modo==='partida'?'on':''}" data-m="partida">Por partida</button><span class="grow"></span><button class="paco-button" id="xlsE">Exportar a Excel</button><button class="paco-button" id="xpq">Mandar a cotizar</button></div>
<div class="kpis"><div class="kpi"><span>Insumos</span><b>${M(tIns)}</b><span>${fil.length} claves</span></div><div class="kpi"><span>Cargos %</span><b>${M(x.cargos)}</b></div><div class="kpi"><span>Costo directo</span><b>${M(cd)}</b></div></div>
${grid('exp',[['Clave',''],['Insumo',''],['UdM',''],['Cantidad','num'],['Precio','num'],['Importe','num']],body,`<tr class="t1"><td></td><td>Costo directo</td><td></td><td></td><td></td><td class="num">${M(cd)}</td></tr>`)}
<p class="note">Abre cada matriz, multiplica por la cantidad del concepto y suma por insumo. Los auxiliares con receta se abren en sus insumos.</p>`;
  el.querySelectorAll('[data-m]').forEach(y=>y.onclick=()=>go({...r,modo:y.dataset.m},true));
  $('#xpq').onclick=()=>go({v:'obra',obraId:p.obraId,tab:'paquetes'});$('#xlsE').onclick=()=>xls(p.nombre+' · explosion',[FX.explosion(E,b,p)]);
  bindGrid(el,'exp',{first:0,last:5,open:id=>{if(id.startsWith('g:'))return false;id=id.replace(/^p\d+\|/,'');if(id==='%')return false;go({v:'insumo',baseId:b.id,clave:id});return true;}});}
function tHist(el,p){el.innerHTML=`<p class="note">Registro de cambios (auditoría). Los comentarios viven en la pestaña <a href="#" data-go='${G({v:'proy',proyId:p.id,tab:'comentarios'})}'>Comentarios</a>.</p>`+`<div class="card"><table><tr><th>Fecha</th><th>Quién</th><th>Elemento</th><th>Qué cambió</th><th>Antes</th><th>Después</th></tr>${p.historial.map(x=>`<tr><td>${fmtF(x.fecha)}</td><td>${esc(x.quien)}</td><td class="mono">${esc(x.item)}</td><td>${esc(x.que)}</td><td>${esc(x.antes)}</td><td>${esc(x.despues)}</td></tr>`).join('')}<tr><td>${fmtF(p.creado?.fecha||p.fecha)}</td><td>${esc(p.creado?.quien||'')}</td><td>Presupuesto</td><td>Creado</td><td>—</td><td>${esc(p.creado?.nota||'')}</td></tr></table></div>
<p class="note">Los cambios a insumos y matrices están en el historial de cada uno, dentro de la base.</p>`;
}

window.startApp=async t=>{trick=t;const se=t.sendEvent.bind(t);t.sendEvent=(n,d)=>se(n,{...(d||{}),actor:yo().id});if(!history.state?.r){const pr=window.trickParams||{};history.replaceState({r:pr.cot?{v:'cot',token:String(pr.cot)}:pr.proyecto?{v:'obra',obraId:pr.proyecto}:{v:'proyectos'}},'');}
  $('#view').innerHTML='<p class="muted">Cargando…</p>';await load();render();pendientes();};
// ---------- rejilla tipo Excel ----------
const _NF2=new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});const n2=v=>(v<0?'−':'')+_NF2.format(Math.abs(+v||0));
const CWK=CLIPK.replace('clip','colw')+':';
const GDEF={pres:[62,84,140,360,64,104,116,128,78,56],exp:[150,380,64,110,116,130]};
const GFLEX={pres:3,exp:1},GMIN={pres:{8:70}};
const GDEFM={pres:[40,64,90,124,52,92,104,116,66,48],exp:[104,190,52,96,100,116]};
const GSTK={pres:4,exp:2};
let cur=null,gFoc=null;const gScroll={};
const mob=()=>innerWidth<=760;
function colW(k){const d=(mob()?GDEFM:GDEF)[k];try{let s=JSON.parse(localStorage.getItem(CWK+k+(mob()?':m':''))||'[]');if(s.length!==d.length)s=[];const mn=(GMIN[k]||{});return d.map((x,i)=>s[i]>=Math.max(24,mn[i]||0)?s[i]:x);}catch(e){return d.slice();}}
function gridCss(k,w){let n=GSTK[k],sum=0;for(let i=0;i<n;i++)sum+=w[i];while(n>1&&sum>innerWidth*0.72){n--;sum-=w[n];}
  let l=0,css='';for(let i=0;i<n;i++){const c=`tr>*:nth-child(${i+1})`;css+=`#xg-${k} tbody ${c}{position:sticky;left:${l}px;z-index:1}#xg-${k} thead ${c},#xg-${k} tfoot ${c}{left:${l}px;z-index:5}`;if(i===n-1)css+=`#xg-${k} ${c}{border-right:1px solid var(--xg-edge)}`;l+=w[i];}
  return css;}
function grid(k,cols,body,foot){const w=colW(k);
  return `<style id="xgs-${k}">${gridCss(k,w)}</style><div class="xgw" tabindex="0" data-grid="${k}" aria-label="Tabla"><table class="xg" id="xg-${k}" style="width:max(100%,${w.reduce((a,b)=>a+b,0)}px)"><colgroup>${w.map((x,i)=>i===GFLEX[k]?'<col>':`<col style="width:${x}px">`).join('')}</colgroup><thead><tr>${cols.map((c,i)=>`<th class="${c[1]}">${c[0]}<span class="rz" data-rz="${i}" title="Arrastra para cambiar el ancho"></span></th>`).join('')}</tr></thead><tbody>${body}</tbody><tfoot>${foot}</tfoot></table></div>`;}
const parseN=t=>{t=String(t).trim().replace(/\s/g,'').replace('−','-');if(t.includes(',')){if(/^-?\d{1,3}(,\d{3})+(\.\d*)?$/.test(t))t=t.replace(/,/g,'');else if(!t.includes('.')&&/^-?\d*,\d+$/.test(t))t=t.replace(',','.');else return NaN;}return t===''?NaN:+t;};
document.addEventListener('mousedown',e=>{if(!e.target.closest('.xgw'))gFoc=null;},true);
function bindGrid(el,k,o){const wrap=el.querySelector(`[data-grid="${k}"]`);if(!wrap)return;const tb=wrap.querySelector('table'),st=el.querySelector('#xgs-'+k);
  if(gScroll[k]){wrap.scrollLeft=gScroll[k][0];wrap.scrollTop=gScroll[k][1];}
  wrap.addEventListener('scroll',()=>gScroll[k]=[wrap.scrollLeft,wrap.scrollTop]);
  const w=colW(k);
  wrap.querySelectorAll('[data-rz]').forEach(h=>{h.onclick=e=>e.stopPropagation();h.onpointerdown=e=>{e.preventDefault();e.stopPropagation();const i=+h.dataset.rz,x0=e.clientX,w0=i===GFLEX[k]?h.parentElement.getBoundingClientRect().width:w[i];h.setPointerCapture(e.pointerId);h.classList.add('on');
    h.onpointermove=ev=>{w[i]=Math.max(24,Math.round(w0+ev.clientX-x0));if(i!==GFLEX[k])tb.querySelectorAll('col')[i].style.width=w[i]+'px';tb.style.width='max(100%,'+w.reduce((a,b)=>a+b,0)+'px)';st.textContent=gridCss(k,w);};
    h.onpointerup=h.onpointercancel=()=>{h.onpointermove=null;h.classList.remove('on');try{localStorage.setItem(CWK+k+(mob()?':m':''),JSON.stringify(w));}catch(e){}};};});
  const R=[...tb.tBodies[0].rows].filter(r=>r.dataset.id);
  const pos=()=>{if(!cur||cur.g!==k)return null;const ri=R.findIndex(r=>r.dataset.id===cur.id);return ri<0?null:{ri,c:cur.c};};
  const td=(ri,c)=>R[ri]?.cells[c];
  const paint=sc=>{tb.querySelectorAll('td.cur').forEach(x=>x.classList.remove('cur'));const q=pos();if(!q)return;const t=td(q.ri,q.c);if(!t)return;t.classList.add('cur');
    if(sc){const wr=wrap.getBoundingClientRect(),r=t.getBoundingClientRect(),th=tb.tHead.getBoundingClientRect().height,tf=tb.tFoot.getBoundingClientRect().height;let stw=0;const n=(st.textContent.match(/z-index:1\}/g)||[]).length;for(let i=0;i<n;i++)stw+=w[i];
      if(r.top<wr.top+th)wrap.scrollTop-=wr.top+th-r.top;else if(r.bottom>wr.bottom-tf)wrap.scrollTop+=r.bottom-(wr.bottom-tf);
      if(!t.style.position&&getComputedStyle(t).position!=='sticky'){if(r.left<wr.left+stw)wrap.scrollLeft-=wr.left+stw-r.left;else if(r.right>wr.right)wrap.scrollLeft+=r.right-wr.right+2;}}};
  const setCur=(ri,c)=>{if(!R.length)return;ri=Math.max(0,Math.min(R.length-1,ri));c=Math.max(o.first,Math.min(o.last,c));cur={g:k,id:R[ri].dataset.id,c};paint(true);o.onMove&&o.onMove(cur.id);};
  paint(false);if(gFoc===k)wrap.focus({preventScroll:true});
  wrap.addEventListener('focus',()=>{gFoc=k;if(!pos())setCur(0,o.first);});
  tb.tBodies[0].addEventListener('mousedown',e=>{const t=e.target.closest('td');if(!t||e.target.closest('input,button,a,.rz'))return;const ri=R.indexOf(t.parentElement);if(ri<0)return;gFoc=k;cur={g:k,id:R[ri].dataset.id,c:Math.max(o.first,t.cellIndex)};paint(false);});
  let ed=null;
  tb.tBodies[0].addEventListener('click',e=>{const t=e.target.closest('td.edt');if(!t||ed||e.shiftKey||e.metaKey||e.ctrlKey||e.target.closest('input,button,a'))return;const ri=R.indexOf(t.parentElement);if(ri<0)return;gFoc=k;cur={g:k,id:R[ri].dataset.id,c:t.cellIndex};paint(false);o.onMove&&o.onMove(cur.id);startEdit(null);});
  const startEdit=init=>{const q=pos();if(!q||!o.canEdit||!o.canEdit(cur.id,q.c))return false;const t=td(q.ri,q.c),html=t.innerHTML,v0=o.value(cur.id,q.c);const inp=document.createElement('input');inp.className='xged';inp.inputMode='decimal';inp.value=init??String(v0);t.textContent='';t.append(inp);t.classList.add('editing');inp.focus();if(init==null)inp.select();else inp.setSelectionRange(inp.value.length,inp.value.length);
    ed={inp,t,html,ri:q.ri,c:q.c,id:cur.id,v0};
    inp.onkeydown=ev=>{ev.stopPropagation();if(ev.key==='Enter'){ev.preventDefault();fin(true,ev.shiftKey?-1:1,0);}else if(ev.key==='Tab'){ev.preventDefault();fin(true,0,ev.shiftKey?-1:1);}else if(ev.key==='Escape'){ev.preventDefault();fin(false,0,0);}
      else if((ev.key==='ArrowUp'||ev.key==='ArrowDown')){ev.preventDefault();fin(true,ev.key==='ArrowUp'?-1:1,0);}};
    inp.onblur=()=>{if(ed&&ed.inp===inp)fin(true,0,0,true);};return true;};
  const fin=(ok,dr,dc,blur)=>{const e0=ed;ed=null;if(!e0)return;
    if(!blur){gFoc=k;const ri=Math.max(0,Math.min(R.length-1,e0.ri+dr)),c=Math.max(o.first,Math.min(o.last,e0.c+dc));cur={g:k,id:R[ri].dataset.id,c};}
    const v=parseN(e0.inp.value);
    if(ok&&e0.inp.value.trim()!==String(e0.v0)&&v!==e0.v0){const h=o.commit(e0.id,e0.c,v);if(typeof h!=='string')return;e0.html=h;}
    e0.t.classList.remove('editing');e0.t.innerHTML=e0.html;if(!blur){wrap.focus({preventScroll:true});paint(true);o.onMove&&o.onMove(cur.id);}};
  tb.tBodies[0].addEventListener('dblclick',e=>{const t=e.target.closest('td');if(!t||ed||e.target.closest('input,button,a,.gname'))return;if(!startEdit(null)&&o.open)o.open(cur?.id,cur?.c);});
  wrap.addEventListener('keydown',e=>{if(ed||e.target!==wrap)return;if(e.ctrlKey||e.metaKey||e.altKey)return;const q=pos(),K=e.key;
    const mv={ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1]}[K]||(K==='Tab'?[0,e.shiftKey?-1:1]:null);
    if(mv){if(K==='Tab'&&q&&(e.shiftKey?q.c<=o.first:q.c>=o.last))return;e.preventDefault();if(!q){setCur(0,o.first);return;}setCur(q.ri+mv[0],q.c+mv[1]);return;}
    if(K==='Home'||K==='End'){e.preventDefault();if(q)setCur(q.ri,K==='Home'?o.first:o.last);return;}
    if(!q)return;
    if(K==='Enter'||K==='F2'){e.preventDefault();if(startEdit(null))return;if(K==='Enter'){if(o.open&&o.open(cur.id,q.c))return;setCur(q.ri+(e.shiftKey?-1:1),q.c);}return;}
    if(K.length===1&&/[0-9.\-]/.test(K)){if(startEdit(K))e.preventDefault();}});}

// ---------- tarjeta del concepto (panel lateral) ----------
let CARD=null;const CMK='fima-demo:card-modo2';const CMODOS=[['side','▐','Panel lateral'],['wide','⬌','Casi pantalla completa'],['bottom','▄','Abajo (ves el presupuesto arriba)'],['full','⛶','Pantalla completa']];const cardModo=()=>{const v=localStorage.getItem(CMK);return CMODOS.some(m=>m[0]===v)?v:'wide';};
const CATORD=['Materiales','MO','Auxiliares','Subcontratos','Indirectos','Por asignar'];
{const r0=render;render=function(){r0();if(!CARD)return;const r=route();if(r.v!=='proy'||r.proyId!==CARD.pid||(r.tab||'presupuesto')!=='presupuesto')cerrarCard();else pintaCard();};}
function cerrarCard(){if(!CARD)return;const C=CARD;CARD=null;C.el.remove();C.bg.remove();document.removeEventListener('keydown',cardEsc,true);document.body.classList.remove('fdrw-on','fdrw-low');
  const g=document.querySelector('[data-grid="pres"]');if(g){gFoc='pres';g.focus({preventScroll:true});}}
function cardEsc(e){if(e.key==='Escape'&&CARD&&!document.querySelector('dialog[open]')){e.preventDefault();e.stopPropagation();cerrarCard();}}
function abrirCard(p,clave){if(CARD)cerrarCard();const bg=document.createElement('div');bg.className='fdrw-bg';bg.onclick=cerrarCard;
  const el=document.createElement('aside');el.className='fdrw m-'+cardModo();document.body.classList.toggle('fdrw-low',cardModo()==='bottom');el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','Tarjeta del concepto '+clave);
  document.body.append(bg,el);document.body.classList.add('fdrw-on');CARD={el,bg,pid:p.id,clave};document.addEventListener('keydown',cardEsc,true);pintaCard();el.querySelector('.fdrw-x')?.focus();}
function pintaCard(){if(!CARD)return;const p=proy(CARD.pid);if(!p){cerrarCard();return;}const clave=CARD.clave,el=CARD.el,st=el.scrollTop;
  const B=base(p.baseId),ro=soloLectura(p),EB=baseDe(p),c=E.con(EB,clave),cb=E.con(B,clave);
  const x=`<button class="fdrw-x paco-button ghost" aria-label="Cerrar (Esc)" title="Cerrar (Esc)">✕</button>`;
  if(!c){el.innerHTML=`<div class="fdrw-h">${x}<b>${esc(clave)}</b></div><div class="fdrw-b"><p class="muted">Este concepto no está en la base.</p></div>`;el.querySelector('.fdrw-x').onclick=cerrarCard;return;}
  const ov=!ro&&p.overrides&&p.overrides[clave];
  const L=E.lineas(EB,c.lineas),cd=E.r(L.reduce((s,l)=>s+l.importe,0)),pp=E.pie(cd,p.pie);
  const puB=cb?E.pie(E.cdMatriz(B,cb.lineas),p.pie).pu:0,dPu=E.r(pp.pu-puB);
  let cant=0;E.walk(p.arbol,n=>{if(n.tipo==='concepto'&&n.clave===clave)cant+=+n.cantidad||0;});
  const tot=calcP(B,p).total;
  const dis=ro?'disabled':'';
  const fila=(l,k)=>{const i=l.ins,rec=i&&i.receta&&i.receta.length,pr=l.pct?`<span class="muted" title="Sobre el total de trabajos de esta matriz">× ${M(l.costo)}</span>`:(rec||!i)?`<span title="${rec?'Auxiliar: su precio sale de su receta':''}">${M(l.costo)}</span>`:`<input class="fin num" type="number" step="0.01" min="0" data-pk="${esc(l.clave)}" value="${i.precio}" ${dis} aria-label="Precio de ${esc(l.clave)}" title="Precio en la base">`;
    return `<tr><td class="ct">${tag(l.clave)}</td><td class="cd" title="${esc(i?.desc||'')}">${esc(i?.desc||'¿clave inexistente?')}</td><td class="cu">${esc(i?.udm||'')}</td>
<td class="num"><input class="fin num" type="number" step="any" min="0" data-k="${k}" value="${l.cantidad}" ${dis} aria-label="${l.pct?'Tasa':'Cantidad'} de ${esc(l.clave)}"></td><td class="num">${pr}</td><td class="num">${n2(l.importe)}</td><td>${ro?'':`<button class="tog" data-rm="${k}" title="Quitar línea" aria-label="Quitar ${esc(l.clave)}">✕</button>`}</td></tr>`;};
  let body='';GRUPOS.forEach(([t,n])=>{const g=L.map((l,k)=>[l,k]).filter(([l])=>l.tipo===t);if(!g.length)return;body+=`<tr class="cg"><td colspan=5>${n}</td><td class="num">${n2(g.reduce((s,[l])=>s+l.importe,0))}</td><td></td></tr>`+g.map(([l,k])=>fila(l,k)).join('');});
  const oth=L.map((l,k)=>[l,k]).filter(([l])=>!GRUPOS.some(([t])=>t===l.tipo));if(oth.length)body+=oth.map(([l,k])=>fila(l,k)).join('');
  const cats={};L.forEach(l=>{const k=l.ins?.cat||'Sin categoría';cats[k]=(cats[k]||0)+l.importe;});
  const catR=Object.entries(cats).sort((a,b)=>(CATORD.indexOf(a[0])+99)%99-(CATORD.indexOf(b[0])+99)%99).map(([k,v])=>{const pc=cd?v/cd*100:0;return `<div class="cbar"><span>${esc(k==='MO'?'Mano de obra':k)}</span><i><b style="width:${Math.max(0,Math.min(100,pc)).toFixed(1)}%"></b></i><span class="num">${n2(v)}</span><span class="num muted">${pc.toFixed(1)}%</span></div>`;}).join('');
  const pr=(l,v,cls)=>`<tr class="${cls||''}"><td>${l}</td><td class="num">${M(v)}</td></tr>`;
  el.innerHTML=`<div class="fdrw-h"><div class="fdrw-t"><span class="muted">Tarjeta del concepto</span><b class="mono">${esc(clave)}</b><span class="fdrw-d">${esc(c.desc)}</span></div>${ov?'<span class="pill adj">Ajustado en este proyecto</span>':''}${ro?`<span class="pill">${esc(p.estatus)} · solo lectura</span>`:''}<span class="grow"></span><span class="cmodo" role="group" aria-label="Posición de la tarjeta">${CMODOS.map(([k,ic,l])=>`<button class="ib ${cardModo()===k?'on':''}" data-cm="${k}" title="${l}" aria-label="${l}" aria-pressed="${cardModo()===k}">${ic}</button>`).join('')}</span><button class="paco-button ghost" id="xlsC" title="Matriz y pie de precio">Excel</button>${x}</div>
<div class="fdrw-b">
${ro?`<div class="note frz">Precios congelados${p.congelado?' al '+fmtF(p.congelado.fecha):''}. Para editar esta matriz crea una nueva versión del presupuesto.<div class="bar" style="margin:8px 0 0"><button class="paco-button primary" id="cnv">Crear nueva versión para editar</button></div></div>`:''}
${ov?`<div class="note adjn">Esta matriz se cambió solo para este presupuesto${ov.fecha?' ('+fmtF(ov.fecha)+')':''}. La base <b>${esc(B.nombre)}</b> no cambia. PU en la base ${M(puB)} · aquí ${M(pp.pu)} <b class="${dPu>0?'pos':dPu<0?'neg':''}">${dPu>0?'+':''}${M(dPu)}</b>
<div class="bar" style="margin:8px 0 0"><button class="paco-button ghost" id="crs">Restablecer a la base</button><button class="paco-button" id="cgb">Guardar también en la base</button></div></div>`:''}
<div class="fld"><label>Descripción</label><textarea class="paco-field" id="cdesc" rows="${Math.min(6,Math.max(2,Math.ceil(String(c.desc||'').length/70)))}" ${dis}>${esc(c.desc)}</textarea></div>
<div class="grid2 c2"><div class="fld"><label>UdM</label><select class="paco-field" id="cudm" ${dis} data-udmnew>${[...new Set([c.udm,...E.UDM.map(u=>u[0])])].map(u=>`<option value="${esc(u)}" ${u===c.udm?'selected':''}>${esc(u)}</option>`).join('')}<option value="__new">＋ Nueva UdM…</option></select></div>
<div class="fld"><label>En este presupuesto</label><div class="kv">${qn(cant)} ${esc(c.udm)} × ${M(pp.pu)} = <b>${M(E.r(cant*pp.pu))}</b></div></div></div>
<h3>Matriz · ${L.length} línea${L.length===1?'':'s'}</h3>
<div class="ctw"><table class="ctab"><thead><tr><th>Clave</th><th>Descripción</th><th>UdM</th><th class="num">Cant./rend.</th><th class="num">Precio</th><th class="num">Importe</th><th></th></tr></thead><tbody>${body||'<tr><td colspan=7 class="muted">Sin líneas.</td></tr>'}</tbody>
<tfoot><tr><td colspan=5>Costo directo</td><td class="num">${n2(cd)}</td><td></td></tr></tfoot></table></div>
${ro?'':`<div class="bar addl">${taHTML('cak','+ Insumo: clave o palabra…')}<input class="paco-field" id="caq" type="number" step="any" min="0" value="1" aria-label="Cantidad"><button class="paco-button" id="cab">Agregar</button></div>
<p class="note">Cantidades, líneas, descripción y UdM se guardan solo en este proyecto. Un precio de insumo se cambia en la base (queda en su historial) y te muestra el impacto antes de aplicarlo. Los cargos % van sobre el total de trabajos.</p>`}
<div class="cside"><h3>Por categoría FIMA</h3><div class="cbars">${catR||'<p class="muted">Sin líneas.</p>'}</div>
<h3>Pie de precio</h3><table class="ctab pie">${pr('Costo directo',pp.cd)}${pr('Indirectos oficina '+p.pie.io+'%',pp.io)}${pr('Indirectos campo '+p.pie.ic+'%',pp.ic)}${pr('Subtotal',pp.sub)}${pr('Financiamiento '+p.pie.fin+'%',pp.fin)}${pr('Utilidad '+p.pie.util+'%',pp.util)}${pr('Cargos adicionales '+p.pie.adic+'%',pp.adic)}${pr('PU',pp.pu,'tot')}</table>
<p class="note">Total del presupuesto sin IVA: <b>${M(tot)}</b></p></div>
</div>`;
  el.scrollTop=st;
  el.querySelector('.fdrw-x').onclick=cerrarCard;el.querySelectorAll('[data-cm]').forEach(b=>b.onclick=()=>{localStorage.setItem(CMK,b.dataset.cm);el.className='fdrw m-'+b.dataset.cm;document.body.classList.toggle('fdrw-low',b.dataset.cm==='bottom');pintaCard();});el.querySelector('#xlsC').onclick=()=>xls(clave+' · '+p.nombre.split(' ')[0],[FX.concepto(E,EB,p,clave)]);
  const nv=el.querySelector('#cnv');if(nv)nv.onclick=()=>{const o=obra(p.obraId);cerrarCard();if(o)nuevoPresupuesto(o,p);};
  if(ro)return;
  const ensure=()=>{p.overrides=p.overrides||{};if(!p.overrides[clave])p.overrides[clave]={desc:cb.desc,udm:cb.udm,lineas:JSON.parse(JSON.stringify(cb.lineas)),fecha:hoy(),quien:QUIEN};return p.overrides[clave];};
  const limpiaOv=()=>{const o=p.overrides&&p.overrides[clave];if(o&&cb&&o.desc===cb.desc&&o.udm===cb.udm&&JSON.stringify(o.lineas)===JSON.stringify(cb.lineas))delete p.overrides[clave];};
  const commit=async(que,a,d)=>{const t0=tot;limpiaOv();logP(p,clave,que+' (solo este proyecto)',a,d);const t1=calcP(B,p).total;if(t1!==t0)logP(p,'Presupuesto','Total recalculado',M(t0),M(t1));await save('proy',p);render();};
  el.querySelector('#cdesc').onchange=e=>{const v=e.target.value.trim();if(!v||v===c.desc){e.target.value=c.desc;return;}const a=c.desc;ensure().desc=v;commit('Descripción',a,v);};
  el.querySelector('#cudm').onchange=e=>{if(e.target.value==='__new')return;const a=c.udm;ensure().udm=e.target.value;commit('UdM',a,e.target.value);};
  el.querySelectorAll('input[data-k]').forEach(x=>x.onchange=()=>{const k=+x.dataset.k,v=+x.value;const l=c.lineas[k];if(x.value.trim()===''||!(v>=0)){x.value=l.cantidad;return;}if(v===l.cantidad)return;const a=l.cantidad;ensure().lineas[k].cantidad=v;commit('Cantidad de '+l.clave,a,v);});
  el.querySelectorAll('[data-rm]').forEach(x=>x.onclick=()=>{const k=+x.dataset.rm,l=c.lineas[k];ensure().lineas.splice(k,1);commit('Línea quitada',l.clave+' × '+l.cantidad,'—');});
  taBind(el,'cak',()=>B.insumos.filter(i=>i.clave!==clave),()=>{const q=el.querySelector('#caq');q.focus();q.select();});{const q=el.querySelector('#caq');if(q)q.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();el.querySelector('#cab').click();}};}
  el.querySelector('#cab').onclick=()=>{const k=el.querySelector('#cak').value,q=+el.querySelector('#caq').value;if(!k){toast('Elige un insumo');return;}if(!(q>0)){toast('Cantidad no válida');return;}ensure().lineas.push({clave:k,cantidad:q});commit('Línea agregada','—',k+' × '+q);};
  el.querySelectorAll('input[data-pk]').forEach(x=>x.onchange=()=>{const i=E.ins(B,x.dataset.pk),v=+x.value;if(!i||x.value.trim()===''||!(v>=0)||v===i.precio){if(i)x.value=i.precio;return;}x.value=i.precio;actualizarPrecio(B,i,v);});
  const rs=el.querySelector('#crs');if(rs)rs.onclick=async()=>{delete p.overrides[clave];logP(p,clave,'Matriz restablecida a la base','ajustada',M(puB));await save('proy',p);render();toast('Matriz restablecida a la base');};
  const gb=el.querySelector('#cgb');if(gb)gb.onclick=()=>{const otros=S.proyectos.filter(x=>x.id!==p.id&&x.baseId===B.id&&!soloLectura(x)&&(()=>{let u=false;E.walk(x.arbol,n=>{if(n.clave===clave)u=true;});return u;})());
    dialog(`<h2 class="paco-dialog-title">Guardar ${esc(clave)} en la base</h2><p>La matriz de <b>${esc(B.nombre)}</b> quedará como la de este proyecto: PU ${M(puB)} → ${M(pp.pu)}.</p><p class="note">${otros.length?'También cambia en '+otros.length+' presupuesto'+(otros.length>1?'s':'')+' en borrador que la usan: '+otros.map(x=>esc(x.nombre)).join(', ')+'.':'Ningún otro presupuesto en borrador la usa.'} Los aprobados o contratados conservan sus precios congelados.</p>`,async()=>{
      const o=p.overrides[clave];if(cb.desc!==o.desc)audit(B,clave,'Descripción',cb.desc,o.desc);if(cb.udm!==o.udm)audit(B,clave,'UdM',cb.udm,o.udm);
      audit(B,clave,'Matriz actualizada desde '+(obra(p.obraId)?.clave||'proyecto')+' '+p.version,M(puB),M(pp.pu));cb.desc=o.desc;cb.udm=o.udm;cb.lineas=JSON.parse(JSON.stringify(o.lineas));delete p.overrides[clave];
      logP(p,clave,'Matriz guardada en la base',M(puB),M(pp.pu));await save('base',B);await save('proy',p);render();toast('Guardado en la base');},'Guardar en la base');};}

// ---------- Importar de Opus ----------
async function importarOpus(file){
  if(!/\.(bak|zip)$/i.test(file.name)){toast('Sube un respaldo .bak de Opus o un .zip que lo contenga');return;}
  const prog=dialog(`<h2 class="paco-dialog-title">Importar de Opus</h2><p id="opst">Leyendo ${esc(file.name)}…</p><progress id="oppr" max="100" value="0" style="width:100%"></progress>`,null,'');
  const st=t=>{const x=prog.querySelector('#opst');if(x)x.textContent=t;},pr=v=>{const x=prog.querySelector('#oppr');if(x)x.value=v;};
  try{
    let blob=file,gz=false;
    if(window.CompressionStream){st('Comprimiendo '+esc(file.name)+'…');blob=await new Response(file.stream().pipeThrough(new CompressionStream('gzip'))).blob();gz=true;}
    const buf=new Uint8Array(await blob.arrayBuffer()),C=72000,n=Math.ceil(buf.length/C),up=E.uid()+E.uid();
    for(let i=0;i<n;i++){let s='';const c=buf.subarray(i*C,(i+1)*C);for(let j=0;j<c.length;j+=8192)s+=String.fromCharCode.apply(null,c.subarray(j,j+8192));
      const r=await trick.sendEvent('opus_chunk',{upload:up,seq:i,data:btoa(s)});if(r&&r.ok===false)throw new Error(r.error);st(`Subiendo… ${i+1} de ${n}`);pr(Math.round((i+1)/n*90));}
    st('Leyendo las tablas de Opus…');
    const r=await trick.sendEvent('opus_parse',{upload:up,n,gz,nombre:file.name});
    prog.close();
    if(!r||!r.ok){toast(r&&r.error||'No se pudo importar');return;}
    r.archivo=file.name;vistaPreviaOpus(r);
  }catch(e){console.error(e);prog.close();toast('No se pudo importar: '+(e.message||e));}
}
function vistaPreviaOpus(r){const {base:b,obra:o,proy:p,resumen:x}=r;
  let k=o.clave,i=2;while(S.obras.some(z=>z.clave===k))k=o.clave+'-'+(i++);o.clave=k;p.nombre=k+' · '+o.nombre;
  const t=E.calcular(b,p),dif=E.r(t.total-x.opusTotal);
  const malos=b.conceptos.filter(c=>c.opus&&Math.abs(E.cdMatriz(b,c.lineas)-c.opus.cd)>0.005);
  const fila=(a,v)=>`<dt>${a}</dt><dd>${v}</dd>`;
  dialog(`<h2 class="paco-dialog-title">Importar de Opus</h2>
<p class="note">Se crea un proyecto y una base <b>nuevos</b>; no se toca nada de lo existente.</p>
<dl class="kv">${fila('Proyecto',`<b>${esc(k)}</b> · ${esc(o.nombre)}`)}${fila('Datos',esc(b.nombre))}
${fila('Insumos',x.insumos+` <span class="muted">(${x.auxiliares} auxiliares con receta)</span>`)}${fila('Conceptos (matrices)',x.conceptos)}
${fila('Partidas',x.partidas)}${fila('Renglones de concepto',x.renglones)}
${fila('Pie de precio',`Ind. oficina ${p.pie.io}%<br>Ind. campo ${p.pie.ic}%<br>Financ. ${p.pie.fin}% · Utilidad ${p.pie.util}%<br>IVA ${p.pie.iva}%`)}
${fila('<b>Total sin IVA (FIMA)</b>','<b>'+M(t.total)+'</b>')}${fila('Total sin IVA en Opus',M(x.opusTotal))}
${fila('Diferencia',dif===0?'<span class="pill">Cuadra</span> '+M(0):'<b>'+M(dif)+'</b>')}
${fila('Matrices que no cuadran con Opus',malos.length?malos.map(c=>esc(c.clave)).join(', '):'ninguna')}</dl>
${x.avisos.length?`<p class="note">Avisos: ${x.avisos.map(esc).join(' · ')}</p>`:''}<p class="note">Al importar se abre el reporte de importación completo (por partida, renglones que no cuadran y avisos). Queda en el proyecto, pestaña "Reporte de importación".</p>`,async()=>{
    p.importacion=armarReporteImp(b,p,x,r.archivo||'');
    b.orden=S.bases.length;S.bases.push(b);S.obras.push(o);S.proyectos.push(p);
    for(const[k,x]of[['base',b],['obra',o],['proy',p]])await PQ.put(k+':'+x.id,JSON.stringify(x));const okB=await save('base',b);const okO=okB&&await save('obra',o);const okP=okO&&await save('proy',p);if(!(okB&&okO&&okP)){toast('El proyecto quedó guardado en este equipo y se subirá al servidor al volver a abrir FIMA');return;}for(const[k,x]of[['obra',o],['proy',p]])await PQ.del(k+':'+x.id);toast('Proyecto importado de Opus');go({v:'proy',proyId:p.id,tab:'importacion'});},'Importar').classList.add('opusd');}

// ---------- Reporte de importación (v0.17) ----------
// Se arma una vez al importar y vive en p.importacion (compacto: solo partidas, renglones que no cuadran y avisos).
const AVT=[['faltantes','Insumos faltantes','Componentes de una matriz cuyo recurso no viene en el respaldo; esa línea no se importó.'],['sinUdm','Unidad vacía','Insumos o conceptos sin unidad de medida.'],['precioCero','Precio en cero','Insumos sin receta con costo 0 en Opus.'],['duplicadas','Claves duplicadas','La misma clave en más de un recurso de Opus; FIMA usa la primera.'],['sinMatriz','Conceptos sin matriz','Conceptos omitidos porque Opus no trae su matriz.'],['sinConcepto','Renglones sin concepto','Renglones del presupuesto cuyo concepto no existe; no se importaron.'],['otros','Otros','']];
function armarReporteImp(b,p,x,archivo){const R=x.ren||{},cp=JSON.parse(JSON.stringify(p)),c=E.calcular(b,cp);
  const part={},filas=[];let nf=0,red=0,nOk=0;const cdM={};
  for(const k of b.conceptos)if(k.opus)cdM[k.clave]=[E.cdMatriz(b,k.lineas),k.opus.cd];
  const rec=n=>{const o=R[n.id];if(n.tipo==='concepto'){if(!o)return;const[cq,puO,impO]=o;const q2=E.r(cq);
      if(Math.abs(cq-q2)>1e-9&&E.r(cq*puO)!==E.r(q2*puO))red++;
      if(Math.abs(n._imp-impO)<0.005){nOk++;return;}nf++;
      const m=cdM[n.clave];let mot;
      if(Math.abs(n._pu-puO)>=0.005)mot=m&&Math.abs(m[0]-m[1])>=0.005?`PU distinto: la matriz no cuadra (CD FIMA ${M(m[0])}, Opus ${M(m[1])})`:'PU distinto con la misma matriz (sobrecosto o redondeo del PU)';
      else if(Math.abs(E.r(cq*puO)-impO)<0.005)mot='Opus multiplicó la cantidad sin redondear a 2 decimales';
      else mot='Redondeo de cantidad × PU';
      if(filas.length<500)filas.push({id:n.id,clave:n.clave,cant:+n.cantidad||0,cantO:cq,puF:n._pu,puO,impF:n._imp,impO,mot});return;}
    if(o)part[n.id]=[o[2],o[3]];(n.hijos||[]).forEach(rec);};
  cp.arbol.forEach(rec);
  const malM=b.conceptos.filter(k=>k.opus&&Math.abs(cdM[k.clave][0]-k.opus.cd)>=0.005),mats=malM.slice(0,300).map(k=>({clave:k.clave,cdF:cdM[k.clave][0],cdO:k.opus.cd}));
  return {fecha:hoy(),quien:QUIEN,archivo,nombre:x.nombre,cont:{insumos:x.insumos,auxiliares:x.auxiliares,conceptos:x.conceptos,partidas:x.partidas,renglones:x.renglones,tipos:x.tipos||{}},
    opus:{total:x.opusTotal,cd:p.arbol.length&&p.arbol.every(n=>R[n.id])?E.r(p.arbol.reduce((t,n)=>t+R[n.id][3],0)):x.opusCD},fima:{total:c.total,cd:c.cd},part,filas,nf,nOk,red,mats,nMats:malM.length,av:x.av||{}};}
function impDatos(p,b,c){const I=p.importacion,rows=[];
  const walk=(ns,pre,d)=>{let i=0;for(const n of ns){if(n.tipo!=='grupo')continue;i++;const no=pre?pre+'.'+String(i).padStart(2,'0'):String(i).padStart(2,'0');
    const o=I.part[n.id];rows.push({id:n.id,no,d,nombre:n.nombre,opus:o?o[0]:null,fima:n._imp});walk(n.hijos||[],no,d+1);}};
  walk(p.arbol,'',0);return rows;}
function tImport(t,p,b,c){const I=p.importacion;if(!I){t.innerHTML='<p class="note">Este presupuesto no se importó de Opus.</p>';return;}
  const dif=E.r(c.total-I.opus.total),difI=E.r(I.fima.total-I.opus.total),parts=impDatos(p,b,c),pmal=parts.filter(x=>x.opus!==null&&Math.abs(x.fima-x.opus)>=0.005);
  const nAv=AVT.reduce((s,[k])=>s+((I.av[k]||{}).n||0),0);
  const ok=v=>Math.abs(v)<0.005?'<span class="pill">Cuadra</span>':'<b class="neg">'+(v>0?'+':'')+M(v)+'</b>';
  t.innerHTML=`<div class="imprep">
<div class="bar"><b>Reporte de importación</b><span class="muted">${esc(I.archivo||I.nombre||'')} · importado el ${fmtF(I.fecha)} por ${esc(I.quien||'')}</span><span class="grow"></span><button class="paco-button ghost sm" id="irxls">Exportar a Excel</button><button class="paco-button ghost sm" id="irprt">Imprimir / PDF</button></div>
<h2 class="iprt">Reporte de importación · ${esc(p.nombre)}</h2><p class="iprt muted">${esc(I.archivo||'')} · importado el ${fmtF(I.fecha)} por ${esc(I.quien||'')}</p>
<section class="irs"><h3>Totales sin IVA</h3><table class="irt"><thead><tr><th></th><th class="num">Opus</th><th class="num">FIMA</th><th class="num">Diferencia</th></tr></thead><tbody>
<tr><td>Al importar</td><td class="num">${M(I.opus.total)}</td><td class="num">${M(I.fima.total)}</td><td class="num">${ok(difI)}</td></tr>
<tr><td>Hoy (con los cambios posteriores)</td><td class="num">${M(I.opus.total)}</td><td class="num">${M(c.total)}</td><td class="num">${ok(dif)}</td></tr>
<tr><td>Costo directo</td><td class="num">${M(I.opus.cd)}</td><td class="num">${M(c.cd)}</td><td class="num">${ok(E.r(c.cd-I.opus.cd))}</td></tr></tbody></table></section>
<section class="irs"><h3>Qué se importó</h3><table class="irt irc"><tbody>
<tr><td>Conceptos (matrices)</td><td class="num">${I.cont.conceptos}</td></tr><tr><td>Insumos</td><td class="num">${I.cont.insumos}</td></tr><tr><td>Auxiliares con receta</td><td class="num">${I.cont.auxiliares}</td></tr><tr><td>Partidas</td><td class="num">${I.cont.partidas}</td></tr><tr><td>Renglones de concepto</td><td class="num">${I.cont.renglones}</td></tr>
${Object.entries(I.cont.tipos||{}).map(([k,v])=>`<tr><td class="muted">Recursos Opus · ${esc(k)}</td><td class="num muted">${v}</td></tr>`).join('')}</tbody></table></section>
<section class="irs"><h3>Renglones</h3><p>${I.nOk} de ${I.nOk+I.nf} renglones cuadran con Opus al centavo. ${I.nf?`<b>${I.nf} no cuadran</b> (abajo, con el motivo).`:'Ninguno difiere.'}</p>
<p class="note">Regla de redondeo aplicada (como Opus): la cantidad se redondea a 2 decimales antes de multiplicar por el PU. ${I.red?`${I.red} renglones tienen cantidades con más de 2 decimales y habrían diferido sin esta regla.`:'Ningún renglón cambia por esta regla.'}</p>
<p>Matrices que no cuadran con Opus (CD unitario): ${I.nMats?`<b>${I.nMats}</b>`:'ninguna'}.</p></section>
<section class="irs"><h3>Avisos (${nAv})</h3>${AVT.map(([k,l,d])=>{const a=I.av[k]||{n:0,items:[]};return `<div class="irav"><div><b>${l}</b>: ${a.n}${d?` <span class="muted">· ${d}</span>`:''}</div>${a.n?`<ul>${a.items.map(it=>`<li>${esc(it.clave||it.en||'')}${it.texto?esc(it.texto):''}${it.desc?' · '+esc(it.desc):''}${it.tipo?' <span class="muted">('+esc(it.tipo)+')</span>':''}${it.n?' · '+it.n+' veces':''}${it.id?' · recurso '+esc(it.id):''}${it.importe?' · '+M(it.importe):''}</li>`).join('')}${a.n>a.items.length?`<li class="muted">… y ${a.n-a.items.length} más</li>`:''}</ul>`:''}</div>`;}).join('')}</section>
<section class="irs"><h3>Por partida</h3><p class="note">${parts.length} partidas · ${pmal.length?pmal.length+' con diferencia':'todas cuadran'}.</p>
<table class="irt irp"><thead><tr><th>No.</th><th>Partida</th><th class="num">Opus</th><th class="num">FIMA hoy</th><th class="num">Diferencia</th></tr></thead><tbody>
${parts.map(x=>{const df=x.opus===null?null:E.r(x.fima-x.opus);return `<tr class="d${Math.min(x.d,3)}${df?' mal':''}"><td>${x.no}</td><td style="padding-left:${8+x.d*14}px">${esc(x.nombre)}</td><td class="num">${x.opus===null?'—':M(x.opus)}</td><td class="num">${M(x.fima)}</td><td class="num">${df===null?'—':df?'<b>'+(df>0?'+':'')+M(df)+'</b>':'0.00'}</td></tr>`;}).join('')}</tbody></table></section>
<section class="irs"><h3>Renglones que no cuadran (${I.nf})</h3>${I.nf?`<table class="irt"><thead><tr><th>Clave</th><th class="num">Cant. Opus</th><th class="num">PU FIMA</th><th class="num">PU Opus</th><th class="num">Importe FIMA</th><th class="num">Importe Opus</th><th class="num">Dif.</th><th>Motivo</th></tr></thead><tbody>
${I.filas.map(f=>`<tr><td>${esc(f.clave)}</td><td class="num">${f.cantO}</td><td class="num">${M(f.puF)}</td><td class="num">${M(f.puO)}</td><td class="num">${M(f.impF)}</td><td class="num">${M(f.impO)}</td><td class="num">${M(E.r(f.impF-f.impO))}</td><td>${esc(f.mot)}</td></tr>`).join('')}</tbody></table>${I.nf>I.filas.length?`<p class="note">Se muestran ${I.filas.length} de ${I.nf}.</p>`:''}`:'<p>Todos los renglones cuadran con Opus.</p>'}</section>
${I.nMats?`<section class="irs"><h3>Matrices que no cuadran (${I.nMats})</h3><table class="irt"><thead><tr><th>Clave</th><th class="num">CD FIMA</th><th class="num">CD Opus</th><th class="num">Dif.</th></tr></thead><tbody>${I.mats.map(m=>`<tr><td>${esc(m.clave)}</td><td class="num">${M(m.cdF)}</td><td class="num">${M(m.cdO)}</td><td class="num">${M(E.r(m.cdF-m.cdO))}</td></tr>`).join('')}</tbody></table></section>`:''}
</div>`;
  $('#irprt').onclick=()=>{document.body.classList.add('print-imp');const z=()=>{document.body.classList.remove('print-imp');removeEventListener('afterprint',z);};addEventListener('afterprint',z);window.print();};
  $('#irxls').onclick=()=>{const H=a=>({cells:a.map(v=>({v,s:4}))}),rows=[{cells:[{v:'Reporte de importación de Opus',s:1}]},{cells:['Proyecto',{v:p.nombre,s:1}]},{cells:['Archivo',I.archivo||'']},{cells:['Importado',I.fecha+' · '+(I.quien||'')]},{cells:[]},
      H(['','Opus','FIMA','Diferencia']),{cells:['Total sin IVA al importar',{v:I.opus.total,s:2},{v:I.fima.total,s:2},{v:difI,s:2}]},{cells:['Total sin IVA hoy',{v:I.opus.total,s:2},{v:c.total,s:2},{v:dif,s:2}]},{cells:['Costo directo',{v:I.opus.cd,s:2},{v:c.cd,s:2},{v:E.r(c.cd-I.opus.cd),s:2}]},{cells:[]},
      H(['Importado','Cantidad']),...[['Conceptos (matrices)',I.cont.conceptos],['Insumos',I.cont.insumos],['Auxiliares con receta',I.cont.auxiliares],['Partidas',I.cont.partidas],['Renglones de concepto',I.cont.renglones],['Renglones que cuadran',I.nOk],['Renglones que no cuadran',I.nf],['Matrices que no cuadran',I.nMats],['Renglones con cantidad de más de 2 decimales (regla de redondeo)',I.red]].map(([a,v])=>({cells:[a,v]})),{cells:[]},
      H(['Aviso','Total']),...AVT.map(([k,l])=>({cells:[l,(I.av[k]||{}).n||0]}))];
    const sp={name:'Por partida',cols:[10,60,16,16,14],rows:[H(['No.','Partida','Opus','FIMA hoy','Diferencia']),...parts.map(x=>({lvl:x.d,cells:[x.no,x.nombre,x.opus===null?'':{v:x.opus,s:2},{v:x.fima,s:2},x.opus===null?'':{v:E.r(x.fima-x.opus),s:2}]}))]};
    const sf={name:'Renglones',cols:[16,12,14,14,16,16,12,60],rows:[H(['Clave','Cant. Opus','PU FIMA','PU Opus','Importe FIMA','Importe Opus','Dif.','Motivo']),...I.filas.map(f=>({cells:[f.clave,{v:f.cantO,s:5},{v:f.puF,s:2},{v:f.puO,s:2},{v:f.impF,s:2},{v:f.impO,s:2},{v:E.r(f.impF-f.impO),s:2},f.mot]}))]};
    const sa={name:'Avisos',cols:[24,18,60,12],rows:[H(['Aviso','Clave','Detalle','Tipo']),...AVT.flatMap(([k,l])=>((I.av[k]||{}).items||[]).map(it=>({cells:[l,it.clave||it.en||'',[it.texto,it.desc,it.id?'recurso '+it.id:'',it.n?it.n+' veces':''].filter(Boolean).join(' · '),it.tipo||'']})))]};
    xls('Reporte de importación '+p.nombre,[{name:'Resumen',cols:[50,18,18,16],rows},sp,sf,sa]);};}

// ---------- Excel ----------
async function logoImg(){const u=CFG.logo;if(!u)return null;const m=/^data:image\/(png|jpeg);base64,(.*)$/.exec(u);if(!m)return null;
  const data=Uint8Array.from(atob(m[2]),ch=>ch.charCodeAt(0));const im=new Image();im.src=u;try{await im.decode();}catch(e){return null;}
  const h=56,w=Math.round(im.naturalWidth/im.naturalHeight*h)||h;return {data,ext:m[1],cx:Math.min(w,200),cy:h,col:4};}
async function xls(nombre,sheets){try{window.FIMA_CFG=CFG;const data=XLSX_MINI.build(sheets.filter(Boolean),await logoImg());const blob=new Blob([data],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=nombre.replace(/[\\/:*?"<>|]+/g,' ').replace(/\s+/g,' ').trim()+'.xlsx';document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},4000);toast('Excel descargado');}
  catch(e){console.error(e);toast('No se pudo generar el Excel');}}
// ---------- Agregar conceptos de la base ----------
const famDe=c=>c.fam||(String(c.clave).replace(/^5/,'').match(/^[A-Za-zÁÉÍÓÚÑ]+/)||['Otros'])[0].toUpperCase();
function pickConceptos(p,b,after){const B=base(p.baseId);const pk=new Map();let foc=null,q='',fam='',kcat='',ksub='';
  // categorías de un concepto: las suyas (c.cat/c.sub) o las de los insumos de su matriz (abre auxiliares y conceptos anidados)
  const ccache=new Map();const catsC=c=>{if(ccache.has(c.clave))return ccache.get(c.clave);const out=new Set();ccache.set(c.clave,out);
    if(c.cat)out.add(c.cat+'\u0001'+(c.sub||''));const vis=new Set();
    const go_=lin=>(lin||[]).forEach(l=>{if(vis.has(l.clave))return;vis.add(l.clave);const i=E.ins(b,l.clave);if(i){if(i.receta)go_(i.receta);else if(i.cat&&i.cat!=='Por asignar')out.add(i.cat+'\u0001'+(i.sub||''));return;}const cc=E.con(b,l.clave);if(cc)go_(cc.lineas);});
    go_(c.lineas);return out;};
  const CM={};b.conceptos.forEach(c=>catsC(c).forEach(x=>{const[a,z]=x.split('\u0001');(CM[a]=CM[a]||new Set());if(z)CM[a].add(z);}));
  const catNames=Object.keys(CM).sort((x,y)=>x.localeCompare(y,'es'));
  const pu=c=>E.pie(E.cdConcepto(b,c.clave),p.pie);
  const fams=[...new Set(b.conceptos.map(famDe))].sort();
  const grupos=[];E.walk(p.arbol,(n,dd)=>{if(n.tipo==='grupo')grupos.push([n,dd]);});
  const d=dialog(`<h2 class="paco-dialog-title">Agregar conceptos · ${esc(b.nombre)}</h2>
<div class="cpk-top"><input class="paco-field" id="kq" placeholder="Buscar por clave, descripción o categoría" autocomplete="off" aria-label="Buscar concepto"><select class="paco-field" id="kf" aria-label="Familia"><option value="">Todas las familias</option>${fams.map(f=>`<option>${esc(f)}</option>`).join('')}</select><select class="paco-field" id="kcat" aria-label="Categoría" title="Categoría de los insumos de la matriz"><option value="">Todas las categorías</option>${catNames.map(f=>`<option>${esc(f)}</option>`).join('')}</select><select class="paco-field" id="ksub" aria-label="Subcategoría" disabled><option value="">Todas las subcategorías</option></select></div>
<div class="cpk"><div class="cpk-list" id="kl" role="listbox" aria-multiselectable="true"></div><div class="cpk-det" id="kd"></div></div>
<div id="kn"></div>
<h3 style="margin:14px 0 0">Seleccionados <span class="muted" id="kc"></span></h3><div id="ks"></div>
<div class="fld" style="margin-top:10px"><label>En la partida</label><select class="paco-field" name="g">${grupos.map(([n,dd])=>`<option value="${n.id}" ${sel===n.id?'selected':''}>${'· '.repeat(dd)}${esc((n.pc?n.pc+' ':'')+n.nombre)}</option>`).join('')||'<option value="">Raíz del presupuesto</option>'}</select></div>`,
    async fd=>{if(!pk.size){toast('No seleccionaste conceptos');return;}const g=findNode(p.arbol,fd.g);const dest=g?g.n.hijos:p.arbol;if(g)abreN(p,g.n);
      for(const[k,cant]of pk){dest.push({id:E.uid(),tipo:'concepto',clave:k,cantidad:+cant||0});logP(p,k,'Concepto agregado','—',String(cant));}
      if(after)await after([...pk.keys()]);toast(pk.size+' concepto'+(pk.size>1?'s':'')+' agregado'+(pk.size>1?'s':''));await save('proy',p);render();},'Agregar');
  d.classList.add('cpkd');const okB=d.querySelector('button[value=ok]');
  const $d=s=>d.querySelector(s);
  d.querySelectorAll('input').forEach(i=>{});d.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'){e.preventDefault();if(e.target.id==='kq'&&foc){toggle(foc);}}});
  const catOk=c=>{if(!kcat)return true;const cs=catsC(c);return [...cs].some(x=>{const[a,z]=x.split('\u0001');return a===kcat&&(!ksub||z===ksub);});};
  const catTxt=c=>[...catsC(c)].map(x=>x.replace('\u0001',' ')).join(' ').toLowerCase();
  const lista=()=>{const t=q.trim().toLowerCase();return b.conceptos.filter(c=>(!fam||famDe(c)===fam)&&catOk(c)&&(!t||c.clave.toLowerCase().includes(t)||String(c.desc).toLowerCase().includes(t)||catTxt(c).includes(t)));};
  function toggle(k){if(pk.has(k))pk.delete(k);else pk.set(k,1);foc=k;pinta();}
  function pinta(){const L=lista();if(foc&&!L.some(c=>c.clave===foc))foc=L[0]?.clave||null;if(!foc&&L[0])foc=L[0].clave;
    $d('#kl').innerHTML=L.slice(0,300).map(c=>`<div class="cpk-row ${pk.has(c.clave)?'on':''} ${foc===c.clave?'foc':''}" data-k="${esc(c.clave)}" role="option" aria-selected="${pk.has(c.clave)}"><input type="checkbox" ${pk.has(c.clave)?'checked':''} tabindex="-1" aria-label="Seleccionar ${esc(c.clave)}"><span class="mono">${esc(c.clave)}</span><span class="d" title="${esc(c.desc)}">${esc(c.desc)}</span><span class="pu">${M(pu(c).pu)} <span class="udmb" title="Unidad de medida">/ ${esc(c.udm)}</span></span></div>`).join('')
      +(L.length?'':`<div class="cpk-empty">No hay conceptos${q?` con «${esc(q)}»`:''}${kcat?` en ${esc(kcat)}${ksub?' › '+esc(ksub):''}`:''} en esta base.</div>`)
      +`<div class="cpk-empty"><button type="button" class="linkb" id="knb">+ Nuevo concepto</button>${L.length>300?' · mostrando 300 de '+L.length:''}</div>`;
    $d('#kl').querySelectorAll('[data-k]').forEach(r=>{r.onclick=e=>{const k=r.dataset.k;if(e.target.type==='checkbox'||foc===k)toggle(k);else{foc=k;pinta();}};r.ondblclick=()=>{if(!pk.has(r.dataset.k))toggle(r.dataset.k);};});
    $d('#knb').onclick=nuevo;
    const c=foc&&E.con(b,foc);
    if(c){const pp=pu(c),bd=E.desglose(b,c.lineas),cant=pk.get(c.clave)??1,rows=[['Material',bd.MAT],['Mano de obra',bd.MO],['Equipo y herramienta',bd.EQ],['Subcontrato',bd.SUB]];if(Math.abs(bd.OTR)>=0.005)rows.push(['Otros',bd.OTR]);rows.push(['Indirectos, financ. y utilidad',E.r(pp.pu-pp.cd)]);
      $d('#kd').innerHTML=`<h4><span class="mono">${esc(c.clave)}</span> <span class="udmb" title="Unidad de medida">UdM: ${esc(c.udm)}</span></h4><div class="muted">${esc(c.desc)}</div>${catsC(c).size?`<div class="muted" style="font-size:12px;margin-top:4px">Categorías: ${[...catsC(c)].map(x=>esc(x.replace('\u0001',' › '))).join(' · ')}</div>`:''}
<div style="display:flex;justify-content:space-between;align-items:baseline;margin-top:8px"><span>PU por ${esc(c.udm)}</span><span class="big">${M(pp.pu)}</span></div><div class="muted" style="text-align:right">Costo directo ${M(pp.cd)}</div>
<div class="cpk-bd">${rows.map(([n,v])=>`<span>${n}</span><i><b style="width:${pp.pu?Math.max(0,Math.min(100,v/pp.pu*100)).toFixed(1):0}%"></b></i><span class="num">${M(v)}</span>`).join('')}</div>
${c.lineas.length?'':'<p class="note">Matriz vacía: el PU es $0 hasta que captures su matriz.</p>'}
<div style="margin-top:10px"><button type="button" class="paco-button ${pk.has(c.clave)?'ghost':'primary'}" id="ktg">${pk.has(c.clave)?'Quitar de la selección':'Seleccionar'}</button></div>`;
      $d('#ktg').onclick=()=>toggle(c.clave);}
    else $d('#kd').innerHTML='<p class="muted">Elige un concepto para ver su PU y desglose.</p>';
    let tot=0;$d('#kc').textContent=pk.size?'('+pk.size+')':'';
    $d('#ks').innerHTML=pk.size?`<table class="cpk-pk"><tr><th>Clave</th><th>Descripción</th><th class="num">Cantidad</th><th>UdM</th><th class="num">PU</th><th class="num">Importe</th><th></th></tr>${[...pk].map(([k,v])=>{const c=E.con(b,k),x=pu(c).pu,im=E.r((+v||0)*x);tot+=im;return `<tr><td class="mono">${esc(k)}</td><td>${esc(c.desc)}</td><td class="num"><input class="paco-field" type="number" step="any" min="0" value="${v}" data-q="${esc(k)}" aria-label="Cantidad de ${esc(k)} en ${esc(c.udm)}"></td><td><span class="udmb" title="Unidad de medida">${esc(c.udm)}</span></td><td class="num">${M(x)} <span class="muted" style="font-size:11.5px">/ ${esc(c.udm)}</span></td><td class="num" data-im="${esc(k)}">${M(im)}</td><td><button type="button" class="tog" data-x="${esc(k)}" aria-label="Quitar ${esc(k)}">✕</button></td></tr>`;}).join('')}<tr><td></td><td><b>Total a agregar</b></td><td></td><td></td><td></td><td class="num"><b id="kt">${M(E.r(tot))}</b></td><td></td></tr></table>`:'<p class="muted" style="font-size:13px">Marca uno o varios conceptos de la lista.</p>';
    $d('#ks').querySelectorAll('[data-q]').forEach(i=>i.oninput=()=>{const k=i.dataset.q;pk.set(k,i.value);let t=0;pk.forEach((v,kk)=>{const im=E.r((+v||0)*pu(E.con(b,kk)).pu);t+=im;const cell=$d(`[data-im="${CSS.escape(kk)}"]`);if(cell)cell.textContent=M(im);});$d('#kt').textContent=M(E.r(t));});
    $d('#ks').querySelectorAll('[data-x]').forEach(x=>x.onclick=()=>{pk.delete(x.dataset.x);pinta();});
    okB.textContent=pk.size>1?`Agregar ${pk.size} conceptos`:'Agregar';okB.disabled=!pk.size;}
  function nuevo(){const t=q.trim(),pareceClave=/^5\S*$/i.test(t);
    $d('#kn').innerHTML=`<div class="cpk-new"><div class="fld" style="margin:0"><label>Clave</label><input class="paco-field" id="nk" value="${esc(pareceClave?t.toUpperCase():'5')}"></div><div class="fld" style="margin:0"><label>Descripción</label><input class="paco-field" id="nd" value="${esc(pareceClave?'':t)}"></div><div class="fld" style="margin:0"><label>UdM</label><select class="paco-field" id="nu" data-udmnew>${E.UDM.filter(u=>u[0]!=='(%)tr').map(([u])=>`<option value="${esc(u)}" ${u==='m2'?'selected':''}>${esc(u)}</option>`).join('')}<option value="__new">＋ Nueva UdM…</option></select></div><div style="display:flex;gap:6px"><button type="button" class="paco-button primary" id="nok">Crear</button><button type="button" class="paco-button ghost" id="nno">✕</button></div><p class="note" style="grid-column:1/-1;margin:0">Se crea en ${esc(B.nombre)} con matriz vacía (PU $0); captura su matriz después en Conceptos.</p></div>`;
    $d('#nno').onclick=()=>$d('#kn').innerHTML='';$d(pareceClave?'#nd':'#nk').focus();
    $d('#nok').onclick=async()=>{const k=$d('#nk').value.trim().toUpperCase(),ds=$d('#nd').value.trim();
      if(!/^5\S+$/.test(k)){toast('La clave empieza con 5');return;}if(!ds){toast('Falta la descripción');return;}if(E.con(B,k)||E.ins(B,k)){toast('Esa clave ya existe');return;}
      const c={clave:k,desc:ds,udm:$d('#nu').value,lineas:[],creado:{quien:QUIEN,fecha:hoy(),nota:'Capturado al presupuestar '+(p.nombre||'')}};B.conceptos.push(c);if(b!==B&&!E.con(b,k))b.conceptos.push(c);
      (B.historial=B.historial||{});audit(B,k,'Concepto creado','—',ds);await save('base',B);pk.set(k,1);foc=k;q='';$d('#kq').value='';fam='';$d('#kf').value='';kcat='';ksub='';$d('#kcat').value='';$d('#ksub').value='';$d('#ksub').disabled=true;$d('#kn').innerHTML='';pinta();toast('Concepto '+k+' creado');};}
  $d('#kq').oninput=e=>{q=e.target.value;pinta();};$d('#kf').onchange=e=>{fam=e.target.value;pinta();};
  $d('#kcat').onchange=e=>{kcat=e.target.value;ksub='';const ss=kcat?[...(CM[kcat]||[])].sort((x,y)=>x.localeCompare(y,'es')):[];const sb=$d('#ksub');sb.innerHTML='<option value="">Todas las subcategorías</option>'+ss.map(x=>`<option>${esc(x)}</option>`).join('');sb.disabled=!ss.length;pinta();};
  $d('#ksub').onchange=e=>{ksub=e.target.value;pinta();};
  pinta();setTimeout(()=>$d('#kq').focus(),30);}
// ---------- sidebar plegable + rejilla a toda altura ----------
const SBK='fima-demo:sidebar:v1';
function sbSet(c,save){document.querySelector('.shell')?.classList.toggle('sbc',c);if(save)localStorage.setItem(SBK,c?'1':'0');fitGrid();setTimeout(fitGrid,200);}
function sbInit(){const v=localStorage.getItem(SBK);sbSet(v===null?innerWidth<1500:v==='1',false);}
const sbToggle=()=>sbSet(!document.querySelector('.shell').classList.contains('sbc'),true);
document.addEventListener('click',e=>{if(e.target.closest('[data-sbt]')){e.preventDefault();sbToggle();}
  const xm=document.querySelector('details.xmenu[open]');if(xm&&!e.target.closest('details.xmenu summary'))xm.open=false;});
document.addEventListener('keydown',e=>{if(e.key!=='['||e.ctrlKey||e.metaKey||e.altKey)return;if(e.target.closest&&e.target.closest('input,textarea,select,dialog,[contenteditable]'))return;e.preventDefault();sbToggle();});
function fitGrid(){const w=document.querySelector('#tab .xgw[data-grid=pres]');if(!w)return;if(innerWidth<=760){w.style.height='';return;}w.style.height=Math.max(220,innerHeight-w.getBoundingClientRect().top-scrollY-10)+'px';}
addEventListener('resize',fitGrid);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',sbInit);else sbInit();

;(function(){const K='fima-demo:pieTot:v1';const ap=()=>document.documentElement.classList.toggle('ftshow',localStorage.getItem(K)==='1');ap();
const K2='fima-demo:pieCD:v1';const ap2=()=>document.documentElement.classList.toggle('fcdoff',localStorage.getItem(K2)==='0');ap2();
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#ftog')){if(document.documentElement.classList.contains('vcd')){localStorage.setItem(K2,localStorage.getItem(K2)==='0'?'1':'0');ap2();}else{localStorage.setItem(K,localStorage.getItem(K)==='1'?'0':'1');ap();}}});})();

// ---------- Categorías FIMA (catálogo por base) ----------
function catsOf(b){if(!b)return [];if(!b.cats){b.cats=Object.entries(E.CATS).map(([n,ss])=>({id:E.uid(),nombre:n,subs:ss.map(x=>({id:E.uid(),nombre:x}))}));
    (b.insumos||[]).forEach(i=>{if(!i.cat)return;let c=b.cats.find(x=>x.nombre===i.cat);if(!c){c={id:E.uid(),nombre:i.cat,subs:[]};b.cats.push(c);}if(i.sub&&!c.subs.some(x=>x.nombre===i.sub))c.subs.push({id:E.uid(),nombre:i.sub});});}
  return b.cats;}
const catMap=b=>Object.fromEntries(catsOf(b).map(c=>[c.nombre,c.subs.map(x=>x.nombre)]));
const usoCat=(b,c,sb)=>b.insumos.filter(i=>i.cat===c&&(sb==null||i.sub===sb));
// ---------- Pestañas Conceptos / Insumos dentro del presupuesto (v0.12) ----------
function cmtPorClave(p){const o={};for(const x of p.comentarios||[]){if(!x.ref||x.ref.tipo!=='concepto')continue;const f=findNode(p.arbol,x.ref.id);if(f&&f.n.clave)o[f.n.clave]=(o[f.n.clave]||0)+1;}return Object.keys(o).length?o:null;}
function tConceptosP(el,p,b,c,r){conceptos({...r,baseId:p.baseId,_p:p},el);el.querySelectorAll('.crumb,h1,.basesel').forEach(x=>x.remove());}
function tInsumosP(el,p,b,c,r){insumos({...r,baseId:p.baseId},el);el.querySelectorAll('.crumb,h1,.basesel').forEach(x=>x.remove());}

// ---------- Insumos de la organización (v0.13): una lista por clave sobre todas las bases ----------
function insOrgMapa(){const m=new Map();for(const b of S.bases)for(const i of b.insumos){if(!m.has(i.clave))m.set(i.clave,[]);m.get(i.clave).push([b,i]);}return m;}
function insOrgInfo(es){const ps=new Map();es.forEach(([b])=>(usoMapa(b).get(es.find(x=>x[0]===b)[1].clave)||new Set()).forEach(p=>ps.set(p.id,[p,b])));
  const pr=es.map(([b,i])=>[b,i,E.costo(b,i.clave)]);const cnt={};pr.forEach(x=>cnt[x[2]]=(cnt[x[2]]||0)+[...ps.values()].filter(([p,b])=>b===x[0]).length+1e-3);
  const modal=+Object.keys(cnt).sort((a,c)=>cnt[c]-cnt[a])[0];const dist=new Set(pr.map(x=>x[2])).size>1;
  const nDif=dist?([...ps.values()].filter(([p,b])=>pr.find(x=>x[0]===b)[2]!==modal).length||pr.filter(x=>x[2]!==modal).length):0;
  return {ps:[...ps.values()].map(x=>x[0]),modal,dist,nDif,i:(pr.find(x=>x[2]===modal)||pr[0])[1],b:(pr.find(x=>x[2]===modal)||pr[0])[0]};}
function insumosOrg(r,m){const f=r.f||'todos',MAP=insOrgMapa();const TN={SUB:'Subcontratos',CAR:'Cargos'};
  const nT={};MAP.forEach(es=>{const t=E.tipoI(es[0][1]);nT[t]=(nT[t]||0)+1;});
  const F=[['todos','Todos · '+MAP.size],...['MAT','MO','TRA','HER','EQ','AUX','FLE','SUB','CAR'].map(t=>[t,(TN[t]||E.TIPOS[t])+(nT[t]?' · '+nT[t]:'')])];
  const QM=E.match(r.q);const all=[...MAP.values()].filter(es=>{const i=es[0][1];return QM(i)&&(f==='todos'||E.tipoI(i)===f);});
  const LIM=r.all?1e9:300,ord=r.q?E.rank(r.q,all.map(es=>({clave:es[0][1].clave,es}))).map(x=>x.es):all,list=ord.slice(0,LIM);
  m.innerHTML=`<h1>Insumos</h1><p class="cat-sub">Lista de la organización: cada insumo aparece una vez aunque lo usen varios presupuestos. Un cambio de precio aquí se aplica en todos los presupuestos que lo usan.</p>
<div class="bar">${lupa(r,'Buscar clave o palabra')}<span class="grow"></span></div>
<div class="bar">${F.map(([k,l])=>`<button class="chip ${f===k?'on':''}" data-f="${k}">${l}</button>`).join('')}${f==='MO'?'<span class="grow"></span><button class="paco-button" id="fsrcalc">⚒ Salarios y FSR</button>':''}</div>
<div class="card" style="overflow-x:auto"><table class="instab"><tr><th>Clave</th><th>Descripción</th><th>UdM</th><th class="hide-m">Tipo</th><th class="num">Precio</th><th>Usado en</th></tr>
${list.map(es=>{const x=insOrgInfo(es),i=x.i,b=x.b;const fijo=i.udm==='(%)tr'||(i.receta&&i.receta.length)||i.mo;
return `<tr class="click" data-pk="${esc(i.clave)}"><td class="n" style="white-space:nowrap">${tag(i.clave)}</td><td>${esc(i.desc)} ${x.dist?`<span class="pill warn" title="Las bases internas tienen precios distintos para esta clave">precio distinto en ${x.nDif} presupuesto${x.nDif===1?'':'s'}</span>`:''}</td><td>${esc(i.udm)}</td><td class="hide-m">${esc(TN[E.tipoI(i)]||E.TIPOS[E.tipoI(i)])}</td><td class="num" style="white-space:nowrap">${i.udm==='(%)tr'?'<span class="muted">% de trabajos</span>':M(x.modal)}<div class="muted" style="font-size:11px">${i.receta&&i.receta.length?'con receta':i.mo?'cuadrilla':fmtF(i.fecha)}</div></td>
<td class="usado">${x.ps.length?x.ps.map(p=>`<a href="#" class="ulink" data-go='${G({v:'proy',proyId:p.id,tab:'presupuesto'})}'>${esc(presLbl(p))}</a>`).join(', '):'<span class="muted">—</span>'}</td></tr>`;}).join('')||'<tr><td colspan=6 class="muted">Nada con ese filtro.</td></tr>'}</table></div>
${all.length>list.length?`<div class="bar"><button class="paco-button ghost" id="vermas">Mostrar los ${all.length} resultados</button></div>`:''}<p class="note">${all.length} de ${MAP.size} insumos únicos por clave. Toca un insumo para cambiar su precio en todos los presupuestos.</p>`;
  m.querySelectorAll('[data-f]').forEach(x=>x.onclick=()=>go({...r,f:x.dataset.f},true));bindLupa(r);
  {const fb=$('#fsrcalc');if(fb)fb.onclick=()=>go({v:'mo'});}const vm=$('#vermas');if(vm)vm.onclick=()=>go({...r,all:1},true);
  m.querySelectorAll('tr[data-pk]').forEach(tr=>tr.onclick=e=>{if(e.target.closest('a'))return;precioOrg(MAP.get(tr.dataset.pk));});}
function precioOrg(es){const x=insOrgInfo(es),i=x.i;
  if(i.mo){toast('El precio viene del catálogo de mano de obra (Salarios y FSR)');return;}if(i.receta&&i.receta.length){toast('Precio calculado por receta');go({v:'insumo',baseId:x.b.id,clave:i.clave});return;}if(i.udm==='(%)tr'){toast('Es un % de trabajos');return;}
  if(!puedeBase()){toast('Tu rol no cambia precios');return;}
  const d=dialog(`<h2 class="paco-dialog-title">Nuevo precio · ${esc(i.clave)}</h2><p class="note">${esc(i.desc)} · hoy ${M(x.modal)} / ${esc(i.udm)}${x.dist?' · <b>hoy tiene precios distintos: '+es.map(([b,j])=>esc(b.nombre||b.id)+' '+M(j.precio)).join(', ')+'</b>. Al aplicar quedan todos iguales.':''}</p>
<div class="grid2"><div class="fld"><label>Proveedor</label><input class="paco-field" name="prov" value="${esc(i.proveedores.find(p=>p.actual)?.nombre??'')}"></div>
<div class="fld"><label>Precio nuevo</label><input class="paco-field" name="precio" type="number" step="0.01" min="0" value="${x.modal}"></div></div>
<h2 style="font-size:16px">Dónde impacta (${x.ps.length} presupuesto${x.ps.length===1?'':'s'})</h2><div id="imp" class="card"></div>`,async fd=>{
    const p=+fd.precio;if(!(p>=0))return;const prov=(fd.prov||'').trim()||'Sin proveedor';
    for(const[b,j]of es){if(j.mo||(j.receta&&j.receta.length))continue;const ps=S.proyectos.filter(y=>y.baseId===b.id),tot0=ps.map(y=>calcP(b,y).total);const ap=j.proveedores.find(y=>y.actual)?.nombre||'—';
      if(p!==j.precio)audit(b,j.clave,'Precio (Insumos org)',M(j.precio),M(p));if(prov!==ap)audit(b,j.clave,'Proveedor actual',ap,prov);
      j.precio=p;j.fecha=hoy();j.est=false;j.proveedores.forEach(y=>y.actual=false);const ex=j.proveedores.find(y=>y.nombre===prov);if(ex){ex.precio=p;ex.fecha=hoy();ex.actual=true;}else j.proveedores.push({nombre:prov,precio:p,fecha:hoy(),actual:true});
      ps.forEach((y,n)=>{const t=calcP(b,y).total;if(t!==tot0[n]&&!soloLectura(y)){y.historial.unshift({fecha:hoy(),quien:QUIEN,item:j.clave,que:'Precio de insumo recalculado (Insumos org)',antes:M(tot0[n]),despues:M(t)});save('proy',y);}});
      await save('base',b);}
    toast('Precio aplicado en '+es.length+' base'+(es.length===1?'':'s'));render();},'Aplicar en todos');
  const upd=()=>{const v=+d.querySelector('[name=precio]').value;const df=(a,c)=>{const y=E.r(c-a);return `<span class="${y>0?'pos':y<0?'neg':''}">${y>0?'+':''}${M(y)}</span>`;};let rows='';
    for(const[b,j]of es){if(j.mo||(j.receta&&j.receta.length))continue;const im=impactoPrecio(b,j.clave,v);rows+=im.proys.map(y=>`<tr class="tot"><td>${esc(y.nombre)} · total</td><td class="num">${M(y.antes)}</td><td class="num">${M(y.despues)}</td><td class="num">${df(y.antes,y.despues)}</td></tr>`).join('');}
    d.querySelector('#imp').innerHTML=`<table><tr><th>Presupuesto</th><th class="num">Antes</th><th class="num">Después</th><th class="num">Dif.</th></tr>${rows||'<tr><td colspan=4 class="muted">No se usa en ningún presupuesto.</td></tr>'}</table>`;};
  d.querySelector('[name=precio]').oninput=upd;upd();}
// ---------- Catálogos (v0.12, igual que FIMA Control) ----------
function categorias(r,m){if(isAll(r)||!r.baseId)r={...r,baseId:(proy(S.proyectos.find(p=>p.vigente)?.id)||S.proyectos[0]||{}).baseId||S.bases[0]?.id};const b=base(r.baseId),C=catsOf(b),ed=puedeBase();
  const tab='cats',fl='Egreso',QM=(r.q||'').toLowerCase();
  const tipoC=c=>c.io||'Egreso';
  const list=C.filter(c=>tipoC(c)===fl&&(!QM||(c.nombre+' '+c.subs.map(x=>x.nombre).join(' ')).toLowerCase().includes(QM)));
  const PT=[...new Map(S.proyectos.flatMap(p=>(p.arbol||[]).filter(n=>n.tipo==='grupo').map(n=>[n.nombre||n.desc||'',p]))).entries()].filter(([n])=>n&&(!QM||n.toLowerCase().includes(QM)));
  const pen='<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
  m.innerHTML=`<div class="fc-cat"><div class="cat-h"><div><h1>Categorías</h1><p class="cat-sub">Define cómo se clasifican las transacciones del proyecto.</p></div></div>
<div class="fc-bar"><label class="fc-q"><span aria-hidden="true">⌕</span><input class="paco-field no-lock" id="q" placeholder="${tab==='cats'?'Buscar categoría o subcategoría…':'Buscar partida…'}" value="${esc(r.q||'')}"></label><span class="grow"></span>${tab==='cats'&&ed?`<button class="paco-button" id="cimp">Importar CSV</button><button class="fc-new" id="cnew">+ Nueva categoría</button>`:''}</div>
${tab==='cats'?`<div class="fc-list">${list.map(c=>{const op=r.open===c.id;return `<div class="fc-row ${op?'open':''}"><div class="fc-head" data-xo="${c.id}" role="button" tabindex="0" aria-expanded="${op}"><span class="chev">›</span><b>${esc(c.nombre)}</b><span class="fc-pill">${c.subs.length} subcategorías</span><span class="grow"></span>${ed?`<button class="paco-button fc-ed" data-ced="${c.id}">${pen} Editar</button>`:''}</div>${op?`<div class="fc-body">${c.subs.map(x=>`<span class="fc-chip">${esc(x.nombre)}</span>`).join('')||'<span class="muted">Sin subcategorías</span>'}</div>`:''}</div>`;}).join('')||`<p class="muted" style="padding:14px">${QM?'Nada con esa búsqueda.':'Aún no hay categorías de '+fl.toLowerCase()+'.'}</p>`}</div>`
:`<div class="fc-list">${PT.map(([n,p])=>`<div class="fc-row"><div class="fc-head" data-go='${G({v:'proy',proyId:p.id,tab:'presupuesto'})}' role="button" tabindex="0"><b>${esc(n)}</b><span class="fc-pill">${esc(presLbl(p))}</span></div></div>`).join('')||'<p class="muted" style="padding:14px">Sin partidas.</p>'}</div>`}</div>`;
  m.querySelectorAll('[data-ct]').forEach(x=>x.onclick=()=>go({...r,ct:x.dataset.ct,q:''},true));
  m.querySelectorAll('[data-io]').forEach(x=>x.onclick=()=>go({...r,io:x.dataset.io,open:null},true));
  bindLupa(r);
  m.querySelectorAll('.fc-head[data-xo]').forEach(x=>{const t=()=>keepScroll(()=>{history.replaceState({r:{...r,open:r.open===x.dataset.xo?null:x.dataset.xo}},'');render();});x.onclick=e=>{if(e.target.closest('button'))return;t();};x.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();t();}};});
  const done=async t=>{await save('base',b);if(t)toast(t);render();};
  if(!ed)return;
  $('#cnew').onclick=()=>dialog(`<h2 class="paco-dialog-title">Nueva categoría</h2><div class="fld"><label>Nombre</label><input class="paco-field" name="n" required></div><div class="fld"><label>Subcategorías (una por línea)</label><textarea class="paco-field" name="s" rows="4"></textarea></div>`,async fd=>{const n=(fd.n||'').trim();if(!n)return false;if(C.some(c=>c.nombre===n)){toast('Ya existe');return false;}C.push({id:E.uid(),nombre:n,io:'Egreso',subs:(fd.s||'').split('\n').map(x=>x.trim()).filter(Boolean).map(x=>({id:E.uid(),nombre:x}))});await done('Categoría creada');},'Crear');
  $('#cimp').onclick=()=>{const inp=document.createElement('input');inp.type='file';inp.accept='.csv,text/csv';inp.onchange=async()=>{const rows=parseCSV(await inp.files[0].text());let n=0;for(const x of rows){const cn=(x[0]||'').trim(),sn=(x[1]||'').trim();if(!cn||/^categor/i.test(cn))continue;let c=C.find(y=>y.nombre===cn);if(!c){c={id:E.uid(),nombre:cn,io:'Egreso',subs:[]};C.push(c);n++;}if(sn&&!c.subs.some(y=>y.nombre===sn)){c.subs.push({id:E.uid(),nombre:sn});n++;}}await done(n+' agregadas');};inp.click();};
  m.querySelectorAll('[data-ced]').forEach(x=>x.onclick=()=>{const c=C.find(y=>y.id===x.dataset.ced);if(!c)return;
    dialog(`<h2 class="paco-dialog-title">Editar ${esc(c.nombre)}</h2><div class="fld"><label>Nombre</label><input class="paco-field" name="n" value="${esc(c.nombre)}" required></div><div class="fld"><label>Subcategorías (una por línea; renombrar o quitar solo si ningún insumo la usa)</label><textarea class="paco-field" name="s" rows="8">${esc(c.subs.map(y=>y.nombre).join('\n'))}</textarea></div>`,async fd=>{
      const n=(fd.n||'').trim();if(!n)return false;const nuevas=(fd.s||'').split('\n').map(y=>y.trim()).filter(Boolean);
      const quitadas=c.subs.filter(y=>!nuevas.includes(y.nombre));const usadas=quitadas.filter(y=>usoCat(b,c.nombre,y.nombre).length);if(usadas.length){toast('En uso por insumos: '+usadas.map(y=>y.nombre).join(', '));return false;}
      if(n!==c.nombre){if(C.some(y=>y!==c&&y.nombre===n)){toast('Ya existe');return false;}usoCat(b,c.nombre,null).forEach(i=>{audit(b,i.clave,'Categoría',i.cat,n);i.cat=n;});c.nombre=n;}
      c.subs=nuevas.map(y=>c.subs.find(z=>z.nombre===y)||{id:E.uid(),nombre:y});await done('Guardada');});});}


// ---------- UdM nueva desde cualquier select de UdM: se agrega al catálogo de la organización ----------
document.addEventListener('focusin',e=>{const s=e.target;if(s.matches&&s.matches('select[data-udmnew]')&&s.value!=='__new')s.dataset.prev=s.value;});
document.addEventListener('change',e=>{const s=e.target;if(!(s.matches&&s.matches('select[data-udmnew]'))||s.value!=='__new')return;e.stopPropagation();
  const prev=s.dataset.prev||(s.options[0]&&s.options[0].value)||'';s.parentElement.querySelector('.udmnew')?.remove();
  const w=document.createElement('div');w.className='udmnew';w.innerHTML=`<input class="paco-field" placeholder="Clave (p. ej. lote)" maxlength="12" aria-label="Clave de la UdM nueva"><input class="paco-field" placeholder="Nombre (p. ej. Lote)" maxlength="40" aria-label="Nombre de la UdM nueva"><button type="button" class="paco-button primary sm">Agregar</button><button type="button" class="paco-button ghost sm" aria-label="Cancelar">✕</button>`;
  s.insertAdjacentElement('afterend',w);const [ik,inn,ok,no]=w.children;ik.focus();
  const quita=()=>{w.remove();};no.onclick=()=>{s.value=prev;quita();s.focus();};
  ok.onclick=async()=>{const u=ik.value.trim(),n=inn.value.trim()||u;if(!u){toast('Escribe la clave de la UdM');ik.focus();return;}
    const ya=E.UDM.find(x=>x[0].toLowerCase()===u.toLowerCase());let val=ya?ya[0]:u;
    if(!ya){CFG.unidades=[...CFG.unidades.map(x=>[x[0],x[1]]),[u,n]];aplicarCfg();const okS=await save('config',CFG,1);toast(okS?`UdM «${u}» agregada al catálogo de ${CFG.nombre||ORG}`:`UdM «${u}» usada aquí; no se pudo guardar en el catálogo`);}
    if(![...s.options].some(o=>o.value===val)){const o=document.createElement('option');o.value=val;o.textContent=s.name==='udm'&&!s.id?val+' · '+n:val;s.insertBefore(o,s.querySelector('option[value="__new"]'));}
    s.value=val;s.dataset.prev=val;quita();s.dispatchEvent(new Event('change',{bubbles:true}));s.dispatchEvent(new Event('input',{bubbles:true}));s.focus();};
  w.addEventListener('keydown',ev=>{if(ev.key==='Enter'){ev.preventDefault();ev.stopPropagation();ok.click();}else if(ev.key==='Escape'){ev.preventDefault();ev.stopPropagation();no.click();}});},true);
// ---------- Configuración de la organización (solo Admin edita; el backend lo valida) ----------
const UDM0=E.UDM.map(u=>[...u]);
const CFG0=()=>({id:'org',nombre:ORG,rfc:'',direccion:'',logo:'',iva:16,pie:{io:E.PIE0.io,ic:E.PIE0.ic,fin:E.PIE0.fin,util:E.PIE0.util,adic:E.PIE0.adic},unidades:UDM0.map(u=>[...u]),claves:{prefijo:'',sep:'-',digitos:3},diasViejo:90});
let CFG=CFG0();
function aplicarCfg(){window.FIMA_CFG=CFG;E.UDM=CFG.unidades;E.PIEORG={...CFG.pie,iva:CFG.iva};}
const udmUsos=u=>{let n=0;S.bases.forEach(b=>{b.insumos.forEach(i=>{if(i.udm===u)n++;});b.conceptos.forEach(c=>{if(c.udm===u)n++;});});return n;};
// formato de claves: <letra de tipo><prefijo><familia><separador><consecutivo>
function claveSug(b,tipo,fam){const k=CFG.claves,pre=tipo+(k.prefijo||'')+(fam||'').toUpperCase()+(k.sep||'');let mx=0;
  [...b.insumos,...b.conceptos].forEach(x=>{const c=String(x.clave);if(c.startsWith(pre)){const n=parseInt(c.slice(pre.length),10);if(n>mx)mx=n;}});
  return pre+String(mx+1).padStart(+k.digitos||1,'0');}
function configView(r,m){const ed=esAdmin(),c=CFG,n=CFG_DRAFT||{...structuredClone(CFG),unidades:CFG.unidades.map(([u,x])=>[u,x,u])},dis=ed?'':'disabled';
  const P=[['io','Indirectos de oficina'],['ic','Indirectos de campo'],['fin','Financiamiento'],['util','Utilidad'],['adic','Cargos adicionales']];
  m.innerHTML=`<div class="crumb">Organización · ${esc(n.nombre||ORG)}</div><h1>Configuración</h1>
<p class="note">${ed?'Lo que cambies aquí aplica a toda la organización.':'Solo lectura: solo un Admin cambia la configuración.'}</p>
<div class="cfg no-lock">
<section class="card cfgs"><h3>Datos de la constructora</h3><p class="muted">Aparecen en el encabezado de los Excel y PDF.</p>
<div class="grid2"><div class="fld"><label>Nombre / razón social</label><input class="paco-field" id="cf-nombre" value="${esc(n.nombre)}" ${dis}></div><div class="fld"><label>RFC</label><input class="paco-field" id="cf-rfc" maxlength="13" value="${esc(n.rfc)}" placeholder="ABC123456XY9" ${dis}></div></div>
<div class="fld"><label>Dirección</label><input class="paco-field" id="cf-dir" value="${esc(n.direccion)}" ${dis}></div>
<div class="fld"><label>Logo</label><div class="logorow">${n.logo?`<img src="${n.logo}" alt="Logo" class="logoprev">`:'<span class="muted">Sin logo</span>'}${ed?`<input type="file" id="cf-logo" accept="image/png,image/jpeg" hidden><button class="paco-button ghost" id="cf-logob" type="button">${n.logo?'Cambiar':'Subir'} logo</button>${n.logo?'<button class="paco-button ghost" id="cf-logox" type="button">Quitar</button>':''}<span class="muted">PNG o JPG, máx. 300 KB</span>`:''}</div></div></section>
<section class="card cfgs"><h3>Pie de precio predeterminado</h3><p class="muted">Lo copian los proyectos nuevos. Una base de datos puede tener el suyo propio; los proyectos ya creados no cambian.</p>
<table class="cfgt"><tr><td>IVA</td><td class="num"><input class="paco-field num" type="number" step="0.01" min="0" id="cf-iva" value="${n.iva}" ${dis}> %</td></tr>
${P.map(([k,l])=>`<tr><td>${l}</td><td class="num"><input class="paco-field num" type="number" step="0.01" min="0" data-pie="${k}" value="${n.pie[k]}" ${dis}> %</td></tr>`).join('')}
<tr class="tot"><td>Factor de sobrecosto</td><td class="num" id="cf-fsc">${E.fsc(n.pie).toFixed(4)}</td></tr></table></section>
<section class="card cfgs"><h3>Unidades de medida</h3><p class="muted">Catálogo para insumos y conceptos. No se puede borrar una unidad en uso.</p>
<table class="cfgt"><tr><th>Clave</th><th>Nombre</th><th class="num">En uso</th><th></th></tr>${n.unidades.map(([u,n],i)=>{const k=udmUsos(u);return `<tr><td><input class="paco-field" data-uk="${i}" value="${esc(u)}" ${dis}></td><td><input class="paco-field" data-un="${i}" value="${esc(n)}" ${dis}></td><td class="num">${k||'<span class="muted">—</span>'}</td><td class="num">${ed?`<button class="paco-button ghost sm" data-udel="${i}" ${k?`disabled title="En uso en ${k} insumos/conceptos"`:''}>Borrar</button>`:''}</td></tr>`;}).join('')}</table>
${ed?'<div class="bar"><button class="paco-button ghost" id="cf-uadd" type="button">+ Unidad</button></div>':''}</section>
<section class="card cfgs"><h3>Formato de claves</h3><p class="muted">Clave sugerida al dar de alta: letra de tipo (1 material, 2 mano de obra, 5 concepto…) + prefijo + familia + separador + consecutivo.</p>
<div class="grid3"><div class="fld"><label>Prefijo</label><input class="paco-field" id="cf-pre" maxlength="6" value="${esc(n.claves.prefijo)}" placeholder="(ninguno)" ${dis}></div><div class="fld"><label>Separador</label><select class="paco-field" id="cf-sep" ${dis}>${[['-','Guion  -'],['.','Punto  .'],['_','Guion bajo  _'],['','Ninguno']].map(([v,l])=>`<option value="${v}" ${v===n.claves.sep?'selected':''}>${l}</option>`).join('')}</select></div><div class="fld"><label>Dígitos</label><input class="paco-field" type="number" min="1" max="6" id="cf-dig" value="${n.claves.digitos}" ${dis}></div></div>
<p>Ejemplo: <b class="mono" id="cf-ej"></b></p></section>
<section class="card cfgs"><h3>Avisos</h3><div class="fld" style="max-width:260px"><label>Precio viejo después de (días)</label><input class="paco-field" type="number" min="1" id="cf-dias" value="${n.diasViejo}" ${dis}></div><p class="muted">Insumos con precio más antiguo salen en el filtro «Precio de más de N días».</p></section>
</div>${ed?'<div class="bar"><span class="grow"></span><button class="paco-button primary" id="cf-save">Guardar configuración</button></div>':''}`;
  const v=id=>m.querySelector(id);
  const ej=()=>{v('#cf-ej').textContent='5'+(n.claves.prefijo||'')+'MB'+(n.claves.sep||'')+'1'.padStart(+n.claves.digitos||1,'0')+'  ·  1'+(n.claves.prefijo||'')+'BLOCK'+(n.claves.sep||'')+'1'.padStart(+n.claves.digitos||1,'0');};ej();
  if(!ed)return;
  const rd=()=>{n.nombre=v('#cf-nombre').value.trim();n.rfc=v('#cf-rfc').value.trim().toUpperCase();n.direccion=v('#cf-dir').value.trim();n.iva=+v('#cf-iva').value;
    m.querySelectorAll('[data-pie]').forEach(x=>n.pie[x.dataset.pie]=+x.value);n.claves={prefijo:v('#cf-pre').value.trim().toUpperCase(),sep:v('#cf-sep').value,digitos:Math.min(6,Math.max(1,+v('#cf-dig').value||3))};n.diasViejo=Math.max(1,Math.round(+v('#cf-dias').value||90));
    m.querySelectorAll('[data-uk]').forEach(x=>{n.unidades[+x.dataset.uk][0]=x.value.trim();});m.querySelectorAll('[data-un]').forEach(x=>{n.unidades[+x.dataset.un][1]=x.value.trim();});};
  m.querySelectorAll('input,select').forEach(x=>x.addEventListener('input',()=>{rd();ej();v('#cf-fsc').textContent=E.fsc(n.pie).toFixed(4);}));
  v('#cf-uadd').onclick=()=>{rd();n.unidades.push(['','','']);CFG_DRAFT=n;configDraft(m);};
  m.querySelectorAll('[data-udel]').forEach(x=>x.onclick=()=>{rd();const i=+x.dataset.udel;if(udmUsos(n.unidades[i][0])){toast('Unidad en uso');return;}n.unidades.splice(i,1);CFG_DRAFT=n;configDraft(m);});
  const lb=v('#cf-logob');if(lb){lb.onclick=()=>v('#cf-logo').click();v('#cf-logo').onchange=e=>{const f=e.target.files[0];if(!f)return;if(f.size>300*1024){toast('El logo pesa más de 300 KB');return;}const fr=new FileReader();fr.onload=()=>{rd();n.logo=fr.result;CFG_DRAFT=n;configDraft(m);};fr.readAsDataURL(f);};}
  const lx=v('#cf-logox');if(lx)lx.onclick=()=>{rd();n.logo='';CFG_DRAFT=n;configDraft(m);};
  v('#cf-save').onclick=async()=>{rd();
    if(!n.nombre){toast('Falta el nombre de la constructora');return;}
    if(n.rfc&&!/^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/.test(n.rfc)){toast('RFC no válido');return;}
    if(!(n.iva>=0)||P.some(([k])=>!(n.pie[k]>=0))){toast('Porcentaje no válido');return;}
    const ks=n.unidades.map(u=>u[0]);if(ks.some(k=>!k)||new Set(ks).size!==ks.length){toast('Cada unidad necesita una clave única');return;}
    // renombres: se propagan a insumos y conceptos que la usan
    const ren=n.unidades.filter(x=>x[2]&&x[2]!==x[0]).map(x=>[x[2],x[0]]);
    const borr=c.unidades.filter(([u])=>!ks.includes(u)&&!ren.some(r=>r[0]===u)&&udmUsos(u));n.unidades=n.unidades.map(([u,x])=>[u,x]);if(borr.length){toast('No se puede borrar '+borr[0][0]+': está en uso');return;}
    for(const[a,z]of ren)for(const b of S.bases){let ch=0;b.insumos.forEach(i=>{if(i.udm===a){i.udm=z;ch++;}});b.conceptos.forEach(x=>{if(x.udm===a){x.udm=z;ch++;}});if(ch){audit(b,'UdM','Unidad renombrada',a,z);await save('base',b,1);}}
    const prev=CFG;CFG=n;if(!await save('config',n)){CFG=prev;return;}CFG_DRAFT=null;
    aplicarCfg();toast('Configuración guardada');render();};}
let CFG_DRAFT=null;
function configDraft(m){configView(route(),m);}
// PDF: hoja imprimible con encabezado de la constructora
function encHTML(t,p,b){const c=CFG;return `<header class="ph"><div>${c.logo?`<img src="${c.logo}" alt="">`:''}</div><div class="pho"><b>${esc(c.nombre||ORG)}</b>${c.rfc?`<span>RFC ${esc(c.rfc)}</span>`:''}${c.direccion?`<span>${esc(c.direccion)}</span>`:''}</div><div class="phr"><b>${esc(t)}</b><span>${esc(p.nombre)}</span><span>Versión ${esc(String(p.version??''))}${p.estatus?' · '+esc(p.estatus):''} · ${fmtF(hoy())}</span></div></header>`;}
function pdfPres(p,b,c,o){o=o||{};const isO=o.isO||(()=>true),CD=!!o.cd;const IMP=n=>CD?n._cdImp:n._imp;const rows=[];const COL=window.FIMA_XCOLOR?E.colores(p.arbol):new Map();const gs=n=>{const k=COL.get(n.id);return k?` style="background:#${E.tinte(k)};box-shadow:inset 4px 0 0 ${k.hex}"`:'';};const rec=(ns,d)=>ns.forEach(n=>{if(n.tipo==='grupo'){const op=isO(n);rows.push(`<tr class="g${op?'':' gc'}"${gs(n)}><td>${esc(n.pc||'')}</td><td style="padding-left:${d*12+4}px">${op?'':'▸ '}${esc(n.nombre)}</td><td></td><td></td><td></td><td class="n">${M(IMP(n))}</td></tr>`);if(op)rec(n.hijos||[],d+1);}else{const cc=E.con(b,n.clave);const k=COL.get(n.id);rows.push(`<tr${k?` style="box-shadow:inset 3px 0 0 #${E.mix(k.hex,.55)}"`:''}><td>${esc(n.clave)}</td><td style="padding-left:${d*12+4}px">${esc(cc?.desc||'')}</td><td>${esc(cc?.udm||'')}</td><td class="n">${n2(n.cantidad)}</td><td class="n">${M(CD?n._cd:n._pu)}</td><td class="n">${M(IMP(n))}</td></tr>`);}});rec(p.arbol,0);
  const a=c.alFinal,pi=p.pie,FL=(t,v,cl)=>`<tr${cl?` class="${cl}"`:''}><td></td><td>${t}</td><td></td><td></td><td></td><td class="n">${M(v)}</td></tr>`;
  const foot=CD?FL('Costo directo',a.cd,'t')+FL('Indirectos de oficina '+pi.io+'%',a.io)+FL('Indirectos de campo '+pi.ic+'%',a.ic)+FL('Subtotal',a.sub,'s')+FL('Financiamiento '+pi.fin+'%',a.fin)+FL('Utilidad '+pi.util+'%',a.util)+FL('Cargos adicionales '+pi.adic+'%',a.adic)+FL('Total sin IVA (factor '+E.fsc(pi).toFixed(4)+')',a.total,'t')+FL('IVA '+pi.iva+'%',a.iva)+FL('Total con IVA',a.conIva,'t'):FL('Total sin IVA',c.total,'t')+FL('IVA '+pi.iva+'%',c.iva)+FL('Total con IVA',c.conIva,'t');
  const w=open('','_blank');if(!w){toast('Permite ventanas emergentes para el PDF');return;}
  w.document.write(`<!doctype html><html lang="es-MX"><head><meta charset="utf-8"><title>${esc(p.nombre)}${CD?' · costo directo':''}</title><style>body{font:11px Inter,system-ui,sans-serif;margin:24px;color:#111}.ph{display:flex;gap:16px;align-items:center;border-bottom:2px solid #111;padding-bottom:10px;margin-bottom:12px}.ph img{max-height:56px;max-width:160px}.ph span{display:block;color:#555}.pho{flex:1}.phr{text-align:right}table{width:100%;border-collapse:collapse}th,td{padding:3px 4px;border-bottom:1px solid #ddd;vertical-align:top}th{text-align:left;background:#eee}.n{text-align:right;white-space:nowrap}.g td{font-weight:600;background:#f6f5f2}.t td{font-weight:700;border-top:2px solid #111}.s td{font-weight:600}.gc td{font-style:italic}tr{break-inside:avoid}thead{display:table-header-group}@page{size:letter;margin:14mm}</style></head><body>${encHTML('Presupuesto',p,b)}
<table><thead><tr><th>Clave</th><th>Descripción</th><th>UdM</th><th class="n">Cantidad</th><th class="n">${CD?'PU (CD)':'PU'}</th><th class="n">${CD?'Importe (CD)':'Importe'}</th></tr></thead><tbody>${rows.join('')}</tbody>
<tfoot>${foot}</tfoot></table><script>onload=()=>setTimeout(()=>print(),200)<\/script></body></html>`);w.document.close();}
// ---------- comentarios (general, por partida, por concepto) ----------
let CJUMP=null,HILO=null;
const cmtsDe=(p,tipo,id)=>(p.comentarios||[]).map((x,i)=>({...x,_i:i})).filter(x=>tipo?(x.ref&&x.ref.tipo===tipo&&x.ref.id===id):!x.ref);
function cBub(p,tipo,id){const cm=cmtsDe(p,tipo,id),k=cm.length,ab=cm.filter(x=>!x.resuelto).length;if(!k&&!puedeEstatus(p))return '';
  const t=k?`${k} comentario${k===1?'':'s'}${ab<k?' ('+(k-ab)+' resuelto'+(k-ab===1?'':'s')+')':''}`:'Comentar';
  return ` <button class="cmb${k?' has':''}${k&&!ab?' done':''}" data-cmt="${tipo}" data-cmb="${id}" tabindex="-1" title="${t}" aria-label="${t}">💬${k?`<span>${k}</span>`:''}</button>`;}
function cCnt(p,tipo,id){const cm=cmtsDe(p,tipo,id),k=cm.length,ab=cm.filter(x=>!x.resuelto).length;const t=k?`${k} comentario${k===1?'':'s'}${ab<k?' ('+(k-ab)+' resuelto'+(k-ab===1?'':'s')+')':''}`:'Comentar';
  return `<td class="ccn${k?' has':''}${k&&!ab?' done':''}" data-cmt="${tipo}" data-cmb="${id}" title="${t}" aria-label="${t}"><span>${k}</span></td>`;}
function refInfo(p,ref){if(!ref)return {t:'General',l:'Presupuesto'};const f=findNode(p.arbol,ref.id);if(!f)return {t:ref.tipo==='partida'?'Partida':'Concepto',l:'(ya no está en el presupuesto)',gone:true};const n=f.n;
  if(n.tipo==='grupo')return {t:'Partida',l:(n.pc?n.pc+' ':'')+n.nombre};const c=E.con(baseDe(p),n.clave);return {t:'Concepto',l:n.clave+(c?' · '+c.desc:'')};}
function cmtHTML(p,x,link){const pc=puedeEstatus(p),ri=refInfo(p,x.ref);
  return `<div class="cmt${x.resuelto?' res':''}"><div class="cmh"><b>${esc(x.quien)}</b> <span class="muted">${x.rol?esc(x.rol)+' · ':''}${fmtF(x.fecha)}</span>${link?` <span class="pill">${ri.t}</span>${x.ref&&!ri.gone?` <a href="#" class="cjump" data-jt="${x.ref.tipo}" data-ji="${esc(x.ref.id)}" title="Ir al elemento">${esc(ri.l.length>70?ri.l.slice(0,70)+'…':ri.l)} ↗</a>`:x.ref?` <span class="muted">${esc(ri.l)}</span>`:''}`:''}<span class="grow"></span>${pc?`<label class="cres" title="Marcar como resuelto"><input type="checkbox" data-res="${x._i}" ${x.resuelto?'checked':''}> Resuelto</label>`:x.resuelto?'<span class="pill">Resuelto</span>':''}</div><div class="cmtx">${mTxt(x.texto)}</div></div>`;}
async function addCmt(p,ref,t){t=(t||'').trim();if(!t)return false;const c={fecha:hoy(),quien:QUIEN,rol:rolP(p),texto:t};const mm=mIds(t);if(mm.length)c.mentions=mm;if(ref)c.ref=ref;p.comentarios=[...(p.comentarios||[]),c];if(await save('proy',p)){toast('Comentario agregado');return true;}p.comentarios.pop();return false;}
function bindRes(root,p,after){root.querySelectorAll('[data-res]').forEach(x=>x.onchange=async()=>{const c=p.comentarios[+x.dataset.res];if(!c)return;c.resuelto=x.checked;if(x.checked){c.resueltoPor=QUIEN;c.resueltoFecha=hoy();}else{delete c.resueltoPor;delete c.resueltoFecha;}await save('proy',p);after();});}
// @menciones
const mUsers=()=>UL().filter(u=>u.activo!==false&&u.nombre);
const mIds=t=>mUsers().filter(u=>t.includes('@'+u.nombre)).map(u=>u.id);
function mTxt(t){let h=esc(t);mUsers().slice().sort((a,b)=>b.nombre.length-a.nombre.length).forEach(u=>{const n='@'+esc(u.nombre);h=h.split(n).join('\u0001'+u.id+'\u0002');});return h.replace(/\u0001([^\u0002]*)\u0002/g,(_,id)=>`<span class="cmen">@${esc(usr(id)?.nombre||'')}</span>`);}
const SENDSVG='<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const compHTML=(id,ph)=>`<div class="ccomp"><textarea id="${id}" rows="3" placeholder="${ph||'Escribe un comentario o usa @ para mencionar miembros.'}" aria-label="Escribe un comentario"></textarea><button class="csend" data-send="${id}" aria-label="Enviar comentario" title="Enviar (Enter)">${SENDSVG}</button><div class="cmdd" hidden role="listbox"></div></div>`;
function bindComp(root,id,send){const t=root.querySelector('#'+id);if(!t)return;const w=t.closest('.ccomp'),dd=w.querySelector('.cmdd'),btn=w.querySelector('.csend');let L=[],k=0,q=null;
  const upd=()=>btn.classList.toggle('on',!!t.value.trim());
  const hide=()=>{dd.hidden=true;q=null;};
  const draw=()=>{dd.innerHTML=L.map((u,i)=>`<div class="cmo${i===k?' on':''}" role="option" data-mi="${i}"><span class="cav">${esc(u.nombre.split(/\s+/).map(x=>x[0]).slice(0,2).join('').toUpperCase())}</span><span><b>${esc(u.nombre)}</b><small>${esc(u.correo||'')}</small></span></div>`).join('');dd.querySelectorAll('[data-mi]').forEach(o=>o.onmousedown=e=>{e.preventDefault();pick(L[+o.dataset.mi]);});};
  const scan=()=>{const pos=t.selectionStart,b=t.value.slice(0,pos),m=b.match(/(^|\s)@([^\s@]{0,30})$/);if(!m){hide();return;}q={s:pos-m[2].length-1,e:pos};const f=m[2].toLowerCase();L=mUsers().filter(u=>u.nombre.toLowerCase().split(/\s+/).some(x=>x.startsWith(f))||u.nombre.toLowerCase().startsWith(f)).slice(0,8);if(!L.length){hide();return;}k=0;dd.hidden=false;draw();};
  const pick=u=>{if(!q||!u)return;const ins='@'+u.nombre+' ';t.value=t.value.slice(0,q.s)+ins+t.value.slice(q.e);const c=q.s+ins.length;t.setSelectionRange(c,c);hide();t.focus();upd();};
  const go=async()=>{if(!t.value.trim())return;hide();await send(t.value);};
  t.oninput=()=>{scan();upd();};t.onclick=scan;t.onblur=()=>setTimeout(hide,120);btn.onclick=go;
  t.onkeydown=e=>{e.stopPropagation();if(!dd.hidden){if(e.key==='ArrowDown'){e.preventDefault();k=(k+1)%L.length;draw();return;}if(e.key==='ArrowUp'){e.preventDefault();k=(k-1+L.length)%L.length;draw();return;}if(e.key==='Enter'||e.key==='Tab'){e.preventDefault();pick(L[k]);return;}if(e.key==='Escape'){e.preventDefault();hide();return;}}if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();go();}};upd();}
const CFK='fima-demo:cmt-filtro';
function tComent(el,p){const pc=puedeEstatus(p),f=sessionStorage.getItem(CFK)||'todos',me=yo().id;const all=(p.comentarios||[]).map((x,i)=>({...x,_i:i}));
  const ok=(x,k)=>k==='todos'||(k==='mias'?(x.mentions||[]).includes(me):k==='general'?!x.ref:x.ref&&x.ref.tipo===k);
  const F=[['todos','Todos'],['mias','Me mencionan'],['general','General'],['partida','Por partida'],['concepto','Por concepto']];const cnt=k=>all.filter(x=>ok(x,k)).length;
  const ls=all.filter(x=>ok(x,f)).sort((a,b)=>String(b.fecha).localeCompare(String(a.fecha))||b._i-a._i);
  el.innerHTML=`<div class="card no-lock cmtw">${pc?compHTML('cmtx','Escribe un comentario general o usa @ para mencionar miembros.'):`<p class="muted">Como ${esc(rolP(p))} ves los comentarios; solo Presupuestador, Revisor o Admin comentan.</p>`}
<div class="tabs cfil" role="tablist">${F.map(([k,l])=>`<button role="tab" class="${k===f?'on':''}" data-cf="${k}">${l} (${cnt(k)})</button>`).join('')}</div>
${ls.map(x=>cmtHTML(p,x,true)).join('')||`<p class="muted">${f==='mias'?'Nadie te ha mencionado todavía.':`Sin comentarios${f!=='todos'?' en este filtro':''}. Para comentar una partida o un concepto usa el 💬 de su fila en Partidas.`}</p>`}</div>`;
  el.querySelectorAll('[data-cf]').forEach(x=>x.onclick=()=>{sessionStorage.setItem(CFK,x.dataset.cf);render();});
  el.querySelectorAll('.cjump').forEach(x=>x.onclick=e=>{e.preventDefault();const id=x.dataset.ji;let a=findNode(p.arbol,id);while(a&&a.par){abreN(p,a.par);a=findNode(p.arbol,a.par.id);}CJUMP={pid:p.id,tipo:x.dataset.jt,id};sel=id;msel=new Set([id]);go({v:'proy',proyId:p.id,tab:'presupuesto'});});
  bindRes(el,p,render);
  bindComp(el,'cmtx',async v=>{if(await addCmt(p,null,v))render();});}
function cerrarHilo(){if(!HILO)return;HILO.el.remove();HILO.bg.remove();document.removeEventListener('keydown',HILO.esc,true);HILO=null;}
function abrirHilo(p,tipo,id){cerrarHilo();if(typeof cerrarCard==='function')cerrarCard();const bg=document.createElement('div');bg.className='fdrw-bg';bg.onclick=cerrarHilo;const el=document.createElement('aside');el.className='fdrw m-side chilo';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');
  const esc_=e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]')){e.preventDefault();e.stopPropagation();cerrarHilo();}};document.addEventListener('keydown',esc_,true);HILO={el,bg,esc:esc_};document.body.append(bg,el);
  const pinta=()=>{const ri=refInfo(p,{tipo,id}),cm=cmtsDe(p,tipo,id),pc=puedeEstatus(p);el.setAttribute('aria-label','Comentarios de '+ri.l);
    el.innerHTML=`<div class="ch-h"><b>Comentarios</b><button class="ch-x" id="hx" aria-label="Cerrar" title="Cerrar (Esc)"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button></div>
<div class="ch-ref"><span class="muted">${ri.t}</span> ${esc(ri.l)}</div>
<div class="ch-b">${cm.length?cm.map(x=>cmtHTML(p,x,false)).join(''):`<div class="ch-empty"><svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true"><path d="M14 12h30a8 8 0 0 1 8 8v16a8 8 0 0 1-8 8H28l-10 8v-8h-4a8 8 0 0 1-8-8V20a8 8 0 0 1 8-8z" fill="#fff" stroke="#9ca3af" stroke-width="2.5" stroke-linejoin="round"/><circle cx="21" cy="28" r="2.6" fill="#9ca3af"/><circle cx="29" cy="28" r="2.6" fill="#9ca3af"/><circle cx="37" cy="28" r="2.6" fill="#9ca3af"/></svg><b>Hablemos de ${tipo==='partida'?'esta partida':'este concepto'}</b><p>Comparte contexto, resuelve dudas y usa @ para mencionar a tu equipo.</p></div>`}</div>
<div class="ch-f">${pc?compHTML('htx'):`<p class="muted">Como ${esc(rolP(p))} solo puedes ver los comentarios.</p>`}</div>`;
    el.querySelector('#hx').onclick=cerrarHilo;bindRes(el,p,()=>{pinta();render();});const bb=el.querySelector('.ch-b');bb.scrollTop=bb.scrollHeight;
    bindComp(el,'htx',async v=>{if(await addCmt(p,{tipo,id},v)){pinta();render();el.querySelector('#htx')?.focus();}});el.querySelector('#htx')?.focus();};
  pinta();}
{const r1=render;render=function(){r1();if(!HILO)return;const r=route();if(r.v!=='proy'||(r.tab||'presupuesto')!=='presupuesto')cerrarHilo();};}
