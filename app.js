const E=window.FE,FP=window.FP, $=s=>document.querySelector(s);
let QUIEN='Laura Méndez';
// ---------- usuarios y roles (prototipo: sin login, 'Ver como' simula al usuario) ----------
const ROLES=['Presupuestador','Revisor','Cliente'];
// v0.19 · rol: [qué ve, qué puede hacer]. Las reglas viven en permisos.js y las vuelve a revisar el servidor
const ROLDESC={Admin:['Todo: proyectos, costos, utilidad, cotizaciones y usuarios','Todo. Solo un Admin crea proyectos, importa de Opus, da de alta usuarios, asigna el equipo y cambia la configuración. Es el único que adjudica paquetes'],
  Presupuestador:['Sus proyectos completos, con costos, utilidad y cotizaciones, y los insumos de la organización','Edita presupuestos, insumos y paquetes. Propone al ganador de un paquete; un Admin lo aprueba'],
  Revisor:['Sus proyectos completos, con costos, utilidad y cotizaciones','Comenta, aprueba y rechaza. No edita ni adjudica'],
  Cliente:['Partidas, precios de venta y los comentarios marcados para el cliente. Los costos y la utilidad presupuestados, solo si un Admin abre el libro de su proyecto. Nunca paquetes, cotizaciones ni lo que cuesta de verdad la obra','Comenta y descarga el presupuesto. No edita']};
const rolTabla=()=>`<div class="card"><table class="rolt"><tr><th>Rol</th><th>Qué ve</th><th>Qué puede hacer</th></tr>${Object.entries(ROLDESC).map(([k,[v,h]])=>`<tr><td><b>${k}</b></td><td>${v}</td><td>${h}</td></tr>`).join('')}</table></div>`;
let USR={id:'org',lista:[]};const YOK='fima-demo:yo:v1';
const USEED=[{id:'u-admin',nombre:'Laura Méndez',correo:'laura.mendez@constructora-ejemplo.mx',admin:true},{id:'u-pres',nombre:'Andrea Torres',correo:'andrea.torres@constructora-ejemplo.mx'},{id:'u-rev',nombre:'Jorge Salas',correo:'jorge.salas@constructora-ejemplo.mx'},{id:'u-cli',nombre:'Sofía Rivas',correo:'sofia.rivas@cliente-ejemplo.mx'}];
const ESEED={'u-pres':'Presupuestador','u-rev':'Revisor','u-cli':'Cliente'};
const UL=()=>(USR&&USR.lista)||[];
const usr=id=>UL().find(u=>u.id===id);
const yo=()=>FP.quien({'usuarios:org':USR},localStorage.getItem(YOK))||{id:'',nombre:QUIEN};
let ENTRA='';// v0.24.1 · sin usuario elegido (o si ya no existe) el servidor dice con quién abre; la consulta va siempre a nombre de alguien
const setYo=id=>{ENTRA='';localStorage.setItem(YOK,id);QUIEN=yo().nombre;};
const esAdmin=()=>!!yo().admin;
const rolEn=obraId=>{if(esAdmin())return'Admin';const o=S.obras.find(x=>x.id===obraId);return (o&&o.equipo||{})[yo().id]||null;};
const rolP=p=>p?rolEn(p.obraId):null;
const puedeEditarP=p=>['Admin','Presupuestador'].includes(rolP(p));
const puedeEstatus=p=>['Admin','Presupuestador','Revisor'].includes(rolP(p));
const DECISION=['Aprobado','Contratado','Rechazado'];
const estPermitido=(p,e)=>{const r=rolP(p);if(r==='Admin'||r==='Revisor')return true;if(r!=='Presupuestador')return false;return !DECISION.includes(e)&&!DECISION.includes(p.estatus);};
const puedeBase=()=>esAdmin()||S.obras.some(o=>(o.equipo||{})[yo().id]==='Presupuestador');
const veObra=o=>esAdmin()||!!(o.equipo||{})[yo().id];
// el cliente ve precios de venta; costos y matrices del presupuesto solo si un Admin abrió el libro del proyecto (obra.abierto)
const esCli=p=>rolP(p)==='Cliente',cliCerrado=p=>esCli(p)&&!(obra(p.obraId)||{}).abierto;
const esStaff=()=>esAdmin()||S.obras.some(o=>['Presupuestador','Revisor'].includes((o.equipo||{})[yo().id]));
let PV=null;// vista parcial: qué recortó el servidor para este usuario (null = todo)
let S={bases:[],proyectos:[],obras:[]}, trick=null, sel=null, msel=new Set(), anchor=null, selP=null;
const CLIPK='fima-demo:clip:v1';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const M=E.money, hoy=()=>new Date().toISOString().slice(0,10);
// v0.23 · hora de cada cambio (ISO en UTC; se muestra en la hora del equipo)
const ahora=()=>new Date().toISOString(),hora2=n=>String(n).padStart(2,'0');
const cuando=x=>{if(!x||!x.ts)return x&&x.fecha?fmtF(x.fecha):'<span class="muted">Sin fecha</span>';const d=new Date(x.ts);return `${fmtF(d.getFullYear()+'-'+hora2(d.getMonth()+1)+'-'+hora2(d.getDate()))}<small class="sec">${hora2(d.getHours())}:${hora2(d.getMinutes())}</small>`;};
const fmtF=f=>{if(!f)return'';const[y,m,d]=f.split('-');return +d+['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'][+m-1]+y.slice(2);};
// fecha escrita como en el resto de la app: 29dic26 (también acepta 29/12/26 y 2026-12-29). '' si no es una fecha real
const parseF=t=>{t=E.norm(t).trim();let m=t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/),y,mo,d;if(m)[,y,mo,d]=m;else if(m=t.match(/^(\d{1,2})[\s/.-]*([a-z]{3})[a-z]*[\s/.-]*(\d{4}|\d{2})$/)){d=m[1];mo=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'].indexOf(m[2])+1;y=m[3];}else if(m=t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/))[,d,mo,y]=m;else return '';
  y=+y<100?2000+ +y:+y;const z=new Date(Date.UTC(y,mo-1,+d));return +mo&&z.getUTCMonth()===mo-1&&z.getUTCDate()===+d?z.toISOString().slice(0,10):'';};
const dias=f=>Math.floor((Date.now()-new Date(f+'T12:00'))/864e5);
const tag=c=>{const t=E.tipo(c);return `<span class="tag t-${t}">${t}</span><span class="mono">${esc(c)}</span>`;};
const qn=v=>(+v).toLocaleString('en-US',{maximumFractionDigits:6});
let TCAP=null;// mientras un diálogo valida, sus avisos se muestran dentro del diálogo
function toast(msg,act){if(TCAP){TCAP.push(msg);return;}const t=document.createElement('div');t.className='paco-toast';t.textContent=msg;const alto=[...document.querySelectorAll('.paco-toast')].reduce((y,x)=>Math.max(y,x.getBoundingClientRect().bottom+8),14);t.style.cssText='position:fixed;left:50%;top:'+alto+'px;bottom:auto;transform:translateX(-50%);z-index:99';([...document.querySelectorAll('dialog[open]')].pop()||document.body).append(t);if(act){const a=document.createElement('button');a.className='tact';a.textContent=act[0];a.onclick=()=>{t.remove();act[1]();};t.append(a);}setTimeout(()=>t.remove(),act?9000:2200);}

// ---------- persistencia ----------
// Cola local de guardados (IndexedDB): un documento se guarda aquí ANTES de enviarlo y se borra sólo cuando el servidor confirma.
// Si el envío falla (red, servidor reiniciado, documento enorme), al volver a abrir la app se reenvía solo.
const PQ={db:null,open(){return this.db||(this.db=new Promise((ok,ko)=>{try{const q=indexedDB.open('fima-pending',1);q.onupgradeneeded=()=>q.result.createObjectStore('docs');q.onsuccess=()=>ok(q.result);q.onerror=()=>ko(q.error);}catch(e){ko(e);}}));},
  async op(m,f){try{const d=await this.open();return await new Promise((ok,ko)=>{const t=d.transaction('docs',m),st=t.objectStore('docs'),q=f(st);t.oncomplete=()=>ok(q&&q.result);t.onerror=()=>ko(t.error);});}catch(e){console.warn('cola local',e);return null;}},
  hay:new Set(),put(k,v,rev,base){this.hay.add(k);return this.op('readwrite',st=>st.put({v,t:Date.now(),rev,base},k));},del(k){this.hay.delete(k);return this.op('readwrite',st=>st.delete(k));},
  async all(){const d=await this.op('readonly',st=>st.getAllKeys());const out=[];for(const k of d||[]){const x=await this.op('readonly',st=>st.get(k));if(x)out.push([k,x]);}return out;}};
// ---------- v0.23.1 · dos pestañas o dos personas ----------
// Cada documento recuerda la revisión y el texto con que se leyó: obj[SN]={k,rev,txt}. Viaja con {...obj}; JSON no lo ve.
// Al guardar se manda esa revisión. Si el servidor ya tiene otra, se trae la nueva, se juntan los dos cambios (junta.js) y se guarda otra vez.
const SN=Symbol('rev'),conSN=(z,o)=>{if(o&&o[SN])z[SN]=o[SN];return z;},ponSN=(o,k,rev,txt)=>{o[SN]={k,rev,txt};return o;};
const LISTA=k=>k.startsWith('base:')?S.bases:k.startsWith('proy:')?S.proyectos:k.startsWith('obra:')?S.obras:null;
// el objeto que usa la pantalla para esa clave
const TIPOSDOC=/^(base|proy|obra|config|usuarios|mo|prov|cot|arch|acceso):/;
const viva=k=>{const [t,...r]=k.split(':'),id=r.join(':'),L=LISTA(k);return L?L.find(x=>x.id===id):({config:CFG,usuarios:USR,mo:MO,prov:PROV,cot:COTS[id],arch:ARCH[id],acceso:ACC.find(a=>a.id===id)})[t];};
const snDe=(o,k)=>{const x=o[SN]&&o[SN].k===k?o[SN]:(viva(k)||{})[SN];return x&&x.k===k?x:null;};
const asigna=(o,n)=>{if(o===n)return o;for(const k of Object.keys(o))if(!(k in n))delete o[k];return Object.assign(o,n);};
// los datos viejos se acomodan igual en los tres lados antes de comparar
const norma=(k,d)=>{if(d&&k.startsWith('base:'))(d.insumos||[]).forEach(sepOrigen);if(d&&k.startsWith('proy:'))((d.congelado||{}).insumos||[]).forEach(sepOrigen);return d;};
let COLA=Promise.resolve();// un guardado a la vez: el segundo sale con la revisión que dejó el primero
const enCola=f=>{const r=COLA.then(f);COLA=r.catch(()=>{});return r;};
const miVista=()=>{const r=route();return {actor:ENTRA||localStorage.getItem(YOK)||'',cot:r.v==='cot'&&!r.back?r.token:''};},pideDocs=ks=>trick.query('get_state',{...miVista(),solo:ks.join(',')});
async function sendDoc(key,value,rev){const C=20000,x=rev==null?{}:{rev};if(value.length<=C)return trick.sendEvent('save_state',{key,value,...x});const n=Math.ceil(value.length/C),up=E.uid()+E.uid();let r;
  for(let i=0;i<n;i++){let t=0;for(;;){try{r=await trick.sendEvent('save_state',{key,value:value.slice(i*C,(i+1)*C),upload:up,part:i,parts:n,...x});break;}catch(e){if(++t>=3)throw e;await new Promise(z=>setTimeout(z,800*t));}}if(r&&r.ok===false)return r;}return r;}
const BC=typeof BroadcastChannel!=='undefined'?new BroadcastChannel('fima-demo:cambios'):null,avisaTab=()=>{if(BC)BC.postMessage(1);};
const save=(kind,obj,silent)=>saveAll([[kind,obj]],{silent});
// guarda varios documentos juntos: entran todos o ninguno. deps = documentos que se leyeron para decidir y no deben haber cambiado.
// estricto: el importe que vio la persona ya no vale si alguien movió dinero en medio, así que no se junta solo (aprobar, adjudicar)
async function saveAll(list,{silent,deps,estricto}={}){list=list.filter(([,o])=>o&&!o._sin);if(!list.length)return true;// _sin = proyecto sin presupuesto en uso: sinPres() en paquetes.js
  for(const [k,o] of list)if(k==='proy')marcaImp(o);
  const r=await enCola(()=>manda(conPend(list),{deps,estricto}));
  if(r.ok){if(r.junto&&!silent){if(!ocupado())keepScroll(render);toast('Alguien guardó antes. Tu cambio quedó junto con el suyo');}return true;}
  if(r.red){toast('No se pudo guardar; se reintentará al volver a abrir');return false;}
  if(silent&&!r.perdido||CARGANDO)return false;await load();render();if(r.perdido)noEntro(r);else toast(r.error||'Sin permiso');return false;}
// v0.25.3 · una base grande a la que solo se le agregaron insumos o conceptos manda lo agregado, no la base entera. null = va completa
function soloAltas(x){if(x.t!=='base'||!x.sn||x.rev==='0'||x.txt.length<40000)return null;const a=JSON.parse(x.sn.txt),n=JSON.parse(x.txt),J=JSON.stringify,LL=['insumos','conceptos'],ks=new Set([...Object.keys(a),...Object.keys(n)]);
  for(const k of ks)if(!LL.includes(k)&&k!=='historial'&&J(a[k])!==J(n[k]))return null;const out={historial:{}};
  for(const k of LL){const v=a[k]||[],w=n[k]||[];if(w.length<v.length||J(v)!==J(w.slice(0,v.length)))return null;out[k]=w.slice(v.length);}
  const H=a.historial||{},N=n.historial||{};for(const k in H)if(!(k in N))return null;for(const k in N)if(J(H[k])!==J(N[k]))out.historial[k]=N[k];return out;}
// primero la pantalla, luego el guardado: lo que ya está en memoria se pinta y sube después. La copia local se escribe antes de mandar y, mientras falte algo, cerrar la pestaña avisa.
// Si el servidor lo rechaza, saveAll vuelve a traer lo guardado y lo dice
let ENV=0;addEventListener('beforeunload',e=>{if(ENV)e.preventDefault();});
function saveFondo(list){ENV++;const wa=new Promise(ok=>setTimeout(ok,30)).then(async()=>{for(const [t,o] of list){const k=t+':'+o.id,sn=snDe(o,k),txt=JSON.stringify(o);if(!sn||sn.txt!==txt)await PQ.put(k,txt,sn?sn.rev:'0',sn&&sn.txt);}});
  enCola(()=>wa);return saveAll(list).finally(()=>{ENV--;});}
// si un alta se quedó sin subir (se cortó la red), el siguiente guardado de un presupuesto lleva también el catálogo: un renglón nunca llega sin su concepto
const conPend=list=>list.some(([t])=>t==='proy')?[...S.bases.filter(b=>PQ.hay.has('base:'+b.id)&&!list.some(([t,o])=>t==='base'&&o.id===b.id)).map(b=>['base',b]),...list]:list;
async function manda(list,{deps,estricto}){let junto=false;const D=(deps||[]).filter(o=>o&&o[SN]);
  for(let v=0;v<5;v++){const I=list.map(([t,o])=>{const k=t+':'+o.id,sn=snDe(o,k);return {t,o,k,sn,rev:sn?sn.rev:'0',txt:JSON.stringify(o)};}).filter(x=>!x.sn||x.sn.txt!==x.txt);
    if(!I.length)return {ok:true,junto};const big=I.filter(x=>x.txt.length>200000);for(const x of big)await PQ.put(x.k,x.txt,x.rev,x.sn&&x.sn.txt);
    for(const x of I)x.suma=soloAltas(x);let r;try{r=I.length===1&&!D.length&&!I[0].suma?await sendDoc(I[0].k,I[0].txt,I[0].rev):await sendDoc('lote:'+E.uid(),JSON.stringify({docs:I.map(x=>x.suma?{key:x.k,suma:x.suma,rev:x.rev}:{key:x.k,value:x.txt,rev:x.rev}),deps:Object.fromEntries(D.filter(o=>!I.some(x=>x.k===o[SN].k)).map(o=>[o[SN].k,o[SN].rev]))}));}
    catch(e){console.error(e);for(const x of I)await PQ.put(x.k,x.txt,x.rev,x.sn&&x.sn.txt);return {red:true};}
    if(!r||r.ok!==false){for(const x of I){ponSN(x.o,x.k,(r&&(r.revs?r.revs[x.k]:r.rev))||x.rev,x.txt);const y=viva(x.k);if(y&&y!==x.o)Object.assign(asigna(y,x.o),{[SN]:x.o[SN]});if(PQ.hay.has(x.k)&&JSON.stringify(x.o)===x.txt)await PQ.del(x.k);}avisaTab();return {ok:true,junto};}
    for(const x of I)if(PQ.hay.has(x.k))await PQ.del(x.k);if(!r.conflict)return r;
    // alguien guardó antes: se trae lo suyo y se junta con lo de aquí
    const f=await pideDocs(I.map(x=>x.k));if(!f||!f.docs)return {ok:false,error:'No se pudo guardar'};const J=[],perdido=()=>({ok:false,perdido:I.flatMap(x=>x.sn?FJ.difs(norma(x.k,JSON.parse(x.sn.txt)),JSON.parse(x.txt)).map(c=>({...c,k:x.k,o:x.o})):[])});
    if(D.some(o=>f.revs[o[SN].k]!==o[SN].rev&&!I.some(x=>x.k===o[SN].k)))return {...perdido(),porque:'Los datos con que se calculó cambiaron.'};
    for(const x of I){const s=f.docs[x.k];if((f.revs[x.k]||'0')===x.rev)continue;if(!s)return {...perdido(),porque:'Alguien lo borró.'};
      const b=x.sn?norma(x.k,JSON.parse(x.sn.txt)):{},m=JSON.parse(JSON.stringify(x.o)),txt=JSON.stringify(s);norma(x.k,s);
      if(estricto&&x.t==='proy'&&FJ.DINERO.some(k=>!FJ.eq(b[k],s[k])))return {...perdido(),porque:'El presupuesto cambió mientras lo revisabas.'};
      J.push({x,b,m,s,txt,z:FJ.junta(b,m,s,x.t)});}
    const ch=J.flatMap(j=>j.z.ch.map(c=>({...c,k:j.x.k,o:j.x.o,s_:j.s})));if(ch.some(c=>c.duro))return {...perdido(),porque:'Cambió lo mismo que estabas cambiando.'};
    const pref=ch.length&&!CARGANDO?await decide(ch):'suya';
    for(const j of J){asigna(j.x.o,ch.length&&pref==='mia'?FJ.junta(j.b,j.m,j.s,j.x.t,'mia').doc:j.z.doc);ponSN(j.x.o,j.x.k,f.revs[j.x.k],j.txt);const y=viva(j.x.k);if(y&&y!==j.x.o)Object.assign(asigna(y,j.x.o),{[SN]:j.x.o[SN]});}
    USOC.clear();junto=true;}
  return {ok:false,error:'Hay muchos cambios a la vez. Intenta de nuevo'};}
// un cambio con palabras: dónde, qué dato, y sus valores
const CAMPOS={cantidad:'Cantidad',nombre:'Nombre',desc:'Descripción',precio:'Precio',udm:'Unidad',cat:'Categoría',sub:'Subcategoría',estatus:'Estatus',lineas:'Matriz',partida:'Partida',vigente:'En uso',io:'Indirectos de oficina',ic:'Indirectos de campo',fin:'Financiamiento',util:'Utilidad',adic:'Cargos adicionales',iva:'IVA',salario:'Salario',monto:'Monto',ganador:'Proveedor adjudicado',nota:'Nota',color:'Color',cliente:'Cliente',ubicacion:'Ubicación',rfc:'RFC',direccion:'Dirección',proveedores:'Cotizaciones',overrides:'Matriz ajustada',subIns:'Precios contratados',congelado:'Precios congelados',conceptos:'Conceptos',alcance:'Alcance',limite:'Fecha límite',descuento:'Ajuste de cierre',receta:'Receta',fsr:'Salario real',admin:'Admin',activo:'Activo'};
function cambioTx(c){const [r0,id]=c.ruta,ult=c.ruta[c.ruta.length-1],o=c.o||{};let don='';
  const de=o0=>{if(r0==='arbol'){const f=id&&findNode((o0||{}).arbol||[],id);return f&&f.n;}const L=(o0||{})[r0];return Array.isArray(L)?L.find(y=>(y.id??y.token??y.clave)===id):null;},n=de(o)||de(c.s_)||(typeof c.b==='object'?c.b:null);
  don=n?n.nombre||(n.desc?n.clave+' · '+n.desc:n.clave)||'':id&&!CAMPOS[id]&&r0!=='pie'?id:o.nombre||o.version||'';if(n&&n.tipo==='concepto'){const x=S.bases.map(b=>E.con(b,n.clave)).find(Boolean);don=n.clave+(x?' · '+x.desc:'');}
  const ent=c.ruta.length===2&&(r0==='arbol'||Array.isArray(o[r0])),dato=ent?'Renglón':CAMPOS[ult]||CAMPOS[r0]||'Otros datos',val=v=>v==null?(ent?'Borrado':'Vacío'):typeof v==='boolean'?(v?'Sí':'No'):typeof v==='object'?(ent?'Se queda':'Cambiado'):/^(precio|monto|salario)$/.test(ult)&&+v===+v?M(+v):r0==='pie'?v+'%':ult==='partida'?(v===''?'Sin partida':findNode(o.arbol||[],v)?.n.nombre||'Otra partida'):typeof v==='number'?qn(v):String(v).slice(0,300);
  return {don,dato,val};}
// los dos cambiaron el mismo dato: la persona ve ambos y elige. Salir sin elegir deja lo que ya estaba guardado
const decide=ch=>new Promise(ok=>{let el='suya';const vis=ch.slice(0,30);
  const d=dialog(`<h2 class="paco-dialog-title">Dos personas cambiaron lo mismo</h2><p class="note">Alguien guardó antes que tú. Lo demás que cambiaste sí entra. Si sales sin elegir, queda lo que ya estaba guardado.</p><div class="card"><table class="chqt"><thead><tr><th>Dato</th><th>Ya guardado</th><th>Lo tuyo</th></tr></thead><tbody>${vis.map(c=>{const t=cambioTx(c);return `<tr><td>${esc(t.don)}<small class="sec">${esc(t.dato)}</small></td><td>${esc(t.val(c.s))}</td><td><b>${esc(t.val(c.m))}</b></td></tr>`;}).join('')}</tbody></table></div>${ch.length>vis.length?`<p class="note">Y ${ch.length-vis.length} más.</p>`:''}`,()=>{el='mia';},'Guardar lo mío');
  d.querySelector('[data-dcancel]').textContent='Dejar lo guardado';d.addEventListener('close',()=>ok(el));});
// lo capturado no se pudo guardar: se dice cuál era para volver a hacerlo
function noEntro(r){const L=r.perdido.filter(c=>!/^(presId|prev|orig|contrato|adjudicado|creadosDe|subIns|overrides|costoPq|congelado)$/.test(c.ruta[c.ruta.length-1])&&!['subIns','overrides','costoPq','congelado'].includes(c.ruta[0])).slice(0,20);
  dialog(`<h2 class="paco-dialog-title">Tu cambio no se guardó</h2><p class="note">Alguien guardó antes que tú. ${esc(r.porque||'')} Ya ves los datos de hoy: revísalos y repite tu cambio.</p>${L.length?`<div class="card"><table class="chqt"><thead><tr><th>Lo que ibas a guardar</th><th>Antes</th><th>Lo tuyo</th></tr></thead><tbody>${L.map(c=>{const t=cambioTx(c);return `<tr><td>${esc(t.don)}<small class="sec">${esc(t.dato)}</small></td><td>${esc(t.val(c.b))}</td><td><b>${esc(t.val(c.m))}</b></td></tr>`;}).join('')}</tbody></table></div>`:''}`,null,'');}
// comentarios y conceptos viajan solos: si aquí no faltaba nada se repite el cambio; si faltaba algo se trae del servidor
async function trasCambio(r,aplica){avisaTab();const R=Object.entries((r&&r.revs)||{});if(R.length&&R.some(([k,[a]])=>{const o=viva(k);return o&&(!o[SN]||o[SN].rev!==a);})){await adopta(R.map(x=>x[0]));return;}
  aplica();for(const [k,[,z]] of R){const o=viva(k);if(o)ponSN(o,k,z,JSON.stringify(o));}}
// trae documentos del servidor y los pone en pantalla sin perder lo que aquí falte por guardar. Regresa false si algo choca
async function adopta(ks,f){f=f||await pideDocs(ks);if(!f||!f.docs)return false;let bien=true;if('_p' in f.docs)PV=f.docs._p;
  for(const k of ks){const s=f.docs[k],o=viva(k),L=LISTA(k),[t,...r]=k.split(':'),id=r.join(':');
    if(!s){if(o&&L){const i=L.indexOf(o);if(i>=0)L.splice(i,1);}else if(t==='cot')delete COTS[id];else if(t==='arch')delete ARCH[id];else if(t==='acceso')ACC=ACC.filter(a=>a.id!==id);continue;}
    const txt=JSON.stringify(s);norma(k,s);
    if(!o||!o[SN]){ponSN(s,k,f.revs[k],txt);if(o){Object.assign(asigna(o,s),{[SN]:s[SN]});}else if(L)L.push(s);else if(t==='cot')COTS[id]=s;else if(t==='arch')ARCH[id]=s;else if(t==='acceso')ACC.push(s);else if(t==='config')CFG={...CFG0(),...s};else if(t==='mo')MO=s;else if(t==='prov')PROV=s;continue;}
    const z=FJ.junta(norma(k,JSON.parse(o[SN].txt)),JSON.parse(JSON.stringify(o)),s,t);if(z.ch.length){bien=false;continue;}asigna(o,z.doc);ponSN(o,k,f.revs[k],txt);}
  if(ks.some(k=>k.startsWith('config:')))aplicarCfg();if(ks.some(k=>k.startsWith('usuarios:')))QUIEN=yo().nombre;if(ks.some(k=>k.startsWith('base:')))S.bases.sort((a,b)=>(a.orden||0)-(b.orden||0));USOC.clear();return bien;}
// ¿hay algo a medio capturar? Entonces la pantalla no se toca; al guardar se junta con lo nuevo
const editado=x=>x.tagName==='SELECT'?false:x.type==='checkbox'||x.type==='radio'?x.checked!==x.defaultChecked:x.type!=='search'&&x.type!=='file'&&x.type!=='hidden'&&x.value!==x.defaultValue;
function ocupado(){if(document.querySelector('dialog[open],.xged,#fc,#qq,details.xmenu[open],.ta-l:not([hidden]),.cmresp')||CFG_DRAFT||MO_DRAFT||PIED||PADD||REN||APRETADO||COD&&COD.dr||CARD&&(CARD.dr||CARD.conf||CARD.el.inert||Object.keys(CARD.pp).length))return true;
  const a=document.activeElement;if(a&&a.matches('#view select,.chj select'))return true;return [...document.querySelectorAll('#view input,#view textarea,.chj input,.chj textarea,.hojah textarea')].some(x=>!x.disabled&&x.checkVisibility()&&editado(x));}
let APRETADO=false,PEND=0,REFT=0;addEventListener('pointerdown',()=>{APRETADO=true;},true);for(const e of ['pointerup','pointercancel','dragend'])addEventListener(e,()=>{APRETADO=false;},true);
// pone al día esta pestaña cuando otra (o alguien más) guardó
async function refresca(){if(!trick||!S.bases.length||route().v==='cot')return;const hizo=await enCola(async()=>{let q;try{q=await pideDocs(['revs']);}catch(e){return 0;}if(!q||!q.revs)return 0;
    if(q.docs&&q.docs._p&&'entra' in q.docs._p){if(ocupado()){PEND=1;return 0;}PEND=0;return 2;}// dieron de baja a este usuario
    const ks=Object.keys(q.revs).filter(k=>TIPOSDOC.test(k)).filter(k=>{const o=viva(k);return !o||!o[SN]||o[SN].rev!==q.revs[k];}),mias=[...S.bases,...S.proyectos,...S.obras,...Object.values(COTS),...Object.values(ARCH),...ACC].map(o=>o[SN]&&o[SN].k).filter(k=>k&&!(k in q.revs));
    const T=[...ks,...mias];if(!T.length){PEND=0;return 0;}if(ocupado()){if(!PEND)toast('Hay cambios nuevos de otra pestaña o persona. Se ven al terminar lo que capturas');PEND=1;return 0;}
    let f;try{f=ks.length?await pideDocs(ks):{docs:{},revs:q.revs};}catch(e){return 0;}if(ocupado()){PEND=1;return 0;}PEND=0;if(!!f.docs._p!==!!PV)return 2;await adopta(T,f);return 1;});
  if(hizo===2)await load();if(hizo)keepScroll(render);}
const luego=(ms=150)=>{clearTimeout(REFT);REFT=setTimeout(refresca,ms);};
function vigila(){if(BC)BC.onmessage=()=>luego();addEventListener('focus',()=>luego());document.addEventListener('visibilitychange',()=>{if(!document.hidden)luego();});
  setInterval(()=>{if(PEND&&!document.hidden&&!ocupado())refresca();},1500);setInterval(()=>{if(!document.hidden)refresca();},30000);}
// guardados que se quedaron en este equipo: salen con su revisión, así que tampoco pisan lo que otro guardó después
async function pendientes(){const L=await PQ.all();if(!L.length)return;let ok=0;const orden=k=>k.startsWith('base:')?0:k.startsWith('obra:')?1:2;L.sort((a,b)=>orden(a[0])-orden(b[0]));
  for(const [k,x] of L){let o;try{o=JSON.parse(x.v);}catch(e){await PQ.del(k);continue;}const y=viva(k);
    // de una versión anterior: no se sabe sobre qué se hizo
    if(x.rev==null&&y&&!FJ.eq(y,o)&&!confirm(`Quedó un guardado pendiente del ${fmtF(new Date(x.t).toISOString().slice(0,10))} en ${o.nombre||o.version||k}. ¿Guardarlo encima de lo que hay hoy?`)){await PQ.del(k);continue;}
    if(x.rev!=null&&x.rev!=='0')ponSN(o,k,x.rev,x.base||x.v);else if(y)conSN(o,y);toast('Guardando en el servidor lo que quedó pendiente…');if(await save(k.split(':')[0],o)){await PQ.del(k);ok++;}}
  if(ok){await load();render();toast(ok+(ok===1?' documento pendiente guardado':' documentos pendientes guardados'));}}
async function drop(kind,id){const k=kind+':'+id,o=viva(k);return enCola(async()=>{try{const r=await trick.sendEvent('save_state',{key:k,value:'',...(o&&o[SN]?{rev:o[SN].rev}:{})});if(r&&r.ok!==false){avisaTab();return true;}}catch(e){}return false;});}
let ACC=[];// solicitudes de acceso
let ARCH={};// archivos que se mandan al proveedor para cotizar (docs 'arch:<id>')
// si la consulta falla no se pinta ni se siembra nada: sembrar aquí pisaría los datos guardados
function sinCarga(){$('#view').innerHTML='<p>No se pudieron cargar tus datos. No se cambió nada.</p><button class="paco-button primary" onclick="location.reload()">Reintentar</button>';}
let CARGANDO=0;// al abrir se siembran o acomodan datos viejos: si otra pestaña ya lo hizo, vale lo suyo
async function load(){CARGANDO++;try{await carga();}finally{CARGANDO--;}}
async function carga(){let docs={},revs={};try{let r=await trick.query('get_state',miVista());const en=r&&r.docs&&r.docs._p&&r.docs._p.entra;if(en){ENTRA=en;r=await trick.query('get_state',miVista());}if(!r||r.ok===false||!r.docs)throw new Error((r&&r.error)||'sin respuesta');docs=r.docs;revs=r.revs||{};}catch(e){console.error(e);sinCarga();throw e;}for(const k in revs)if(docs[k]&&typeof docs[k]==='object')ponSN(docs[k],k,revs[k],JSON.stringify(docs[k]));USOC.clear();PV=docs._p||null;ACC=[];ARCH={};
  const bases=[],proys=[],obras=[],cots={};for(const[k,v]of Object.entries(docs)){if(!v||typeof v!=='object')continue;if(k.startsWith('base:'))bases.push(v);if(k.startsWith('proy:'))proys.push(v);if(k.startsWith('obra:'))obras.push(v);if(k.startsWith('cot:'))cots[v.token]=v;if(k.startsWith('arch:'))ARCH[v.id]=v;if(k.startsWith('acceso:'))ACC.push(v);}COTS=cots;
  CFG={...CFG0(),...(docs['config:org']||{})};aplicarCfg();
  PROV={id:'org',...(docs['prov:org']||{})};PROV.lista=PROV.lista||[];if(PV)MO=docs['mo:org']||null;else await moLoad(docs);
  USR=docs['usuarios:org']&&docs['usuarios:org'].lista?docs['usuarios:org']:null;
  const sep=()=>{S.bases.forEach(b=>(b.insumos||[]).forEach(sepOrigen));S.proyectos.forEach(p=>((p.congelado||{}).insumos||[]).forEach(sepOrigen));};
  if(PV){S={bases:bases.sort((a,b)=>(a.orden||0)-(b.orden||0)),proyectos:proys,obras};sep();}
  else if(!bases.length){const s=window.buildSeed(E);S=s;s.bases.forEach(b=>b.insumos.forEach(sepOrigen));for(const b of s.bases)await save('base',b);for(const o of s.obras)await save('obra',o);for(const p of s.proyectos){if(soloLectura(p)&&!p.congelado)congelar(p,p.fecha);await save('proy',p);}}
  else{S={bases:bases.sort((a,b)=>(a.orden||0)-(b.orden||0)),proyectos:proys,obras};sep();await migrar();}
  if(!USR&&PV)USR={id:'org',lista:[]};
  if(!USR){USR={id:'org',lista:USEED.map(u=>({...u,activo:true,alta:'2026-12-15'}))};const o=S.obras.find(x=>x.clave==='CE-01')||S.obras[0];
    if(o&&!o.equipo){o.equipo={...ESEED};await save('obra',o,1);}await save('usuarios',USR,1);}
  QUIEN=yo().nombre;if(!PV&&yo().id!==localStorage.getItem(YOK))ENTRA=yo().id;}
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
const efBase=(b,p)=>{const x=efBase0(b,p);const o=p&&obra(p.obraId);const m=p&&p.moPu;const q=E.moPara(MO,p);return MO?E.conMO(x,q,fsrDe(o,q)):m?{...x,insumos:x.insumos.map(i=>i.clave in m?{...i,precio:m[i.clave]}:i)}:x;};// moPu: al cliente le llega el precio de la cuadrilla, no los salarios
const efBase0=(b,p)=>E.efectiva(b,p);
const baseDe=p=>{const b=S.bases.find(x=>x.id===p.baseId)||S.bases[0];return congelado(p)?{...b,insumos:b.id===p.baseId?E.clasif(b,p.congelado.insumos):p.congelado.insumos,conceptos:p.congelado.conceptos}:efBase(b,p);};
function congelar(p,fecha){const b=S.bases.find(x=>x.id===p.baseId)||S.bases[0];p.congelado={fecha:fecha||hoy(),...snapBase(efBase(b,p),p)};p.congelado.total=E.calcular(baseDe(p),p).total;}
// v0.25.4 · el presupuesto como quedaría en borrador: con las tasas y salarios de hoy, no los que conservó al enviarse
const alDia=p=>MO&&E.guardaDe(MO,p)?{...p,tasas:E.anioMO(MO)}:p,cambiaMO=p=>p.baseId&&E.guardaDe(MO,p)&&Math.abs(E.calcular(efBase(base(p.baseId),alDia(p)),{...p,arbol:structuredClone(p.arbol)}).total-calcP(base(p.baseId),p).total)>=0.005;
const calcP=(b,p)=>E.calcular(congelado(p)?baseDe(p):efBase(b,p),p);
const base=id=>S.bases.find(b=>b.id===id)||S.bases[0];
const proy=id=>S.proyectos.find(p=>p.id===id);
function audit(b,clave,que,antes,despues,x){(b.historial[clave]=b.historial[clave]||[]).unshift({fecha:hoy(),ts:ahora(),quien:QUIEN,que,antes:String(antes??'—'),despues:String(despues??'—'),...(x||{})});}
// v0.18 · Dinero: un solo total, paquetes con original, cotizado y contratado, cotización incompleta, pie de precio con Aplicar
// v0.17.13 · Todos los formularios abren en hoja horizontal
// v0.17.12 · Control de paquetes rediseñado
// v0.17.11 · Exportar paquete a Excel (comparativo o catálogo sin precios)
// v0.17.10 · Paquete adjudicado: Mandar al presupuesto (partida + impacto) y Ver en el presupuesto
// v0.17.9 · Paquetes: descuento del proveedor y nivelación de cotizaciones
// v0.17.8 · Los diálogos no se cierran si falla la validación (motivo adentro); clave repetida bloquea Guardar
// v0.17.7 · + Nuevo concepto de un paquete usa la misma hoja (matriz en línea) con cantidad, partida e impacto
// v0.17.6 · Clave primero en los formularios de alta (Crear insumo en la matriz, Nuevo insumo, Insumo jornal)
// v0.17.5 · Guardar primario visible; 'Abrir en Matrices' en el concepto; 'Matriz' visible en cada renglón de Partidas
// v0.17.4 · Nuevo concepto en una sola hoja con matriz tipo APU en línea; mismo editor al editar un concepto
// v0.17.3 · + Concepto en línea (buscar o capturar nuevo con precio directo)
// v0.17.2 · Historial de precios por insumo (lee el historial de auditoría; los cambios viejos también salen)
const esPrecioH=x=>/^Precio( \(|$)/.test(x.que||'');
// ---------- v0.18.2 · proveedor y origen ----------
// Proveedor = quien vende (`p.nombre`, puede ir vacío). Origen = de dónde salió el dato (`p.origen`: un APU, Opus, captura a mano).
// Los datos viejos guardaban el origen como si fuera proveedor: se separan al cargar, sin borrar nada.
const ORIG_RE=/^(APU( .*)?|Opus|Captura|Catálogo de mano de obra|Lista de precios .*|Sin proveedor)$/,CAPT='Captura a mano',MOORI='Catálogo de mano de obra';
const origTx=n=>n==='Captura'?CAPT:n==='Sin proveedor'?'':n;
function sepOrigen(i){for(const p of i.proveedores||[]){if(p.origen!==undefined||!p.nombre)continue;
  if(ORIG_RE.test(p.nombre)){p.origen=origTx(p.nombre);p.nombre='';}else if(i.cat==='Subcontratos'&&i.sub&&p.nombre===i.sub){p.origen='Paquete '+p.nombre;p.nombre='';}}}
const pAct=i=>(i.proveedores||[]).find(p=>p.actual),nuevoP=(prov,p)=>({nombre:prov,...(prov?{}:{origen:CAPT}),precio:p,fecha:hoy(),actual:true});
const provTx=p=>p&&p.nombre?esc(p.nombre):'<span class="muted">Sin proveedor</span>',origHTML=p=>p&&p.origen?`<small class="orig">Origen: ${esc(p.origen)}</small>`:'';
// catálogo de proveedores de la organización (doc prov:org) + los que ya salen en precios, cotizaciones y paquetes
let PROV={id:'org',lista:[]};
const normT=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
function provNombres(){const m=new Map(),add=n=>{n=String(n||'').trim();const k=normT(n);if(k&&!m.has(k))m.set(k,n);};PROV.lista.forEach(x=>add(x.nombre));S.bases.forEach(b=>b.insumos.forEach(i=>(i.proveedores||[]).forEach(p=>add(p.nombre))));S.obras.forEach(o=>(o.paquetes||[]).forEach(q=>(q.invit||[]).forEach(v=>add(v.nombre))));return m;}
const provCat=()=>[...provNombres().values()].sort((x,y)=>x.localeCompare(y,'es'));
const canonProv=s=>{s=String(s||'').replace(/\s+/g,' ').trim();return s?provNombres().get(normT(s))||s:'';};
const provList=()=>`<datalist id="provs">${provCat().map(n=>`<option value="${esc(n)}">`).join('')}</datalist>`;
const provFld=(v,lab='Proveedor (opcional)',name='prov')=>`<div class="fld"><label>${lab}</label><input class="paco-field" name="${name}" list="provs" autocomplete="off" value="${esc(v||'')}" placeholder="Elige o escribe uno">${provList()}</div>`;
// único camino que cambia el precio de un insumo. prov vacío = sin proveedor. ref = cotización elegida; hoyF = revalida la fecha aunque el precio sea igual
function ponPrecio(b,i,p,prov,{nota,que='Precio',ref,hoyF}={}){const pa=pAct(i),a0=i.precio,ap=pa?.nombre||'',or=prov?{}:{origen:ref?.origen||CAPT};
  if(prov!==ap)audit(b,i.clave,'Proveedor actual',ap||'—',prov||'—');
  if(p!==a0)audit(b,i.clave,que,M(a0),M(p),{prov,...or,...(pa?.origen?{origAnt:pa.origen}:{}),...(nota?{nota}:{})});else if(nota)audit(b,i.clave,'Comentario de precio',M(a0),M(p),{prov,nota});
  const ex=ref||(prov?i.proveedores.find(x=>x.nombre===prov):pa&&!pa.nombre?pa:null);
  i.precio=p;i.fecha=hoy();i.est=false;i.proveedores.forEach(x=>x.actual=false);
  if(ex&&ref&&ref.flete>0&&p===puesto(ref)){ex.actual=true;i.fecha=ex.fecha;return;}// el precio ya trae el flete de esa cotización
  if(ex&&ex.flete>0&&p!==a0)ex.flete=0;
  if(ex){if(ex.precio!==p){ex.precio=p;ex.fecha=hoy();if(!ex.nombre)ex.origen=CAPT;}else if(hoyF)ex.fecha=hoy();ex.actual=true;i.fecha=ex.fecha;}else i.proveedores.push(nuevoP(prov,p));}
const numP=v=>typeof v==='number'?v:+String(v??'').replace(/[$,\s]/g,'')||0;
// el precio con el que entró el insumo: sale de su alta y del cambio más viejo. Si falta la fecha o el autor, se dice; no se inventan
function precIni(b,i){if(i.udm==='(%)tr'||(i.receta&&i.receta.length))return null;const H=b.historial[i.clave]||[],h=H.filter(esPrecioH),u=h[h.length-1],pa=pAct(i),c=i.creado||{},nt=String(c.nota||'');const v=u?numP(u.antes):+i.precio;if(!(v>0))return null;
  const fecha=(u?c.fecha:i.fecha||c.fecha)||'',imp=nt.match(/^Importado del? (.+?)( · .*)?$/),up=H.filter(x=>x.que==='Proveedor actual').pop(),p0=up?(up.antes==='—'?'':up.antes):pa?.nombre||'';
  return {ini:1,fecha,quien:c.fecha===fecha&&c.quien||'',prov:ORIG_RE.test(p0)?'':p0,orig:[imp?imp[1]:/^Capturado a mano/.test(nt)?CAPT:nt||(u?u.origAnt:pa?.origen)||''].filter(Boolean),despues:M(v),nota:''};}
const nPrecios=(b,clave)=>{const i=E.ins(b,clave);return i?precHist([[b,i]]).length:0;};
function precHist(es){const out=[],vis=new Set(),ini=new Map();
  for(const[b,j]of es){const h=b.historial[j.clave]||[];
    h.forEach((x,k)=>{if(!esPrecioH(x))return;let prov=x.prov;if(prov==null){const y=h[k-1];if(y&&y.que==='Proveedor actual'&&y.fecha===x.fecha&&y.quien===x.quien)prov=y.despues;}
      const esO=ORIG_RE.test(prov||''),fm=v=>/^-?[0-9.]+$/.test(v)?M(+v):v;const r={fecha:x.fecha,quien:x.quien,prov:esO||prov==='—'?'':prov||'',orig:[x.origen||(esO?origTx(prov):/CSV/.test(x.que)?'CSV':'')].filter(Boolean),antes:fm(x.antes),despues:fm(x.despues),nota:x.nota||''};
      const key=[r.fecha,r.quien,r.antes,r.despues,r.nota,x.ts||''].join('|');if(es.length>1&&vis.has(key))return;vis.add(key);out.push(r);});
    // el mismo insumo con el mismo precio inicial en varias bases cuenta una vez, con la fecha más vieja y todos sus orígenes
    const n=precIni(b,j);if(n){const a=ini.get(n.despues);if(!a)ini.set(n.despues,n);else{const [x,y]=n.fecha&&(!a.fecha||n.fecha<a.fecha)?[n,a]:[a,n];x.orig=[...new Set([...x.orig,...y.orig])];x.prov=x.prov||y.prov;ini.set(n.despues,x);}}}
  return [...out,...ini.values()].sort((a,c)=>(c.fecha||'').localeCompare(a.fecha||''));}
function precHistHTML(es){const h=precHist(es),no='<span class="muted">—</span>';
  return `<h2 style="font-size:16px" id="hprec">Historial de precios (${h.length})</h2><div class="card"><table class="hpt"><tr><th>Fecha</th><th>Usuario</th><th>Proveedor</th><th>Origen</th><th>Precio</th><th>Comentario</th></tr>${h.map(x=>`<tr><td>${x.fecha?fmtF(x.fecha):'<span class="muted">Sin fecha</span>'}</td><td>${x.quien?esc(x.quien):no}</td><td>${x.prov?esc(x.prov):no}</td><td>${x.orig.map(esc).join(', ')||no}</td><td>${x.ini?`<b>${esc(x.despues)}</b> <span class="muted">Precio inicial</span>`:`${esc(x.antes)} → <b>${esc(x.despues)}</b>`}</td><td>${x.nota?esc(x.nota):no}</td></tr>`).join('')||'<tr><td colspan=6 class="muted">Sin precios registrados.</td></tr>'}</table></div>`;}
// precio de hoy como referencia, junto al campo vacío
const pactHTML=(v,i)=>`<b>${v==null?'Varios':M(v)}</b>${i?`<small>${[fmtF(i.fecha),pAct(i)?.origen?'Origen: '+esc(pAct(i).origen):''].filter(Boolean).join(' · ')}</small>`:''}`;
const pactFld=(v,i)=>`<div class="fld fact"><label>Precio actual / ${esc(i.udm)}</label><output class="pact">${pactHTML(v,i)}</output></div>`;
const COMENT_FLD=`<div class="fld"><label>Comentario (opcional)</label><textarea class="paco-field" name="nota" rows="2" maxlength="500" placeholder="Motivo del cambio: cotización nueva, alza del proveedor, flete…"></textarea></div>`;

// ---------- navegación ----------
const route=()=>history.state?.r||{v:'proyectos'};
function go(r,replace){if(!replace)history.replaceState({...history.state,r:{...route(),y:scrollY}},'');history[replace?'replaceState':'pushState']({r},'');render();scrollTo(0,0);}
window.addEventListener('popstate',()=>{render();scrollTo(0,route().y||0);});
document.addEventListener('click',e=>{const a=e.target.closest('[data-go]');if(a){e.preventDefault();go(JSON.parse(a.dataset.go));}});
const G=r=>esc(JSON.stringify(r)),GO=G;

const ORG='Constructora Ejemplo',SEEDNAME='de ejemplo';
const SUB=[['Proyectos','proyectos','proy'],['Insumos','insumosorg','ins'],['Conceptos','conceptosorg','con'],['Categorías','categorias','cat']];
const CATV=['bases','insumos','insumo','matriz','conceptos','nuevoConcepto','proveedores','categorias','mo','trabajos'];
// v0.18 · iconos de línea (sin red) y menú corto
const SVG=(d,w=16)=>`<svg class="svi" viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICO={busca:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.8-3.8"/>',abajo:'<path d="M6 9l6 6 6-6"/>',der:'<path d="M9 6l6 6-6 6"/>',baja:'<path d="M12 4v11M7 11l5 5 5-5M4 20h16"/>',mas:'<path d="M12 5v14M5 12h14"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',globo:'<path d="M4 5h16v11H11l-4 4v-4H4z"/>',menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',proy:'<path d="M4 20V8l8-4 8 4v12M9 20v-6h6v6"/>',ins:'<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9"/>',con:'<path d="M5 3h10l4 4v14H5zM8 10h8M8 14h8M8 18h5"/>',cat:'<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>',org:'<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M5.6 18.4l2.2-2.2M16.2 7.8l2.2-2.2"/>',pega:'<path d="M9 4h6v3H9zM9 5H6v15h12V5h-3"/>'};
let UMENU=false;
// Insumos y Categorías son de la organización: no salen para un cliente ni para quien no tiene rol
const SUBV=()=>esStaff()?SUB:SUB.filter(x=>x[1]==='proyectos');
function nav(){const r=route(),bId=r.baseId||S.bases[0]?.id,me=yo(),enOrg=r.v==='usuarios'||r.v==='config';
  const on={proyectos:['proyectos','obra','proy'],insumosorg:['insumosorg','insumo','insumos','mo','proveedores','trabajos'],conceptosorg:['conceptosorg','concepto','nuevoConcepto'],categorias:['categorias']};
  const it=(l,ic,rr,o,cls='')=>`<button class="navi ${cls} ${o?'on':''}" data-go='${G(rr)}' ${o?'aria-current="page"':''}>${ic?SVG(ICO[ic],18):''}<span>${l}</span></button>`;
  const org=CFG.nombre||ORG,rol=esAdmin()?'Admin · '+org:rolTxt();
  $('nav.side').innerHTML=`<div class="marca"><button class="wm" data-go='${G({v:'proyectos'})}' aria-label="fima, ir a Proyectos">fima<i>.</i></button><button class="sbt" data-sbt title="Plegar o abrir el menú ( [ )" aria-label="Plegar o abrir el menú">${SVG(ICO.menu,18)}</button></div>
<div class="navp">${SUBV().map(([l,v,ic])=>it(l,ic,v==='proyectos'?{v}:{v,baseId:bId},on[v].includes(r.v))).join('')}</div><span class="navg"></span>
${!esStaff()?'':`<details class="norg" ${enOrg?'open':''}><summary class="navi">${SVG(ICO.org,18)}<span>Organización</span></summary><div>${it('Usuarios','',{v:'usuarios'},r.v==='usuarios','sub')}${it('Configuración','',{v:'config'},r.v==='config','sub')}</div></details>`}
<details class="nusr" ${UMENU?'open':''}><summary><span class="uini" aria-hidden="true">${esc((me.nombre||'?').split(/\s+/).map(x=>x[0]).slice(0,2).join(''))}</span><span class="utx"><b>${esc(me.nombre)}</b><small>${esc(rol)}</small></span></summary><div class="vercomo"><label for="vcomo">Ver como</label><select class="paco-field" id="vcomo" aria-label="Ver como">${USR.lista.filter(u=>u.activo!==false).map(u=>`<option value="${esc(u.id)}" ${u.id===me.id?'selected':''}>${esc(u.nombre)}${u.admin?' · Admin':''}</option>`).join('')}</select>${esAdmin()?`<button class="lnk" id="reset">Restaurar datos ${typeof SEEDNAME!=='undefined'?SEEDNAME:'semilla'}</button>`:''}</div></details>`;
  $('nav.side .nusr').ontoggle=e=>{UMENU=e.target.open;};
  const no_=$('nav.side .norg summary');if(no_)no_.onclick=e=>{if(document.querySelector('.shell').classList.contains('sbc')){e.preventDefault();go({v:'config'});}};
  $('nav.side .nusr summary').onclick=e=>{if(document.querySelector('.shell').classList.contains('sbc')){e.preventDefault();UMENU=true;sbSet(false,true);$('nav.side .nusr').open=true;}};
  $('#vcomo').onchange=async e=>{setYo(e.target.value);cerrarHilo();cerrarCard();msel.clear();sel=null;await load();render();toast('Viendo como '+yo().nombre);};
  const rs=$('#reset');if(rs)rs.onclick=async()=>{if(!confirm('¿Borrar todos los cambios y volver a los datos de ejemplo?'))return;await trick.sendEvent('reset_seed',{});sel=null;await load();render();toast('Datos de ejemplo restaurados');};
  const opts=[...SUBV().map(([l,v])=>[l,v==='proyectos'?{v}:{v,baseId:bId},on[v]]),...(esStaff()?[['Usuarios',{v:'usuarios'},['usuarios']],['Configuración',{v:'config'},['config']]]:[])];
  // CEL-01 · en celular el menú va abajo, a la mano; con una sola sección no hace falta
  $('.mobnav').innerHTML=opts.length<2?'':opts.map(([l,rr,vs])=>`<button type="button" class="${vs.includes(r.v)?'on':''}" ${vs.includes(r.v)?'aria-current="page"':''} data-go='${G(rr)}'>${l}</button>`).join('');document.body.classList.toggle('sinmn',opts.length<2);}
// v0.18 · encabezado común: organización arriba del título; Mano de obra y Proveedores son pestañas de Insumos
function cabecera(r,m){const cr=m.querySelector(':scope > .crumb');if(cr)cr.childNodes.forEach(x=>{if(x.nodeType===3)x.data=x.data.replace(/ › /g,' / ');});
  const h=m.querySelector(':scope > h1,:scope > .fc-cat h1');if(!h)return;
  if(!cr)m.insertAdjacentHTML('afterbegin',`<div class="crumb">${esc(CFG.nombre||ORG)}</div>`);
  if(!['insumosorg','mo','proveedores'].includes(r.v))return;const b0=r.baseId||S.bases[0]?.id;
  h.textContent='Insumos';m.querySelector(':scope > .crumb').textContent=CFG.nombre||ORG;
  h.insertAdjacentHTML('afterend',`<div class="tabs" role="navigation" aria-label="Insumos">${[['insumosorg','Insumos',{v:'insumosorg',baseId:b0}],['mo','Mano de obra',{v:'mo'}],['proveedores','Proveedores',{v:'proveedores',baseId:TODAS}]].map(([v,l,rr])=>`<button class="${v===r.v?'on':''}" data-go='${G(rr)}'>${l}</button>`).join('')}</div>`);}
const TODAS='*',isAll=r=>r.baseId===TODAS,bs=r=>isAll(r)?S.bases:[base(r.baseId)];
// pantallas que cada quien puede abrir, aunque llegue por link o con Atrás
const puedeVer=r=>esStaff()||['proyectos','obra','proy'].includes(r.v);
// v0.20 · una sola lista de insumos y una de conceptos: los links viejos llegan a la buena
function rutaUnica(r){if(r.v==='insumos'||r.v==='bases')return {v:'insumosorg',f:r.f,cat:r.cat,sub:r.sub,q:r.q};if(r.v==='trabajos')return {v:'insumosorg',f:'TRA',q:r.q};
  if((r.v==='conceptos'||r.v==='matrices')&&!isAll(r)){const L=S.proyectos.filter(p=>p.baseId===base(r.baseId)?.id&&veObra(obra(p.obraId)||{})&&!esCli(p)),p=L.find(p=>p.vigente)||L.find(p=>!soloLectura(p))||L[0];if(p&&r.baseId)return {v:'proy',proyId:p.id,tab:'conceptos',q:r.q,open:r.open};}
  // v0.25.2 · un link viejo sin presupuesto llega al catálogo de la empresa
  if(r.v==='conceptos'||r.v==='matrices')return r.open?{v:'concepto',clave:r.open}:{v:'conceptosorg',q:r.q};if(r.v==='nuevoConcepto'&&r.org&&!puedeBase())return {v:'conceptosorg'};return null;}
function render(){let r=route();document.body.classList.toggle('pub',r.v==='cot');if(r.v==='cot'){cotPage(r,$('#view'));return;}if(!puedeVer(r)){history.replaceState({r:{v:'proyectos'}},'');r=route();}
  if(!esAdmin()&&!S.obras.some(veObra)){nav();sinRol($('#view'));return;}{const z=rutaUnica(r);if(z){history.replaceState({r:z},'');r=z;}}nav();if(r.v!=='proy'||(r.tab||'presupuesto')!=='presupuesto')PADD=REN=null;sueltaCambios(r);const m=$('#view');
  const V={categorias,insumosorg:insumosOrg,conceptosorg:conceptosOrg,concepto:conceptoOrg,usuarios,config:configView,insumo,matrices:conceptos,matriz,conceptos,nuevoConcepto,proveedores,proyectos,obra:obraView,proy:proyecto,fima,mo:moView};
  (V[r.v]||proyecto)(r,m);cabecera(r,m);lock();}
function sinRol(m){const ad=UL().filter(u=>u.admin&&u.activo!==false).map(u=>u.nombre),me=yo(),ped=ACC.find(a=>a.id===me.id);lockOn=false;document.body.classList.remove('ro-user');
  m.innerHTML=`<div class="crumb">${esc(CFG.nombre||ORG)}</div><h1>Proyectos</h1><div class="card pqvac"><b>Todavía no tienes un proyecto asignado</b><p class="muted">${ad.length?esc(ad.join(' o '))+(ad.length>1?' te lo asignan':' te lo asigna')+' con un rol.':'Un Admin te lo asigna con un rol.'}</p>${ped?`<p id="pedok">Pediste acceso el ${fmtF(ped.fecha)}.</p>`:'<button class="paco-button primary" id="pedir">Pedir acceso</button>'}</div>`;
  const b=$('#pedir');if(b)b.onclick=async()=>{const d={id:me.id,nombre:me.nombre,fecha:hoy()};if(await save('acceso',d)){ACC=[d];render();toast('Solicitud enviada');}};}
function rolTxt(){const r=route();if(esAdmin())return 'Admin (organización)';if(r.v==='proy'){const p=proy(r.proyId);return 'En este proyecto: '+(rolP(p)||'sin acceso');}if(r.v==='obra')return 'En este proyecto: '+(rolEn(r.obraId)||'sin acceso');
  const rs=[...new Set(S.obras.map(o=>(o.equipo||{})[yo().id]).filter(Boolean))];return rs.length?rs.join(' / ')+' según proyecto':'Sin proyectos asignados';}
// oculta/inhabilita controles de edición según el rol (el backend también lo valida)
const EDIT_SEL='#addb,#addcot,#cab,#cgb,#ed,#mkrec,#opus,#addp0,#addp,#ap,#cnv,#fcsave,#nb,#ni,#np,#npr,#nv,#mkv,#addc,#adds,#crs,#del,#down,#dup,#mvd,#mvu,#ps,#ren,#reset,#up,#edo,#cp,[data-del],[data-dup],[data-vig],[data-cot],[data-usar],[data-rm],[data-x],#knb,#nok,[data-go*="nuevoConcepto"],[data-edit],#ntra,[data-pasar],[data-edtra],#apucp,#niok';
const INP_SEL='input.cant,#apuq,#cdesc,#cudm,input[data-k],input[data-pk],.card td input,.card td select';
let lockOn=false;
function lock(){const r=route();let ok=true,est=true;
  if(r.v==='proy'){const p=proy(r.proyId);ok=puedeEditarP(p);est=puedeEstatus(p);}else if(r.v==='obra')ok=['Admin','Presupuestador'].includes(rolEn(r.obraId));else if(r.v==='usuarios'||r.v==='config')ok=esAdmin();else if(r.v==='proyectos')ok=esAdmin();else ok=puedeBase();
  lockOn=!ok;document.body.classList.toggle('ro-user',!ok||r.v==='proy'&&soloLectura(proy(r.proyId)));const e=$('#est');if(e&&!est){e.disabled=true;e.title='Tu rol no cambia el estatus';}else if(e&&r.v==='proy'){const p=proy(r.proyId);if(rolP(p)==='Presupuestador'&&DECISION.includes(p.estatus)){e.disabled=true;e.title='Presupuesto '+p.estatus.toLowerCase()+': solo el Revisor o un Admin lo regresa a Borrador';}else if(rolP(p)==='Presupuestador')e.title='Aprobar, rechazar o contratar: solo el Revisor del proyecto o un Admin';}
  if(ok)return;document.querySelectorAll(EDIT_SEL).forEach(x=>{if(x.closest('nav.side'))return;x.style.display='none';});
  document.querySelectorAll(INP_SEL).forEach(x=>{if(x.closest('.no-lock'))return;comoTexto(x);});}
// un dato que no puedes cambiar se ve como texto, no como campo
function comoTexto(x){if(!x.matches('input,select,textarea'))return;if(x.type==='checkbox'||x.type==='hidden'||x.type==='file'){x.disabled=true;return;}const t=document.createElement('span');t.className='rotx';if(x.id)t.id=x.id;t.textContent=x.tagName==='SELECT'?(x.selectedOptions[0]||{}).textContent||'':x.value||'';x.replaceWith(t);}
new MutationObserver(()=>{if(lockOn)queueMicrotask(lock);}).observe(document.documentElement,{childList:true,subtree:true});

function parseCSV(t){const rows=[];let row=[],c='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch==='"'){if(t[i+1]==='"'){c+='"';i++;}else q=false;}else c+=ch;}else if(ch==='"')q=true;else if(ch===','||ch===';'){row.push(c);c='';}else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&t[i+1]==='\n')i++;row.push(c);c='';if(row.some(x=>x.trim()))rows.push(row);row=[];}else c+=ch;}row.push(c);if(row.some(x=>x.trim()))rows.push(row);return rows;}
// ¿qué presupuestos usan cada insumo? (directo, dentro de conceptos o auxiliares)
let USOC=new Map();
function usoMapa(b){const key=b.id+'|'+S.proyectos.length+'|'+JSON.stringify(S.proyectos.map(p=>p.historial?.length||0));const u=USOC.get(b.id);if(u&&u.key===key&&u.b===b)return u.m;
  const m=new Map();for(const p of S.proyectos.filter(p=>p.baseId===b.id)){const pb=baseDe(p),seen=new Set();
    const ex=k=>{if(seen.has(k))return;seen.add(k);if(!m.has(k))m.set(k,new Set());m.get(k).add(p);const c=E.con(pb,k);const i=c?null:E.ins(pb,k);(c?c.lineas:(i&&i.receta)||[]).forEach(l=>ex(l.clave));};
    E.walk(p.arbol||[],n=>{if(n.clave)ex(n.clave);});}
  USOC.set(b.id,{key,b,m});return m;}
const presLbl=p=>{const o=obra(p.obraId);return (o?o.clave:p.nombre.split(' ')[0])+(p.version?' · '+p.version:'');};
function keepScroll(fn){const y=scrollY;fn();scrollTo(0,y);}
const difP=(i,q)=>{const a=pAct(i),b=a&&a.flete>0?puesto(a):i.precio;return b?(puesto(q)-b)/b*100:0;};
// v0.20 · flete de una cotización: sin dato = no se sabe, 0 = incluido, más de 0 = se paga aparte. Se compara a precio puesto en obra
const puesto=q=>E.r((+q.precio||0)+(+q.flete||0)),mismoFlete=(a,q)=>!a||(a.flete==null)===(q.flete==null);

// v0.18.2 · filtros de las listas de insumos: tipo, categoría y subcategoría se combinan con la búsqueda
const SINCAT='__sin',sinCat=i=>!i.cat||!i.sub||i.cat==='Por asignar',nomCat=k=>k==='MO'?'Mano de obra':k;
const okCat=(i,r)=>(!r.cat||(r.cat===SINCAT?sinCat(i):i.cat===r.cat))&&(!r.sub||i.sub===r.sub);
// tipos: [[clave, texto]] y rev: filtros para revisar. its = insumos que ya pasan el filtro de tipo
function filtrosIns(r,f,tipos,rev,its){const c=new Map(),s=new Map(),mas=(m,k)=>m.set(k,(m.get(k)||0)+1);let ns=0;
  for(const i of its){if(sinCat(i))ns++;if(i.cat&&i.cat!=='Por asignar')mas(c,i.cat);if(i.sub&&i.cat!=='Por asignar'&&okCat(i,{cat:r.cat}))mas(s,i.sub);}
  if(r.cat&&r.cat!==SINCAT&&!c.has(r.cat))c.set(r.cat,0);if(r.sub&&!s.has(r.sub))s.set(r.sub,0);
  const o=(v,t,x)=>`<option value="${esc(v)}" ${v===x?'selected':''}>${esc(t)}</option>`,L=(m,x,nom)=>[...m].sort((a,z)=>nom(a[0]).localeCompare(nom(z[0]),'es')).map(([k,n])=>o(k,nom(k)+' · '+n,x)).join('');
  return `<select class="paco-field no-lock fsel" id="ftipo" aria-label="Tipo">${tipos.map(([k,t])=>o(k,t,f)).join('')}${rev&&rev.length?`<optgroup label="Por revisar">${rev.map(([k,t])=>o(k,t,f)).join('')}</optgroup>`:''}</select>
<select class="paco-field no-lock fsel" id="fcat" aria-label="Categoría">${o('','Todas las categorías',r.cat||'')}${L(c,r.cat,nomCat)}${ns||r.cat===SINCAT?o(SINCAT,'Sin clasificar · '+ns,r.cat):''}</select>
<select class="paco-field no-lock fsel" id="fsub" aria-label="Subcategoría">${o('','Todas las subcategorías',r.sub||'')}${L(s,r.sub,x=>x)}</select>${f!=='todos'&&!r.tf||r.cat||r.sub?'<button class="lnkb" id="flimp">Quitar filtros</button>':''}`;}
function bindFiltros(r){const v=(id,f)=>{const s=$('#'+id);if(s)s.onchange=()=>{go({...r,...f(s.value),all:0},true);$('#'+id)?.focus({preventScroll:true});};};v('ftipo',x=>({f:x}));v('fcat',x=>({cat:x,sub:''}));v('fsub',x=>({sub:x}));const l=$('#flimp');if(l)l.onclick=()=>go({...r,f:undefined,cat:'',sub:'',all:0},true);}

// v0.18.2 · categoría y subcategoría: elegir, cambiar o crear en el mismo campo
// v0.20 · obligatorias al dar de alta. Un insumo viejo sin clasificar se puede seguir guardando igual; uno clasificado no puede quedar sin categoría
const catOk=(d,i)=>{if(!catPend(d))return false;const c=d.querySelector('[name=cat]'),s=d.querySelector('[name=sub]');if(i&&sinCat(i)&&(i.cat||'')===c.value&&(i.sub||'')===s.value)return true;
  return !c.value||c.value==='Por asignar'?campoErr(c,'Elige la categoría'):!s.value?campoErr(s,'Elige la subcategoría'):true;};
// v0.25.3 · la clasificación más usada en los insumos de ese tipo: se propone y se puede cambiar
function catComun(t){const m=new Map();for(const b of S.bases)for(const i of b.insumos){if(sinCat(i)||E.tipo(i.clave)!==t)continue;const k=i.cat+'\u0001'+i.sub;m.set(k,(m.get(k)||0)+1);}const x=[...m].sort((a,z)=>z[1]-a[1])[0];if(x){const [cat,sub]=x[0].split('\u0001');return {cat,sub};}return t==='SUB'&&S.bases.some(b=>catsOf(b).some(c=>c.nombre==='Subcontratos'))?{cat:'Subcontratos'}:{};}
const catFields=()=>`<div class="fld s3"><label>Categoría</label><select class="paco-field" name="cat"></select></div><div class="fld s3"><label>Subcategoría</label><select class="paco-field" name="sub"></select></div>`;
// una categoría nueva queda en todas las bases, para que sea la misma en Insumos y en Categorías
async function catAlta(cat,sub){let ok=true;for(const b of S.bases){const C=catsOf(b);let x=C.find(y=>y.nombre===cat);if(!x){x={id:E.uid(),nombre:cat,io:'Egreso',subs:[]};C.push(x);}if(sub&&!x.subs.some(y=>y.nombre===sub))x.subs.push({id:E.uid(),nombre:sub});ok=await save('base',b,1)&&ok;}return ok;}
function bindCat(d,i,b,alCambiar){const c=d.querySelector('[name=cat]'),s=d.querySelector('[name=sub]'),ed=puedeBase();
  const subs=()=>(catsOf(b).find(x=>x.nombre===c.value)?.subs||[]).map(x=>x.nombre);
  const pinta=(e,L,v,vacio,nueva)=>{if(v&&!L.includes(v))L=[...L,v];e.innerHTML=`<option value="">${vacio}</option>`+L.map(x=>`<option value="${esc(x)}" ${x===v?'selected':''}>${esc(nomCat(x))}</option>`).join('')+(ed&&nueva?`<option value="__new">+ ${nueva}…</option>`:'');e.dataset.prev=v||'';};
  const pc=v=>pinta(c,catsOf(b).filter(x=>(x.io||'Egreso')==='Egreso'&&x.nombre!=='Por asignar').map(x=>x.nombre),v,'Elige la categoría','Nueva categoría');
  const ps=v=>{pinta(s,subs(),v,c.value?'Elige la subcategoría':'Primero la categoría','Nueva subcategoría');s.disabled=!c.value;};
  pc(i.cat||'');ps(i.sub||'');
  const nueva=e=>{const esC=e===c;e.value=e.dataset.prev;e.parentElement.querySelector('.catnew')?.remove();const w=document.createElement('div');w.className='catnew';w.innerHTML=`<input class="paco-field" maxlength="60" autocomplete="off" aria-label="${esC?'Nombre de la categoría nueva':'Nombre de la subcategoría nueva'}" placeholder="${esC?'Nombre de la categoría':'Nombre de la subcategoría'}"><button type="button" class="paco-button">Crear</button><button type="button" class="paco-button ghost" aria-label="Cancelar">${SVG(ICO.x,14)}</button>`;
    e.hidden=true;e.after(w);const [q,ok,no]=w.children,cierra=()=>{w.remove();e.hidden=false;};q.focus();no.onclick=()=>{cierra();e.focus();};
    ok.onclick=async()=>{const n=q.value.replace(/\s+/g,' ').trim(),L=esC?catsOf(b).map(x=>x.nombre):subs(),ya=L.find(x=>normT(nomCat(x))===normT(n)||normT(x)===normT(n));if(!n)return campoErr(q,'Pon un nombre');if(ya)return campoErr(q,nomCat(ya)+' ya existe, elígela de la lista');
      ok.disabled=true;if(!await catAlta(esC?n:c.value,esC?'':n)){ok.disabled=false;return campoErr(q,'No se pudo guardar, intenta otra vez');}cierra();if(esC){pc(n);ps('');}else ps(n);toast(n+' creada');e.focus();if(alCambiar)await alCambiar(e);};
    w.onkeydown=x=>{if(x.key==='Enter'){x.preventDefault();x.stopPropagation();ok.click();}else if(x.key==='Escape'){x.preventDefault();x.stopPropagation();no.click();}};};
  c.onchange=()=>{if(c.value==='__new')return nueva(c);c.dataset.prev=c.value;d.querySelector('[name=sub] ~ .catnew')?.remove();s.hidden=false;ps('');alCambiar&&alCambiar(c);};
  s.onchange=()=>{if(s.value==='__new')return nueva(s);s.dataset.prev=s.value;alCambiar&&alCambiar(s);};}
// un nombre a medio crear no se pierde al guardar
const catPend=d=>{const w=d.querySelector('.catnew input');return w?campoErr(w,'Crea el nombre o cancélalo antes de guardar'):true;};
// clasificación en el detalle de un insumo: se guarda al elegir, en todas las bases que lo tienen
async function clasificar(ks,v){let ok=true;for(const x of S.bases){let n=0;for(const k of ks){const j=E.ins(x,k);if(!j||((j.cat||'')===v.cat&&(j.sub||'')===v.sub))continue;n++;for(const [c,l] of [['cat','Categoría'],['sub','Subcategoría']])if((j[c]||'')!==v[c]){audit(x,j.clave,l,j[c]||'vacía',v[c]||'vacía');j[c]=v[c];}}if(n)ok=await save('base',x)&&ok;}return ok;}
const clasHTML=i=>`<section class="clas" data-clas><h2>Clasificación</h2>${puedeBase()?`<div class="dfr g12">${catFields()}</div>`:`<p>${i.cat?esc(nomCat(i.cat))+(i.sub?' / '+esc(i.sub):''):'Sin categoría'}</p>`}</section>`;
function clasBind(root,b,i){const d=root.querySelector('[data-clas]');if(!d||!d.querySelector('select'))return;bindCat(d,i,b,async()=>{const s=d.querySelector('[name=sub]'),v={cat:d.querySelector('[name=cat]').value,sub:s.value};let ok=true;
    if(!v.cat||!v.sub){if(!v.cat&&!i.cat){delete d.dataset.falta;return;}d.dataset.falta=1;const c=d.querySelector('[name=cat]');if(!v.cat)return campoErr(c,'Elige la categoría');s.focus();return;}delete d.dataset.falta;
    ok=await clasificar([i.clave],v);
    if(!ok)return;const enD=!!d.closest('dialog');toast('Clasificación guardada');keepScroll(render);if(!enD)document.querySelector(`#view [data-clas] [name=sub]`)?.focus({preventScroll:true});});}
// una categoría elegida sin su subcategoría todavía no se guardó: no dejar cerrar la hoja así
const clasOk=d=>{if(!catPend(d))return false;const x=d.querySelector('[data-clas]');if(!x||!x.dataset.falta)return true;const c=x.querySelector('[name=cat]');return c.value?campoErr(x.querySelector('[name=sub]'),'Elige la subcategoría'):campoErr(c,'Elige la categoría');};
// junta los campos seguidos de un formulario en un renglón horizontal
function filas(B){B.querySelectorAll('.grid2').forEach(g=>{if([...g.children].every(x=>x.matches('.fld')))g.replaceWith(...g.children);});
  let fr=null;[...B.children].forEach(x=>{if(!x.matches('.fld')){fr=null;return;}if(!fr){fr=document.createElement('div');fr.className='dfr';x.before(fr);}
    const c=x.querySelector('input,select,textarea'),n=c?.name||'';x.style.marginTop='';
    x.classList.add(/^(clave|pc|version|udm)$/.test(n)||/^(number|date)$/.test(c?.type||'')?'w1':/^(desc|nombre|nota|s)$/.test(n)?'w3':'w2');if(n==='nota'&&c.tagName==='TEXTAREA')c.rows=1;if(c?.size>1&&c.tagName==='SELECT')x.classList.add('w4');fr.append(x);});}
// v0.18 · mensaje de error debajo del campo; se queda hasta que se corrige. Regresa false para usarse como `return campoErr(...)`
// v0.23.1 · un nombre que no cabe en su lista o campo se lee completo abajo. Solo aparece cuando de verdad no cabe
const LLENO=new WeakMap(),LCV=document.createElement('canvas').getContext('2d');
function completos(raiz){(raiz||document).querySelectorAll('select,input.paco-field:not([type]),input.paco-field[type=text],input.paco-field[type=search],input.paco-field[type=email]').forEach(i=>{if(i.closest('.xg,.est')||!i.offsetParent)return;const t=i.matches('select')?i.selectedOptions[0]?.text||'':i.value;let no=false;if(t){const z=getComputedStyle(i);LCV.font=z.font||`${z.fontWeight} ${z.fontSize} ${z.fontFamily}`;no=LCV.measureText(t).width>i.clientWidth-parseFloat(z.paddingLeft)-Math.max(parseFloat(z.paddingRight),i.matches('select')&&z.appearance!=='none'?20:0);}
  let e=LLENO.get(i);if(!no){if(e){e.remove();LLENO.delete(i);}return;}if(!e||!e.isConnected){e=document.createElement('small');e.className='lleno';LLENO.set(i,e);(i.closest('.unq,.dsc,.pcts,.lupa')||i).after(e);}if(e.textContent!==t)e.textContent=t;});}
let LTM;const completa=()=>{cancelAnimationFrame(LTM);LTM=requestAnimationFrame(()=>{apila();completos();});};
// en celular, una tabla que no cabe se acomoda en renglones con el nombre de cada dato; nada se desliza de lado
function apila(){if(!mob())return;document.querySelectorAll('.card').forEach(c=>{if(c.scrollWidth<=c.clientWidth+2)return;const t=c.querySelector('table:not(.pila,.xg)');if(!t)return;const H=[...(t.rows[0]?.cells||[])];if(H.length<3||!H.every(x=>x.tagName==='TH'))return;t.classList.add('pila');t.rows[0].classList.add('pil-h');[...t.rows].slice(1).forEach(f=>{if(f.cells.length===H.length)[...f.cells].forEach((x,i)=>{if(i&&H[i].textContent.trim())x.dataset.l=H[i].textContent.trim();});});});}
['input','change','focusout','toggle'].forEach(n=>document.addEventListener(n,completa,true));addEventListener('resize',completa);
// un menú que se sale de la pantalla se recorre para verse completo
document.addEventListener('toggle',e=>{const d=e.target,m=d.matches&&d.matches('details[open]')&&d.querySelector(':scope>.xm');if(!m)return;m.style.transform='';const q=m.getBoundingClientRect(),W=document.documentElement.clientWidth,x=q.left<8?8-q.left:q.right>W-8?W-8-q.right:0;if(x)m.style.transform=`translateX(${Math.round(x)}px)`;},true);
function campoErr(i,msg){if(!i)return false;for(let q=i.closest('details:not([open])');q;q=q.parentElement.closest('details:not([open])'))q.open=true;i.classList.add('bad');i.setAttribute('aria-invalid','true');const w=i.closest('.dsc,.pctq,.unq')||i;let e=w.nextElementSibling;if(!e||!e.matches('.ferr')){e=document.createElement('small');e.className='ferr';e.setAttribute('role','alert');w.after(e);
    const off=()=>{i.classList.remove('bad');i.removeAttribute('aria-invalid');e.remove();i.removeEventListener('input',off);i.removeEventListener('change',off);};i.addEventListener('input',off);i.addEventListener('change',off);}
  e.textContent=msg;i.focus();return false;}
// un precio vacío o en cero no se guarda
const malCero=i=>i.validity.badInput||i.value.trim()===''||!(+i.value>=0);
const precioMal=i=>!i||i.disabled?false:i.value.trim()===''?'Pon un precio':!(+i.value>0)?'El precio debe ser mayor a cero':false;
function dialog(html,onOk,okLabel='Guardar'){const d=document.createElement('dialog');d.className='paco-dialog hoja';
  // v0.17.13 · hoja completa como Nuevo concepto: encabezado con Volver y Guardar, campos en horizontal
  d.innerHTML=`<div class="crumb"></div><form method="dialog" class="fform apuf"><div class="fhead"><button type="button" class="back" data-dcancel>‹ Volver</button><b class="htit"></b><span class="grow"></span>${okLabel?`<button class="paco-button primary" value="ok" type="submit">${okLabel}</button>`:''}</div><div class="fbody dlgbody">${html}</div></form>`;
  const F0=d.querySelector('form'),B0=d.querySelector('.dlgbody'),tt=B0.querySelector('.paco-dialog-title')||B0.querySelector('h3');
  if(tt){d.querySelector('.htit').innerHTML=tt.innerHTML;tt.remove();}d.setAttribute('aria-label',d.querySelector('.htit').textContent);
  const cr=document.querySelector('main .crumb'),D0=d.querySelector('.crumb');const cn=(cr||document.querySelector('nav.side .navi.on'))?.textContent.replace(/^[^\p{L}\d]+/u,'').trim();D0.textContent=cn?cn+' / ':'';D0.append(Object.assign(document.createElement('b'),{textContent:d.querySelector('.htit').textContent}));
  filas(B0);document.body.append(d);
  const err=document.createElement('p');err.className='dlgerr';err.setAttribute('role','alert');err.hidden=true;B0.prepend(err);
  let tocado=false;d.querySelector('[data-dcancel]').onclick=()=>d.close('cancel');F0.addEventListener('input',()=>{tocado=true;err.hidden=true;});
  d.addEventListener('click',e=>{if(e.target!==d)return;const q=d.getBoundingClientRect();if(e.clientX>=q.left)return;if(!tocado)d.close('cancel');else{err.textContent='Tienes cambios sin guardar. Usa '+(okLabel||'Volver')+' o Volver para salir.';err.hidden=false;}});
  const pos=()=>{const nv=document.querySelector('nav.side');d.style.setProperty('--hl',(nv?Math.max(0,nv.getBoundingClientRect().right):0)+'px');};pos();addEventListener('resize',pos);document.documentElement.classList.add('conhoja');
  d.addEventListener('close',()=>{removeEventListener('resize',pos);if(!document.querySelector('dialog.hoja[open]'))document.documentElement.classList.remove('conhoja');});
  const f1=B0.querySelector('.dfr :is(input,select,textarea):not([disabled]):not([type=hidden]),.cpk-top input')||B0.querySelector('input:not([disabled])');if(f1)f1.autofocus=true;
  // si onOk regresa false al validar, el diálogo se queda abierto con lo capturado y el motivo a la vista
  let busy=false;F0.addEventListener('submit',async e=>{if(e.submitter&&e.submitter.value!=='ok')return;e.preventDefault();if(busy)return;if(!onOk){d.close('ok');return;}busy=true;
    const FD=new FormData(F0);const fd=Object.fromEntries(FD);Object.defineProperties(fd,{get:{value:k=>FD.get(k)},getAll:{value:k=>FD.getAll(k)}});
    const cap=TCAP=[];let pr;try{pr=onOk(fd,d);}catch(x){pr=Promise.reject(x);}finally{TCAP=null;}
    const PEND={};let v;try{v=await Promise.race([pr,new Promise(z=>setTimeout(()=>z(PEND),0))]);}catch(x){busy=false;d.close('ok');throw x;}
    if(v===false){busy=false;err.textContent=cap.join('. ')||'Revisa los datos';err.hidden=!cap.length&&!!d.querySelector('.ferr:not([hidden])');return;}
    d.close('ok');cap.forEach(m=>toast(m));});
  d.addEventListener('close',()=>{d.querySelectorAll('.paco-toast').forEach(t=>document.body.append(t));d.remove();});d.showModal();return d;}

// org=true: alta desde la lista de la organización, queda en todas las bases
// pre: {desc} con lo que se buscó; alCrear(clave) continúa donde estaba quien lo dio de alta
function editInsumo(b,i,org,pre,alCrear){const nuevo=!i;const BB=org&&nuevo?S.bases:[b];const claveOcupada=c=>BB.some(x=>E.ins(x,c)||E.con(x,c));i=i||{clave:'',desc:(pre&&pre.desc)||'',udm:(pre&&pre.udm)||'',cat:'',sub:'',precio:0};
  const d=dialog(`<h2 class="paco-dialog-title">${nuevo?'Nuevo insumo':'Editar '+esc(i.clave)}</h2>
<div class="dfr g12">${nuevo?`<div class="fld"><label>Clave</label><input class="paco-field" name="clave"></div>`:''}
<div class="fld ${nuevo?'s7':'s6'}"><label>Descripción</label><input class="paco-field" name="desc" value="${esc(i.desc)}"></div>
<div class="fld s3"><label>Tipo</label><select class="paco-field" name="tipo">${E.TIPOS_INS.map(t=>`<option value="${t}" ${!nuevo&&E.tipoI(i)===t?'selected':''}>${E.TIPOS[t]}</option>`).join('')}</select><small class="muted ayu" data-tipod></small></div>${nuevo?'</div><div class="dfr g12">':''}
<div class="fld ${nuevo?'':'s3'}" data-np><label>UdM</label>${udmIn('name="udm"',i.udm)}</div>
${nuevo?`<div class="fld" data-np><label>Precio</label><input class="paco-field" name="precio" type="number" step="0.01" min="0" value=""></div>${provFld('').replace('class="fld"','class="fld" data-np')}
<div class="fld" data-pp hidden><label>Porcentaje (%)</label><input class="paco-field" name="pct" type="number" step="any" min="0" placeholder="25"></div><div class="fld s4" data-pp hidden><label>Se calcula sobre</label><select class="paco-field" name="sobre">${sobreOpts('tr')}</select><small class="muted ayu" data-sobred></small></div>`:''}${nuevo?'':'</div><div class="dfr g12">'}${catFields()}</div>${!nuevo&&E.tipoI(i)==='MO'&&E.candTrab(b).includes(i)?'<p class="note">Tiene precio por '+esc(i.udm)+' y no tiene cuadrilla: parece un destajo. Si lo es, cámbialo a <b>Trabajos</b>; la clave no cambia.</p>':''}${org&&S.bases.length>1?'<p class="note">Queda disponible en todos los presupuestos.</p>':''}`,async fd=>{const f_=n=>d.querySelector('[name='+n+']');if(!nuevo&&!fd.desc.trim())return campoErr(f_('desc'),'Pon una descripción');if(!nuevo&&i.udm!=='(%)tr'){const mu=udmMal(f_('udm'));if(mu)return campoErr(f_('udm'),mu);fd.udm=udmVal(fd.udm);}if(!nuevo&&!catOk(d,i))return false;fd.sub=fd.sub||'';
    if(nuevo){let c=fd.clave.trim().toUpperCase();if(!c)return campoErr(f_('clave'),'Pon una clave');if(c.length<2)return campoErr(f_('clave'),'Completa la clave');if(claveOcupada(c))return campoErr(f_('clave'),'La clave '+c+' ya existe, usa otra');
      if(!fd.desc.trim())return campoErr(f_('desc'),'Pon una descripción');const car=fd.tipo==='CAR',pc=E.dePct(+fd.pct);if(car){if(!(pc>0))return campoErr(f_('pct'),'Pon el porcentaje del cargo');fd.udm='(%)tr';fd.precio=0;}else{{const mu=udmMal(f_('udm'));if(mu)return campoErr(f_('udm'),mu);}fd.udm=udmVal(fd.udm);const pi_=d.querySelector('[name=precio]'),mal=fd.tipo==='AUX'&&!pi_.value.trim()?false:precioMal(pi_);if(mal)return campoErr(pi_,mal);}
      if(!catOk(d))return false;
      for(const x of BB){x.insumos.push({clave:c,tipo:fd.tipo,desc:fd.desc,udm:fd.udm,cat:fd.cat,sub:fd.sub,precio:+fd.precio||0,fecha:hoy(),receta:null,proveedores:fd.precio>0?[nuevoP(canonProv(fd.prov),+fd.precio)]:[],creado:{quien:QUIEN,fecha:hoy(),nota:'Capturado a mano'},...(car?{pct:pc,sobre:fd.sobre}:{})});
      E.TMAP[c]=fd.tipo;audit(x,c,'Creado','—',fd.desc+(car?' · '+PC(pc)+' de '+E.SOBRE[fd.sobre].toLowerCase():''));}
      if(!car)await udmGuarda(fd.udm);for(const x of BB)if(!await save('base',x))return;toast(c+' agregado');if(alCrear)return alCrear(c);render();return;}
    else{if(fd.tipo&&fd.tipo!==E.tipoI(i)){if(i.mo&&fd.tipo!=='MO'&&!confirm(i.clave+' tiene cuadrilla vinculada al catálogo de mano de obra. ¿Cambiar el tipo de todos modos? (se quita el vínculo)'))return false;audit(b,i.clave,'Tipo',E.TIPOS[E.tipoI(i)],E.TIPOS[fd.tipo]);i.tipo=fd.tipo;E.TMAP[i.clave]=fd.tipo;if(fd.tipo!=='MO')delete i.mo;}for(const[k,l]of[['desc','Descripción'],['udm','UdM'],['cat','Categoría'],['sub','Subcategoría']])if((i[k]||'')!==fd[k]){audit(b,i.clave,l,i[k]||'vacía',fd[k]||'vacía');i[k]=fd[k];}}
    await udmGuarda(fd.udm);if(!await save('base',b))return;render();});
  bindCat(d,i,b);
  const ayu=()=>{const t=d.querySelector('[name=tipo]'),o=d.querySelector('[name=sobre]'),x=d.querySelector('[data-tipod]'),y=d.querySelector('[data-sobred]');if(x)x.textContent=E.TIPO_DESC[t.value]||'';if(y)y.textContent=E.SOBRE_DESC[o.value]||'';};d.addEventListener('change',ayu);
  const t=d.querySelector('[name=tipo]'),c=d.querySelector('[name=clave]');if(t&&c){const car=()=>{const p=t.value==='CAR';d.querySelectorAll('[data-np]').forEach(x=>x.hidden=p);d.querySelectorAll('[data-pp]').forEach(x=>x.hidden=!p);};if(org&&typeof org==='string'&&E.TIPOS_INS.includes(org))t.value=org;
    const e=d.querySelector('[name=desc]'),pk=/^[0-9%][A-Z0-9]*-[A-Z0-9-]*$/i.test(e.value.trim());if(pk){c.value=e.value.trim().toUpperCase();e.value='';}const sug=claveViva(c,{bases:BB,tipo:()=>E.PREFIJO[t.value],desc:()=>e.value},pk);e.addEventListener('input',sug);t.onchange=()=>{sug();car();};car();}ayu();}

function impactoPrecio(b,clave,nuevo){const i=E.ins(b,clave);const antes=i.precio;const out={mat:[],proys:[]};
  const afect=E.conceptosAfectados(b,clave);
  const ps=S.proyectos.filter(p=>p.baseId===b.id);
  const before=afect.map(k=>[k,E.pie(E.cdConcepto(b,k),(ps[0]?ps[0].pie:E.pieBase(b))).pu]);
  const pt=ps.map(p=>calcP(b,p).total);
  i.precio=nuevo;
  before.forEach(([k,v],n)=>{const a=E.pie(E.cdConcepto(b,k),(ps[0]?ps[0].pie:E.pieBase(b))).pu;out.mat.push({clave:k,antes:v,despues:a});});
  ps.forEach((p,n)=>out.proys.push({id:p.id,propio:!!(p.precios&&p.precios[clave]),nombre:p.nombre,frz:!!congelado(p),antes:pt[n],despues:calcP(b,p).total}));
  i.precio=antes;return out;}
const SINP='<p class="muted" style="padding:12px 16px;margin:0">Pon un precio para ver qué cambia.</p>';
// v0.19 · el precio de un insumo cambia en los presupuestos que elijas; los demás conservan el que tenían (p.precios), sin tocar la base
const presTd=(x,fuera)=>{const el=!x.frz&&!x.propio&&x.antes!==x.despues&&puedeEditarP(proy(x.id));return (el?`<label class="ipres"><input type="checkbox" data-yp="${esc(x.id)}" ${fuera.has(x.id)?'':'checked'}> ${esc(x.nombre)} · total</label>`:`${esc(x.nombre)} · total`)+(x.frz?' <span class="muted">precios congelados, no cambia</span>':x.propio?' <span class="muted">tiene su propio precio, no cambia</span>':'');};
const presFin=(x,fuera)=>fuera.has(x.id)?x.antes:x.despues;
const otrosTx=bs=>{const n=bs.reduce((s,b)=>s+((PV&&PV.otros||{})[b.id]||0),0);return n?`<p class="note" style="padding:0 16px">También cambia en ${n} presupuesto${n>1?'s':''} de otros proyectos.</p>`:'';};
const eligePres=(d,fuera,upd)=>d.querySelector('#imp').addEventListener('change',e=>{const k=e.target.dataset&&e.target.dataset.yp;if(!k)return;if(e.target.checked)fuera.delete(k);else fuera.add(k);upd();const z=d.querySelector(`[data-yp="${CSS.escape(k)}"]`);if(z)z.focus();});
// regresa false si no quedó ninguno elegido
const algunPres=d=>{const c=[...d.querySelectorAll('[data-yp]')];if(!c.length||c.some(x=>x.checked))return true;const im=d.querySelector('#imp');let e=im.querySelector('.ferr');if(!e){e=document.createElement('small');e.className='ferr';e.setAttribute('role','alert');e.style.padding='8px 16px';im.append(e);}e.textContent='Elige al menos un presupuesto';return false;};
async function apartar(b,i,fuera){for(const y of S.proyectos.filter(y=>y.baseId===b.id&&fuera.has(y.id)&&!soloLectura(y)&&!(y.precios&&y.precios[i.clave]))){y.precios={...(y.precios||{}),[i.clave]:{precio:i.precio,fecha:hoy(),quien:QUIEN}};logP(y,i.clave,'Conserva su precio (solo este presupuesto)',M(i.precio),M(i.precio));if(!await save('proy',y,1))return false;}return true;}
// presupuestos donde este usuario puede dejar rastro
const anotaP=x=>!soloLectura(x)&&['Admin','Presupuestador','Revisor'].includes(rolP(x));
async function aplicarPrecios(b,xs){const ps=S.proyectos.filter(x=>x.baseId===b.id),tot0=ps.map(x=>calcP(b,x).total);
  for(const {i,p,prov,nota,ref} of xs)ponPrecio(b,i,p,prov,{nota,ref});
  const mov=[];ps.forEach((x,n)=>{const t=calcP(b,x).total;if(t!==tot0[n]&&anotaP(x)){mov.push(['proy',x]);x.historial.unshift({fecha:hoy(),ts:ahora(),quien:QUIEN,item:xs.map(y=>y.i.clave).join(', '),que:'Precio de insumo recalculado',antes:M(tot0[n]),despues:M(t)});}});
  if(!await saveAll([['base',b],...mov]))return;toast('Precio actualizado y recalculado');render();}
// q0 = cotización elegida en la ficha del insumo; sin ella el precio nuevo abre vacío
function actualizarPrecio(b,i,q0){const fuera=new Set();if(i.udm==='(%)tr')return cargoDlg([[b,i]]);if(i.mo){toast('El precio viene del catálogo de mano de obra; cambia la cuadrilla o desvincúlalo');go({v:'insumo',baseId:b.id,clave:i.clave});return;}
  const d=dialog(`<h2 class="paco-dialog-title">Nuevo precio · ${esc(i.clave)}</h2><p class="note">${esc(i.desc)}${q0&&q0.flete>0?'. El precio incluye '+M(q0.flete)+' de flete':''}</p>
${pactFld(i.precio,i)}<div class="fld"><label>Precio nuevo</label><input class="paco-field" name="precio" type="number" step="0.01" min="0" value="${q0?puesto(q0):''}"></div>${provFld((q0||pAct(i))?.nombre)}${COMENT_FLD}
${clasHTML(i)}<h2 style="font-size:16px">Dónde impacta</h2><div id="imp" class="card"></div>${precHistHTML([[b,i]])}`,async fd=>{
    const pi_=d.querySelector('[name=precio]'),mal=precioMal(pi_);if(mal)return campoErr(pi_,mal);if(!clasOk(d)||!algunPres(d))return false;const p=+fd.precio,prov=canonProv(fd.prov);if(!await apartar(b,i,fuera))return;
    await aplicarPrecios(b,[{i,p,prov,nota:(fd.nota||'').trim(),ref:q0&&p===puesto(q0)&&prov===q0.nombre?q0:undefined}]);},'Aplicar');
  const upd=()=>{const v=+d.querySelector('[name=precio]').value;if(!(v>0)){d.querySelector('#imp').innerHTML=SINP;return;}const im=impactoPrecio(b,i.clave,v);const df=(a,c)=>{const x=E.r(c-a);return `<span class="${x>0?'pos':x<0?'neg':''}">${x>0?'+':''}${M(x)}</span>`;};
    d.querySelector('#imp').innerHTML=`<table class="impc"><tr><th>Matriz / presupuesto</th><th class="num">Antes</th><th class="num">Después</th><th class="num">Dif.</th></tr>${im.mat.map(x=>`<tr class="solo-e"><td>${tag(x.clave)} <span class="muted">PU</span></td><td class="num">${M(x.antes)}</td><td class="num">${M(x.despues)}</td><td class="num">${df(x.antes,x.despues)}</td></tr>`).join('')}${im.proys.map(x=>`<tr class="tot"><td>${presTd(x,fuera)}</td><td class="num">${M(x.antes)}</td><td class="num">${M(presFin(x,fuera))}</td><td class="num">${df(x.antes,presFin(x,fuera))}</td></tr>`).join('')||'<tr><td class="muted">No se usa en ningún concepto.</td></tr>'}</table>${otrosTx([b])}`;};eligePres(d,fuera,()=>upd());
  let tm;d.querySelector('[name=precio]').oninput=()=>{clearTimeout(tm);tm=setTimeout(()=>d.isConnected&&d.open&&upd(),150);};upd();clasBind(d,b,i);d.querySelector('[name=precio]').focus();return d;}

function editCot(b,i,q){const nueva=!q;q=q||{nombre:'',precio:'',fecha:hoy(),nota:''};
  const dc=dialog(`<h2 class="paco-dialog-title">${nueva?'Nueva cotización':'Editar cotización'} · ${esc(i.clave)}</h2>${q.actual?'<p class="note">Es el proveedor actual: cambiar el precio aquí no cambia el presupuesto; usa "Actualizar precio".</p>':''}
${provFld(q.nombre,undefined,'nombre')}
<div class="grid2"><div class="fld"><label>Precio / ${esc(i.udm)}</label><input class="paco-field" name="precio" type="number" step="0.01" min="0" value="${q.precio}" ${q.actual?'disabled':''}></div><div class="fld"><label>Fecha</label><input class="paco-field" name="fecha" autocomplete="off" value="${fmtF(q.fecha||hoy())}" placeholder="29dic26"></div>
<div class="fld"><label>¿El precio incluye flete?</label><select class="paco-field" name="fl"><option value="">No se sabe</option><option value="si" ${q.flete===0?'selected':''}>Sí, incluido</option><option value="no" ${q.flete>0?'selected':''}>No, se paga aparte</option></select></div><div class="fld" data-fl ${q.flete>0?'':'hidden'}><label>Flete / ${esc(i.udm)}</label><input class="paco-field" name="flete" type="number" step="0.01" min="0" value="${q.flete>0?q.flete:''}"></div></div>
<div class="fld"><label>Notas</label><input class="paco-field" name="nota" value="${esc(q.nota||'')}" placeholder="Flete incluido, vigencia, mínimo…"></div>`,async fd=>{
    const n=canonProv(fd.nombre);
    if(n&&i.proveedores.some(p=>p!==q&&p.nombre===n))return campoErr(dc.querySelector('[name=nombre]'),n+' ya tiene cotización en este insumo');
    const pi_=dc.querySelector('[name=precio]'),mal=precioMal(pi_);if(mal)return campoErr(pi_,mal);const p=q.actual?q.precio:+fd.precio,fc=parseF(fd.fecha);if(!fc)return campoErr(dc.querySelector('[name=fecha]'),'Escribe la fecha así: 29dic26');if(fd.fl==='no'&&!(+fd.flete>0))return campoErr(dc.querySelector('[name=flete]'),'Pon cuánto cuesta el flete');
    const sp='Sin proveedor',antes=nueva?'—':(q.nombre||sp)+' · '+M(q.precio);
    if(q.actual&&q.nombre!==n)audit(b,i.clave,'Proveedor actual',q.nombre||'—',n||'—');
    Object.assign(q,{nombre:n,precio:p,fecha:fc,nota:fd.nota||''});if(fd.fl)q.flete=fd.fl==='si'?0:E.r(+fd.flete);else delete q.flete;if(nueva){q.actual=false;if(!n)q.origen=CAPT;i.proveedores.push(q);}
    audit(b,i.clave,nueva?'Cotización agregada':'Cotización editada',antes,(n||sp)+' · '+M(p)+(q.flete>0?' + flete '+M(q.flete):q.flete===0?' con flete':''));if(!await save('base',b))return;render();});
  const sf=dc.querySelector('[name=fl]');sf.onchange=()=>{dc.querySelector('[data-fl]').hidden=sf.value!=='no';if(sf.value==='no')dc.querySelector('[name=flete]').focus();};}
function hist(b,clave,creado){const h=b.historial[clave]||[],vp=(x,v)=>x.que==='Proveedor actual'&&ORIG_RE.test(v)?'Sin proveedor'+(origTx(v)?' (origen '+origTx(v)+')':''):v;
  return histHTML([...h,{fecha:creado?.fecha,quien:creado?.quien||'',que:'Creado',antes:'',despues:creado?.nota||''}],{imp:false,vp});}
// v0.20 · gráfica sencilla de precios: un punto por cambio, del más viejo al de hoy
function precGraf(es){const P=precHist(es).filter(x=>numP(x.despues)>0).reverse().map(x=>[x.fecha,numP(x.despues)]);if(P.length<2)return '';const W=640,H=96,v=P.map(x=>x[1]),a=Math.min(...v),z=Math.max(...v),X=i=>10+i*(W-20)/(P.length-1),Y=n=>z===a?H/2:H-24-(n-a)/(z-a)*(H-44);
  return `<svg class="pgraf" viewBox="0 0 ${W} ${H}" role="img" aria-label="Precio de ${M(v[0])} a ${M(v[v.length-1])}"><polyline points="${P.map((x,i)=>X(i)+','+Y(x[1])).join(' ')}"/>${P.map((x,i)=>`<circle cx="${X(i)}" cy="${Y(x[1])}" r="3.5"><title>${fmtF(x[0])} ${M(x[1])}</title></circle>`).join('')}<text x="10" y="${H-4}">${fmtF(P[0][0])} · ${M(v[0])}</text><text x="${W-10}" y="${H-4}" text-anchor="end">${fmtF(P[P.length-1][0])} · ${M(v[v.length-1])}</text></svg>`;}
const faltaReceta=i=>!!i&&!(i.receta&&i.receta.length)&&(!!i.sinReceta||E.tipoI(i)==='AUX');
// una sola ficha por insumo. r.org = se abrió desde Insumos: el precio nuevo puede ir a todos los presupuestos
function insumo(r,m){const b=base(r.baseId);const i=E.ins(b,r.clave);if(!i){go({v:'insumosorg'},true);return;}
  const usos=E.usos(b,i.clave),rec=i.receta&&i.receta.length,car=i.udm==='(%)tr',ed=puedeBase(),es=r.org?insOrgMapa().get(i.clave):[[b,i]],x=insOrgInfo(es),pa=pAct(i),nv=q=>q.flete==null?'<span class="muted">Sin dato</span>':q.flete>0?M(q.flete):'Incluido';
  const cot=[...i.proveedores].sort((a,c)=>c.actual-a.actual||puesto(a)-puesto(c)),clas=clasHTML(i),sc=sinCat(i);
  m.innerHTML=`<div class="crumb"><a href="#" data-go="${G({v:'insumosorg'})}">Insumos</a> › ${esc(i.clave)}</div><h1>${tag(i.clave)} ${esc(i.desc)}</h1>
<p class="insl"><b>${car?PC(E.tasa0(b,i))+' de '+E.SOBRE[E.sobreDe(null,i)].toLowerCase():M(E.costo(b,i.clave))+' / '+esc(i.udm)}</b><span>${E.TIPOS[E.tipoI(i)]}</span>${car?'':`<span>${rec?'Sale de su receta':i.mo?'Sale de su cuadrilla':fmtF(i.fecha)}</span>`}${rec||car||i.mo?'':`<span>${pa&&pa.nombre?esc(pa.nombre):'Sin proveedor'}${pa&&pa.origen?' · Origen: '+esc(pa.origen):''}</span>`}</p>
${x.dist?`<p class="note">Tiene precios distintos: ${es.map(([y,j])=>`${M(E.costo(y,j.clave))} en ${esc(S.proyectos.filter(p=>p.baseId===y.id).map(presLbl).join(', ')||y.nombre)}`).join('; ')}.</p>`:''}
${sc?`<div class="card pqenp falta clasf"><div><b>Falta la categoría</b><div class="muted">Sin ella su costo sale como Sin clasificar en Explosión.</div></div></div>${clas}`:''}
<div class="bar">${rec||i.mo||!ed?'':`${car?'':`<div class="apf"><label for="apv">Precio nuevo</label><span class="apw">${unq(`<input class="paco-field num" id="apv" type="number" step="0.01" min="0">`,'$')}</span></div>`}<button class="paco-button primary" id="ap">${car?'Cambiar porcentaje':'Ver impacto y aplicar'}</button>`}<button class="paco-button" id="ed">Editar datos</button>${rec?`<button class="paco-button" data-go="${G({v:'matriz',baseId:b.id,clave:i.clave})}">Ver receta</button>`:faltaReceta(i)?`<button class="paco-button" id="mkrec">Capturar receta</button>`:''}</div>
${sc?'':clas}<p class="note">Se usa en ${usos.length} matri${usos.length===1?'z':'ces'}: ${usos.slice(0,40).map(u=>`<a href="#" data-go="${G({v:'matriz',baseId:b.id,clave:u.clave})}">${esc(u.clave)}</a>`).join(', ')||'ninguna'}${usos.length>40?' y '+(usos.length-40)+' más':''}.</p>
${rec||car?'':`<h2>Cotizaciones</h2><div class="card" style="overflow-x:auto"><table class="cott"><tr><th>Proveedor</th><th class="num">Precio</th><th class="num hide-m">Flete</th><th class="num">Puesto en obra</th><th class="num hide-m">Contra el actual</th><th class="hide-m">Fecha</th><th class="hide-m">Notas</th><th></th></tr>${cot.map(p=>{const k=i.proveedores.indexOf(p),d=difP(i,p);return `<tr><td>${provTx(p)} ${p.actual?'<span class="pill">Actual</span>':''}${origHTML(p)}</td><td class="num">${M(p.precio)}</td><td class="num hide-m">${nv(p)}</td><td class="num"><b>${M(puesto(p))}</b></td><td class="num hide-m">${p.actual?'':!mismoFlete(pa,p)?'<span class="muted">Falta saber el flete</span>':`<span class="${d<0?'neg':d>0?'pos':'muted'}">${d>0?'+':''}${d.toFixed(1)}%</span>`}</td><td class="hide-m">${fmtF(p.fecha)}</td><td class="muted hide-m" style="font-size:12px">${esc(p.nota||'')}</td><td class="cotb">${p.actual?'':`<button class="paco-button" data-usar="${k}">Usar este</button> `}<button class="paco-button" data-cot="${k}">Editar</button>${p.actual?'':` <button class="paco-button ghost" data-del="${k}" aria-label="Quitar">Quitar</button>`}</td></tr>`;}).join('')||'<tr><td class="muted" colspan=8>Sin cotizaciones</td></tr>'}</table></div>
<div class="bar"><button class="paco-button" id="addcot">+ Cotización</button></div>`}
${moInsumoCard(b,i)}${rec||car?'':precHistHTML(es).replace('<div class="card">','<div class="card">'+precGraf(es))}<details class="mas"><summary>Todos los cambios del insumo</summary>${hist(b,i.clave,i.creado)}</details>`;
  moInsumoBind(b,i);clasBind(m,b,i);const ap=$('#ap');const apv=$('#apv');if(ap)ap.onclick=()=>{const t=apv?apv.value.trim():'';if(t&&!(+t>0))return campoErr(apv.closest('.unq').querySelector('input'),'El precio debe ser mayor a cero');const d=r.org?precioOrg(insOrgMapa().get(i.clave)):actualizarPrecio(b,i);if(t&&d){const x=d.querySelector('[name=precio]');x.value=t;x.dispatchEvent(new Event('input',{bubbles:true}));}};if(apv)apv.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();ap.click();}};
  m.querySelectorAll('[data-usar]').forEach(x=>x.onclick=()=>{const q=i.proveedores[+x.dataset.usar];actualizarPrecio(b,i,q);});
  m.querySelectorAll('[data-cot]').forEach(x=>x.onclick=()=>editCot(b,i,i.proveedores[+x.dataset.cot]));
  m.querySelectorAll('[data-del]').forEach(x=>x.onclick=async()=>{const q=i.proveedores[+x.dataset.del];if(!confirm(q.nombre?'¿Quitar la cotización de '+q.nombre+'?':'¿Quitar esta cotización sin proveedor?'))return;i.proveedores.splice(+x.dataset.del,1);audit(b,i.clave,'Cotización quitada',(q.nombre||'Sin proveedor')+' · '+M(q.precio),'—');if(!await save('base',b))return;render();});
  const ac=$('#addcot');if(ac)ac.onclick=()=>editCot(b,i,null);$('#ed').onclick=()=>editInsumo(b,i);
  const mk=$('#mkrec');if(mk)mk.onclick=()=>go({v:'matriz',baseId:b.id,clave:i.clave});if(r.hist){const h=$('#hprec');if(h)setTimeout(()=>h.scrollIntoView({block:'start'}),0);history.replaceState({r:{...r,hist:undefined}},'');}}

// ---------- Matrices ----------
// v0.17.14 · cargos %: se captura 25, se guarda 0.25; la base se elige en la línea
const PC=v=>E.pct(v)+'%';const cantTx=(l,v)=>l.pct?PC(v):v;const cantIn=(x,l)=>l.pct?E.dePct(+x.value):+x.value;
const sobreOpts=v=>Object.entries(E.SOBRE).map(([k,n])=>`<option value="${k}" ${k===v?'selected':''}>${n}</option>`).join('');
const pctCell=(l,k,dis,cls)=>`<span class="pctq"><input class="${cls||'cant'}" type="number" step="any" min="0" data-k="${k}" value="${E.pct(l.cantidad)}" ${dis||''} aria-label="Porcentaje de ${esc(l.clave)}"><b>%</b></span><label class="pcts"><span class="muted">de</span><select class="no-lock" data-sobre="${k}" ${dis||''} aria-label="Se calcula sobre">${sobreOpts(l.base).replace('Mano de obra y trabajos','MO y trabajos')}</select></label>`;
const ponSobre=(l,i,v)=>{if(v===E.sobreDe(null,i))delete l.sobre;else l.sobre=v;};
const lineaDe=(b,x,q)=>{const i=E.ins(b,x);return i&&i.udm==='(%)tr'?{clave:x,cantidad:q!=null?E.dePct(q):E.tasa0(b,i)}:{clave:x,cantidad:q??1};};
const lineaTx=(b,l)=>E.esPct(b,l.clave)?PC(l.cantidad):l.cantidad;
// al elegir un cargo en 'Agregar', el campo de cantidad propone su porcentaje
const ponTasa=(b,k,q)=>{const i=E.ins(b,k),p=i&&i.udm==='(%)tr';if(p)q.value=E.pct(E.tasa0(b,i));else if(q.dataset.p)q.value='';q.dataset.p=p?'1':'';q.setAttribute('aria-label',p?'Porcentaje':'Cantidad');q.title=p?'Porcentaje':'Cantidad';};

// ---------- Búsqueda (lupa) y typeahead ----------
const lupa=(r,ph)=>`<label class="lupa"><span aria-hidden="true">⌕</span><input class="paco-field no-lock" type="search" id="q" placeholder="${ph||'Buscar clave o palabra'}" value="${esc(r.q||'')}" autocomplete="off"></label>`;
function bindLupa(r,ms=200){const qi=$('#q');if(!qi)return;qi.oninput=()=>{history.replaceState({r:{...r,q:qi.value,all:0}},'');clearTimeout(qi._t);qi._t=setTimeout(()=>{render();const n=$('#q');if(n){n.focus();n.setSelectionRange(n.value.length,n.value.length);}},ms);};}
const LIMQ=300;const masBtn=(n,m)=>n>m?`<div class="bar"><button class="paco-button ghost" id="vermas">Mostrar los ${n} resultados</button><span class="muted">Se muestran ${m}; escribe clave o palabra para encontrar más rápido.</span></div>`:'';
function taHTML(id,ph,name){return `<span class="ta"><span class="ta-i" aria-hidden="true">⌕</span><input class="paco-field ta-q" id="${id}_q" placeholder="${ph}" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-label="${ph}"><input type="hidden" id="${id}" ${name?`name="${name}"`:''}><div class="ta-l" role="listbox" hidden></div></span>`;}
// items: ()=>[{clave,desc,udm,...}] · busca por clave o palabras; ↑↓ Enter; muestra 40 mejores de miles
function taBind(root,id,items,onPick,alNuevo){const q=root.querySelector('#'+id+'_q'),h=root.querySelector('#'+id);if(!q)return;const L=q.parentElement.querySelector('.ta-l');let res=[],k=0,tot=0;
  const paint=()=>{L.hidden=false;q.setAttribute('aria-expanded','true');L.innerHTML=res.length?res.map((x,j)=>`<div class="ta-o ${j===k?'on':''}" role="option" data-j="${j}">${tag(x.clave)}<span class="ta-d">${esc(x.desc||'')}</span><span class="ta-u muted">${esc(x.udm||'')}${x.precio!=null&&x.udm!=='(%)tr'?' · '+M(x.precio)+(x.fecha?' · '+fmtF(x.fecha):''):''}</span></div>`).join('')+(tot>res.length?`<div class="ta-m muted">${tot-res.length} más · sigue escribiendo</div>`:''):`<div class="ta-m muted">Nada con «${esc(q.value.trim())}»</div>`;if(alNuevo&&q.value.trim())L.insertAdjacentHTML('beforeend',`<div class="ta-o apu-new" role="option" data-nuevo><b>Crear insumo</b> «${esc(q.value.trim())}»</div>`);const o=L.querySelector('.on');if(o)o.scrollIntoView({block:'nearest'});};
  const show=()=>{const v=q.value.trim();const all=items().filter(E.match(v));tot=all.length;res=E.rank(v,all).slice(0,40);k=0;paint();};
  const close=()=>{L.hidden=true;q.setAttribute('aria-expanded','false');};
  const pick=j=>{const x=res[j];if(!x)return;h.value=x.clave;q.value=x.clave+' · '+(x.desc||'');close();onPick&&onPick(x);};
  q.oninput=()=>{h.value='';show();};q.onfocus=()=>{if(!h.value)show();};q.onblur=()=>setTimeout(close,150);
  q.onkeydown=e=>{if(e.key==='Escape'&&!L.hidden){e.stopPropagation();e.preventDefault();close();return;}if(L.hidden&&e.key==='ArrowDown'){show();e.preventDefault();return;}if(L.hidden)return;
    if(e.key==='ArrowDown'){k=Math.min(k+1,res.length-1);paint();e.preventDefault();}else if(e.key==='ArrowUp'){k=Math.max(k-1,0);paint();e.preventDefault();}else if(e.key==='Enter'){e.preventDefault();pick(k);}};
  L.onmousedown=e=>{if(e.target.closest('[data-nuevo]')){e.preventDefault();close();alNuevo(q.value.trim());return;}const o=e.target.closest('[data-j]');if(o){e.preventDefault();pick(+o.dataset.j);}};}
const GRUPOS=[['MAT','Materiales'],['MO','Mano de obra'],['TRA','Trabajos (destajos)'],['HER','Herramienta'],['CAR','Cargos %'],['EQ','Equipo'],['FLE','Fletes'],['AUX','Auxiliares'],['SUB','Subcontratos'],['CON','Conceptos']];
function matriz(r,m){const b=base(r.baseId);if(E.con(b,r.clave)){go({v:'conceptos',baseId:b.id,q:r.clave,open:r.clave},true);return;}const c=E.ins(b,r.clave);if(!c){go({v:'conceptos',baseId:b.id},true);return;}
  const lin=c.receta||[],ro=!puedeBase(),usan=E.usos(b,c.clave),de=r.de,vuelve=()=>{if(!de){go({v:'insumo',baseId:b.id,clave:c.clave,org:1});return;}go(de.r);const p=de.card&&proy(de.r.proyId);if(p)abrirCard(p,de.card);};
  m.innerHTML=`<div class="crumb">${de?`Matriz de ${esc(de.t)}`:'Insumos'} / <b>Receta de ${esc(c.clave)}</b></div>
<div class="fhead rech"><h1>${esc(c.desc)}</h1><span class="grow"></span><button type="button" class="back" id="rvol">‹ Volver a ${esc(de?de.t:'Insumos')}</button><button type="button" class="paco-button ghost" id="rhis" aria-expanded="${!!r.his}">Historial</button></div>
<div class="chm"><span class="mono">${esc(c.clave)}</span><span>Auxiliar, por ${esc(c.udm)}</span><span>${usan.length?`Se usa en ${usan.length} matri${usan.length===1?'z':'ces'}: ${usan.slice(0,6).map(u=>esc(u.clave)).join(', ')}${usan.length>6?' y más':''}`:'Ninguna matriz lo usa'}</span></div>
${ro||!usan.length?'':'<p class="note">Al cambiar la receta cambia el costo de todas las matrices que la usan.</p>'}${r.his?histMat(b,c,lin):''}<div id="apuw"></div>`;
  $('#rvol').onclick=vuelve;$('#rhis').onclick=()=>keepScroll(()=>go({...r,his:!r.his},true));
  const commit=async(que,a,d)=>{if(lin.length||c.receta)c.receta=lin;audit(b,c.clave,que,a,d);if(!await save('base',b))return;keepScroll(render);};
  apuMount($('#apuw'),b,lin,{ro,udm:()=>c.udm,self:c,sinPU:true,aux:k=>go({v:'matriz',baseId:b.id,clave:k,de:{r,t:c.clave}}),onChange:(q,x,d)=>{commit(q,x,d);return false;}});}

// ---------- Conceptos ----------

// ---------- Conceptos (cada uno con su matriz / APU) ----------
// ---------- v0.17.4 · Editor de matriz tipo APU (nuevo concepto y edición): agrupado, subtotales, buscar/crear insumo en línea ----------
// v0.21 · una sola tabla para la matriz de un concepto, la de uno nuevo y la receta de un auxiliar: mismos grupos (GRUPOS), columnas y nombres.
// o: ro, precio(l,k) = celda de precio, nombre(l) = descripción, udm = unidad del concepto, cls, idcd, vacio
// o.cd0 = PU viejo capturado sin insumos: es el costo mientras la receta siga vacía
// v0.25.10 · NVA = último insumo agregado {id: de qué matriz, k: clave, t}. Se marca en su grupo y se dice junto al buscador
let NVA=null;const ponNva=(id,k)=>{NVA={id,k,t:Date.now()};},esNva=(id,lin)=>NVA&&NVA.id===id&&Date.now()-NVA.t<20000&&lin.length&&lin.at(-1).clave===NVA.k?lin.length-1:-1;
const nvaTx=(b,L,k,pend)=>{const l=L[k];if(!l)return '';const g=(GRUPOS.find(([t])=>t===l.tipo)||[0,'Sin tipo'])[1];return `<p class="nvl" role="status"><span>${pend?'Por aplicar':'Agregado'} en ${g}: <b>${esc(l.ins?.desc||E.con(b,l.clave)?.desc||l.clave)}</b></span> <button type="button" class="lnkb" data-nver>Ver renglón</button></p>`;};
const bindNva=el=>{const x=el.querySelector('[data-nver]'),t=el.querySelector('tr.nva');if(x&&t)x.onclick=()=>{t.scrollIntoView({block:'center'});const i=t.querySelector('input');if(i)i.focus({preventScroll:true});};};
// la descripción hace de título: crece con el texto y Enter la guarda
const titIn=(id,v)=>`<textarea class="paco-field tit" id="${id}" rows="${Math.min(5,Math.max(1,Math.ceil(String(v||'').length/(mob()?30:95))))}">${esc(v)}</textarea>`;
// en el celular el buscador sube para que la lista quepa
const subeLista=e=>{if(mob())e.target.closest('.addl,.apu-add').scrollIntoView({block:'start'});};
const enterGuarda=x=>{x.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();x.blur();}};};
function matTabla(b,L,o){const ro=o.ro,cd=!L.length&&+o.cd0>0?E.r(+o.cd0):E.r(L.reduce((s,l)=>s+l.importe,0)),desc=l=>esc(l.ins?.desc||E.con(b,l.clave)?.desc||'¿clave inexistente?'),und=l=>l.pct?'%':esc(l.ins?.udm||E.con(b,l.clave)?.udm||'');
  const rend=l=>['MO','EQ','TRA'].includes(l.tipo)&&l.cantidad>0&&!l.pct?`<small>Rinde ${qn(E.r(1/l.cantidad))} ${esc(o.udm||'')}/${und(l)}</small>`:'';
  const fila=([l,k])=>`<tr${k===o.nva?' class="nva"':''}><td class="cd">${o.nombre?o.nombre(l,desc(l)):desc(l)}<small>${tag(l.clave)} · ${und(l)}${l.ins?.sinReceta?' · Sin receta':''}</small></td><td class="num">${ro?(l.pct?E.pct(l.cantidad)+'% de '+E.SOBRE[l.base].toLowerCase():qn(l.cantidad)):l.pct?pctCell(l,k,'','cant paco-field sm num'):`<input class="cant paco-field sm num" type="number" step="any" min="0" data-k="${k}" value="${l.cantidad}" aria-label="Cantidad de ${esc(l.clave)}">`}${rend(l)}</td><td class="num">${o.precio?o.precio(l,k):n2(l.costo)}</td><td class="num" data-im="${k}">${n2(l.importe)}</td>${ro?'':`<td class="cx"><button type="button" class="lnkb" data-rm="${k}" aria-label="Quitar ${esc(l.clave)}">Quitar</button></td>`}</tr>`;
  const LK=L.map((l,k)=>[l,k]);let body='';[...GRUPOS,[null,'Sin tipo']].forEach(([t,n])=>{const g=LK.filter(([l])=>t?l.tipo===t:!GRUPOS.some(([z])=>z===l.tipo));if(!g.length)return;body+=`<tr class="cg"><td colspan="3">${n}</td><td class="num" data-gr="${t||''}">${n2(E.r(g.reduce((s,[l])=>s+l.importe,0)))}</td>${ro?'':'<td></td>'}</tr>`+g.map(fila).join('');});
  return `<div class="card"><table class="chm-t ${o.cls||''}"><thead><tr><th>Insumo</th><th class="num">Cantidad</th><th class="num">Precio</th><th class="num">Importe</th>${ro?'':'<th></th>'}</tr></thead><tbody>${body||`<tr><td colspan="${ro?4:5}" class="muted">${o.vacio||'Sin insumos.'}</td></tr>`}</tbody><tfoot><tr><td colspan="3">Costo directo</td><td class="num" ${o.idcd?`id="${o.idcd}"`:''}>${n2(cd)}</td>${ro?'':'<td></td>'}</tr></tfoot></table></div>`;}
const verRec=(l,ok)=>`${n2(l.costo)}<small>${ok?`<button type="button" class="lnkb" data-aux="${esc(l.clave)}">Ver receta</button>`:'De su receta'}</small>`;
const ENB=' (en la base)';
// CON-05 · historial de una matriz: sus cambios, los de este presupuesto y los precios de sus insumos
function histMat(b,c,lin,p){const R=[...(b.historial[c.clave]||[]).map(x=>({...x})),...(p?(p.historial||[]).filter(x=>x.item===c.clave&&!String(x.que).endsWith(ENB)&&!/^Concepto cambiado desde /.test(x.que)).map(x=>({...x})):[])];
  [...new Set(lin.map(l=>l.clave))].forEach(k=>{const i=E.ins(b,k);if(i)precHist([[b,i]]).filter(h=>!h.ini).forEach(h=>R.push({fecha:h.fecha,ts:h.ts,quien:h.quien,que:'Precio de '+i.desc,antes:h.antes,despues:h.despues,nota:h.nota}));});
  R.sort((x,y)=>(y.fecha||'').localeCompare(x.fecha||'')||(y.ts||'').localeCompare(x.ts||''));if(c.creado)R.push({fecha:c.creado.fecha,quien:c.creado.quien,que:'Creado',antes:'—',despues:c.creado.nota||''});
  return `<section class="chist" id="chist"><h3>Historial</h3>${histHTML(R.slice(0,200),{imp:false,vacio:'Sin cambios.'})}</section>`;}
const pieDeB=b=>{const p=S.proyectos.find(x=>x.baseId===b.id);return p?p.pie:E.pieBase(b);};
// la palabra que da nombre a la familia de la clave: la primera que dice algo
const NEXO=new Set(['de','del','la','las','el','los','un','una','en','con','para','por','sin','al','su']);
const famTxt=t=>(E.norm(String(t||'')).split(/[^a-z0-9]+/).find(w=>/^[a-z]{2,}/.test(w)&&!NEXO.has(w))||'').replace(/[^a-z]/g,'').slice(0,5).toUpperCase();
let APU_FOCUS=null;
// v0.25.3 · un insumo creado aquí queda en todas las bases, como en Insumos. o.cb = base con la que se calcula
// o.cerrado = ()=>({desc,udm}): ofrece capturar el precio cerrado de un proveedor como un solo insumo
function apuMount(el,b,lin,o){o=o||{};const nid='apu:'+(o.self?o.self.clave:'nuevo');if(!o.self)NVA=null;const pie=o.pie||pieDeB(b),BB=()=>S.bases;
  const paint=()=>{const L=E.lineas(o.cb?o.cb():b,lin);const cd=!L.length&&+o.cd0>0?E.r(+o.cd0):E.r(L.reduce((s,l)=>s+l.importe,0));const pp=E.pie(cd,pie);const udm=o.udm?o.udm():'',nk=o.ro?-1:esNva(nid,lin);
    el.innerHTML=`<div class="apu"><div class="apu-top"><div><span class="muted">Costo directo</span> <b id="apucd">${M(cd)}</b></div>${o.sinPU?'':`<div><span class="muted">PU con sobrecosto</span> <b id="apupu">${M(pp.pu)}</b></div>`}<span class="grow"></span><span class="muted">${lin.length} ${lin.length===1?'insumo':'insumos'}${udm?' · por '+esc(udm):''}</span>${o.ro?'':`<button type="button" class="linkb" id="apucp">Copiar matriz de…</button>`}</div>
<div id="apucpw" hidden class="apu-cp">${taHTML('apucpk','Busca el concepto cuya matriz quieres copiar')}<button type="button" class="paco-button ghost" id="apucpx">Cancelar</button><div id="apucpv"></div></div>
${o.ro?'':`<div class="apu-add"><span class="ta"><input class="paco-field ta-q" id="apuq" placeholder="Agregar insumo… clave o descripción" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-label="Agregar insumo"><div class="ta-l" role="listbox" hidden></div></span>${o.cerrado&&!lin.length?'<button type="button" class="lnkb apu-cer" id="apucer">Capturar el precio cerrado de un proveedor</button>':''}</div><div id="apunew"></div>`}${nk<0?'':nvaTx(b,L,nk,o.pend)}
${matTabla(b,L,{ro:o.ro,udm,nva:nk,cls:'apu-t',cd0:o.cd0,vacio:+o.cd0>0||o.ro?'Sin insumos.':'Sin insumos. Agrega uno para que tenga PU.',precio:l=>l.pct?`<span class="muted">× ${n2(l.costo)}</span>`:l.ins?.receta?.length?verRec(l,o.links!==false):n2(l.costo),nombre:(l,d)=>o.links===false||!l.ins?d:`<a href="#" data-go="${G({v:'insumo',baseId:b.id,clave:l.clave})}">${d}</a>`})}</div>`;bindNva(el);
    el.querySelectorAll('[data-aux]').forEach(x=>x.onclick=()=>o.aux?o.aux(x.dataset.aux):go({v:'matriz',baseId:b.id,clave:x.dataset.aux}));if(o.ro)return;
    el.querySelectorAll('input.cant[data-k]').forEach(x=>{x.onchange=()=>{const ent=x.dataset.ent;delete x.dataset.ent;const l=lin[+x.dataset.k],e=L[+x.dataset.k];const v=cantIn(x,e);if(x.value===''||!(v>=0)){x.value=e.pct?E.pct(l.cantidad):l.cantidad;return;}if(v===l.cantidad)return;const a=l.cantidad;l.cantidad=v;APU_FOCUS=ent?'q':null;done((e.pct?'Porcentaje de ':'Cantidad de ')+l.clave,cantTx(e,a),cantTx(e,v));};
      x.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();x.dataset.ent=1;x.blur();if(x.isConnected){delete x.dataset.ent;const q=el.querySelector('#apuq');if(q)q.focus();}}};});
    el.querySelectorAll('[data-rm]').forEach(x=>x.onclick=()=>{const l=lin[+x.dataset.rm];lin.splice(+x.dataset.rm,1);APU_FOCUS='q';done('Línea quitada',l.clave+' × '+l.cantidad,'—');});
    el.querySelectorAll('[data-sobre]').forEach(x=>x.onchange=()=>{const l=lin[+x.dataset.sobre],e=L[+x.dataset.sobre];ponSobre(l,e.ins,x.value);done('Base de '+l.clave,E.SOBRE[e.base],E.SOBRE[x.value]);});
    const cw=el.querySelector('#apucpw');el.querySelector('#apucp').onclick=()=>{cw.hidden=false;el.querySelector('#apucpk_q').focus();};el.querySelector('#apucpx').onclick=()=>{cw.hidden=true;};
    taBind(el,'apucpk',()=>b.conceptos.filter(c=>c.lineas&&c.lineas.length&&c!==o.self),x=>{const src=E.con(b,x.clave);if(!src)return;const V=el.querySelector('#apucpv'),SL=E.lineas(b,src.lineas),nn=n=>n+' línea'+(n===1?'':'s');
      V.innerHTML=`<table class="apu-cpt"><tr><th>Insumo de ${esc(src.clave)}</th><th>UdM</th><th class="num">Cantidad</th><th class="num">Importe</th></tr>${SL.map(l=>`<tr><td>${esc(l.ins?.desc||l.clave)}</td><td>${l.pct?'%':esc(l.ins?.udm||'')}</td><td class="num">${l.pct?PC(l.cantidad):qn(l.cantidad)}</td><td class="num">${n2(l.importe)}</td></tr>`).join('')}<tr class="tot"><td colspan="3">Costo directo</td><td class="num">${n2(E.cdConcepto(b,src.clave))}</td></tr></table>${lin.length?`<p class="note">Reemplaza ${lin.length===1?'la línea':'las '+lin.length+' líneas'} que ya tienes en esta matriz.</p>`:''}<button type="button" class="paco-button primary" id="apucps">${lin.length?'Reemplazar con':'Copiar'} ${nn(SL.length)}</button>`;
      V.querySelector('#apucps').onclick=()=>{const a=lin.length;lin.splice(0,lin.length,...JSON.parse(JSON.stringify(src.lineas)));APU_FOCUS='q';o.copied&&o.copied(src);done('Matriz copiada de '+src.clave,a+' líneas',lin.length+' líneas');};});
    // buscador de insumos
    const q=el.querySelector('#apuq'),LL=q.parentElement.querySelector('.ta-l');let res=[],k=0;
    const show=()=>{const v=q.value.trim();if(!v){LL.hidden=true;return;}const all=b.insumos.filter(i=>!o.self||i!==o.self).filter(E.match(v));res=E.rank(v,all).slice(0,30);res.push({nuevo:true});k=0;paintL();};
    const paintL=()=>{LL.hidden=false;q.setAttribute('aria-expanded','true');LL.innerHTML=res.map((x,j)=>x.nuevo?`<div class="ta-o apu-new ${j===k?'on':''}" role="option" data-j="${j}"><b>Crear insumo</b> «${esc(q.value.trim())}»${res.length===1?' <span class="muted">· no hay coincidencias</span>':''}</div>`:`<div class="ta-o ${j===k?'on':''}" role="option" data-j="${j}">${tag(x.clave)}<span class="ta-d">${esc(x.desc||'')}</span><span class="ta-u muted">${esc(x.udm||'')}${x.udm!=='(%)tr'?' · '+M(E.costo(b,x.clave))+(x.fecha&&!(x.receta&&x.receta.length)?' · '+fmtF(x.fecha):''):''}</span></div>`).join('');const on=LL.querySelector('.on');if(on)on.scrollIntoView({block:'nearest'});};
    const close=()=>{LL.hidden=true;q.setAttribute('aria-expanded','false');};
    const pick=j=>{const x=res[j];if(!x)return;close();if(x.nuevo){nuevoIns(q.value.trim());return;}if(x.udm==='(%)tr'&&E.tasa0(b,x)>0)return pon(x.clave);pideCant(x);};
    const pon=(k,v)=>{const nl=lineaDe(b,k,v);lin.push(nl);ponNva(nid,k);APU_FOCUS='q';done('Línea agregada','—',k+' × '+lineaTx(b,nl));};
    // v0.20 · la cantidad se captura antes de que el insumo entre a la matriz: no hay un 1 puesto por fima
    const pideCant=x=>{const W=el.querySelector('#apunew'),p=x.udm==='(%)tr';q.value='';W.innerHTML=`<div class="apu-ni apu-pc"><div class="apu-pcd">${tag(x.clave)} <b>${esc(x.desc)}</b>${p?'':` <span class="muted">${M(E.costo(b,x.clave))} / ${esc(x.udm)}</span>`}</div><div class="fld"><label for="apcq">${p?'Porcentaje':'Cantidad en '+esc(x.udm||'su unidad')}</label><input class="paco-field num" id="apcq" type="number" step="any" min="0"></div><button type="button" class="paco-button primary" id="apcok">Agregar</button><button type="button" class="paco-button ghost" id="apcno">Cancelar</button></div>`;
      const z=W.querySelector('#apcq');z.focus();const no=()=>{W.innerHTML='';q.focus();},ok=()=>{if(!(+z.value>0))return campoErr(z,p?'Pon el porcentaje':'Pon la cantidad');pon(x.clave,+z.value);};
      W.querySelector('#apcok').onclick=ok;W.querySelector('#apcno').onclick=no;W.onkeydown=e=>{if(e.key==='Enter'&&e.target===z){e.preventDefault();e.stopPropagation();ok();}else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();no();}};};
    q.addEventListener('focus',subeLista);q.oninput=show;q.onblur=()=>setTimeout(close,150);
    q.onkeydown=e=>{if(e.key==='Escape'){close();return;}if(LL.hidden){if(e.key==='ArrowDown'||e.key==='Enter'){e.preventDefault();show();}return;}
      if(e.key==='ArrowDown'){k=Math.min(k+1,res.length-1);paintL();e.preventDefault();}else if(e.key==='ArrowUp'){k=Math.max(k-1,0);paintL();e.preventDefault();}else if(e.key==='Enter'){e.preventDefault();pick(k);}};
    LL.onmousedown=e=>{const x=e.target.closest('[data-j]');if(x){e.preventDefault();pick(+x.dataset.j);}};
    const cer=el.querySelector('#apucer');if(cer)cer.onclick=()=>{const x=o.cerrado();nuevoIns(x.desc||'',{tipo:'SUB',udm:x.udm||'',cant:1});};
    const nuevoIns=(txt,pre)=>{const W=el.querySelector('#apunew'),cel=mob();const pareceClave=/^[0-9%][A-Z0-9-]*$/i.test(txt)&&!/\s/.test(txt);const TT=E.TIPOS_INS;
      W.innerHTML=`<div class="apu-ni${cel?' apu-cel':''}"><b>${pre?'Precio cerrado de un proveedor':'Crear insumo'}</b><div class="apu-nig"><div class="fld ni-k" ${cel?'hidden':''}><label>Clave</label><input class="paco-field mono" id="nik" value="${esc(pareceClave?txt.toUpperCase():'')}"></div><div class="fld"><label>Descripción</label><input class="paco-field" id="nid" value="${esc(pareceClave?'':txt)}"></div><div class="fld"><label>Tipo</label><select class="paco-field" id="nit">${TT.map(t=>`<option value="${t}" ${pre&&pre.tipo===t?'selected':''}>${E.TIPOS[t]}</option>`).join('')}</select></div><div class="fld ni-n"><label>UdM</label>${udmIn('id="niu"',pre?pre.udm:'')}</div><div class="fld ni-n"><label>Precio</label><input class="paco-field" id="nip" type="number" step="0.01" min="0" value=""></div><div class="fld ni-p" hidden><label>Porcentaje</label><span class="pctq"><input class="paco-field" id="nipc" type="number" step="any" min="0"><b>%</b></span></div><div class="fld ni-p" hidden><label>Se calcula sobre</label><select class="paco-field" id="nisb">${sobreOpts("tr")}</select></div></div><div class="apu-nig ni2">${catFields()}<div class="fld ni-n"><label>Cantidad en la matriz</label><input class="paco-field num" id="nicq" type="number" step="any" min="0" value="${pre?pre.cant:''}"></div></div>
<div class="apu-nib"><button type="button" class="paco-button primary" id="niok">Crear y agregar</button><button type="button" class="paco-button ghost" id="nino">Cancelar</button><span class="muted">Se guarda en Insumos, para todos los presupuestos.${cel?' La clave se pone sola.':''}</span></div></div>`;
      const $w=s=>W.querySelector(s),kk=$w('#nik');const clasT=()=>{if(cel||pre)bindCat(W,catComun($w('#nit').value),b);};bindCat(W,{},b);clasT();let clasM=false;W.querySelector('.ni2').addEventListener('change',e=>{if(e.target.matches('[name=cat],[name=sub]'))clasM=true;});const sug=claveViva(kk,{bases:[b,...BB()],tipo:()=>E.PREFIJO[$w('#nit').value],desc:()=>$w('#nid').value},pareceClave);
      $w('#nit').onchange=()=>{const p=$w('#nit').value==='CAR';W.querySelectorAll('.ni-n').forEach(x=>x.hidden=p);W.querySelectorAll('.ni-p').forEach(x=>x.hidden=!p);if(!clasM)clasT();sug();};$w('#nid').oninput=sug;sug();if(cel)W.scrollIntoView({block:'start'});($w('#nid').value?$w('#nip'):$w('#nid')).focus();
      $w('#nino').onclick=()=>{W.innerHTML='';q.focus();};
      W.onkeydown=e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'){e.preventDefault();$w('#niok').click();}if(e.key==='Escape'){e.preventDefault();$w('#nino').click();}};
      $w('#niok').onclick=async()=>{const c=kk.value.trim().toUpperCase(),d=$w('#nid').value.trim(),t=$w('#nit').value,car=t==='CAR',u=car?'(%)tr':udmVal($w('#niu').value),p=car?0:+$w('#nip').value||0,pc=E.dePct(+$w('#nipc').value);
        const cq=+$w('#nicq').value,pi_=$w('#nip'),mal=car||t==='AUX'&&!pi_.value.trim()?false:precioMal(pi_);
        const ve=()=>{const f=kk.closest('.ni-k');f.hidden=false;return kk;};if(!c)return campoErr(ve(),'Pon una clave');if([b,...BB()].some(x=>E.ins(x,c)||E.con(x,c)))return campoErr(ve(),'La clave '+c+' ya existe, usa otra');if(!d)return campoErr($w('#nid'),'Pon una descripción');
        if(car&&!(pc>0))return campoErr($w('#nipc'),'Pon el porcentaje');if(!car&&udmMal($w('#niu')))return campoErr($w('#niu'),udmMal($w('#niu')));if(mal)return campoErr(pi_,mal);if(!catOk(W))return;if(!car&&!(cq>0))return campoErr($w('#nicq'),'Pon la cantidad');
        const T=BB(),ni=()=>({clave:c,tipo:t,desc:d,udm:u,cat:$w('[name=cat]').value,sub:$w('[name=sub]').value,precio:p,fecha:hoy(),receta:null,proveedores:p>0?[nuevoP('',p)]:[],creado:{quien:QUIEN,fecha:hoy(),nota:'Capturado a mano en una matriz'},...(car?{pct:pc,sobre:$w('#nisb').value}:{})});for(const x of new Set([b,...T]))x.insumos.push(ni());E.TMAP[c]=t;
        T.forEach(x=>audit(x,c,'Creado','—',d));if(!car)udmGuarda(u);saveFondo(T.map(x=>['base',x]));pon(c,car?undefined:cq);};};
    const f=APU_FOCUS;APU_FOCUS=null;if(f==='q')q.focus();else if(f!=null){const x=el.querySelector(`input.cant[data-k="${f}"]`);if(x){x.focus();x.select();}}};
  const done=(que,a,d)=>{const f=APU_FOCUS;if(o.onChange&&o.onChange(que,a,d)===false)return;APU_FOCUS=f;paint();};
  paint();return {paint};}
function matrizInline(b,c,pie){
  return `<div class="xbody mx"><div class="grid2 mxhead"><div class="fld"><label>Descripción</label><input class="paco-field" id="cdesc" value="${esc(c.desc)}"></div><div class="fld"><label>Unidad</label>${udmIn('id="cudm"',c.udm)}</div></div>
<div id="apuw"></div>
<details class="mas"><summary>Historial</summary>${hist(b,c.clave,c.creado)}</details></div>`;}
function conceptos(r,m){const QM=E.match(r.q);
  const all=(r._p?[baseDe(r._p)]:bs(r)).flatMap(b=>b.conceptos.filter(QM).map(c=>[b,c]));const ord=r.q?E.rank(r.q,all.map(x=>({clave:x[1].clave,x}))).map(y=>y.x):all;const list=ord.slice(0,r.all?1e9:LIMQ);
  const b0=base(isAll(r)?S.bases[0]?.id:r.baseId);const pieOf=b=>{const p=S.proyectos.find(x=>x.baseId===b.id);return p?p.pie:E.pieBase(b);};
  const CMT=r._p?cmtPorClave(r._p):null;const okey=(b,c)=>b.id+':'+c.clave,isOpen=(b,c)=>r.open===c.clave&&(isAll(r)?r.ob===b.id||!r.ob:true);
  m.innerHTML=`<div class="crumb">Conceptos</div><h1>Conceptos</h1><div class="bar">${lupa(r,'Buscar clave o palabra')}<span class="grow"></span><button class="paco-button primary" data-go="${G({v:'nuevoConcepto',baseId:b0.id})}">+ Nuevo concepto</button></div>
<div class="card"><table class="cont"><thead><tr><th>Concepto</th><th class="num">Costo directo</th><th class="num">PU</th></tr></thead><tbody>${list.map(([b,c])=>{const pie=r._p?r._p.pie:pieOf(b),cd=E.cdConcepto(b,c.clave),op=!r._p&&isOpen(b,c),nc=CMT?(CMT[c.clave]||0):0;return `<tr class="click" data-xo="${esc(okey(b,c))}" tabindex="0"><td>${esc(c.desc)}<small class="sec"><span class="mono">${esc(c.clave)}</span> · ${esc(c.udm)}${c.lineas.length?' · '+c.lineas.length+' insumo'+(c.lineas.length===1?'':'s'):r._p&&esCli(r._p)?'':sinInsC(c)?' · '+SIN_INS:' · Sin matriz'}${nc?` · ${nc} comentario${nc===1?'':'s'} pendiente${nc===1?'':'s'}`:''}${r._p&&!soloLectura(r._p)&&(r._p.overrides||{})[c.clave]?' · Ajustado':''}</small></td><td class="num">${M(cd)}</td><td class="num"><b>${M(E.pie(cd,pie).pu)}</b></td></tr>${op?`<tr class="xopen"><td colspan="3">${matrizInline(b,c,pie)}</td></tr>`:''}`;}).join('')||`<tr><td colspan="3" class="muted">${r.q?`Nada con «${esc(r.q)}». ${puedeBase()?'<button class="lnkb" id="ccrea">Crear este concepto</button> · ':''}<button class="lnkb" id="climp">Limpiar la búsqueda</button>`:'Todavía no hay conceptos.'}</td></tr>`}</tbody></table></div>${masBtn(ord.length,list.length)}
<p class="note">${ord.length} conceptos${r.q?' con «'+esc(r.q)+'»':''}. Toca uno para ver su matriz.</p>`;
  bindLupa(r);const cz=$('#ccrea');if(cz)cz.onclick=()=>go({v:'nuevoConcepto',baseId:b0.id,desc:r.q});const cl=$('#climp');if(cl)cl.onclick=()=>go({...r,q:''},true);const vm=$('#vermas');if(vm)vm.onclick=()=>go({...r,all:1},true);
  const tog=(k,force)=>{const [bid,...cl]=k.split(':');const clave=cl.join(':');if(r._p){abrirCard(r._p,clave);return;}keepScroll(()=>{history.replaceState({r:{...r,open:(r.open===clave&&!force)?null:clave,ob:bid}},'');render();});};
  m.querySelectorAll('[data-xo]').forEach(x=>{x.onclick=e=>{if(e.target.closest('button,a'))return;tog(x.dataset.xo);};x.onkeydown=e=>{if(e.target!==x)return;if(e.key==='Enter'||e.key===' '){e.preventDefault();tog(x.dataset.xo);}};});
  const row=!r._p&&list.find(([b,c])=>isOpen(b,c));if(!row)return;const [b,c]=row;const lin=c.lineas;
  const commit=async(que,a,d)=>{audit(b,c.clave,que,a,d);if(!await save('base',b))return;keepScroll(render);};
  const ds=$('#cdesc'),us=$('#cudm');ds.onchange=()=>{const v=ds.value.trim();if(!v||v===c.desc){ds.value=c.desc;return;}const a=c.desc;c.desc=v;commit('Descripción',a,v);};
  us.onchange=async()=>{const v=udmVal(us.value);if(v)await udmGuarda(v);if(!v||v===c.udm){us.value=c.udm;return;}const a=c.udm;c.udm=v;commit('Unidad',a,v);};
  apuMount($('#apuw'),b,lin,{pie:pieOf(b),udm:()=>c.udm,self:c,cd0:c.precio,onChange:(q,a,d)=>{commit(q,a,d);return false;}});}
// H = hoja abierta desde el renglón de Partidas: {p,g,CD,dr,mat,volver(dr),listo()}. r.org = alta en el catálogo, queda en todas las bases
function nuevoConcepto(r,m,H){const org=!H&&r.org,b=baseTodas(org?baseCat():base(r.baseId)),reales=()=>S.bases;const lin=H&&H.dr.lin?JSON.parse(JSON.stringify(H.dr.lin)):[];let copiado=null;
  if(r.pq){go({v:'obra',obraId:r.obraId,tab:'paquetes',pq:r.pq},true);return;}const volver=org?{v:'conceptosorg',q:r.q}:{v:'conceptos',baseId:b.id};
  m.innerHTML=`<div class="crumb">${H?`${esc((obra(H.p.obraId)||{}).nombre||'')} / Presupuesto ${esc(H.p.version||'')} / ${esc(H.g.nombre)} / <b>Nuevo concepto</b>`:`<a href="#" data-go='${G(volver)}'>Conceptos</a> › ${org?'':esc(b.nombre)+' › '}<b>Nuevo concepto</b>`}</div>
<form id="fc" class="fform apuf${mob()?' ncm':''}${H?' nchf':''}" autocomplete="off"><div class="fhead"><button type="button" class="back" ${H?'id="fcvol"':`data-go='${G(volver)}'`}>‹ Volver</button><b>Nuevo concepto</b><span class="grow"></span><span class="faltan" id="fcf"></span><button type="submit" class="paco-button primary" id="fcsave">${H?'Agregar a la partida':'Guardar'}</button></div>
<div class="fbody"><div class="nch nc1${H?' nch5':''}"><div class="fld nc-d"><label>Descripción <em>*</em></label><input class="paco-field" name="desc" id="fcd" placeholder="Muro de block hueco de 12 cm"><div class="kerr" id="fcderr" role="status" hidden></div></div>
<div class="fld nc-u"><label>Unidad <em>*</em></label>${udmIn('name="udm"')}</div>
${H?`<div class="fld"><label>Cantidad <em>*</em></label><input class="paco-field num" name="cant" id="fcq" type="number" step="any" min="0"></div>`:`<div class="fld nc-t"><label>Tipo</label><select class="paco-field" name="tipo"><option value="CON" selected>Concepto</option><option value="AUX">Auxiliar (básico)</option></select></div>`}
<div class="fld nc-k"><label>Clave <em>*</em></label><input class="paco-field mono" name="clave" id="fck"><div class="kerr" id="fckerr" role="alert" hidden></div></div></div>
<div class="dfr g12" id="fcclas" hidden>${catFields()}</div>${mob()?`<p class="note ncmn">La clave se pone sola: <b class="mono" id="fcmk"></b>. ${H?'':'La cantidad se pone en Partidas.'}</p>`:''}<p class="note">El concepto queda en Conceptos y sus insumos en Insumos, disponibles en todos los presupuestos. El PU sale de los insumos: sin ellos se guarda sin PU${H?', queda marcado en la partida y suma 0':''}.</p><div id="fcav" role="status"></div><div id="apuw"></div></div></form>`;
  const F=$('#fc'),K=$('#fck');let sugK=null;const fd=()=>{const x=Object.fromEntries(new FormData(F));x.udm=x.udm.trim()==='(%)tr'?'':udmVal(x.udm);return x;};
  const sug=()=>{(sugK=sugK||claveViva(K,{bases:S.bases,tipo:()=>E.PREFIJO[fd().tipo]||'5',desc:()=>fd().desc},!!(H&&H.dr.kv)||!!K.value))();};
  const kDup=x=>{let k=x.clave.trim().toUpperCase();if(!k)return '';const pf=E.PREFIJO[x.tipo==='AUX'?'AUX':'CON'];if(k[0]!==pf)k=pf+k;return reales().some(y=>E.con(y,k)||E.ins(y,k))?k:'';};
  // nombre repetido: se dice junto al campo y con qué clave está. No impide guardar: un tipo puede llamarse igual que su original
  let NOM=null;const nomN=t=>E.norm(t).replace(/\s+/g,' ').trim(),avisoNom=()=>{const n=nomN($('#fcd').value),e=$('#fcderr');if(!NOM){NOM=new Map();for(const y of S.bases)for(const c of y.conceptos){const q=nomN(c.desc);if(q&&!NOM.has(q))NOM.set(q,c.clave);}}const k=n&&NOM.get(n);e.hidden=!k;e.textContent=k?'Ya hay un concepto con este nombre: '+k:'';};
  const upd=()=>{avisoNom();const x=fd(),dup=kDup(x),ke=$('#fckerr'),nk=ke.dataset.k!==dup;ke.hidden=!dup;if(nk){ke.dataset.k=dup;ke.textContent=dup?'La clave '+dup+' ya existe.':'';}K.classList.toggle('bad',!!dup);const cl=$('#fcclas'),aux=cl&&x.tipo==='AUX',cv=n=>cl.querySelector('[name='+n+']').value;if(cl)cl.hidden=!aux;
    const F_=[['clave',x.clave.trim().length>1],['descripción',x.desc.trim()],['unidad',x.udm],...(H?[['cantidad',x.cant!==''&&+x.cant>=0]]:[]),...(aux?[['categoría',cv('cat')&&cv('cat')!=='__new'],['subcategoría',cv('sub')&&cv('sub')!=='__new']]:[])].filter(z=>!z[1]).map(z=>z[0]);
    if(dup&&nk){const pf=E.PREFIJO[x.tipo==='AUX'?'AUX':'CON'],s=claveSug(S.bases,pf,famTxt(x.desc)||'GEN');ke.insertAdjacentHTML('beforeend',` <button type="button" class="lnkb" id="fcks">Usar ${esc(s)}</button>`);$('#fcks').onclick=()=>{K.value='';K.focus();K.blur();upd();K.focus();};}
    {const mk=$('#fcmk');if(mk)mk.textContent=x.clave.trim()||'escribe la descripción';}$('#fcf').textContent=dup?'Clave repetida':F_.length?'Falta '+F_.join(', '):'';$('#fcsave').disabled=!!F_.length||!!dup;$('#fcsave').classList.toggle('ready',!F_.length);clearTimeout(tAv);tAv=setTimeout(avisoPU,250);};
  // v0.20 · costo muy distinto al de conceptos parecidos (misma unidad y palabras en común): casi siempre es una cantidad mal puesta
  let tAv=0;const avisoPU=()=>{const el=$('#fcav');if(!el||!F.isConnected)return;el.innerHTML='';const x=fd(),cd=lin.length?E.cdMatriz(b,lin):0;if(!(cd>0)||!x.udm)return;const w=[...new Set(E.norm(x.desc).split(/[^a-z0-9]+/).filter(z=>z.length>3))];if(!w.length)return;
    const P=b.conceptos.filter(c=>c.udm===x.udm).map(c=>{const t=E.norm(c.desc);return [w.filter(z=>t.includes(z)).length,c];}).filter(([n])=>n>=Math.min(2,w.length)).sort((a,z)=>z[0]-a[0]).slice(0,8).map(([,c])=>E.cdConcepto(b,c.clave)).filter(v=>v>0).sort((a,z)=>a-z);if(!P.length)return;
    const md=P[P.length>>1];if(cd>md*2||cd<md/2)el.innerHTML=`<p class="note avpu">Costo directo ${M(cd)} por ${esc(x.udm)}. ${P.length===1?'Un concepto parecido cuesta':P.length+' conceptos parecidos cuestan alrededor de'} ${M(md)}. Revisa las cantidades.</p>`;};
  K.oninput=upd;
  F.oninput=e=>{if(e.target.name==='desc')sug();if(e.target.name==='udm')A.paint();if(e.target.closest('#apuw'))return;upd();};
  F.onchange=e=>{if(e.target.name==='tipo'){sug();}upd();};
  const A=apuMount($('#apuw'),b,lin,{udm:()=>fd().udm,links:false,sinPU:org,pie:H&&H.p.pie,cb:H?()=>efBase(baseTodas(base(H.p.baseId)),H.p):null,cerrado:()=>fd(),copied:src=>{copiado=src.clave;},onChange:()=>upd()});
  F.onkeydown=e=>{if(e.key==='Enter'&&e.target.closest('.nch')){e.preventDefault();$('#apuq').focus();}};
  if($('#fcclas'))bindCat($('#fcclas'),{},b);if(r.desc)$('#fcd').value=r.desc;
  if(H){const d=H.dr;$('#fcd').value=d.q||'';F.querySelector('[name=udm]').value=d.u||'';$('#fcq').value=d.c||'';if(d.kv)K.value=d.kv;A.paint();
    $('#fcvol').onclick=()=>{const x=fd(),k=K.value.trim().toUpperCase();H.volver({m:x.desc.trim()||x.udm||lin.length?'nuevo':'buscar',q:x.desc,u:x.udm,c:x.cant,kv:k&&k!==claveSug(S.bases,'5',famTxt(x.desc)||'GEN')?k:'',lin:lin.length?lin:null});};}
  sug();upd();if(H&&H.mat&&$('#apuq')){$('#apuq').focus();$('#apuw').scrollIntoView({block:'nearest'});}else $('#fcd').focus();
  F.onsubmit=async e=>{e.preventDefault();if(e.submitter&&e.submitter.id!=='fcsave')return;const pq=$('#apcq');if(pq)return void campoErr(pq,'Pon la cantidad o cancela este insumo');if($('#nik'))return void campoErr($('#nik').closest('.ni-k').hidden?$('#nid'):$('#nik'),'Termina de crear este insumo o cancélalo');const x=fd();let k=x.clave.trim().toUpperCase();const tipo=x.tipo==='AUX'?'AUX':'CON',pf=E.PREFIJO[tipo];
    if(k&&k[0]!==pf)k=pf+k;if(k.length<2||reales().some(y=>E.con(y,k)||E.ins(y,k))){toast('Clave vacía o repetida');K.focus();return;}
    if(!x.desc.trim()||!x.udm){toast('Falta descripción o unidad');return;}
    if(H){if(!(x.cant!==''&&+x.cant>=0))return void campoErr($('#fcq'),'Pon la cantidad');}
    if(F.inert)return;F.inert=true;try{udmGuarda(x.udm);
    const nota=copiado?'Copiado de '+copiado:'Capturado a mano',L=JSON.parse(JSON.stringify(lin));
    if(H){const p=proy(H.p.id),fuera=altaCon({clave:k,desc:x.desc.trim(),udm:x.udm,lineas:L,creado:{quien:QUIEN,fecha:hoy(),nota:copiado?nota:'Capturado al presupuestar '+(p.nombre||'')+(L.length?'':' · sin precio')}},b);
      if(await ponEnPartida(p,H.g.id,k,+x.cant,true)){H.listo();toast('Agregado '+k+(L.length?'':'. Falta armar su PU'));}else fuera();return;}
    const cr={quien:QUIEN,fecha:hoy(),nota};altaCon(tipo==='AUX'?{clave:k,tipo:'AUX',desc:x.desc.trim(),udm:x.udm,cat:$('#fcclas [name=cat]').value,sub:$('#fcclas [name=sub]').value,precio:0,fecha:hoy(),receta:L,proveedores:[],creado:cr}:{clave:k,desc:x.desc.trim(),udm:x.udm,lineas:L,creado:cr},b);
    saveFondo(S.bases.map(y=>['base',y]));toast(k+' creado');
    if(org)go(tipo==='AUX'?{v:'insumosorg',q:k}:{v:'concepto',clave:k},true);else go(tipo==='AUX'?{v:'matriz',baseId:b.id,clave:k}:{v:'conceptos',baseId:b.id,q:k,open:k},true);}finally{F.inert=false;}};}

// ---------- Proveedores ----------
function nuevoProveedor(){if(!puedeBase()){toast('Tu rol no da de alta proveedores');return;}
  const d=dialog(`<h2 class="paco-dialog-title">Nuevo proveedor</h2><div class="fld w3"><label>Nombre</label><input class="paco-field" name="pnom" maxlength="120" autocomplete="off" placeholder="Proveedor de ejemplo"></div><div class="fld"><label>Contacto (opcional)</label><input class="paco-field" name="cont" maxlength="120"></div><div class="fld"><label>Teléfono (opcional)</label><input class="paco-field" name="tel" inputmode="tel" maxlength="40"></div><div class="fld"><label>Correo (opcional)</label><input class="paco-field" name="correo" inputmode="email" maxlength="120"></div><p class="note">Podrás elegirlo al poner un precio, capturar una cotización o invitar a un paquete.</p>`,async fd=>{
    const f_=n=>d.querySelector('[name='+n+']'),n=fd.pnom.replace(/\s+/g,' ').trim(),c=fd.correo.trim(),ya=provNombres().get(normT(n));
    if(!n)return campoErr(f_('pnom'),'Pon el nombre del proveedor');if(ya)return campoErr(f_('pnom'),ya+' ya está en la lista');
    if(c&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c))return campoErr(f_('correo'),'Revisa el correo');
    const x={id:E.uid(),nombre:n,contacto:fd.cont.trim(),tel:fd.tel.trim(),correo:c,alta:hoy(),quien:QUIEN};PROV.lista.push(x);if(await save('prov',PROV)){toast(n+' agregado');render();}else PROV.lista=PROV.lista.filter(y=>y!==x);},'Guardar');return d;}
function proveedores(r,m){const b=base(r.baseId),P=new Map(),ed=puedeBase();
  const de=n=>{const k=normT(n);return P.get(k)||P.set(k,{n,ct:[],act:0,cot:0,paq:0,gan:0,ult:'',bases:new Set()}).get(k);};
  PROV.lista.forEach(x=>{de(x.nombre).ct=[x.contacto,x.tel,x.correo].filter(Boolean);});
  bs(r).forEach(b=>b.insumos.forEach(i=>(i.proveedores||[]).forEach(p=>{if(!p.nombre)return;const x=de(p.nombre);x.bases.add(b.nombre);p.actual?x.act++:x.cot++;if((p.fecha||'')>x.ult)x.ult=p.fecha;})));
  S.obras.forEach(o=>(o.paquetes||[]).forEach(q=>(q.invit||[]).forEach(v=>{if(!v.nombre)return;const x=de(v.nombre);x.paq++;if(q.ganador&&q.ganador===v.token)x.gan++;if(!x.ct.length)x.ct=[v.contacto,v.correo].filter(Boolean);})));
  const L=[...P.values()].sort((a,c)=>c.act-a.act||(c.cot+c.paq)-(a.cot+a.paq)||a.n.localeCompare(c.n,'es')),z=v=>v||'<span class="muted">0</span>';
  m.innerHTML=`<div class="crumb">Proveedores</div><h1>Proveedores</h1><div class="bar"><span class="grow"></span>${ed?'<button class="paco-button primary" id="npv">+ Nuevo proveedor</button>':''}</div>
<div class="card"><table class="pvt"><tr><th>Proveedor</th><th class="num">Precio actual en</th><th class="num">Cotizaciones</th><th class="num">Paquetes</th><th class="num hide-m">Ganados</th><th class="hide-m">Último precio</th></tr>${L.map(x=>`<tr><td><b>${esc(x.n)}</b>${x.ct.length?`<small class="orig">${x.ct.map(esc).join(' · ')}</small>`:''}</td><td class="num">${z(x.act)}</td><td class="num">${z(x.cot)}</td><td class="num">${z(x.paq)}</td><td class="num hide-m">${z(x.gan)}</td><td class="hide-m">${x.ult?fmtF(x.ult):'<span class="muted">—</span>'}</td></tr>`).join('')||'<tr><td colspan="6" class="muted">Todavía no hay proveedores.</td></tr>'}</table></div>
<p class="note">Precio actual en y Cotizaciones cuentan insumos. Si escribes un proveedor nuevo al poner un precio, también queda aquí.</p>`;const np=$('#npv');if(np)np.onclick=nuevoProveedor;}

// ---------- Proyectos ----------
function proyectos(r,m){const mias=S.obras.filter(veObra),solo=!esStaff()&&mias.length===1&&presDe(mias[0]);
  // el cliente con un solo proyecto entra directo a su presupuesto vigente
  if(solo&&solo.length){const v=solo.find(p=>p.vigente)||solo[0];go({v:'proy',proyId:v.id,tab:'presupuesto'},true);return;}
  const rev=S.proyectos.filter(p=>rolP(p)==='Revisor'&&p.estatus==='En revisión'),pide=esAdmin()?ACC.filter(a=>usr(a.id)&&!S.obras.some(o=>(o.equipo||{})[a.id])):[];
  const xap=esAdmin()?S.obras.flatMap(o=>(o.paquetes||[]).filter(q=>pqEstado(q)==='pro').map(q=>({o,q}))):[];
  m.innerHTML=`<div class="crumb">Proyectos · Constructora Ejemplo</div><h1>Proyectos</h1>
${pide.map(a=>`<div class="card pqenp falta"><div><b>${esc(usr(a.id).nombre)} pide acceso</b><div class="muted">${fmtF(a.fecha)} · todavía no tiene proyecto</div></div><span class="grow"></span><button class="paco-button primary" data-dar="${esc(a.id)}">Asignar proyecto</button></div>`).join('')}
${xap.map(({o,q})=>`<div class="card pqenp falta"><div><b>Por aprobar: ${esc(q.nombre)}, ${esc(o.nombre)}</b><div class="muted">${esc(q.propuesta.quien)} propone a ${esc(((q.invit||[]).find(v=>v.token===q.propuesta.token)||{}).nombre||'')} por ${M(q.propuesta.monto)} sin IVA</div></div><span class="grow"></span><button class="paco-button primary" data-go="${G({v:'obra',obraId:o.id,tab:'paquetes',pq:q.id})}">Revisar</button></div>`).join('')}
${rev.map(p=>`<div class="card pqenp falta"><div><b>Por revisar: ${esc((obra(p.obraId)||{}).nombre||'')} ${esc(p.version)}</b><div class="muted">${M(calcP(base(p.baseId),p).total)} sin IVA</div></div><span class="grow"></span><button class="paco-button primary" data-go="${G({v:'proy',proyId:p.id,tab:'presupuesto'})}">Revisar</button></div>`).join('')}
<div class="bar">${lupa(r,'Buscar proyecto, clave o cliente')}<span class="grow"></span><button class="paco-button primary" id="np">+ Proyecto</button></div>
<div class="card"><table class="prot"><tr><th>Proyecto</th><th>Presupuesto en uso</th><th class="num">Total sin IVA</th></tr>
${(()=>{const f=E.match(r.q),L=S.obras.filter(veObra).filter(o=>f({clave:o.clave,desc:[o.nombre,o.cliente,o.ubicacion].join(' ')}));return L.map(o=>{const ps=presDe(o),v=ps.find(p=>p.vigente),ed=['Admin','Presupuestador'].includes(rolEn(o.id));
  return `<tr class="click" data-go="${G({v:'obra',obraId:o.id})}"><td><b>${esc(o.nombre)}</b><small class="sec">${[o.clave,o.cliente,o.ubicacion].filter(Boolean).map(esc).join(' · ')}</small></td><td>${v?`${esc(v.version)}<small class="sec">${pillE(v.estatus)}</small>`:ps.length?`Ninguno en uso<small class="sec">${ed?'<button class="lnkb" data-elige="'+esc(o.id)+'">Elegir cuál se usa</button>':ps.length+' guardados'}</small>`:`Sin presupuesto${ed?`<small class="sec"><button class="lnkb" data-crea="${esc(o.id)}">Crear presupuesto</button></small>`:''}`}</td><td class="num">${v?M(calcP(base(v.baseId),v).total):''}</td></tr>`;}).join('')||`<tr><td colspan="3" class="muted">${r.q?`Nada con «${esc(r.q)}». <button class="lnkb" id="climp">Limpiar la búsqueda</button>`:'Sin proyectos.'}</td></tr>`;})()}</table></div>`;
  bindLupa(r);const clq=$('#climp');if(clq)clq.onclick=()=>go({...r,q:''},true);
  m.querySelectorAll('[data-crea]').forEach(x=>x.onclick=e=>{e.stopPropagation();const o=obra(x.dataset.crea);go({v:'obra',obraId:o.id});nuevoPresupuesto(o);});
  m.querySelectorAll('[data-elige]').forEach(x=>x.onclick=e=>{e.stopPropagation();go({v:'obra',obraId:x.dataset.elige});});
  m.querySelectorAll('[data-dar]').forEach(x=>x.onclick=()=>asignarRol(usr(x.dataset.dar)));
  
  $('#np').onclick=nuevoProyecto;}
// clave propuesta: iniciales del nombre y consecutivo; si se repite, la siguiente libre
const claveOcup=k=>S.obras.some(o=>String(o.clave).toUpperCase()===k);
function claveLibre(k){const m=k.match(/^(.*?)(\d+)$/),pre=m?m[1]:k+'-',w=m?m[2].length:2;let n=m?+m[2]:0;do n++;while(claveOcup(pre+String(n).padStart(w,'0')));return pre+String(n).padStart(w,'0');}
function claveProy(nom){const w=E.norm(nom).toUpperCase().split(/[^A-Z0-9]+/).filter(x=>x&&!/^(DE|DEL|LA|EL|LOS|LAS|Y|EN)$/.test(x));if(!w.length)return '';return claveLibre((w.length>1?w.slice(0,3).map(x=>x[0]).join(''):w[0].slice(0,3))+'-00');}
function nuevoProyecto(){const d=dialog(`<h2 class="paco-dialog-title">Nuevo proyecto</h2><div class="fld"><label>Nombre</label><input class="paco-field" name="nombre" autocomplete="off"></div><div class="fld"><label>Clave</label><input class="paco-field" name="clave" autocomplete="off"><small class="muted ayu">Se propone con el nombre. Puedes cambiarla.</small></div>
<div class="fld"><label>Cliente (opcional)</label><input class="paco-field" name="cliente"></div><div class="fld"><label>Ubicación (opcional)</label><input class="paco-field" name="ubicacion"></div>`,async fd=>{
    const clave=(fd.clave||'').trim().toUpperCase(),nombre=(fd.nombre||'').trim();if(!nombre)return campoErr(N,'Pon el nombre');if(!clave)return campoErr(K,'Pon la clave');
    if(claveOcup(clave)){campoErr(K,'La clave '+clave+' ya existe. ');const s=claveLibre(clave),b=document.createElement('button');b.type='button';b.className='lnkb';b.id='clib';b.textContent='Usar '+s;b.onclick=()=>{K.value=s;mano=true;K.dispatchEvent(new Event('input',{bubbles:true}));K.focus();};K.nextElementSibling.append(b);return false;}
    const o={id:E.uid(),clave,nombre,cliente:(fd.cliente||'').trim(),ubicacion:(fd.ubicacion||'').trim(),equipo:{},creado:{quien:QUIEN,fecha:hoy()}};S.obras.push(o);if(!await save('obra',o))return;go({v:'obra',obraId:o.id});},'Crear');
  let mano=false;const N=d.querySelector('[name=nombre]'),K=d.querySelector('[name=clave]');N.oninput=()=>{if(!mano)K.value=claveProy(N.value);};K.addEventListener('input',()=>{mano=!!K.value.trim();});}
let OBED=null;// proyecto cuyo encabezado se está editando
function obraView(r,m){const o=obra(r.obraId);if(!o||!veObra(o)){go({v:'proyectos'},true);return;}const ps=presDe(o),rolO=rolEn(o.id),OT=['presupuestos',...(rolO!=='Cliente'?['paquetes','config']:[])];const tab=OT.includes(r.tab)?r.tab:'presupuestos',enPq=tab==='paquetes'&&r.pq&&(o.paquetes||[]).some(q=>q.id===r.pq);if(OBED&&(OBED!==o.id||tab==='paquetes'))OBED=null;const pEd=['Admin','Presupuestador'].includes(rolO);
  const head=`<div class="crumb"><a href="#" data-go="${G({v:'proyectos'})}">Proyectos</a>${tab==='paquetes'?` / <a href="#" data-go="${G({v:'obra',obraId:o.id})}">${esc(o.nombre)}</a>`:''}${enPq?` / <a href="#" id="pqback" data-go="${G({v:'obra',obraId:o.id,tab:'paquetes'})}">Paquetes</a>`:''}</div>${enPq?'':`${OBED&&pEd?`<h1 class="sr">${esc(o.nombre)}</h1><form class="obed" id="obed"><div class="fld ob-k"><label>Clave</label><output class="rotx">${esc(o.clave)}</output></div><div class="fld ob-n"><label for="obn">Nombre</label><input class="paco-field" id="obn" value="${esc(o.nombre)}"></div><div class="fld"><label for="obc">Cliente</label><input class="paco-field" id="obc" value="${esc(o.cliente)}"></div><div class="fld"><label for="obu">Ubicación</label><input class="paco-field" id="obu" value="${esc(o.ubicacion)}"></div><div class="ob-b"><button class="paco-button primary" type="submit">Guardar</button><button class="paco-button ghost" type="button" id="obx">Cancelar</button></div></form>`:`<h1>${tab==='paquetes'?'Paquetes':esc(o.nombre)}</h1>
<p class="note obsub">${esc(o.clave)} · ${[o.cliente&&'Cliente: '+esc(o.cliente),o.ubicacion&&'Ubicación: '+esc(o.ubicacion)].filter(Boolean).join(' · ')||'Sin cliente ni ubicación'}${['Admin','Presupuestador'].includes(rolO)?' · <a href="#" id="edo">Editar</a>':''}</p>`}
<div class="tabs">${[['presupuestos','Presupuestos ('+ps.length+')'],['paquetes','Paquetes ('+(o.paquetes||[]).length+')'],['config','Configuración']].filter(([k])=>OT.includes(k)&&OT.length>1).map(([k,l])=>`<button class="${k===tab?'on':''}" data-ot="${k}">${l}</button>`).join('')}</div>`}`;
  const bindHead=()=>{if(enPq)return;m.querySelectorAll('[data-ot]').forEach(x=>x.onclick=()=>go({v:'obra',obraId:o.id,tab:x.dataset.ot},true));
  const ed_=$('#edo');if(ed_)ed_.onclick=e=>{e.preventDefault();OBED=o.id;if(tab==='paquetes')go({v:'obra',obraId:o.id});else render();OBED=o.id;const n=$('#obn');if(n){n.focus();n.select();}};
  const fo=$('#obed');if(fo){const sale=()=>{OBED=null;render();};$('#obx').onclick=sale;fo.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();sale();}};
    fo.onsubmit=async e=>{e.preventDefault();const n=$('#obn').value.trim();if(!n)return void campoErr($('#obn'),'Pon el nombre');o.nombre=n;o.cliente=$('#obc').value.trim();o.ubicacion=$('#obu').value.trim();OBED=null;if(await save('obra',o)){render();toast('Guardado');}};}};
  if(tab==='config'){obraConfig(o,m,head);bindHead();return;}
  if(tab==='paquetes'){obraPaq(o,m,head,r);bindHead();return;}
  const vg=ps.find(p=>p.vigente),apr=ps.find(p=>soloLectura(p)),verC=rolO!=='Cliente';// v0.25.9 · el cliente solo ve el precio
  if(!ps.length){m.innerHTML=head+`<div class="card pqvac"><b>Este proyecto todavía no tiene presupuesto</b>${pEd?`<p class="muted">Empieza en blanco, copia otro o trae tu Excel.</p><div class="bar"><button class="paco-button primary" id="npr">Crear presupuesto</button><button class="paco-button" id="impx">Importar de Excel</button></div>`:''}</div>`;}
  else m.innerHTML=head+`<div class="bar"><b>Presupuestos</b><span class="grow"></span>${pEd?'<button class="paco-button" id="impx">Importar de Excel</button><button class="paco-button primary" id="npr">+ Presupuesto</button>':''}</div>
${!vg?'<p class="note avuso">Ningún presupuesto está en uso. Elige uno: es el que cuenta en la lista de proyectos y en Paquetes.</p>':!soloLectura(vg)?`<p class="note avuso"><b>${esc(vg.version)} está en uso y no está aprobado</b> (${esc(vg.estatus||'Borrador')}).${apr?` El aprobado es ${esc(apr.version)}.`:''}</p>`:''}
<div class="card verw"><table class="verst"><tr><th>Versión</th><th>Estatus</th>${verC?'<th class="num">Costo directo</th><th class="num">Sobrecosto</th>':''}<th class="num">${verC?'Precio al cliente':'Precio'}, sin IVA</th><th class="hide-m">Fecha</th><th></th></tr>
${ps.map(p=>{const x=calcP(base(p.baseId),p);return `<tr class="click" data-go="${G({v:'proy',proyId:p.id,tab:'presupuesto'})}"><td><b>${esc(p.version)}</b><div class="muted" style="font-size:12px">${esc(p.nombre)}</div></td><td><span class="stl">${pillE(p.estatus)}${p.vigente?'<span class="est est-verde">En uso</span>':''}</span></td>${verC?`<td class="num vcif" data-l="Costo directo">${M(x.cd)}</td><td class="num vcif" data-l="Sobrecosto">${M(E.r(x.total-x.cd))}</td>`:''}<td class="num vcif" data-l="${verC?'Precio al cliente':'Precio'}, sin IVA">${M(x.total)}<small class="sec">Con IVA <span class="mono">${M(x.conIva)}</span></small></td><td class="hide-m">${fmtF(p.fecha)}</td><td class="num">${p.vigente||!pEd?'':`<button class="paco-button ghost" data-vig="${p.id}">Poner en uso</button>`}</td></tr>${p===vg?realProy(p):''}`;}).join('')}</table></div>
<p class="note">El presupuesto en uso es el que cuenta en la lista de proyectos y en Paquetes. Solo hay uno por proyecto.</p>`;
  m.querySelectorAll('[data-vig]').forEach(x=>x.onclick=async e=>{e.stopPropagation();await marcarVigente(proy(x.dataset.vig));render();});
  bindHead();
  const np_=$('#npr');if(np_)np_.onclick=()=>nuevoPresupuesto(o);const ix_=$('#impx');if(ix_)ix_.onclick=()=>eligeExcel((n,rows)=>importarPres(o,null,n,rows));}
// ---------- Configuración del proyecto: hereda de la organización, se sobrescribe campo por campo ----------
const PKS=[['io','Indirectos de oficina','Costo directo'],['ic','Indirectos de campo','Costo directo'],['fin','Financiamiento','Subtotal (CD + indirectos)'],['util','Utilidad','Subtotal (CD + indirectos)'],['adic','Cargos adicionales','Subtotal (CD + indirectos)']];
const orgVal=()=>({...E.pieBase(null),vista:'cd'});
function cfgObra(o){const c=(o&&o.cfg)||{},g=orgVal(),v={},src={};['io','ic','fin','util','adic','iva','vista'].forEach(k=>{const own=c[k]!==undefined&&c[k]!==null&&c[k]!==''&&!(k==='vista'&&c[k]===g.vista);v[k]=own?c[k]:g[k];src[k]=own?'proyecto':'org';});
  const bOk=c.baseId&&base(c.baseId);v.baseId=bOk?c.baseId:(S.bases[0]||{}).id;src.baseId=bOk?'proyecto':'org';v.pie={io:+v.io,ic:+v.ic,fin:+v.fin,util:+v.util,adic:+v.adic,iva:+v.iva};return {v,src,g};}
function pieProyecto(o,b){const x=cfgObra(o);return {...E.pieBase(b),...Object.fromEntries(Object.entries(x.v.pie).filter(([k])=>x.src[k]==='proyecto'))};}
const CFPAB=new Set();
// recuerda qué secciones están abiertas al repintar
const anotaAb=(d,s,k)=>{d.querySelector('summary').addEventListener('click',()=>{d.open?s.delete(k):s.add(k);});};
// v0.23 · la unidad va dentro del campo: $ al inicio, % o días al final
const unq=(inp,u)=>u==='txt'||!u?inp:`<span class="unq${u==='$'?' pre':u==='%'?' u1':''}">${inp}<i>${u}</i></span>`;
function obraConfig(o,m,head){const ed=['Admin','Presupuestador'].includes(rolEn(o.id));const {v,src,g}=cfgObra(o);const dis=ed?'':'disabled';
  // v0.23 · primero lo que esta obra tiene distinto; lo heredado queda cerrado. Un solo Restablecer, el de cada renglón
  const fg=fsrOrg(),fv=fsrDe(o),fown=(o.cfg&&o.cfg.fsr)||{},MOK=!!MO,FU=Object.fromEntries(FSRK.flatMap(g=>g[1]).map(([k,,u])=>[k,u]));
  const VT={sc:'Con sobrecosto',cd:'Costo directo'},FI=[...PKS.map(([k,l,s])=>({k,l,s:s.startsWith('Subtotal')?'Sobre subtotal':'Sobre costo directo',t:'pk'})),{k:'iva',l:'IVA',t:'pk'},{k:'vista',l:'Precios al abrir',t:'v'},...(MOK?['clima','cost','enf','otros','rt','isn','isnEdo','uma'].map(k=>({k,l:FSRL[k],s:'Factor de salario real',t:'fo'})):[])].map(x=>({...x,own:x.t==='fo'?x.k in fown:src[x.k]==='proyecto'}));
  const cam=x=>x.t==='v'?`<select class="paco-field" id="pc-vista" aria-label="${x.l}" ${dis}>${Object.entries(VT).map(([k,l])=>`<option value="${k}" ${v.vista===k?'selected':''}>${l}</option>`).join('')}</select>`:x.t==='pk'?unq(`<input class="paco-field num" type="number" step="0.01" min="0" data-pk="${x.k}" value="${v[x.k]}" aria-label="${x.l}" ${dis}>`,'%'):x.k==='isnEdo'?`<input class="paco-field" data-fo="${x.k}" value="${esc(fv[x.k])}" aria-label="${esc(x.l)}" ${dis}>`:unq(`<input class="paco-field num" type="number" step="any" min="0" data-fo="${x.k}" value="${fv[x.k]}" aria-label="${esc(x.l)}" ${dis}>`,FU[x.k]);
  const org_=x=>x.t==='v'?VT[g.vista]:x.t==='pk'?g[x.k]+'%':FU[x.k]==='txt'?esc(fg[x.k]):FU[x.k]==='$'?M(fg[x.k]):esc(fg[x.k])+(FU[x.k]==='%'?'%':' '+FU[x.k]);
  const tab=L=>`<table class="cfpt"><thead><tr><th>Valor</th><th class="num">Este proyecto</th><th class="num">Organización</th></tr></thead><tbody>${L.map(x=>`<tr><td>${esc(x.l)}${x.s?`<small class="sec">${x.s}</small>`:''}</td><td class="num">${cam(x)}</td><td class="num">${org_(x)}${x.own&&ed?`<small class="sec"><button class="lnkb" ${x.t==='fo'?'data-frs':'data-rs'}="${x.k}">Restablecer</button></small>`:''}</td></tr>`).join('')}</tbody></table>`;
  const OW=FI.filter(x=>x.own),HP=FI.filter(x=>!x.own&&x.t!=='fo'),HF_=FI.filter(x=>!x.own&&x.t==='fo'),c0=MOK&&MO.categorias[0],nOwn=OW.length;const ps=presDe(o);const dist=ps.filter(p=>!soloLectura(p)&&[...PKS.map(x=>x[0]),'iva'].some(k=>+p.pie[k]!==+v.pie[k]));
  const dt=(k,t,L)=>L.length?`<details class="card cfpd" data-cfp="${k}" ${CFPAB.has(k)?'open':''}><summary><b>${t}</b><span class="muted">${L.length===1?'1 valor igual':L.length+' valores iguales'} a la organización</span></summary>${tab(L)}</details>`:'';
  const fsc=[E.fsc(v.pie),E.fsc(g)].map(x=>x.toFixed(4)),srl=c0?[fv,fg].map(f=>n4(E.fsr(c0.salario,f).fsr)):[],igual=(a,b)=>a===b?'':`, organización ${b}`;
  m.innerHTML=head+`<div class="cfp no-lock">
<div class="card pqenp"><div><b>${nOwn?`${nOwn} valor${nOwn>1?'es distintos':' distinto'} a la organización`:'Todo igual a la organización'}</b><div class="muted">Factor de sobrecosto <b id="pc-fsc">${fsc[0]}</b><span id="pc-fso">${igual(...fsc)}</span>${c0&&srl[0]!==srl[1]?`. Salario real de ${esc(c0.nombre)} <b>${srl[0]}</b>, organización ${srl[1]}`:''}.</div>
<div class="muted">${!ps.length?'El primer presupuesto que crees tomará estos valores.':dist.length?`${dist.map(p=>esc(p.version)).join(', ')} ${dist.length===1?'usa':'usan'} otro pie de precio. Los aprobados o contratados no cambian.`:'Los presupuestos abiertos ya usan este pie de precio.'}</div></div><span class="grow"></span>${dist.length&&ed?`<button class="paco-button primary" id="pc-apl">Aplicar a ${dist.length===1?esc(dist[0].version):dist.length+' presupuestos'}</button>`:''}</div>
${nOwn?`<div class="card">${tab(OW)}</div>`:''}${dt('pie','Pie de precio, IVA y vista',HP)}${dt('fsr','Factor de salario real',HF_)}</div>`;
  m.querySelectorAll('[data-cfp]').forEach(d=>anotaAb(d,CFPAB,d.dataset.cfp));
  if(MOK)moObraBind(o,m,ed);if(!ed){m.querySelectorAll('.cfp input,.cfp select').forEach(comoTexto);return;}
  const put=async(k,val,lbl)=>{o.cfg={...(o.cfg||{})};if(val===undefined)delete o.cfg[k];else o.cfg[k]=val;if(!Object.keys(o.cfg).length)delete o.cfg;if(!await save('obra',o))return;render();};
  // v0.23.1 · un valor inválido no calcula, no se guarda y no deja aplicar; el error va junto al campo. El tiempo: campoErr se quita solo al teclear
  const revisa=()=>{const M_=[...m.querySelectorAll('[data-pk],[data-fo]:not([data-fo=isnEdo])')].filter(malCero),a=$('#pc-apl');if(a)a.disabled=M_.length>0;
    const t={...v.pie};m.querySelectorAll('[data-pk]').forEach(y=>{if(y.dataset.pk in t&&!malCero(y))t[y.dataset.pk]=+y.value;});const f=E.fsc(t).toFixed(4);$('#pc-fsc').textContent=f;$('#pc-fso').textContent=igual(f,fsc[1]);};
  m.querySelectorAll('[data-pk],[data-fo]:not([data-fo=isnEdo])').forEach(x=>['input','change'].forEach(ev=>x.addEventListener(ev,()=>{revisa();setTimeout(()=>{if(!x.isConnected||!malCero(x))return;const f=document.activeElement;campoErr(x,'Pon cero o más');if(ev==='change'&&f&&f!==x&&f!==document.body)f.focus();});})));
  m.querySelectorAll('[data-pk]').forEach(x=>x.onchange=()=>{const k=x.dataset.pk;if(malCero(x))return;const n=+x.value;put(k,n===+g[k]?undefined:n);});
  $('#pc-vista').onchange=e=>put('vista',e.target.value===g.vista?undefined:e.target.value);
  m.querySelectorAll('[data-rs]').forEach(x=>x.onclick=()=>{put(x.dataset.rs,undefined);toast('Restablecido al valor de la organización');});
  // mismo patrón que Mano de obra: se ve el antes y después de cada presupuesto y luego se aplica
  const ap=$('#pc-apl');if(ap)ap.onclick=()=>{const L=dist.map(p=>{const np=pieProyecto(o,base(p.baseId)),a=calcP(base(p.baseId),p).total,d=calcP(base(p.baseId),{...p,pie:{...p.pie,...np},arbol:structuredClone(p.arbol)}).total;return {p,np,a,d};});
    dialog(`<h2 class="paco-dialog-title">Aplicar el pie de precio del proyecto</h2><div class="card"><table><tr><th>Presupuesto</th><th class="num hd">Antes</th><th class="num">Después</th><th class="num">Dif.</th></tr>${L.map(x=>{const y=E.r(x.d-x.a);return `<tr><td>${esc(x.p.version)}<small class="sec">${[...PKS,['iva','IVA']].filter(([k])=>+x.p.pie[k]!==+x.np[k]).map(([k,l])=>`${l} ${x.p.pie[k]}% → ${x.np[k]}%`).join('. ')}</small><small class="sec hm">Antes ${M(x.a)}</small></td><td class="num hd">${M(x.a)}</td><td class="num">${M(x.d)}</td><td class="num"><span class="${y>0?'pos':y<0?'neg':''}">${y>0?'+':''}${M(y)}</span></td></tr>`;}).join('')}</table></div><p class="note">Totales sin IVA. Los aprobados o contratados no cambian.</p>`,async()=>{
      for(const {p,np,a} of L){verTot(p,a);[...PKS,['iva','IVA']].forEach(([k,l])=>{if(+p.pie[k]!==+np[k]){logP(p,'Pie de precio',l,p.pie[k]+'%',np[k]+'% (proyecto)');p.pie[k]=np[k];}});if(!await save('proy',p))return;}toast('Pie de precio aplicado a '+(L.length===1?L[0].p.version:L.length+' presupuestos'));render();},'Aplicar');};}
async function marcarVigente(p){TOTV=null;const L=[];for(const x of S.proyectos.filter(x=>x.obraId===p.obraId&&x.vigente&&x!==p)){x.vigente=false;logP(x,'Presupuesto','Dejó de estar en uso','','');L.push(['proy',x]);}
  if(!p.vigente){p.vigente=true;logP(p,'Presupuesto','Quedó en uso','','');L.push(['proy',p]);const o=obra(p.obraId),b=S.bases.find(x=>x.id===p.baseId);if(o&&b&&!soloLectura(p)&&traePaq(o,b))L.unshift(['base',b]);}if(!await saveAll(L))return;toast(p.version+' queda en uso');}
function duplicarPres(src,o,version,baseId){const c=JSON.parse(JSON.stringify(src));c.id=E.uid();c.obraId=o.id;c.version=version;c.nombre=o.clave+' · '+o.nombre+' · '+version;c.estatus='Borrador';c.vigente=false;c.fecha=hoy();delete c.congelado;delete c.desde;if(congelado(src))c.desde={id:src.id,version:src.version,estatus:src.estatus,total:calcP(null,src).total};
  if(baseId&&baseId!==c.baseId){c.baseId=baseId;}const idm={};E.walk(c.arbol,n=>{const nid=E.uid();idm[n.id]=nid;n.id=nid;});(c.comentarios||[]).forEach(x=>{if(x.ref&&idm[x.ref.id])x.ref={...x.ref,id:idm[x.ref.id]};});c.historial=[];c.creado={quien:QUIEN,fecha:hoy(),nota:'Duplicado de la versión '+src.version};return c;}
// v0.21 · un solo formato para nombrar versiones: v1, v2, v3…
const verSug=o=>{const ps=presDe(o);return 'v'+(Math.max(ps.length,...ps.map(p=>+((/^v(\d+)$/i.exec(String(p.version||'').trim())||[])[1]||0)))+1);};
const verOcup=(o,v)=>presDe(o).some(p=>String(p.version||'').trim().toLowerCase()===v.toLowerCase());
const verErr=(d,o,v)=>!v?campoErr(d.querySelector('[name=version]'),'Pon la versión'):verOcup(o,v)?campoErr(d.querySelector('[name=version]'),v+' ya existe en este proyecto. Usa '+verSug(o)):true;
async function guardaPres(o,p){if(!S.proyectos.some(x=>x.obraId===o.id&&x.vigente))p.vigente=true;S.proyectos.push(p);if(!await save('proy',p))return false;go({v:'proy',proyId:p.id,tab:'presupuesto'});return true;}
function nuevoPresupuesto(o,desde){const ps=S.proyectos.filter(p=>puedeEditarP(p)||rolP(p)==='Revisor');
  const d=dialog(`<h2 class="paco-dialog-title">Nuevo presupuesto · ${esc(o.nombre)}</h2>
<div class="opcs" role="radiogroup" aria-label="Cómo empezar"><label class="opc"><input type="radio" name="modo" value="blanco" ${desde?'':'checked'}><span><b>En blanco</b><small>Sin partidas ni conceptos</small></span></label><label class="opc"><input type="radio" name="modo" value="copiar" ${desde?'checked':''} ${ps.length?'':'disabled'}><span><b>Copiar</b><small>${ps.length?'Parte de otro presupuesto':'Todavía no hay otro que copiar'}</small></span></label></div>
<div class="fld"><label>Versión</label><input class="paco-field" name="version" value="${esc(verSug(o))}"></div>
<div class="fld" id="npo"><label>Copiar de</label><select class="paco-field" name="origen"><option value="">Elige el presupuesto</option>${ps.map(p=>`<option value="${p.id}" ${desde&&desde.id===p.id?'selected':''}>${esc(obra(p.obraId)?.nombre||'')} · ${esc(p.version)} (${esc(p.estatus)})</option>`).join('')}</select></div>
<div id="npx" class="note" role="status"></div>`,async fd=>{
    const version=(fd.version||'').trim(),B0=cfgObra(o).v.baseId;let p;if(fd.modo==='copiar'&&!fd.origen)return campoErr(d.querySelector('[name=origen]'),'Elige el presupuesto');if(verErr(d,o,version)!==true)return false;
    if(fd.modo==='copiar'){const sp=proy(fd.origen),ob=base(sp.baseId);const nb=JSON.parse(JSON.stringify(ob));nb.id=E.uid();nb.nombre='Datos de '+o.clave+' · '+version;nb.nota='copiados de '+(obra(sp.obraId)?.clave||'')+' · '+sp.version+' el '+fmtF(hoy());nb.orden=S.bases.length;nb.creado={quien:QUIEN,fecha:hoy()};S.bases.push(nb);traePaq(o,nb);if(!await save('base',nb))return;p=duplicarPres(sp,o,version,nb.id);}
    else{const b0=base(B0);if(traePaq(o,b0)&&!await save('base',b0))return;p=presBlanco(o,version,b0.id);}
    await guardaPres(o,p);},'Crear');
  const og=d.querySelector('[name=origen]');const sync=()=>{const c=d.querySelector('[name=modo]:checked').value==='copiar',s=c&&proy(og.value);d.querySelector('#npo').hidden=!c;const pi=cfgObra(o).v;let h;
    if(!c)h=`Toma el pie de precio del proyecto: factor ${E.fsc(pi.pie).toFixed(4)}, IVA ${pi.iva}%.`;
    else if(!s)h='Elige cuál copiar para ver qué trae.';
    else{let g=0,k=0;E.walk(s.arbol,n=>n.tipo==='grupo'?g++:k++);const t=calcP(base(s.baseId),s).total,z=JSON.parse(JSON.stringify(s));delete z.congelado;z.estatus='Borrador';const t2=calcP(base(s.baseId),alDia(z)).total;h=`Se copian <b>${g} partida${g===1?'':'s'} y ${k} concepto${k===1?'':'s'}</b> con sus cantidades, matrices, precios y pie de precio. El original suma <b>${M(t)}</b> sin IVA${Math.abs(t2-t)>=0.005?`; con los precios de hoy la copia empieza en <b>${M(t2)}</b>`:''}. Lo que cambies aquí no cambia el original.`;}
    d.querySelector('#npx').innerHTML=h;};d.querySelectorAll('[name=modo]').forEach(x=>x.addEventListener('change',sync));og.addEventListener('change',sync);sync();}
const presBlanco=(o,version,baseId)=>({id:E.uid(),obraId:o.id,nombre:o.clave+' · '+o.nombre+' · '+version,baseId,version,estatus:'Borrador',vigente:false,fecha:hoy(),pie:pieProyecto(o,base(baseId)),historial:[],arbol:[],creado:{quien:QUIEN,fecha:hoy(),nota:'En blanco'}});
// ---------- v0.21 · importar un presupuesto de Excel: un renglón sin cantidad ni precio es una partida ----------
function eligeExcel(fn){const i=document.createElement('input');i.type='file';i.accept='.xlsx,.csv';i.id='impxf';i.hidden=true;document.body.append(i);i.onchange=async()=>{const f=i.files[0];i.remove();if(!f)return;let rows;try{rows=await leerTabla(f);}catch(e){console.error(e);toast('No pude leer ese archivo. Usa .xlsx o .csv');return;}fn(f.name,rows);};i.click();}
// costo directo que, con este pie, da el PU de venta tecleado
const cdDePu=(pu,pie)=>{let cd=E.r(pu/E.fsc(pie));for(const d of [0,0.01,-0.01,0.02,-0.02]){const t=E.r(cd+d);if(E.pie(t,pie).pu===E.r(pu))return t;}return cd;};
// v0.24.2 · precio de una celda: solo cuenta un número mayor a cero. Vacío, texto, 0 o negativo regresa 0 y el renglón se marca Sin precio
const precioX=v=>{const t=typeof v==='number'?v:+(String(v??'').replace(/[$\s,]/g,'')||NaN);return Number.isFinite(t)&&E.r(t)>0?t:0;};
const sinPrecioC=c=>!!c&&!(c.lineas||[]).length&&!(+c.precio>0);
// v0.25.3 · tiene PU pero no insumos (Excel, versiones anteriores). Conserva su PU y suma; la marca es interna, el cliente no la ve
const sinInsC=c=>!!c&&!(c.lineas||[]).length&&+c.precio>0,SIN_INS='<span class="pill warn">Sin insumos</span>';
function importarPres(o,p0,nombre,rows){const hi=rows.slice(0,30).findIndex(r=>(r||[]).some(x=>/descrip|concepto/i.test(String(x||'')))&&(r||[]).some(x=>/cant/i.test(String(x||''))));
  if(hi<0){pideCols(nombre,rows,x=>importarPres(o,p0,nombre,x));return;}
  const H=rows[hi].map(x=>String(x||'').toLowerCase().trim()),col=re=>H.findIndex(h=>re.test(h)),cD=col(/descrip/)>=0?col(/descrip/):col(/concepto/),cK=col(/^clave|c[oó]digo|^no\.?$/),cU=col(/^unidad|^udm|^u\.? ?m|^unid/),cC=col(/^cant/),cP=H.findIndex(h=>/p\.? ?u\.?$|^pu\b|precio|unitario/.test(h)&&!/importe|total/.test(h));
  const F=rows.slice(hi+1).map(r=>r||[]).map(r=>({clave:cK>=0?String(r[cK]??'').trim().toUpperCase():'',desc:String(r[cD]??'').trim(),udm:cU>=0?String(r[cU]??'').trim():'',cant:numX(r[cC]),pu:cP>=0?precioX(r[cP]):0,crudo:cP>=0?String(r[cP]??'').trim():''})).filter(x=>x.desc&&!/^(sub)?total|^iva|^suma|^importe/i.test(x.desc)).map(x=>({...x,g:!(x.cant>0)&&!(x.pu>0)&&!(x.crudo&&x.udm)}));
  const N=F.filter(x=>!x.g),G_=F.filter(x=>x.g);if(!N.length){toast('El archivo no trae renglones con cantidad o precio');return;}
  const p=p0||presBlanco(o,verSug(o),base(cfgObra(o).v.baseId).id),B=base(p.baseId),sinU=N.filter(x=>!x.udm).length;
  // usa = su clave ya tiene precio: el concepto de fima o un renglón anterior del archivo. falta = concepto nuevo sin precio: se pide en su renglón
  const claveX=x=>{const c=x.clave.replace(/\s+/g,'-');return c&&c[0]!=='5'?'5'+c:c;},vistas=new Set();
  N.forEach(x=>{const k=claveX(x);x.usa=k&&E.con(B,k)?'fima':k&&vistas.has(k)?'archivo':'';if(k&&!E.ins(B,k))vistas.add(k);x.sinp=!(x.pu>0);x.falta=x.sinp&&!x.usa;});
  const FA=N.filter(x=>x.falta),nSI=A=>A.cons.filter(sinInsC).length,siTx=n=>`${nC(n)} ${n===1?'conserva':'conservan'} su PU y ${n===1?'queda marcado':'quedan marcados'} Sin insumos`,faltan=()=>FA.filter(x=>!(x.pu>0)).length,nC=n=>n+' concepto'+(n===1?'':'s');
  const arma=cd=>{const cons=[],arbol=[],us=new Set();let g=null;for(const x of F){if(x.g){g={id:E.uid(),tipo:'grupo',nombre:x.desc,pc:x.clave.slice(0,12),hijos:[],abierto:true};arbol.push(g);continue;}if(!g){g={id:E.uid(),tipo:'grupo',nombre:'Importado de Excel',pc:'',hijos:[],abierto:true};arbol.push(g);}
      let k=claveX(x);const ya=k&&(E.con(B,k)||cons.find(c=>c.clave===k));
      if(!ya){if(!k||E.ins(B,k))k=claveSug(B,'5',famTxt(x.desc)||'GEN',cons.map(c=>c.clave));cons.push({clave:k,desc:x.desc,udm:udmDe(x.udm),lineas:[],...(x.pu>0?{precio:cd?E.r(x.pu):cdDePu(x.pu,p.pie)||.01}:{}),creado:{quien:QUIEN,fecha:hoy(),nota:'Importado de '+nombre}});}else us.add(k);
      g.hijos.push({id:E.uid(),tipo:'concepto',clave:k,cantidad:E.r(x.cant)});}return {cons,arbol,ya:us.size};};
  const d=dialog(`<h2 class="paco-dialog-title">Importar presupuesto de Excel</h2>${p0?'':`<div class="fld"><label>Versión</label><input class="paco-field" name="version" value="${esc(p.version)}"></div>`}<div class="fld"><label>El precio del archivo es</label><select class="paco-field" name="cd"><option value="">Elige</option><option value="0">Precio de venta (ya trae indirectos y utilidad)</option><option value="1">Costo directo</option></select></div>
<p class="note">${esc(nombre)}: ${G_.length} partida${G_.length===1?'':'s'} y ${N.length} concepto${N.length===1?'':'s'}. Un renglón sin cantidad ni precio se toma como partida.${cP<0?' El archivo no trae columna de precio.':''}${sinU?` ${sinU} sin unidad: entran como ${esc(udmDe(''))}.`:''}</p><div id="ixt"></div>${FA.length?`<div class="xspr"><div role="status"><b id="xsn"></b> <span id="xsa"></span></div><label><input type="checkbox" name="sinp" value="1"> Importar sin precio los que falten y ponerlo después</label></div>`:''}
<div class="card"><table class="xprs"><tr><th>Concepto</th><th class="num">Cantidad</th><th class="num">Precio</th><th class="num">Importe</th></tr>${F.map((x,i)=>i>=200&&!x.falta?'':x.g?`<tr class="cg"><td colspan="4"><b>${esc(x.desc)}</b></td></tr>`:`<tr><td>${esc(x.desc)}<small class="sec">${esc([x.clave,x.udm].filter(Boolean).join(' · '))}</small>${x.sinp?`<small class="sec"><span class="pill warn">Sin precio</span> ${x.crudo?`El archivo dice «${esc(x.crudo.slice(0,40))}»`:cP<0?'':'Vacío en el archivo'}${x.usa?`${cP<0?'':'. '}Usa el ${x.usa==='fima'?'de fima':'del renglón anterior con esa clave'}`:''}</small>`:''}</td><td class="num">${n2(x.cant)}</td><td class="num">${x.falta?`<input class="paco-field xpu" data-i="${i}" type="number" step="any" inputmode="decimal" aria-label="Precio de ${esc(x.desc)}">`:x.sinp?'':n2(x.pu)}</td><td class="num">${x.sinp?'':n2(E.r(x.cant*x.pu))}</td></tr>`).join('')}</table></div>${F.length>200?`<p class="note">Se muestran 200 de ${F.length} renglones${FA.some(x=>F.indexOf(x)>=200)?' y los que faltan de precio':''}. Se importan todos.</p>`:''}`,async fd=>{
    if(!p0){const v=(fd.version||'').trim();if(verErr(d,o,v)!==true)return false;p.version=v;p.nombre=o.clave+' · '+o.nombre+' · '+v;}
    // cada renglón sin precio lleva su error; el foco queda en el primero
    let mal=false;[...d.querySelectorAll('.xpu')].reverse().forEach(i=>{if(fd.sinp&&!i.value.trim()&&!i.validity.badInput)return;const t=precioMal(i)||(precioX(i.value)?'':'El precio debe ser mayor a cero');if(t){campoErr(i,t);mal=true;}});
    if(!fd.cd)return campoErr(d.querySelector('[name=cd]'),'Elige qué precio trae');if(mal)return false;const nS=faltan(),sinTx=nS?`, ${nS} sin precio`:'';
    const A=arma(fd.cd==='1');B.conceptos.push(...A.cons);A.cons.forEach(c=>audit(B,c.clave,'Concepto creado','—',c.desc+' · '+c.creado.nota));if(!p0)traePaq(o,B);if(!await save('base',B))return;
    p.arbol.push(...A.arbol);logP(p,nombre,'Importado de Excel','—',N.length+' conceptos'+sinTx);if(p0){if(!await save('proy',p))return;render();}else{p.creado.nota='Importado de '+nombre;await guardaPres(o,p);}toast(N.length+' conceptos importados'+sinTx+(nSI(A)?'. '+siTx(nSI(A)):''));},'Importar');
  const s=d.querySelector('[name=cd]'),cuenta=()=>{if(!FA.length)return;const n=faltan();d.querySelector('#xsn').textContent=n?nC(n)+' sin precio.':'Precios completos.';d.querySelector('#xsa').textContent=n?`Escribe ${n===1?'su precio en el':'cada precio en su'} renglón.`:'';};
  let tmX;d.querySelectorAll('.xpu').forEach(i=>i.addEventListener('input',()=>{const x=F[+i.dataset.i];x.pu=precioX(i.value);i.closest('tr').cells[3].textContent=x.pu?n2(E.r(x.cant*x.pu)):'';cuenta();clearTimeout(tmX);tmX=setTimeout(total,150);}));
  d.querySelector('[name=sinp]')?.addEventListener('change',e=>{if(e.target.checked)d.querySelectorAll('.xpu.bad').forEach(i=>{if(!i.value.trim())i.dispatchEvent(new Event('change'));});});
  cuenta();s.addEventListener('change',total);function total(){const t=d.querySelector('#ixt');if(!s.value){t.innerHTML='';return;}const A=arma(s.value==='1'),c=E.calcular(efBase({...B,conceptos:[...B.conceptos,...A.cons]},p),{...p,arbol:[...structuredClone(p.arbol),...A.arbol]});t.innerHTML=`<p>Total ${p0?'del presupuesto':''} sin IVA <b>${M(c.total)}</b>, costo directo ${M(c.cd)}.${(()=>{const f=E.r(N.reduce((s,x)=>s+E.r(E.r(x.cant)*E.r(x.pu)),0)),t=E.r((s.value==='1'?c.cd:c.total)-(p0?(s.value==='1'?calcP(B,p).cd:calcP(B,p).total):0)),df=E.r(t-f);return df?` ${FA.some(x=>x.pu>0)?'Los renglones suman':'El archivo suma'} ${M(f)}: ${difTx(df)} por ${A.ya?'las claves que ya existen y el ':''}redondeo de precios.`:FA.length?'':' Igual que el archivo.';})()}${faltan()?` Sin contar ${nC(faltan())} sin precio.`:''}${nSI(A)?` ${siTx(nSI(A))}.`:''}${A.ya?` ${A.ya} clave${A.ya===1?' ya existe':'s ya existen'} en tus conceptos: se usa${A.ya===1?'':'n'} con su matriz y su precio de fima.`:''}</p>`;}}
const correoOk=c=>/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c);
const optObras=(u,sel)=>`<option value="">Elige el proyecto</option>${S.obras.filter(o=>!u||!(o.equipo||{})[u.id]).map(o=>`<option value="${esc(o.id)}" ${o.id===sel?'selected':''}>${esc(o.clave)} · ${esc(o.nombre)}</option>`).join('')}`;
const optRoles='<option value="">Elige el rol</option>'+ROLES.map(x=>`<option>${x}</option>`).join('');
async function darRol(o,u,rol){const a=(o.equipo||{})[u.id]||'—';o.equipo={...(o.equipo||{})};if(rol)o.equipo[u.id]=rol;else delete o.equipo[u.id];
  if(!await save('obra',o))return false;const p=vigenteDe(o);if(p){logP(p,'Equipo',u.nombre,a,rol||'quitado');await save('proy',p,1);}if(rol&&ACC.some(x=>x.id===u.id)){ACC=ACC.filter(x=>x.id!==u.id);await drop('acceso',u.id);}return true;}
function asignarRol(u){const d=dialog(`<h2 class="paco-dialog-title">Asignar proyecto a ${esc(u.nombre)}</h2><div class="grid2"><div class="fld"><label>Proyecto</label><select class="paco-field" name="obra">${optObras(u)}</select></div><div class="fld"><label>Rol</label><select class="paco-field" name="rol">${optRoles}</select></div></div>${rolTabla()}`,async fd=>{
    const o=obra(fd.obra);let m=false;if(!fd.rol){campoErr(d.querySelector('[name=rol]'),'Elige el rol');m=true;}if(!o){campoErr(d.querySelector('[name=obra]'),'Elige el proyecto');m=true;}if(m)return false;
    if(await darRol(o,u,fd.rol)){toast(u.nombre+' es '+fd.rol+' en '+o.clave);render();}},'Asignar');}
function editUsuario(u){const nuevo=!u;u=u||{nombre:'',correo:''};
  const d=dialog(`<h2 class="paco-dialog-title">${nuevo?'Alta de usuario':'Editar a '+esc(u.nombre)}</h2><div class="grid2"><div class="fld"><label>Nombre</label><input class="paco-field" name="nombre" value="${esc(u.nombre)}"></div><div class="fld"><label>Correo</label><input class="paco-field" name="correo" type="text" inputmode="email" value="${esc(u.correo||'')}"></div></div>
${nuevo?`<div class="grid2" data-pr><div class="fld"><label>Proyecto</label><select class="paco-field" name="obra">${optObras()}</select></div><div class="fld"><label>Rol en ese proyecto</label><select class="paco-field" name="rol">${optRoles}</select></div></div>`:''}
<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="admin" value="1" ${u.admin?'checked':''}> Admin de la organización: ve y edita todo</label>
<p class="note">${nuevo?'No se manda invitación por correo todavía: avísale tú.':'Los comentarios y cambios que ya hizo conservan el nombre con el que los firmó.'}</p>${rolTabla()}`,async fd=>{
    const q=n=>d.querySelector(`[name=${n}]`),nombre=(fd.nombre||'').trim(),correo=(fd.correo||'').trim().toLowerCase(),adm=!!fd.admin;let mal=false;const er=(n,t)=>{campoErr(q(n),t);mal=true;};
    if(nuevo&&!adm){if(!fd.rol)er('rol','Elige el rol');if(!fd.obra)er('obra','Elige el proyecto');}
    if(!correo)er('correo','Falta el correo');else if(!correoOk(correo))er('correo','Escribe un correo completo, como nombre@empresa.mx');else if(USR.lista.some(x=>x!==u&&x.correo===correo))er('correo','Ese correo ya lo tiene '+USR.lista.find(x=>x!==u&&x.correo===correo).nombre);
    if(!nombre)er('nombre','Falta el nombre');if(!nuevo&&u.admin&&!adm&&!USR.lista.some(x=>x!==u&&x.admin&&x.activo!==false)){toast('Debe quedar al menos un Admin activo');mal=true;}
    if(mal)return false;const L0=USR.lista;
    if(nuevo){const n={id:'u-'+E.uid(),nombre,correo,admin:adm,activo:true,alta:hoy(),creado:{quien:QUIEN,fecha:hoy()}};USR={...USR,lista:[...L0,n]};if(!await save('usuarios',USR))return;if(!adm&&!await darRol(obra(fd.obra),n,fd.rol))return;toast(nombre+' dado de alta');}
    else{USR={...USR,lista:L0.map(x=>x===u?{...x,nombre,correo,admin:adm}:x)};if(!await save('usuarios',USR))return;toast('Datos de '+nombre+' guardados');}render();},nuevo?'Dar de alta':'Guardar');
  const sy=()=>{const w=d.querySelector('[data-pr]');if(w)w.hidden=d.querySelector('[name=admin]').checked;};d.querySelector('[name=admin]').onchange=sy;sy();}
function usuarios(r,m){const adm=esAdmin();const vis=USR.lista.filter(u=>adm||!u.fuera);
  const rolesDe=u=>S.obras.filter(o=>(o.equipo||{})[u.id]).map(o=>`<span class="pill">${esc(o.clave)} · ${esc(o.equipo[u.id])}</span>`).join(' ');const activo=u=>u.activo!==false;
  m.innerHTML=`<div class="crumb">Organización · ${ORG}</div><h1>Usuarios</h1>
<div class="bar"><span class="muted">${adm?'Admin es de toda la organización. Los demás roles se dan por proyecto.':'El equipo de tus proyectos. Solo un Admin da de alta o cambia usuarios.'}</span><span class="grow"></span>${adm?'<button class="paco-button primary" id="nu" data-edit>+ Usuario</button>':''}</div>
<div class="card"><table class="usut"><tr><th>Nombre</th><th>Correo</th><th>Proyectos y rol</th><th class="hide-m">Alta</th>${adm?'<th></th>':''}</tr>
${vis.map(u=>`<tr class="${activo(u)?'':'ubaja'}"><td><b>${esc(u.nombre)}</b>${u.id===yo().id?' <span class="muted">(tú)</span>':''}${activo(u)?'':' <span class="pill">De baja</span>'}</td><td class="mono">${esc(u.correo||'')}</td><td>${u.admin?'<span class="est est-morado">Admin</span>':rolesDe(u)||'<span class="muted">Sin proyectos</span>'}</td><td class="hide-m">${fmtF(u.alta)}</td>${adm?`<td class="num"><span class="uac">${activo(u)&&!u.admin?`<button class="lnkb" data-uas="${esc(u.id)}">Asignar</button>`:''}<button class="lnkb" data-ued="${esc(u.id)}">Editar</button>${u.id===yo().id?'':`<button class="lnkb" data-uba="${esc(u.id)}">${activo(u)?'Dar de baja':'Reactivar'}</button>`}</span></td>`:''}</tr>`).join('')}</table></div>${rolTabla()}`;
  const nu=$('#nu');if(nu)nu.onclick=()=>editUsuario();
  m.querySelectorAll('[data-uas]').forEach(x=>x.onclick=()=>asignarRol(usr(x.dataset.uas)));m.querySelectorAll('[data-ued]').forEach(x=>x.onclick=()=>editUsuario(usr(x.dataset.ued)));
  m.querySelectorAll('[data-uba]').forEach(x=>x.onclick=async()=>{const u=usr(x.dataset.uba),b=activo(u);if(b&&!confirm(`¿Dar de baja a ${u.nombre}? Deja de entrar a sus proyectos. Lo que hizo se conserva y lo puedes reactivar.`))return;USR={...USR,lista:USR.lista.map(y=>y===u?{...y,activo:!b}:y)};if(await save('usuarios',USR)){toast(u.nombre+(b?' dado de baja':' reactivado'));render();}});}
function tEquipo(el,p){const o=obra(p.obraId);const eq=o.equipo||{};const adm=esAdmin();
  const libres=USR.lista.filter(u=>!u.admin&&!eq[u.id]&&u.activo!==false),ed=['Admin','Presupuestador','Revisor'].includes(rolP(p));
  el.innerHTML=`<p class="note">El equipo es del proyecto ${esc(o.clave)}: aplica a todas sus versiones de presupuesto. ${adm?'':'Solo un Admin asigna roles.'}</p>
<div class="card no-lock"><table class="eqt"><tr><th>Usuario</th><th>Correo</th><th>Rol en ${esc(o.clave)}</th><th>Paquetes</th><th></th></tr>
${USR.lista.filter(u=>u.admin&&u.activo!==false).map(u=>`<tr><td><b>${esc(u.nombre)}</b></td><td class="mono">${esc(u.correo||'')}</td><td><span class="est est-morado">Admin</span></td><td>Aprueba y adjudica</td><td></td></tr>`).join('')}
${Object.entries(eq).filter(([id])=>usr(id)).map(([id,rol])=>{const u=usr(id);return `<tr><td><b>${esc(u.nombre)}</b></td><td class="mono">${esc(u.correo||'')}</td><td>${adm?`<select class="paco-field" data-rol="${esc(id)}" style="max-width:200px" aria-label="Rol de ${esc(u.nombre)}">${ROLES.map(x=>`<option ${x===rol?'selected':''}>${x}</option>`).join('')}</select>`:esc(rol)}</td><td>${rol==='Presupuestador'?'Propone al ganador':'<span class="muted">No adjudica</span>'}</td><td class="num">${adm?`<button class="paco-button ghost" data-qt="${esc(id)}">Quitar</button>`:''}</td></tr>`;}).join('')}</table></div>
${adm&&libres.length?`<div class="bar no-lock"><select class="paco-field" id="equ" style="max-width:240px" aria-label="Usuario"><option value="">Elige el usuario</option>${libres.map(u=>`<option value="${esc(u.id)}">${esc(u.nombre)}</option>`).join('')}</select><select class="paco-field" id="eqr" style="max-width:200px" aria-label="Rol">${optRoles}</select><button class="paco-button primary" id="eqa">Asignar</button></div>`:''}
<div class="card cliv no-lock"><div><b>Qué ve el cliente</b><p class="muted">${o.abierto?'Libro abierto: ve también costos, matrices y utilidad del presupuesto. No ve paquetes, cotizaciones ni el costo real de la obra.':'Partidas, precios de venta, PDF y comentarios marcados para el cliente. No ve costos, utilidad ni cotizaciones.'}</p></div><span class="grow"></span>${adm?`<button class="paco-button" id="cliab">${o.abierto?'Cerrar costos al cliente':'Abrir costos al cliente'}</button>`:''}</div>${rolTabla()}`;
  if(!adm)return;
  el.querySelectorAll('[data-rol]').forEach(x=>x.onchange=async()=>{const u=usr(x.dataset.rol),a=eq[u.id];if(!confirm(`¿Cambiar a ${u.nombre} de ${a} a ${x.value} en ${o.clave}?`)){x.value=a;return;}if(await darRol(o,u,x.value)){toast('Rol actualizado');render();}});
  el.querySelectorAll('[data-qt]').forEach(x=>x.onclick=async()=>{const u=usr(x.dataset.qt);if(!confirm(`¿Quitar a ${u.nombre} de ${o.clave}? Deja de ver este proyecto.`))return;if(await darRol(o,u,null)){toast(u.nombre+' ya no está en el equipo');render();}});
  $('#cliab').onclick=async()=>{const z=!o.abierto;if(!confirm(z?`¿Abrir los costos de ${o.clave} al cliente? Va a ver costos, matrices y utilidad del presupuesto en todas sus versiones. No ve paquetes ni cotizaciones.`:`¿Cerrar los costos de ${o.clave} al cliente?`))return;if(z)o.abierto=true;else delete o.abierto;if(await save('obra',o)){logP(p,'Equipo','Costos para el cliente',z?'cerrados':'abiertos',z?'abiertos':'cerrados');if(!await save('proy',p,1))return;render();}};
  const a=$('#eqa');if(a)a.onclick=async()=>{const u=$('#equ'),rl=$('#eqr');let m=false;if(!rl.value){campoErr(rl,'Elige el rol');m=true;}if(!u.value){campoErr(u,'Elige el usuario');m=true;}if(m)return;if(await darRol(o,usr(u.value),rl.value)){toast('Asignado');render();}};}
function fima(r,m){m.innerHTML=`<div class="crumb">FIMA</div><h1>${esc(r.m||'FIMA')}</h1><p class="note">Este módulo vive en FIMA. En el prototipo solo está el módulo de Presupuestos.</p>`;}

function findNode(arr,id,par=null){for(let i=0;i<arr.length;i++){const n=arr[i];if(n.id===id)return{n,arr,i,par};if(n.hijos){const f=findNode(n.hijos,id,n);if(f)return f;}}return null;}
function proyecto(r,m){const p=proy(r.proyId);if(!p){go({v:'proyectos'},true);return;}const b=baseDe(p);if(r.tab==='paquetes'){go({v:'obra',obraId:p.obraId,tab:'paquetes'},true);return;}let tab=r.tab||'presupuesto';const o=obra(p.obraId)||{clave:'',nombre:''};if(!rolP(p)){m.innerHTML=`<h1>Sin acceso</h1><p class="note">${esc(QUIEN)} no tiene rol en el proyecto ${esc(o.clave)}. Un Admin lo asigna en la pestaña Equipo.</p>`;return;}if(selP!==p.id){selP=p.id;msel.clear();sel=null;anchor=null;}const ro=soloLectura(p)||!puedeEditarP(p);if(soloLectura(p)&&!p.congelado&&puedeEditarP(p)){congelar(p);save('proy',p,1);}
  const T=[['presupuesto','Partidas'],['conceptos','Conceptos'],['comentarios','Comentarios'+(()=>{const k=cmtPend(p);return k?' ('+k+')':'';})()],['pie','Pie de precio'],['explosion','Explosión'],['reportes','Reportes'],['historial','Historial'],['equipo','Equipo'],...(p.importacion?[['importacion','Reporte de importación']]:[])].filter(([k])=>!esCli(p)||(cliCerrado(p)?['presupuesto','comentarios']:['presupuesto','conceptos','comentarios','pie','explosion','reportes']).includes(k));if(!T.some(t=>t[0]===tab))tab='presupuesto';
  const c=E.calcular(b,p);verTot(p,c.total);
  const lockT=[soloLectura(p)?`Presupuesto ${p.estatus.toLowerCase()}: solo lectura. Para cambiarlo, crea una nueva versión. Los paquetes se siguen cotizando y adjudicando.`:!puedeEditarP(p)?`Como ${rolP(p)} ves este presupuesto en solo lectura${rolP(p)==='Revisor'?'; puedes comentar y cambiar el estatus (aprobar/rechazar)':'; puedes comentar y descargar'}.`:'',
    congelado(p)?(()=>{const vivo=E.calcular(efBase(base(p.baseId),alDia(p)),JSON.parse(JSON.stringify(p))).total,df=E.r(vivo-c.total);return `Precios congelados al aprobar · ${fmtF(p.congelado.fecha)}${Math.abs(df)>=0.005?` · con precios actuales de la base sería ${M(vivo)} (${df>0?'+':''}${M(df)})`:''}`;})():''].filter(Boolean).join('\n');
  const desdeC=!ro&&p.desde?(()=>{const df=E.r(c.total-p.desde.total);return `<span class="dchip ${df>0?'pos':df<0?'neg':''}" title="Precios actuales de la base · vs versión ${esc(p.desde.version)} (${esc((p.desde.estatus||'aprobada').toLowerCase())}) ${M(p.desde.total)}">${df?`${df>0?'+':''}${M(df)} contra ${esc(p.desde.version)}`:'Igual que '+esc(p.desde.version)}</span>`;})():'';
  const PRIN=['presupuesto','explosion','comentarios','reportes'],T1=PRIN.map(k=>T.find(t=>t[0]===k)).filter(Boolean),T2=T.filter(t=>!PRIN.includes(t[0])),enMas=T2.find(t=>t[0]===tab),tit='Presupuesto '+esc(p.version);
  m.innerHTML=`<div class="crumb"><a href="#" data-go="${G({v:'proyectos'})}">Proyectos</a> / <a href="#" data-go="${G({v:'obra',obraId:o.id})}">${esc(o.nombre)}</a>${enMas?` / <a href="#" data-go="${G({v:'proy',proyId:p.id,tab:'presupuesto'})}">${tit}</a>`:''}</div>
<div class="phd2"><div class="ph-l"><h1 title="${esc(p.nombre)}">${enMas?enMas[1]:tit}</h1><div class="stl">${puedeEstatus(p)?`<span class="est est-${ESTATUS[p.estatus]||'gris'}"><select id="est" aria-label="Estatus">${Object.keys(ESTATUS).map(e=>`<option ${e===p.estatus?'selected':''} ${e!==p.estatus&&!estPermitido(p,e)?'disabled title="Solo el Revisor del proyecto o un Admin"':''}>${e}${e!==p.estatus&&!estPermitido(p,e)&&puedeEstatus(p)?' (solo Revisor/Admin)':''}</option>`).join('')}</select></span>`:pillE(p.estatus)}${p.vigente?'<span class="est est-verde">En uso</span>':puedeEditarP(p)?`<button class="lnk" id="mkv">Poner en uso</button>`:''}${tasasTx(p,b)}${desdeC}${lockT?`<details class="xmenu lockd"><summary>${congelado(p)?'Congelado':'Solo lectura'} ${SVG(ICO.abajo,13)}</summary><div class="xm">${esc(lockT).replace(/\n/g,'<br>')}</div></details>`:''}</div></div>
<div class="ph-r"><div class="tots">${totsHTML(p,c)}</div>${soloLectura(p)&&puedeEditarP(p)?'<button class="paco-button primary" id="nv">Crear nueva versión</button>':''}${rolP(p)==='Revisor'&&!DECISION.includes(p.estatus)?'<button class="paco-button" id="rech">Rechazar</button><button class="paco-button primary" id="apr">Aprobar</button>':''}</div></div>
<div class="tabrow"><div class="tabs">${T1.map(([k,l])=>`<button class="${k===tab?'on':''}" data-t="${k}">${l}</button>`).join('')}${T2.length?`<details class="xmenu tmas"><summary class="${enMas?'on':''}">Más ${SVG(ICO.abajo,14)}</summary><div class="xm">${T2.map(([k,l])=>`<button class="${k===tab?'on':''}" data-t="${k}">${l}</button>`).join('')}</div></details>`:''}</div><div id="tbar" class="tbar"></div></div><div id="tab"></div>`;
  m.querySelectorAll('[data-t]').forEach(x=>x.onclick=()=>go({v:r.v,proyId:p.id,tab:x.dataset.t},true));
  ({presupuesto:tPres,conceptos:tConceptosP,pie:tPie,explosion:tExp,reportes:tRep,historial:tHist,comentarios:tComent,equipo:tEquipo,importacion:tImport})[tab]($('#tab'),p,b,c,r);fitGrid();
  const se_=$('#est');if(se_)se_.onchange=async e=>{const a=p.estatus,n=e.target.value;if(a===n)return;if(!estPermitido(p,n)){toast('Solo el Revisor del proyecto o un Admin puede aprobar');e.target.value=a;return;}if(cierraE(n)===cierraE(a)&&!(n==='Borrador'&&cambiaMO(p)))return void await ponEstatus(p,n);e.target.value=a;hojaEstatus(p,n);};
  const td_=$('#tasd');if(td_)td_.onclick=()=>hojaEstatus(p,'Borrador');
  const ap_=$('#apr');if(ap_)ap_.onclick=()=>hojaEstatus(p,'Aprobado');
  const re_=$('#rech');if(re_)re_.onclick=()=>{const d=dialog(`<h2 class="paco-dialog-title">Rechazar ${esc(p.version)}</h2><div class="fld"><label>Qué hay que corregir</label><textarea class="paco-field" name="nota" rows="3" maxlength="2000"></textarea></div><p class="note">El equipo lo lee en Comentarios. El cliente no lo ve.</p>`,async fd=>{if(!(fd.nota||'').trim())return campoErr(d.querySelector('[name=nota]'),'Escribe qué hay que corregir');return ponEstatus(p,'Rechazado',fd.nota);},'Rechazar');};
  const mk=$('#mkv');if(mk)mk.onclick=async()=>{await marcarVigente(p);render();};
  const nv=$('#nv');if(nv)nv.onclick=()=>nuevoPresupuesto(o,p);
  if(ro)$('#view').querySelectorAll('input.cant,#addg,#up,#down,#mvu,#mvd,#del,#addc,#ps,#dup,#col,#mva,#cpa').forEach(x=>{x.disabled=true;x.title='Solo lectura';});}
// v0.23.1 · un estatus que congela precios, o que los suelta, se confirma con sus totales. Cancelar deja el que estaba
const tasasTx=(p,b)=>{const g=!congelado(p)&&!esCli(p)&&E.guardaDe(MO,p);if(!g||!b.insumos.some(i=>i.mo))return '';const bo=p.estatus==='Borrador';
  return `<details class="xmenu lockd" id="tasp"><summary>Tasas ${g.anio} ${SVG(ICO.abajo,13)}</summary><div class="xm">Conserva las tasas y los salarios de ${g.anio} con que se calculó. ${bo?`<button class="lnk" id="tasd" ${puedeEditarP(p)?'':'disabled'}>Ver el cambio a ${E.anioMO(MO)}</button>`:`Si vuelve a Borrador toma los de ${E.anioMO(MO)}: antes de cambiarlo ves cuánto se mueve el total.`}</div></details>`;};
const cierraE=e=>e==='Aprobado'||e==='Contratado';
function hojaEstatus(p,n){const c=calcP(base(p.baseId),p),v=esc(p.version),nota='<div class="fld"><label>Comentario para el equipo (opcional)</label><textarea class="paco-field" name="nota" rows="3" maxlength="2000"></textarea></div>',ok=async fd=>ponEstatus(p,n,fd.nota);
  if(cierraE(n))return dialog(`<h2 class="paco-dialog-title">${n==='Aprobado'?'Aprobar '+v:'Marcar '+v+' como contratado'}</h2><p>Total sin IVA <b>${M(c.total)}</b>, con IVA <b>${M(c.conIva)}</b>. Lo que paga el cliente queda congelado y nadie edita esta versión. Los paquetes se siguen cotizando y adjudicando.</p>${nota}`,ok,n==='Aprobado'?'Aprobar':'Marcar como contratado');
  const g=E.guardaDe(MO,p),z=E.calcular(efBase(base(p.baseId),n==='Borrador'?alDia(p):p),{...p,arbol:structuredClone(p.arbol)}),d=E.r(z.total-c.total),fila=(l,a,b)=>`<tr><td>${l}</td><td class="num">${M(a)}</td><td class="num">${M(b)}</td></tr>`;
  return dialog(`<h2 class="paco-dialog-title">${p.estatus===n?`Tasas ${E.anioMO(MO)} en ${v}`:`Pasar ${v} a ${n}`}</h2><p>${cierraE(p.estatus)?`${v} está ${p.estatus.toLowerCase()} con precios congelados${p.congelado?' al '+fmtF(p.congelado.fecha):''}. Si sigues, se quitan y el presupuesto usa los precios de hoy.${g?n==='Borrador'?` La mano de obra pasa de las tasas ${g.anio} a las ${E.anioMO(MO)}.`:` La mano de obra conserva las tasas ${g.anio}.`:''}`:`${v} conserva las tasas y los salarios de ${g?g.anio:E.anioMO(MO)}. Si sigues, usa los de ${E.anioMO(MO)}.`}${d?` El total ${d>0?'sube':'baja'} <b>${M(Math.abs(d))}</b> sin IVA.`:' El total no cambia.'}</p><div class="card"><table class="estt"><thead><tr><th></th><th class="num">Total de hoy</th><th class="num">Total que quedaría</th></tr></thead><tbody>${fila('Sin IVA',c.total,z.total)}${fila('Con IVA',c.conIva,z.conIva)}</tbody></table></div>${nota}`,ok,p.estatus===n?'Aplicar':'Pasar a '+n);}
async function ponEstatus(p,n,nota){const a=p.estatus,g=n==='Borrador'&&E.guardaDe(MO,p);if(a!==n)logP(p,'Presupuesto','Estatus',a,n);p.estatus=n;if(g){p.tasas=E.anioMO(MO);logP(p,'Mano de obra','Tasas y salarios',g.anio,p.tasas);}if(soloLectura(p)&&!p.congelado){congelar(p);logP(p,'Presupuesto','Precios congelados','—',M(p.congelado.total));}else if(!soloLectura(p)&&p.congelado){delete p.congelado;logP(p,'Presupuesto','Precios congelados','sí','no (vuelve a la base)');}
  // el total que se confirmó salió de estos datos: si alguien los cambió en medio, no se aplica
  if(!await saveAll([['proy',p]],cierraE(a)===cierraE(n)&&!g?{}:{estricto:true,deps:[S.bases.find(b=>b.id===p.baseId),MO,obra(p.obraId)]}))return;if((nota||'').trim())await addCmt(p,null,n+': '+nota.trim());toast('Estatus: '+n);render();}
// total oficial del presupuesto (arriba a la derecha en todas las pestañas)
const totsHTML=(p,c)=>`<b id="ktot">${M(c.conIva)}</b><span>Total con IVA · ${M(c.total)} sin IVA</span>`;
function logP(p,item,que,a,d){const h={fecha:hoy(),ts:ahora(),quien:QUIEN,item,que,antes:String(a),despues:String(d)};p.historial.unshift(h);HNUEVO.add(h);}
// v0.23 · cuánto movió cada cambio: TOTV es el total que se veía; al guardar se compara y la diferencia queda en el renglón (imp)
// varios renglones de un mismo guardado: el más nuevo lleva la diferencia de todos (varios) y los demás dicen junto
let TOTV=null;const HNUEVO=new WeakSet(),esTotH=x=>/recalculad|^Total sin IVA$|^Concepto cambiado desde /.test(x.que||'');
const verTot=(p,t)=>{if(!HNUEVO.has(p.historial[0]))TOTV={id:p.id,t};};
function marcaImp(p){const L=[];for(const h of p.historial||[]){if(!HNUEVO.has(h))break;L.push(h);HNUEVO.delete(h);}if(!L.length||!TOTV||TOTV.id!==p.id)return;const t=calcP(base(p.baseId),p).total,d=E.r(t-TOTV.t);TOTV.t=t;
  const R=L.filter(h=>!esTotH(h)&&h.item!=='Equipo');if(L.some(esTotH)||!R.length)return;R[0].imp=d;if(d&&R.length>1){R[0].varios=R.length;R.slice(1).forEach(h=>h.junto=1);}}
const impH=x=>x.imp!=null?+x.imp:esTotH(x)&&/\d/.test(x.antes)&&/\d/.test(x.despues)?E.r(numP(String(x.despues).replace('−','-'))-numP(String(x.antes).replace('−','-'))):null;
const impTx=x=>{if(x.junto)return '<span class="muted">Con el de arriba</span>';const v=impH(x);return v==null?'<span class="muted">—</span>':!v?'<span class="muted">$0.00</span>':`<b class="${v>0?'pos':'neg'}">${v>0?'+':''}${M(v)}</b>${x.varios?`<small class="sec">${x.varios} cambios juntos</small>`:''}`;};
// una sola tabla para todos los historiales: qué cambió, antes, después, efecto y fecha. o={imp:false} quita el efecto
function histHTML(L,o={}){const I=o.imp!==false,vp=o.vp||((x,v)=>v),v=(x,k)=>esc(vp(x,x[k]??''));
  return `<div class="card"><table class="histt"><thead><tr><th>Qué cambió</th><th class="hd">Antes</th><th class="hd">Después</th>${I?`<th class="num">${o.efecto||'Efecto sin IVA'}</th>`:''}<th>Fecha</th></tr></thead><tbody>${L.map(x=>`<tr><td>${esc(x.que)}<small class="sec">${[x.item,x.quien].filter(Boolean).map(esc).join(' · ')}</small>${x.nota?`<small class="sec">${esc(x.nota)}</small>`:''}${x.antes||x.despues?`<small class="sec hm">${[x.antes&&x.antes!=='—'?v(x,'antes'):'',x.despues&&x.despues!=='—'?v(x,'despues'):''].filter(Boolean).join(' → ')}</small>`:''}</td><td class="hd">${v(x,'antes')}</td><td class="hd">${v(x,'despues')}</td>${I?`<td class="num">${impTx(x)}</td>`:''}<td>${cuando(x)}</td></tr>`).join('')||`<tr><td colspan="${I?5:4}" class="muted">${o.vacio||'Sin cambios todavía.'}</td></tr>`}</tbody></table></div>`;}
// Proyectos grandes (importados de Opus, miles de renglones) abren con las partidas contraídas: pintar todo de golpe tarda.
const _gp=new WeakMap();const granP=p=>{let x=_gp.get(p.arbol);if(x===undefined){let k=0;E.walk(p.arbol||[],()=>{k++;});x=k>600;_gp.set(p.arbol,x);}return x;};
const OK_='fima-demo:open:';const opMap=p=>{try{return JSON.parse(localStorage.getItem(OK_+p.id)||'{}');}catch(e){return {};}};const opSet=(p,m)=>{try{localStorage.setItem(OK_+p.id,JSON.stringify(m));}catch(e){}};const abreN=(p,n)=>{n.abierto=true;const m=opMap(p);if(granP(p)){if(m[n.id]!==true){m[n.id]=true;opSet(p,m);}}else if(n.id in m){delete m[n.id];opSet(p,m);}};
// cómo ve cada persona los precios y el pie: solo lo que eligió a mano. Lo de fima:vista:v1 lo escribía la app al abrir, por eso no se lee
const VK='fima-demo:vista:v2:',PVK='fima-demo:pie:v1:';const prefV=(k,v)=>{const q=k+yo().id;try{if(v===undefined)return localStorage.getItem(q);localStorage.setItem(q,v);}catch(e){return null;}};
const vista=p=>{const v=prefV(VK);return v==='cd'||v==='sc'?v:esCli(p)?'sc':cfgObra(obra(p.obraId)).v.vista;},pieVe=p=>!cliCerrado(p)&&prefV(PVK)==='1';
function abiertoFn(p){const OM=opMap(p),BIG=granP(p);return n=>n.id in OM?!!OM[n.id]:n.abierto!==false&&!BIG;}
// v0.18 · búsqueda de Partidas (por presupuesto, no se guarda) y acciones que usa el menú de fila
let BUS={pid:null,q:''},PACT={};const AJV=new Set();// conceptos ajustados que muestran su precio de la base
function tPres(el,p,b,c,r){const rows=[];const CC=cliCerrado(p),CL=esCli(p),CD=!CC&&vista(p)==='cd';document.documentElement.classList.toggle('vcd',CD);const IMP=n=>CD?n._cdImp:n._imp,TOT=CD?c.cd:c.total;const lvl=r.lvl;
  const nConc=n=>{let k=0;E.walk(n.hijos||[],x=>{if(x.tipo==='concepto')k++;});return k;};
  const usos={};E.walk(p.arbol,n=>{if(n.tipo==='concepto')usos[n.clave]=(usos[n.clave]||0)+1;});
  // muro dentro de la escalera vía auxiliar con misma receta
  {const byL=new Map();b.conceptos.forEach(cc=>{const k=JSON.stringify(cc.lineas);(byL.get(k)||byL.set(k,[]).get(k)).push(cc.clave);});b.insumos.forEach(a=>{if(!a.receta)return;const m=byL.get(JSON.stringify(a.receta));if(m&&E.usos(b,a.clave).length)m.forEach(k=>usos[k]=(usos[k]||0)+1);});}
  if(BUS.pid!==p.id)BUS={pid:p.id,q:''};const RO=soloLectura(p)||!puedeEditarP(p),bq=BUS.q.trim(),isO0=abiertoFn(p);
  // al buscar quedan los renglones que coinciden con sus partidas de arriba; si coincide una partida, sale completa
  let VE=null,nHit=0;if(bq){VE=new Set();const f=E.match(bq),mk=(ns,all)=>{let any=false;for(const n of ns){const g=n.tipo==='grupo',cc=g?{clave:n.pc||'',desc:n.nombre}:E.con(b,n.clave)||{clave:n.clave,desc:''};const m=f(cc);if(m)nHit++;const h=g&&n.hijos?mk(n.hijos,all||m):false;if(all||m||h){VE.add(n.id);any=true;}}return any;};mk(p.arbol,false);}
  const isO=VE?()=>true:isO0;let maxD=1,verD=1;E.walk(p.arbol,(n,d)=>{if(d+1>maxD)maxD=d+1;});
  const NUM={};const rec=(nodes,d,pre)=>{const w=nodes.length>99?3:2;nodes.forEach((n,i)=>{const no=(pre?pre+'.':'')+String(i+1).padStart(w,'0');NUM[n.id]=no;if(VE&&!VE.has(n.id))return;if(d+1>verD)verD=d+1;rows.push([n,d]);if(n.hijos&&isO(n))rec(n.hijos,d+1,no);});};rec(p.arbol,0,'');
  GDEF.pres[1]=verD>3?100:72;
  const grupos=[],NIV={};E.walk(p.arbol,(n,d)=>{if(n.tipo==='grupo'){grupos.push(n);NIV[n.id]=d+1;}});
  const pct=v=>TOT?(v/TOT*100).toFixed(1)+'%':'';
  const COL=E.colores(p.arbol);const cst=n=>{const k=COL.get(n.id);return k?` style="--pc:${k.hex};--pa:${k.own?(n.tipo==='grupo'?'22%':'10%'):'9%'}"`:'';};const ccl=n=>{const k=COL.get(n.id);return k?(n.tipo==='grupo'?(k.own?' pcol':' pcol pinh'):' pcc'):'';};
  const cp=clip(),men=(cls,lab,items,t='')=>`<details class="xmenu ${cls}"><summary class="paco-button" ${t?`title="${t}"`:''}>${lab}</summary><div class="xm">${items}</div></details>`,flecha=SVG(ICO.abajo,14);
  // Ver hasta: Partidas, Subpartidas (con su nivel si hay más de uno) y Conceptos
  const gD=grupos.reduce((m,g)=>Math.max(m,NIV[g.id]),1),VH=[...Array.from({length:gD},(_,i)=>[i+1,i===0?'Partidas':gD===2?'Subpartidas':'Subpartidas, nivel '+(i+1)]),[0,'Conceptos']],verH=rows.some(([n])=>n.tipo==='concepto')?VH.length-1:Math.min(verD,gD)-1;
  $('#tbar').innerHTML=!p.arbol.length?(cp&&!RO?`<button class="paco-button" id="ps">Pegar ${cp.n}</button>`:''):`<label class="lupa pbus"><span aria-hidden="true"></span><input class="paco-field no-lock" type="search" id="pbus" placeholder="Buscar concepto o clave" aria-label="Buscar concepto o clave" value="${esc(BUS.q)}" autocomplete="off"></label>
${men('mniv',`<span><span class="nomv">Ver hasta: </span>${VH[verH][1]}</span> ${flecha}`,VH.map(([k,l],i)=>`<button ${k?`data-lvl="${k}"`:'id="xall"'} class="${i===verH?'on':''}">${l}</button>`).join(''))}
${CC?'':men('mpre',`${CD?'Costo directo':'Con sobrecosto'} ${flecha}`,`<button data-vista="cd" class="${CD?'on':''}">Costo directo<small>El factor se aplica al final</small></button><button data-vista="sc" class="${CD?'':'on'}">Con sobrecosto<small>Factor ${E.fsc(p.pie).toFixed(4)} integrado en cada PU</small></button>`)}
<span class="grow"></span>${bq?`<span class="muted nhit" role="status">${nHit} resultado${nHit===1?'':'s'}</span>`:''}${cp&&!RO?`<button class="paco-button" id="ps">Pegar ${cp.n}</button>`:''}
${men('mexp der',`${SVG(ICO.baja,15)} Exportar`,`${CC?'':'<button id="xlsP">Excel · con sobrecosto integrado</button>'}${CC?'':'<button id="xlsPcd">Excel · costo directo + factor al final</button>'}<button id="pdfP">PDF · imprimir presupuesto</button><label class="xmc"><input type="checkbox" id="xcol" ${xColor()?'checked':''}> Colores de partida en Excel y PDF</label>`)}
${RO?'':men('magr der',`${SVG(ICO.mas,15)} Agregar`,`<button id="addc" ${grupos.length?'':'disabled'}>Concepto<small>${grupos.length?'De la base o nuevo, en la partida marcada':'Primero agrega una partida'}</small></button><button id="addp">Partida<small>Al primer nivel. Una subpartida se agrega con ⋯ en su partida</small></button>`).replace('class="paco-button"','class="paco-button primary"')}`;
  // barra de selección: aparece solo con filas marcadas
  const SB=(()=>{if(!msel.size)return '';const ns=topSel(p);if(!ns.length)return '';const nc=ns.filter(n=>n.tipo==='concepto').length,ng=ns.length-nc;
    return `<div class="selbar" role="toolbar" aria-label="Filas marcadas"><span class="sbn">${[nc?nc+' concepto'+(nc>1?'s':''):'',ng?ng+' partida'+(ng>1?'s':''):''].filter(Boolean).join(' y ')} · <b>${M(E.r(ns.reduce((s,n)=>s+(IMP(n)||0),0)))}</b></span>${RO?'':'<button id="mva">Mover</button>'}${puedeEditarP(p)?'<button id="cp">Copiar</button>':''}${RO?'':'<button id="dup">Duplicar</button><button id="del">Eliminar</button>'}<button id="clr" class="sbx" aria-label="Quitar la selección" title="Quitar la selección">${SVG(ICO.x,16)}</button></div>`;})();
  document.body.classList.toggle('consel',!!SB);
  const FOOT=()=>{const a=c.alFinal,pi=p.pie,ve=pieVe(p),bt=CC?'':`<button type="button" class="lnkb" id="piev" aria-expanded="${ve}">${ve?'Ocultar':'Ver'} pie de precio</button>`;return ve?`<tr class="t1 ftc fcd"><td colspan="9"><div class="ftl">${bt}<div><div class="chain">${[['Costo directo',a.cd],['+ Ind. oficina '+pi.io+'%',a.io],['+ Ind. campo '+pi.ic+'%',a.ic],['+ Financ. '+pi.fin+'%',a.fin],['+ Utilidad '+pi.util+'%',a.util],['+ Cargos '+pi.adic+'%',a.adic],['+ Redondeo de precios unitarios',a.red]].map(([l,v])=>`<span>${l} <b>${M(v)}</b></span>`).join('')}</div><div class="chain c2">${[['= Sin IVA',a.total],['IVA '+pi.iva+'%',a.iva],['Total',a.conIva]].map(([l,v])=>`<span class="kt">${l} <b>${M(v)}</b></span>`).join('')}</div></div></div></td></tr>`:`<tr class="t1 ftc"><td colspan="9" class="num"><div class="ftl">${bt}<span>${CD?`Costo directo <b>${M(c.cd)}</b>`:`Sin IVA <b>${M(c.total)}</b> · IVA ${p.pie.iva}% <b>${M(c.iva)}</b> · Total <b>${M(c.conIva)}</b>`}</span></div></td></tr>`;};
  el.innerHTML=`${(()=>{const ind=(d,k)=>`style="padding-left:${mini('pres')?4+Math.max(0,d-(k||0))*7+(k?10:0):8+Math.max(0,d-(k||0))*(verD>5?12:18)+(k?24:0)}px"`;const ckb=n=>`<td class="ckc"><input type="checkbox" class="ck" data-ck="${n.id}" ${msel.has(n.id)?'checked':''} aria-label="Marcar ${esc(NUM[n.id])}"></td>`,mb=n=>`<td class="mbc"><button class="rmb" data-rmenu="${n.id}" tabindex="-1" title="Más acciones" aria-label="Más acciones">⋯</button></td>`;
  const body=rows.map(([n,d])=>{const cls=`${sel===n.id?'sel':''} ${msel.has(n.id)?'msel':''}`;
    if(n.tipo==='grupo'){const ng=n.hijos.filter(h=>h.tipo==='grupo').length,nc=nConc(n);const o_=isO(n);return `<tr class="grp lv${Math.min(d+1,8)} g${Math.min(d,1)} ${cls}${ccl(n)}"${cst(n)} data-d="${d+1}" data-sel="${n.id}" data-id="${n.id}">${ckb(n)}<td class="nob mono">${partir(NUM[n.id])}</td><td class="mono">${partir(n.pc||'')}</td><td ${ind(d)} title="${esc(n.nombre)} · ${ng?ng+' subpartida'+(ng===1?'':'s')+' · ':''}${nc} concepto${nc===1?'':'s'}"><button class="tog" data-tg="${n.id}" tabindex="-1" aria-expanded="${o_}" aria-label="${o_?'Contraer':'Expandir'}">${SVG(o_?ICO.abajo:ICO.der,14)}</button><span class="gname" data-ren="${n.id}" data-tgn="${n.id}">${esc(n.nombre)}</span>${cGlobo(p,'partida',n.id)}</td><td></td><td></td><td class="num pctc">${pct(IMP(n))}</td><td class="num">${n2(IMP(n))}</td>${mb(n)}</tr>`;}
    const cc=E.con(b,n.clave),sinp=!CC&&!RO&&sinPrecioC(cc);return `<tr class="cpt ${cls}${ccl(n)}"${cst(n)} data-sel="${n.id}" data-id="${n.id}">${ckb(n)}<td class="nob mono">${partir(NUM[n.id])}</td><td>${CL?`<span class="mono pck">${partir(n.clave)}</span>`:`<a href="#" tabindex="-1" data-abre="${n.id}"><span class="mono pck">${partir(n.clave)}</span></a>`}</td><td ${ind(d,1)} title="${esc(cc?.desc||'')}">${esc(cc?.desc||'¿concepto no está en la base?')}${CL?'':sinPrecioC(cc)?' <span class="pill warn">Sin precio</span>':sinInsC(cc)?' '+SIN_INS:''}${usos[n.clave]>1?` <span class="enp">en ${usos[n.clave]} partidas</span>`:''}${p.overrides&&p.overrides[n.clave]&&!soloLectura(p)?` <button type="button" class="lnkb adj" data-aj="${esc(n.clave)}" aria-expanded="${AJV.has(n.clave)}">Ajustado</button>${AJV.has(n.clave)?`<small class="sec">${(()=>{const B0=base(p.baseId),c0=E.con(B0,n.clave);if(!c0)return 'No está en la base';const x=E.pie(E.cdConcepto(p.precios?E.efectiva(B0,{...p,overrides:{}}):B0,n.clave),p.pie);return `En la base ${M(CD?x.cd:x.pu)}, aquí ${M(CD?n._cd:n._pu)}`;})()}</small>`:''}`:''}${cGlobo(p,'concepto',n.id)}${mini('pres')?`<${CC?'span':'button'} class="pucm" tabindex="-1">${esc(NUM[n.id])} · ${esc(n.clave)}</${CC?'span':'button'}>`:''}</td><td class="udm">${esc(cc?.udm||'')}</td><td class="num ${soloLectura(p)||!puedeEditarP(p)?'':'edt'}" ${soloLectura(p)||!puedeEditarP(p)?'':'title="Clic para cambiar la cantidad"'}>${n2(n.cantidad)}</td><td class="num ${sinp?'pusin ':''}${CC?'':'puc" title="Abrir la hoja del concepto (Enter)'}">${CC?n2(CD?n._cd:n._pu):`<a href="#" tabindex="-1" data-abre="${n.id}">${sinp?'Armar PU':n2(CD?n._cd:n._pu)}</a>`}</td><td class="num">${n2(IMP(n))}</td>${mb(n)}</tr>`;}).join('')||(bq?`<tr><td colspan=9 class="empty"><b>Nada con «${esc(bq)}»</b><br><button class="paco-button" id="bqx">Limpiar búsqueda</button></td></tr>`:`<tr><td colspan=9 class="empty"><b>Empieza agregando una partida</b><br><span class="muted">Agrupa conceptos, por ejemplo Preliminares o Albañilería.</span><br>${RO?'':'<button class="paco-button primary" id="addp0">+ Partida</button> <button class="paco-button" id="impx">Importar de Excel</button>'}</td></tr>`);
  const foot=p.arbol.length?FOOT():'';
  return grid('pres',[['',''],['No.','nob'],['Clave',''],['Descripción',''],['UdM',''],['Cantidad','num'],[CD?'PU (CD)':'PU','num'],[CD?'Importe (CD)':'Importe','num'],['','mbc']],body,foot);})()}
${SB}`;
  const persist=()=>{save('proy',p);render();};
  // #2: edición de cantidad sin render completo. Recalcula el concepto y su cadena de padres con las mismas
  // fórmulas de E.calcular (el PU ya está en c.pus) y parcha solo esas filas, los % visibles, el pie y la cabecera.
  const parche=n=>{if(p.desde||congelado(p)||window.FIMA_FULL)return null;const pu=c.pus[n.clave];if(!pu)return null;
    const path=[];const dn=(ns,acc)=>{for(const x of ns){if(x===n){path.push(...acc);return true;}if(x.hijos&&dn(x.hijos,[...acc,x]))return true;}return false;};if(!dn(p.arbol,[]))return null;
    const q=E.r(+n.cantidad||0);n._imp=E.r(q*pu.pu);n._cdImp=E.r(q*pu.cd);
    for(let k=path.length-1;k>=0;k--){const g=path[k];g._imp=E.r(g.hijos.reduce((s,h)=>s+h._imp,0));g._cdImp=E.r(g.hijos.reduce((s,h)=>s+h._cdImp,0));}
    const total=E.r(p.arbol.reduce((s,x)=>s+x._imp,0)),iva=E.r(total*p.pie.iva/100),cd=E.r(p.arbol.reduce((s,x)=>s+x._cdImp,0));
    Object.assign(c,{total,iva,conIva:E.r(total+iva),cd,alFinal:E.alFinal(cd,total,p.pie)});
    if(window.FIMA_CHECK){const z=E.calcular(b,JSON.parse(JSON.stringify(p)));if(z.total!==c.total||z.cd!==c.cd){console.warn('parche≠calcular',z.total,c.total);return null;}}
    const TT=CD?c.cd:c.total,pc=v=>TT?(v/TT*100).toFixed(1)+'%':'';const tb=el.querySelector('[data-grid=pres] table');if(!tb)return null;
    [n,...path].forEach(x=>{const tr=tb.querySelector(`tr[data-id="${x.id}"]`);if(tr)tr.cells[7].textContent=n2(IMP(x));});
    const ids=new Map();E.walk(p.arbol,x=>ids.set(x.id,x));
    for(const tr of tb.tBodies[0].rows){const x=ids.get(tr.dataset.id);if(!x)continue;if(x.tipo==='grupo')tr.cells[6].textContent=pc(IMP(x));}
    if(tb.tFoot)tb.tFoot.innerHTML=FOOT();
    const kt=document.querySelector('.phd2 .tots');if(kt)kt.innerHTML=totsHTML(p,c);
    return n2(n.cantidad);};
  const setAll=f=>{const m={};E.walk(p.arbol,(n,d)=>{if(n.tipo==='grupo')m[n.id]=f(n,d);});opSet(p,m);render();};
  const on=(id,f)=>{const x=$('#'+id);if(x)x.onclick=f;};
  $('#tbar').querySelectorAll('[data-lvl]').forEach(x=>x.onclick=()=>{const k=+x.dataset.lvl;BUS.q='';setAll((n,d)=>d<k-1);});
  on('xall',()=>{BUS.q='';setAll(()=>true);});on('bqx',()=>{BUS.q='';render();});
  // buscar repinta solo la tabla (no recalcula) y conserva el cursor
  const qi=$('#pbus');if(qi){qi.oninput=()=>{BUS.q=qi.value;clearTimeout(qi._t);qi._t=setTimeout(()=>{if(!qi.isConnected)return;const s0=qi.selectionStart,foc=document.activeElement===qi;gScroll.pres=[0,0];tPres(el,p,b,c,r);lock();fitGrid();const q2=$('#pbus');if(foc&&q2){q2.focus();q2.setSelectionRange(s0,s0);}},160);};
    qi.onkeydown=e=>{if(e.key==='Escape'&&qi.value){e.preventDefault();qi.value='';qi.oninput();}else if(e.key==='ArrowDown'){e.preventDefault();el.querySelector('.xgw')?.focus();}};}
  const tgl=id=>{if(VE)return;const f=findNode(p.arbol,id);if(!f)return;const m=opMap(p);m[id]=!isO(f.n);opSet(p,m);render();};
  el.querySelectorAll('[data-tg]').forEach(x=>x.onclick=e=>{e.stopPropagation();tgl(x.dataset.tg);});
  let tgT=null;el.querySelectorAll('[data-tgn]').forEach(x=>{x.onclick=e=>{if(e.shiftKey||e.ctrlKey||e.metaKey)return;e.stopPropagation();clearTimeout(tgT);if(e.detail>1)return;tgT=setTimeout(()=>tgl(x.dataset.tgn),230);};x.addEventListener('dblclick',()=>clearTimeout(tgT));});
  {const tf=el.querySelector('#xg-pres tfoot');if(tf)tf.onclick=e=>{if(!e.target.closest('#piev'))return;prefV(PVK,pieVe(p)?'0':'1');tf.innerHTML=FOOT();$('#piev').focus({preventScroll:true});};}
  const vis=rows.map(([n])=>n.id);
  const pick=(id,e,ck)=>{if(e.shiftKey&&anchor&&vis.includes(anchor)){const a=vis.indexOf(anchor),z=vis.indexOf(id);vis.slice(Math.min(a,z),Math.max(a,z)+1).forEach(k=>msel.add(k));}
    else if(ck||e.ctrlKey||e.metaKey){msel.has(id)?msel.delete(id):msel.add(id);anchor=id;}
    else{if(sel===id&&msel.size<=1){sel=null;msel.clear();render();return;}msel=new Set([id]);anchor=id;}
    sel=id;render();};
  el.querySelectorAll('tr[data-sel]').forEach(x=>x.onclick=e=>{if(e.target.closest('.pucm')){const n=findNode(p.arbol,x.dataset.sel)?.n;if(n){sel=n.id;abrirCard(p,n.clave);}return;}if(e.target.closest('input,a,button'))return;if(mob()){const n=findNode(p.arbol,x.dataset.sel)?.n;if(!n||e.target.closest('td.edt'))return;if(n.tipo==='grupo')tgl(n.id);else{sel=n.id;abrirCard(p,n.clave);}return;}if(e.target.closest('td.edt')&&!e.shiftKey&&!e.metaKey&&!e.ctrlKey)return;if(e.target.closest('td.puc')){const n=findNode(p.arbol,x.dataset.sel)?.n;if(n){sel=n.id;abrirCard(p,n.clave);}return;}if(e.shiftKey)getSelection()?.removeAllRanges();pick(x.dataset.sel,e,false);});
  el.querySelectorAll('[data-abre]').forEach(x=>x.onclick=e=>{e.preventDefault();const n=findNode(p.arbol,x.dataset.abre)?.n;if(n){sel=n.id;abrirCard(p,n.clave);}});el.querySelectorAll('[data-aj]').forEach(x=>x.onclick=()=>{const k=x.dataset.aj;AJV.has(k)?AJV.delete(k):AJV.add(k);keepScroll(render);});
  el.querySelectorAll('[data-cmb]').forEach(x=>x.onclick=e=>{e.stopPropagation();e.preventDefault();abrirHilo(p,x.dataset.cmt,x.dataset.cmb);});if(CJUMP&&CJUMP.pid===p.id){const j=CJUMP;CJUMP=null;setTimeout(()=>{el.querySelector(`tr[data-id="${j.id}"]`)?.scrollIntoView({block:'center'});abrirHilo(p,j.tipo,j.id);},30);}
  el.querySelectorAll('[data-ck]').forEach(x=>x.onclick=e=>{e.stopPropagation();e.preventDefault();pick(x.dataset.ck,e,true);});
  on('cp',()=>copiar(p));on('dup',()=>duplicarSel(p));on('ps',()=>pegar(p));on('clr',()=>{msel.clear();sel=null;render();});on('mva',()=>aPartida(p,true));
  bindGrid(el,'pres',{first:2,last:7,
    open:(id,c)=>{const n=findNode(p.arbol,id)?.n;if(n&&n.tipo==='concepto'&&(c===6||c===2||c===3)){abrirCard(p,n.clave);return true;}return false;},
    canEdit:(id,c)=>c===5&&!soloLectura(p)&&puedeEditarP(p)&&findNode(p.arbol,id)?.n.tipo==='concepto',
    value:id=>findNode(p.arbol,id).n.cantidad,
    commit:(id,col,v)=>{const f=findNode(p.arbol,id);if(!(v>=0)){toast('Cantidad no válida');render();return;}if(v===f.n.cantidad){render();return;}logP(p,f.n.clave,'Cantidad',f.n.cantidad,v);f.n.cantidad=v;save('proy',p).then(ok=>{if(!ok)return;document.querySelectorAll('.tguard').forEach(x=>x.remove());toast('Guardado');document.querySelector('.paco-toast:last-of-type')?.classList.add('tguard');});const h=parche(f.n);if(h==null){render();return;}return h;},
    onMove:id=>{sel=id;el.querySelectorAll('tr.sel').forEach(t=>t.classList.remove('sel'));el.querySelector(`tr[data-id="${id}"]`)?.classList.add('sel');}});
  const S_=()=>sel&&findNode(p.arbol,sel);
  const up=()=>{const f=S_();if(!f||!f.par)return;const gp=findNode(p.arbol,f.par.id);f.arr.splice(f.i,1);gp.arr.splice(gp.i+1,0,f.n);logP(p,f.n.clave||f.n.nombre,'Subir nivel',f.par.nombre,gp.par?gp.par.nombre:'raíz');persist();};
  const down=()=>{const f=S_();if(!f)return;const prev=f.arr.slice(0,f.i).reverse().find(x=>x.tipo==='grupo');if(!prev){toast('Necesita una partida arriba para bajar de nivel');return;}f.arr.splice(f.i,1);prev.hijos.push(f.n);abreN(p,prev);logP(p,f.n.clave||f.n.nombre,'Bajar nivel',f.par?f.par.nombre:'raíz',prev.nombre);persist();};
  const mvu=()=>{const f=S_();if(!f||f.i===0)return;f.arr.splice(f.i,1);f.arr.splice(f.i-1,0,f.n);persist();};
  const mvd=()=>{const f=S_();if(!f||f.i>=f.arr.length-1)return;f.arr.splice(f.i,1);f.arr.splice(f.i+1,0,f.n);persist();};
  // elimina todas las filas marcadas (o la del cursor); una sola conserva el mensaje de siempre
  const del=()=>{let ns=topSel(p);if(!ns.length){const f=S_();if(!f)return;ns=[f.n];}const k=ns.reduce((t,n)=>t+(n.tipo==='grupo'?nConc(n):0),0),n0=ns[0];
    const msg=ns.length>1?'¿Eliminar '+ns.length+' filas del presupuesto'+(k?', con '+k+' concepto'+(k===1?'':'s')+' adentro':'')+'?':n0.tipo==='grupo'?(k?'La partida '+n0.nombre+' tiene '+k+' concepto'+(k===1?'':'s')+'. ¿Eliminarla con todo su contenido?':'¿Eliminar la partida '+n0.nombre+'?'):'¿Quitar '+n0.clave+' del presupuesto?';
    if(!confirm(msg))return;ns.forEach(n=>{const f=findNode(p.arbol,n.id);if(!f)return;f.arr.splice(f.i,1);logP(p,n.clave||n.nombre,'Eliminado',n.cantidad??'grupo','—');});msel.clear();sel=null;persist();};on('del',del);
  const nuevaP=padre=>{QADD=null;REN=null;BUS.q='';if(padre)abreN(p,padre);if(padre&&granP(p)){const m=opMap(p);m[padre.id]=true;opSet(p,m);}PADD={pid:p.id,par:padre?padre.id:null};render();};
  const renP=id=>{const f=findNode(p.arbol,id);if(!f||f.n.tipo!=='grupo'||RO)return;QADD=null;PADD=null;REN={pid:p.id,id};render();};
  {const ix=$('#impx');if(ix)ix.onclick=()=>eligeExcel((n,rs)=>importarPres(obra(p.obraId),p,n,rs));}
  on('addp',()=>nuevaP(null));on('addp0',()=>nuevaP(null));
  const adds=()=>{const f=S_();if(!f)return;const g=f.n.tipo==='grupo'?f.n:f.par;if(!g){toast('Este concepto está en la raíz: selecciona una partida');return;}let dg=0;E.walk(p.arbol,(x,k)=>{if(x.id===g.id)dg=k;});if(dg+1>=8){toast('Máximo 8 niveles de partidas: no se puede crear un nivel 9');return;}nuevaP(g);};
  on('adds',adds);el.querySelectorAll('[data-ren]').forEach(x=>x.ondblclick=e=>{e.stopPropagation();renP(x.dataset.ren);});
  const addc=()=>{BUS.q='';const f=S_();let g=f?(f.n.tipo==='grupo'?f.n:f.par):null;if(!g){g=grupos[0];if(!g)return;toast('Se agrega en '+g.nombre+' · selecciona otra partida si quieres');}
    if(!isO(g)){const m=opMap(p);m[g.id]=true;opSet(p,m);abreN(p,g);}PADD=null;REN=null;QADD={pid:p.id,gid:g.id};render();};
  on('addc',addc);PACT={up,down,mvu,mvd,del,adds,addc,ren:()=>sel&&renP(sel)};
  qaddRow(el,p,b,CD);nomRow(el,p,tgl);if(!RO)arrastra(el,p);
  el.querySelectorAll('[data-rmenu]').forEach(x=>x.onclick=e=>{e.stopPropagation();const r=x.getBoundingClientRect(),d=x.closest('tr').cells[3].getBoundingClientRect();rowMenu(p,x.dataset.rmenu,mob()?r.left:d.right-250,r.bottom);});
  el.querySelectorAll('tr[data-sel]').forEach(x=>x.oncontextmenu=e=>{if(e.target.closest('input'))return;e.preventDefault();rowMenu(p,x.dataset.sel,e.clientX,e.clientY);});
  if(!$('#xcol'))return;
  $('#xcol').onchange=e=>{localStorage.setItem('fima-demo:xcolor',e.target.checked?'1':'0');window.FIMA_XCOLOR=e.target.checked;};
  const xp_=$('#xlsP');if(xp_)xp_.onclick=()=>xls(p.nombre+' · presupuesto',[FX.presupuesto(E,b,p,{isO:abiertoFn(p)})]);
  $('#pdfP').onclick=()=>imprimirPres(p,b,c,{isO:abiertoFn(p),cd:!cliCerrado(p)&&vista(p)==='cd',pie:pieVe(p)});
  const xc_=$('#xlsPcd');if(xc_)xc_.onclick=()=>xls(p.nombre+' · presupuesto CD',[FX.presupuestoCD(E,b,p,{isO:abiertoFn(p)})]);
  $('#tbar').querySelectorAll('[data-vista]').forEach(x=>x.onclick=()=>{prefV(VK,x.dataset.vista);render();});}
// ---------- copiar / pegar partidas ----------
const clip=()=>{try{const c=JSON.parse(localStorage.getItem(CLIPK));return c&&c.t&&Date.now()-c.t<432e5?c:null;}catch(e){return null}};
const clipDesc=c=>c.n+' fila'+(c.n>1?'s':'')+' de '+c.origen;
const cpy=x=>JSON.parse(JSON.stringify(x));
function topSel(p){const out=[];const rec=(ns,dentro)=>ns.forEach(n=>{const s=!dentro&&msel.has(n.id);if(s)out.push(n);if(n.hijos)rec(n.hijos,dentro||s);});rec(p.arbol,false);return out;}
const limpia=n=>{const c=cpy(n);E.walk([c],x=>{x.id=E.uid();delete x._imp;delete x._cdImp;delete x._pu;delete x._cd;});return c;};
function copiar(p){const ns=topSel(p);if(!ns.length){toast('Marca filas para copiar');return;}const b=baseDe(p),o=obra(p.obraId)||{clave:''};
  // lleva las definiciones de conceptos e insumos (con sus recetas) por si el destino usa otra base
  const con=new Map(),ins=new Map();const addI=k=>{if(ins.has(k))return;const i=E.ins(b,k);if(!i)return;ins.set(k,cpy(i));(i.receta||[]).forEach(l=>addI(l.clave));};
  E.walk(ns,n=>{if(n.tipo==='concepto'&&!con.has(n.clave)){const c=E.con(b,n.clave);if(c){con.set(n.clave,cpy(c));c.lineas.forEach(l=>addI(l.clave));}}});
  const c={t:Date.now(),n:ns.length,origen:o.clave+' · '+p.version,proyId:p.id,baseId:p.baseId,baseNombre:base(p.baseId).nombre,nodos:ns.map(limpia),conceptos:[...con.values()],insumos:[...ins.values()]};
  try{localStorage.setItem(CLIPK,JSON.stringify(c));}catch(e){toast('No se pudo copiar');return;}
  toast(ns.length+' fila'+(ns.length>1?'s':'')+' copiada'+(ns.length>1?'s':'')+'. Ve al presupuesto destino y pega.');render();}
function insertar(p,nodos){const f=sel&&findNode(p.arbol,sel);if(f&&f.n.tipo==='grupo'&&nodos.every(n=>n.tipo==='concepto')){f.n.hijos.push(...nodos);abreN(p,f.n);return f.n.nombre;}if(f)f.arr.splice(f.i+1,0,...nodos);else p.arbol.push(...nodos);return f&&f.par?f.par.nombre:'raíz';}
async function pegar(p){const c=clip();if(!c){toast('No hay nada copiado');return;}if(soloLectura(p)){toast('Presupuesto '+p.estatus.toLowerCase()+': solo lectura');return;}
  const b=base(p.baseId);const faltan=c.conceptos.filter(x=>!E.con(b,x.clave));const nodos=c.nodos.map(limpia);
  const fin=async extra=>{const dst=insertar(p,nodos);let nc=0;E.walk(nodos,n=>{if(n.tipo==='concepto')nc++;});const t0=calcP(b,p);
    logP(p,nodos.map(n=>n.nombre||n.clave).join(', ').slice(0,80),'Pegado desde '+c.origen+' en '+dst,'—',nc+' concepto'+(nc===1?'':'s')+(extra?' · '+extra:''));
    msel=new Set(nodos.map(n=>n.id));sel=nodos[nodos.length-1].id;anchor=sel;if(!await save('proy',p))return;render();toast('Pegado: '+nodos.length+' fila'+(nodos.length>1?'s':'')+(extra?' · '+extra:''));};
  if(!faltan.length){await fin('');return;}
  const ins=new Map(c.insumos.map(i=>[i.clave,i]));const nI=new Map(),dup=[];
  const need=k=>{if(nI.has(k))return;const i=ins.get(k);if(!i)return;const t=E.ins(b,k);if(t){if(JSON.stringify([t.desc,t.udm,t.precio])!==JSON.stringify([i.desc,i.udm,i.precio]))dup.push(k);(t.receta?[]:i.receta||[]);return;}nI.set(k,i);(i.receta||[]).forEach(l=>need(l.clave));};
  faltan.forEach(x=>x.lineas.forEach(l=>need(l.clave)));const dupU=[...new Set(dup)];
  dialog(`<h2 class="paco-dialog-title">Conceptos de otro presupuesto</h2><p>${faltan.length} concepto${faltan.length>1?'s':''} de lo copiado todavía no est${faltan.length>1?'án':'á'} en este presupuesto (vienen de ${esc(c.baseNombre)}).</p>
<div class="card" style="max-height:200px;overflow:auto"><table>${faltan.map(x=>`<tr><td style="white-space:nowrap">${tag(x.clave)}</td><td>${esc(x.desc)}</td></tr>`).join('')}</table></div>
<p class="note">Se copiarán ${faltan.length} concepto${faltan.length>1?'s':''} y ${nI.size} insumo${nI.size===1?'':'s'} con sus precios actuales.${dupU.length?` <span class="pill warn">${dupU.length} clave${dupU.length>1?'s':''} ya existe${dupU.length>1?'n':''} con otros datos</span>: se queda la versión de ${esc(b.nombre)} (${dupU.map(esc).join(', ')}).`:''}</p>`,async()=>{
    const fecha=hoy(),nota='Traído de '+c.baseNombre+' al pegar en '+c.origen.split(' ')[0]+'→'+(obra(p.obraId)?.clave||'');
    nI.forEach(i=>{const x=cpy(i);x.creado={quien:QUIEN,fecha,nota};b.insumos.push(x);audit(b,x.clave,'Creado','—',nota);});
    faltan.forEach(cc=>{const x=cpy(cc);x.creado={quien:QUIEN,fecha,nota};b.conceptos.push(x);audit(b,x.clave,'Creado','—',nota);});
    dupU.forEach(k=>audit(b,k,'Clave duplicada al pegar','versión de '+c.baseNombre,'se conservó la de '+b.nombre));
    if(!await save('base',b))return;await fin(faltan.length+' concepto'+(faltan.length>1?'s':'')+' y '+nI.size+' insumos traídos a '+b.nombre+(dupU.length?' · duplicadas: '+dupU.join(', '):''));},'Copiar y pegar');}
async function duplicarSel(p){if(soloLectura(p)){toast('Solo lectura');return;}const ns=topSel(p);if(!ns.length)return;const nuevos=[];
  ns.forEach(n=>{const f=findNode(p.arbol,n.id);const c=limpia(n);let j=f.i+1;while(j<f.arr.length&&nuevos.includes(f.arr[j]))j++;f.arr.splice(j,0,c);nuevos.push(c);});
  logP(p,ns.map(n=>n.nombre||n.clave).join(', ').slice(0,80),'Duplicado','—',ns.length+' fila'+(ns.length>1?'s':''));msel=new Set(nuevos.map(n=>n.id));sel=nuevos[nuevos.length-1].id;if(!await save('proy',p))return;render();toast('Duplicado');}
document.addEventListener('keydown',e=>{if(!(e.ctrlKey||e.metaKey)||e.altKey)return;if(e.target.closest&&e.target.closest('input,textarea,select,dialog'))return;const r=route();if(r.v!=='proy'||(r.tab||'presupuesto')!=='presupuesto')return;const p=proy(r.proyId);if(!p)return;
  const k=e.key.toLowerCase();if(k==='c'&&msel.size&&!getSelection()?.toString()){e.preventDefault();copiar(p);}else if(k==='v'&&clip()){e.preventDefault();pegar(p);}else if(k==='d'&&msel.size){e.preventDefault();duplicarSel(p);}});

// ---------- colores de partida, copiar/mover a partida, menú de fila ----------
const xColor=()=>localStorage.getItem('fima-demo:xcolor')!=='0';window.FIMA_XCOLOR=xColor();
const gPath=(p,id)=>{const out=[];const rec=(ns,pa)=>ns.forEach(n=>{if(n.tipo!=='grupo')return;const q=[...pa,(n.pc?n.pc+' ':'')+n.nombre];if(n.id===id)out.push(...q);rec(n.hijos||[],q);});rec(p.arbol,[]);return out.join(' › ');};
function colorPartida(p,ids,x,y){if(soloLectura(p)||!puedeEditarP(p)){toast('Solo lectura');return;}
  let gs=(ids||[...msel,sel]).filter(Boolean).map(id=>findNode(p.arbol,id)?.n).filter(n=>n&&n.tipo==='grupo');gs=[...new Set(gs)];if(!gs.length){toast('Selecciona una partida');return;}
  const cur=gs[0].color||'',P6=['#2563eb','#0d9488','#16a34a','#ca8a04','#dc2626','#7c3aed'],L=E.PALETA.filter(([h])=>P6.includes(h)||h===cur);document.querySelector('.rmenu')?.remove();
  const m=document.createElement('div');m.className='rmenu pal6';m.setAttribute('role','dialog');m.setAttribute('aria-label','Color');m.innerHTML=`<b>Color de ${gs.length>1?gs.length+' partidas':esc(gs[0].nombre)}</b><div>${L.map(([h,l])=>`<button type="button" data-h="${h}" aria-pressed="${h===cur}"><i style="background:${h}"></i>${l}</button>`).join('')}</div><button type="button" data-h="" aria-pressed="${!cur}">Sin color</button>`;
  document.body.append(m);m.style.left=Math.max(4,Math.min(parseFloat(x)||200,innerWidth-m.offsetWidth-6))+'px';m.style.top=Math.max(4,Math.min(parseFloat(y)||200,innerHeight-m.offsetHeight-6))+'px';
  const fin=()=>{m.remove();document.removeEventListener('mousedown',out,true);document.removeEventListener('keydown',ky,true);},out=e=>{if(!m.contains(e.target))fin();},ky=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();fin();}};setTimeout(()=>{document.addEventListener('mousedown',out,true);document.addEventListener('keydown',ky,true);},0);
  m.querySelectorAll('[data-h]').forEach(z=>z.onclick=async()=>{fin();const h=z.dataset.h;gs.forEach(g=>{if((g.color||'')===h)return;logP(p,(g.pc?g.pc+' ':'')+g.nombre,'Color',E.colorNom(g.color),E.colorNom(h));if(h)g.color=h;else delete g.color;});if(!await save('proy',p))return;render();});m.querySelector('button').focus();}
// deshace Mover a partida: regresa cada fila a su lugar, sin tocar lo que se haya editado después
async function regresaMov(pid,orig,nom){const p=proy(pid);if(!p||soloLectura(p)||!puedeEditarP(p))return;
  if(orig.some(o=>!findNode(p.arbol,o.id)||(o.par&&!findNode(p.arbol,o.par)))){toast('No se puede deshacer: esas filas o su partida ya cambiaron');return;}
  const ns=orig.map(o=>{const f=findNode(p.arbol,o.id);f.arr.splice(f.i,1);return f.n;});
  orig.map((o,k)=>({...o,n:ns[k]})).sort((a,z)=>a.i-z.i).forEach(o=>(o.par?findNode(p.arbol,o.par).n.hijos:p.arbol).splice(o.i,0,o.n));
  logP(p,ns.map(n=>n.tipo==='concepto'?n.clave:n.nombre).join(', ').slice(0,120),'Movimiento deshecho',nom,'su partida anterior');if(!await save('proy',p))return;render();toast('Movimiento deshecho');}
function aPartida(p,mover,ids){if(soloLectura(p)||!puedeEditarP(p)){toast('Solo lectura');return;}
  if(ids){msel=new Set(ids);}const ns=topSel(p);if(!ns.length){toast('Marca filas primero');return;}
  const dentro=new Set();E.walk(ns,n=>dentro.add(n.id));
  const ops=[];E.walk(p.arbol,(n,d)=>{if(n.tipo==='grupo'&&!(mover&&dentro.has(n.id)))ops.push([n,d]);});
  if(!ops.length){toast('No hay partidas destino');return;}
  const nc=ns.filter(n=>n.tipo==='concepto').length,ng=ns.length-nc;
  const qué=[nc?nc+' concepto'+(nc>1?'s':''):'',ng?ng+' partida'+(ng>1?'s':''):''].filter(Boolean).join(' y ');
  const COL=E.colores(p.arbol);
  dialog(`<h2 class="paco-dialog-title">${mover?'Mover':'Copiar'} ${qué} a partida</h2><div class="card" style="max-height:150px;overflow:auto"><table>${ns.map(n=>`<tr><td style="white-space:nowrap">${n.tipo==='concepto'?tag(n.clave):'<b>'+esc(n.pc||'')+'</b>'}</td><td>${esc(n.tipo==='concepto'?(E.con(baseDe(p),n.clave)?.desc||''):n.nombre)}</td><td class="num">${n.tipo==='concepto'?n2(n.cantidad):''}</td></tr>`).join('')}</table></div>
<div class="fld"><label>Partida destino</label><select class="paco-field" name="dst" size="${Math.min(10,Math.max(4,ops.length))}">${ops.map(([g,d],k)=>{const c=COL.get(g.id);return `<option value="${g.id}" style="padding-left:${6+d*14}px${c?';border-left:4px solid '+c.hex:''}">${esc((g.pc?g.pc+' · ':'')+g.nombre)}</option>`;}).join('')}</select></div>
<p class="note">${mover?'Se quitan de donde están y':'Se copian con sus cantidades;'} quedan al final de la partida destino. Queda en el Historial.</p>`,async fd=>{
    const dst=fd.dst&&findNode(p.arbol,fd.dst)?.n;if(!dst)return campoErr(document.querySelector('dialog[open] [name=dst]'),'Elige la partida');const de=[...new Set(ns.map(n=>{const f=findNode(p.arbol,n.id);return f&&f.par?((f.par.pc?f.par.pc+' ':'')+f.par.nombre):'raíz';}))].join(', ');
    if(mover)return void await mueveA(p,ns,dst);const nuevos=ns.map(limpia);dst.hijos.push(...nuevos);
    abreN(p,dst);const nom=(dst.pc?dst.pc+' ':'')+dst.nombre;
    logP(p,ns.map(n=>n.tipo==='concepto'?n.clave+' × '+n2(n.cantidad):n.nombre).join(', ').slice(0,120),'Copiado a partida',de,nom);
    msel=new Set(nuevos.map(n=>n.id));sel=nuevos[nuevos.length-1].id;anchor=sel;if(!await save('proy',p))return;render();toast('Copiado a '+nom+': '+qué);},mover?'Mover':'Copiar');}
function rowMenu(p,id,x,y){document.querySelector('.rmenu')?.remove();const n=findNode(p.arbol,id)?.n;if(!n)return;
  if(!msel.has(id)){msel=new Set([id]);sel=id;anchor=id;render();}
  const ro=soloLectura(p)||!puedeEditarP(p),k=msel.size,cp=clip();
  const g=n.tipo==='grupo',f0=findNode(p.arbol,id),uno=k===1;
  const it=[...(g?[...(ro?[]:[['ren','Renombrar',uno],['addc','Agregar concepto',uno],['adds','Agregar subpartida',uno],['col','Color',1]])]:[...(cliCerrado(p)?[]:[['card','Abrir concepto',1]]),]),['cmt','Comentarios',1],['-'],...(puedeEditarP(p)?[['copy','Copiar'+(k>1?' '+k+' filas':'')+'  (Ctrl+C)',1]]:[]),...(ro?[]:[...(cp?[['paste','Pegar aquí  (Ctrl+V) · '+clipDesc(cp),1]]:[]),['dup','Duplicar',1],['cpa','Copiar a partida…',1],['mva','Mover a partida…',1],['-'],['mvu','Subir un renglón',uno&&f0.i>0],['mvd','Bajar un renglón',uno&&f0.i<f0.arr.length-1],['up','Sacar de su partida',uno&&!!f0.par],['down','Meter en la partida de arriba',uno&&f0.arr.slice(0,f0.i).some(x=>x.tipo==='grupo')],['-'],['del','Eliminar',1]])];
  const m=document.createElement('div');m.className='rmenu';m.setAttribute('role','menu');
  m.innerHTML=it.map(([a,l,on])=>a==='-'?'<hr>':`<button role="menuitem" data-a="${a}" ${on?'':'disabled'}>${esc(l)}</button>`).join('');
  document.body.append(m);const W=m.offsetWidth,H=m.offsetHeight;m.style.left=Math.max(4,Math.min(x,innerWidth-W-6))+'px';m.style.top=Math.max(4,Math.min(y,innerHeight-H-6))+'px';
  const close=()=>{m.remove();document.removeEventListener('mousedown',out,true);document.removeEventListener('keydown',esc_,true);};
  const out=e=>{if(!m.contains(e.target))close();};const esc_=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}};
  setTimeout(()=>{document.addEventListener('mousedown',out,true);document.addEventListener('keydown',esc_,true);},0);
  m.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{close();const pp=proy(p.id)||p;({copy:()=>copiar(pp),paste:()=>{sel=id;pegar(pp);},cpa:()=>aPartida(pp,false),mva:()=>aPartida(pp,true),dup:()=>duplicarSel(pp),col:()=>colorPartida(pp,[...msel],m.style.left,m.style.top),card:()=>abrirCard(pp,n.clave),cmt:()=>abrirHilo(pp,g?'partida':'concepto',id),...PACT})[b.dataset.a]();});
  m.querySelector('button:not([disabled])')?.focus();}
// v0.18 · Pie de precio: una tabla con Hoy y Con el cambio. Nada se mueve ni se guarda hasta Aplicar.
let PIED=null;// borrador {id, v:{io:'5',…}} con lo tecleado tal cual
function tPie(el,p,b,c){const pi=p.pie,F=[['io','Indirectos de oficina'],['ic','Indirectos de campo'],['fin','Financiamiento'],['util','Utilidad'],['adic','Cargos adicionales'],['iva','IVA']];
  const ed=puedeEditarP(p)&&!soloLectura(p),pb=pieProyecto(obra(p.obraId),base(p.baseId));if(!ed||(PIED&&PIED.id!==p.id))PIED=null;
  const val=k=>PIED&&k in PIED.v?PIED.v[k]:String(pi[k]);const malo=k=>val(k).trim()===''||!(+val(k)>=0);
  const nuevo=()=>{const n={...pi};F.forEach(([k])=>{if(!malo(k))n[k]=+val(k);});return n;};
  const cambios=()=>F.filter(([k])=>!malo(k)&&+val(k)!==+pi[k]);
  const con=n=>cambios().length?E.calcular(b,{...p,pie:n,arbol:structuredClone(p.arbol)}):c;
  const FI=[['Costo directo','cd'],['Indirectos de oficina','io','io'],['Indirectos de campo','ic','ic'],['Financiamiento','fin','fin'],['Utilidad','util','util'],['Cargos adicionales','adic','adic'],['Redondeo de precios unitarios','red'],['Total sin IVA','total',null,1],['IVA','iva','iva'],['Total con IVA','conIva',null,1]];
  const a=c.alFinal;
  el.innerHTML=`<div class="pieh"><h2>Pie de precio</h2>${congelado(p)||soloLectura(p)?'<span class="pill">Congelado</span>':ed?'':'<span class="pill">Solo lectura</span>'}<span class="grow"></span><div class="fs">Factor de sobrecosto<b id="pief"></b></div></div>
<div class="card"><table class="piet"><tr><th>Cargo</th><th class="pq">Porcentaje</th><th class="num">Hoy</th>${ed?'<th class="num">Con el cambio</th>':''}</tr>${FI.map(([l,k,q,t])=>`<tr class="${t?'t1':''}"><td>${l}</td><td>${q?(ed?`<span class="pctq"><input class="paco-field sm pin" type="number" step="0.01" min="0" data-k="${q}" value="${esc(val(q))}" aria-label="${l}, porcentaje"><b>%</b></span>`:pi[q]+'%'):''}</td><td class="num">${n2(a[k])}</td>${ed?`<td class="num" data-n="${k}"></td>`:''}</tr>`).join('')}</table></div>
${ed?`<div class="pieb"><span id="piem" class="muted"></span><span class="grow"></span>${F.some(([k])=>+pb[k]!==+pi[k])?'<button class="paco-button ghost" id="pieb">Usar los del proyecto</button>':''}<button class="paco-button ghost" id="pied">Descartar</button><button class="paco-button primary" id="piea">Aplicar</button></div>`:''}
<p class="note">Los porcentajes son de este presupuesto (${esc(p.version)}). Los presupuestos nuevos copian los de la <a href="#" data-go="${G({v:'obra',obraId:p.obraId,tab:'config'})}">configuración del proyecto</a>.${soloLectura(p)?' Está '+esc(p.estatus.toLowerCase())+': para cambiarlos crea una nueva versión.':''}</p>`;
  const pinta=()=>{const ch=cambios(),n=nuevo(),z=con(n),fa=E.fsc(pi).toFixed(4),fz=E.fsc(n).toFixed(4);$('#pief').textContent=fa===fz?fa:fa+' → '+fz;if(!ed)return;
    FI.forEach(([,k])=>{const t=el.querySelector(`[data-n="${k}"]`);t.textContent=n2(z.alFinal[k]);t.classList.toggle('cam',z.alFinal[k]!==a[k]);});
    const d=E.r(z.total-c.total);$('#piem').textContent=ch.length?ch.map(([k,l])=>`${l} de ${pi[k]}% a ${+val(k)}%`).join(', ')+': '+difTx(d)+' sin IVA':'Sin cambios. Nada se mueve hasta que apliques.';$('#pied').disabled=!PIED;$('#piea').disabled=!PIED;};
  pinta();if(!ed)return;let tm;
  el.querySelectorAll('[data-k]').forEach(x=>{x.oninput=()=>{PIED=PIED||{id:p.id,v:{}};PIED.v[x.dataset.k]=x.validity.badInput?'':x.value;if(!F.some(([k])=>val(k).trim()===''||+val(k)!==+pi[k]))PIED=null;clearTimeout(tm);tm=setTimeout(()=>el.isConnected&&x.isConnected&&pinta(),120);};x.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('#piea').click();}};});
  $('#pied').onclick=()=>{clearTimeout(tm);PIED=null;render();};
  const rb=$('#pieb');if(rb)rb.onclick=()=>{PIED={id:p.id,v:Object.fromEntries(F.map(([k])=>[k,String(pb[k])]))};render();};
  $('#piea').onclick=async()=>{clearTimeout(tm);const m=F.filter(([k])=>malo(k));if(m.length){m.reverse().forEach(([k])=>campoErr(el.querySelector(`[data-k="${k}"]`),'Pon un porcentaje'));return;}
    const ch=cambios();if(!ch.length){PIED=null;render();return;}const n=nuevo(),t1=con(n).total;ch.forEach(([k,l])=>logP(p,'Pie de precio',l,pi[k]+'%',n[k]+'%'));if(t1!==c.total)logP(p,'Pie de precio','Total sin IVA',M(c.total),M(t1));
    Object.assign(pi,n);PIED=null;if(!await save('proy',p))return;toast('Pie de precio aplicado');render();};}
const EXM=[['categoria','Por categoría'],['importe','Por importe'],['partida','Por partida']],EXAB=new Map();
const mnu=(cls,lab,items)=>`<details class="xmenu ${cls}"><summary class="paco-button">${lab} ${SVG(ICO.abajo,14)}</summary><div class="xm">${items}</div></details>`;
const expBar=(modo,mas='')=>`<div class="bar exbar"><details class="xmenu"><summary class="paco-button">${EXM.find(m=>m[0]===modo)[1]} ${SVG(ICO.abajo,14)}</summary><div class="xm">${EXM.map(([k,l])=>`<button class="${k===modo?'on':''}" data-m="${k}">${l}</button>`).join('')}</div></details>${mas}<span class="grow"></span><button class="paco-button" id="xlsE">Exportar</button><button class="paco-button" id="xpq">Mandar a cotizar</button></div>`;
const expBind=(el,p,b,r)=>{el.querySelectorAll('[data-m]').forEach(y=>y.onclick=()=>go({...r,modo:y.dataset.m},true));
  $('#xpq').onclick=()=>go({v:'obra',obraId:p.obraId,tab:'paquetes'});$('#xlsE').onclick=()=>xls(p.nombre+' · explosion',[(r.modo||'categoria')==='categoria'?FX.explosionCat(E,b,p):FX.explosion(E,b,p)]);};
// v0.18.2 · explosión por categoría: categoría, sus subcategorías y los insumos de cada una; los subtotales suman al costo directo
// v0.20 · auxiliares sin receta: su costo está, pero no dice qué materiales comprar
const avRec=(x,b,p)=>{const L=x.filas.filter(f=>!f.pct&&faltaReceta(f.ins)),t=E.r(L.reduce((s,f)=>s+f.importe,0));return L.length?`<div class="card pqenp falta"><div><b>${L.length===1?'1 auxiliar no tiene':L.length+' auxiliares no tienen'} receta: ${M(t)}</b><div class="muted">No se sabe cuánto cemento, arena o acero comprar para ellos.</div></div><span class="grow"></span>${puedeBase()?`<button class="paco-button" data-go="${G({v:'insumosorg',solo:p.id,f:'desg'})}">Capturar recetas</button>`:''}</div>`:'';};
function tExpCat(el,p,b,r,x){const {G,cd,red}=E.porCat(x),pc=v=>cd?(v/cd*100).toFixed(1)+'%':'',barra=v=>`<i class="exb"><b style="width:${cd?Math.max(0,Math.min(100,v/cd*100)).toFixed(1):0}%"></b></i>`;
  const falt=x.filas.filter(f=>(f.importe||!f.pct)&&(!f.ins||sinCat(f.ins))),nsc=falt.length,bv=base(p.baseId),nscB=falt.filter(f=>E.ins(bv,f.clave)).length,tsc=E.r(falt.reduce((s,f)=>s+f.importe,0));
  // con muchos insumos abre hasta subcategoría; con pocos, completo
  const grande=G.reduce((s,z)=>s+z.n,0)>400,kc=z=>'c|'+z.k,ks=(z,u)=>'s|'+z.k+'|'+u.k,ab=k=>EXAB.has(k)?EXAB.get(k):!mob()&&(k[0]==='c'||!grande);
  const niv=!G.some(z=>ab(kc(z)))?1:!G.some(z=>ab(kc(z))&&z.subs.some(u=>ab(ks(z,u))))?2:3,NV=['Categorías','Subcategorías','Insumos'],n1=(n,s)=>n+' '+s+(n===1?'':'s');
  const tg=(k,t,nom)=>`<button class="ib pqtg" aria-expanded="${ab(k)}" aria-label="${ab(k)?'Cerrar':'Abrir'} ${esc(nom)}">${SVG(ab(k)?ICO.abajo:ICO.der,14)}</button><div><b>${esc(nom)}</b>${t?`<small>${t}</small>`:''}</div>`;
  const fila=f=>`<tr class="exi"><td><a href="#" data-go="${GO({v:'insumo',baseId:b.id,clave:f.clave})}">${esc(f.ins?.desc||f.clave)}</a>${faltaReceta(f.ins)?' <span class="pill warn">Sin receta</span>':''}<small>${esc(f.clave)}${f.pct?'':` · ${qn(E.r(f.cantidad))} ${esc(f.ins?.udm||'')} × ${n2(f.ins?.precio)}`}</small></td><td></td><td class="num">${n2(f.importe)}</td><td class="num">${pc(f.importe)}</td></tr>`;
  el.innerHTML=`${expBar('categoria',G.length?mnu('mexn','Hasta '+NV[niv-1].toLowerCase(),NV.map((l,k)=>`<button class="${k+1===niv?'on':''}" data-exn="${k+1}">Hasta ${l.toLowerCase()}</button>`).join('')):'')}
${tsc?`<div class="card pqenp falta"><div><b>${M(tsc)} no tiene${nsc===1?'':'n'} categoría y subcategoría</b><div class="muted">Es el ${pc(tsc)} del costo directo. ${nsc===1?'Es 1 insumo':'Son '+nsc+' insumos'}.</div></div><span class="grow"></span>${puedeBase()&&nscB?`<button class="paco-button primary" id="exsc">Clasificar ${n1(nscB,'insumo')}</button>`:''}</div>`:''}
${avRec(x,b,p)}${G.length?`<div class="card"><table class="exct"><thead><tr><th>Categoría, subcategoría e insumo</th><th class="exh"></th><th class="num">Costo directo</th><th class="num">%</th></tr></thead><tbody>${G.map(z=>`<tr class="exr" data-ex="${esc(kc(z))}"><td><div class="pqnm">${tg(kc(z),n1(z.subs.length,'subcategoría')+' · '+n1(z.n,'insumo'),nomCat(z.k))}</div></td><td>${barra(z.t)}</td><td class="num">${n2(z.t)}</td><td class="num">${pc(z.t)}</td></tr>`+(ab(kc(z))?z.subs.map(u=>`<tr class="exs" data-ex="${esc(ks(z,u))}"><td><div class="pqnm">${tg(ks(z,u),'',u.k)}</div></td><td></td><td class="num">${n2(u.t)}</td><td class="num">${pc(u.t)}</td></tr>`+(ab(ks(z,u))?u.fs.map(fila).join(''):'')).join(''):'')).join('')}${red?`<tr><td>Redondeo</td><td></td><td class="num">${n2(red)}</td><td></td></tr>`:''}</tbody><tfoot><tr class="tot"><td>Costo directo</td><td></td><td class="num">${n2(cd)}</td><td class="num">100%</td></tr></tfoot></table></div>`:'<div class="card pqvac"><b>Todavía no hay insumos</b><p class="muted">Agrega conceptos en Partidas para ver su explosión.</p></div>'}`;
  expBind(el,p,b,r);const q=$('#exsc');if(q)q.onclick=()=>go({v:'insumosorg',solo:p.id,cat:SINCAT});
  el.querySelectorAll('[data-exn]').forEach(t=>t.onclick=()=>{const k=+t.dataset.exn;G.forEach(z=>{EXAB.set(kc(z),k>1);z.subs.forEach(u=>EXAB.set(ks(z,u),k>2));});tExpCat(el,p,b,r,x);});
  el.querySelectorAll('[data-ex]').forEach(t=>t.onclick=()=>{const k=t.dataset.ex;EXAB.set(k,!ab(k));tExpCat(el,p,b,r,x);el.querySelector(`[data-ex="${CSS.escape(k)}"] button`)?.focus({preventScroll:true});});}
// v0.23 · explosión por partida: cerradas con su total; se abre la que se quiera revisar
function tExpPar(el,p,b,r,x,tIns,cd){const parts=[];const rec=(ns,path)=>{const own=ns.filter(n=>n.tipo==='concepto');if(own.length)parts.push({nom:path.length?path.join(' / '):'Conceptos sueltos',id:path.join('/')||'-',ns:own});ns.filter(n=>n.tipo==='grupo').forEach(g=>rec(g.hijos||[],[...path,g.nombre]));};rec(p.arbol,[]);
  const G=parts.map((t,j)=>{const e=E.explosion(b,{arbol:t.ns});return {...t,k:'p|'+p.id+'|'+j+'|'+t.id,e,fs:e.filas.filter(f=>!f.pct).sort((a,b)=>b.importe-a.importe)};}).filter(t=>t.e.cd>0||t.e.filas.length),ab=t=>!!EXAB.get(t.k),pc=v=>cd?(v/cd*100).toFixed(1)+'%':'',todas=G.length>0&&G.every(ab),red=E.r(cd-G.reduce((s,t)=>s+t.e.cd,0));
  const fila=f=>`<tr class="exi"><td><a href="#" data-go="${GO({v:'insumo',baseId:b.id,clave:f.clave})}">${esc(f.ins?.desc||f.clave)}</a>${faltaReceta(f.ins)?' <span class="pill warn">Sin receta</span>':''}<small>${esc(f.clave)} · ${qn(E.r(f.cantidad))} ${esc(f.ins?.udm||'')} × ${n2(f.ins?.precio)}</small></td><td></td><td class="num">${n2(f.importe)}</td><td class="num">${pc(f.importe)}</td></tr>`;
  el.innerHTML=`${expBar('partida',G.length?`<button class="paco-button" id="expab">${todas?'Cerrar todas':'Abrir todas'}</button>`:'')}${avRec(x,b,p)}${G.length?`<div class="card"><table class="exct"><thead><tr><th>Partida e insumo</th><th class="exh"></th><th class="num">Costo directo</th><th class="num">%</th></tr></thead><tbody>${G.map(t=>`<tr class="exr" data-ex="${esc(t.k)}"><td><div class="pqnm"><button class="ib pqtg" aria-expanded="${ab(t)}" aria-label="${ab(t)?'Cerrar':'Abrir'} ${esc(t.nom)}">${SVG(ab(t)?ICO.abajo:ICO.der,14)}</button><div><b>${esc(t.nom)}</b><small>${t.ns.length} concepto${t.ns.length===1?'':'s'} · ${t.fs.length} insumo${t.fs.length===1?'':'s'}</small></div></div></td><td><i class="exb"><b style="width:${cd?Math.max(0,Math.min(100,t.e.cd/cd*100)).toFixed(1):0}%"></b></i></td><td class="num">${n2(t.e.cd)}</td><td class="num">${pc(t.e.cd)}</td></tr>`+(ab(t)?t.fs.map(fila).join('')+(t.e.cargos?`<tr class="exi"><td>Cargos % (herramienta, EPP, IMSS)</td><td></td><td class="num">${n2(t.e.cargos)}</td><td class="num">${pc(t.e.cargos)}</td></tr>`:''):'')).join('')}${red?`<tr><td>Redondeo</td><td></td><td class="num">${n2(red)}</td><td></td></tr>`:''}</tbody><tfoot><tr class="tot"><td>Costo directo</td><td></td><td class="num">${n2(cd)}</td><td class="num">100%</td></tr></tfoot></table></div>`:'<div class="card pqvac"><b>Todavía no hay insumos</b><p class="muted">Agrega conceptos en Partidas para ver su explosión.</p></div>'}`;
  expBind(el,p,b,r);const de=()=>tExpPar(el,p,b,r,x,tIns,cd),q=$('#expab');if(q)q.onclick=()=>{G.forEach(t=>EXAB.set(t.k,!todas));de();};
  el.querySelectorAll('[data-ex]').forEach(t=>t.onclick=()=>{const k=t.dataset.ex;EXAB.set(k,!EXAB.get(k));de();el.querySelector(`[data-ex="${CSS.escape(k)}"] button`)?.focus({preventScroll:true});});}
function tExp(el,p,b,c,r){const x=E.explosion(b,p);const modo=r.modo||'categoria';if(modo==='categoria')return tExpCat(el,p,b,r,x);
  const fil=x.filas.filter(f=>!f.pct);const tIns=E.r(fil.reduce((s,f)=>s+f.importe,0));const cd=E.r(tIns+x.cargos);
  let body='';
  if(modo==='partida')return tExpPar(el,p,b,r,x,tIns,cd);
  body=[...fil].sort((a,b)=>b.importe-a.importe).map(row).join('')+`<tr class="grp g1" data-id="g:cargos"><td></td><td>Cargos % (herramienta, EPP, IMSS)</td><td></td><td></td><td></td><td class="num">${n2(x.cargos)}</td></tr>`;
  function row(f,j){return `<tr data-id="${j===undefined?'':'p'+j+'|'}${esc(f.clave)}" title="Enter o doble clic abre el insumo"><td>${tag(f.clave)}</td><td title="${esc(f.ins?.desc||f.clave)}">${esc(f.ins?.desc||f.clave)}${faltaReceta(f.ins)?' <span class="pill warn">Sin receta</span>':''}${mini('exp')?`<small class="orig">${esc(f.clave)}${f.pct?'':` · ${n2(f.cantidad)} ${esc(f.ins?.udm||'')} × ${n2(f.ins?.precio)}`}</small>`:''}</td><td class="udm">${f.pct?'%':esc(f.ins?.udm||'')}</td><td class="num" title="${f.pct?'':qn(E.r(f.cantidad))}">${f.pct?'':n2(f.cantidad)}</td><td class="num">${f.pct?'':n2(f.ins?.precio)}</td><td class="num">${n2(f.importe)}</td></tr>`;}
  el.innerHTML=`${expBar(modo)}${avRec(x,b,p)}
<div class="kpis"><div class="kpi"><span>Insumos</span><b>${M(tIns)}</b><span>${fil.length} claves</span></div><div class="kpi"><span>Cargos %</span><b>${M(x.cargos)}</b></div><div class="kpi"><span>Costo directo</span><b>${M(cd)}</b></div></div>
${grid('exp',[['Clave',''],['Insumo',''],['UdM',''],['Cantidad','num'],['Precio','num'],['Importe','num']],body,`<tr class="t1"><td></td><td>Costo directo</td><td></td><td></td><td></td><td class="num">${M(cd)}</td></tr>`)}
<p class="note">Abre cada matriz, multiplica por la cantidad del concepto y suma por insumo. Los auxiliares con receta se abren en sus insumos.</p>`;
  expBind(el,p,b,r);
  bindGrid(el,'exp',{first:0,last:5,open:id=>{if(id.startsWith('g:'))return false;id=id.replace(/^p\d+\|/,'');if(id==='%')return false;go({v:'insumo',baseId:b.id,clave:id});return true;}});}
// v0.23 · Historial: filtro por cantidad, precio y estatus; los renglones viejos de "En uso: sí, no" se leen en palabras
const HF=[['','Todo'],['cant','Cantidad'],['precio','Precio'],['est','Estatus']];
const tipoH=x=>{const q=x.que||'';return /^(Estatus|En uso|Vigente|Dejó de|Quedó en|Precios congelados|Adjudica|Propuesta)/.test(q)?'est':/^(Cantidad|Concepto agregado|Eliminado|Duplicado|Pegado|Importado|Copiado)/.test(q)?'cant':/precio|^PU |recalculad|^Total sin IVA|%|indirect|utilidad|financ|cargos adic|^IVA|^Concepto cambiado|Tipo .* en lugar/i.test(q)||x.item==='Pie de precio'||x.item==='FSR del proyecto'?'precio':'';};
const usoH=x=>/^(Vigente|En uso)$/.test(x.que)?{...x,que:/^no/i.test(x.despues)?'Dejó de estar en uso':'Quedó en uso',antes:'',despues:''}:x;
function tHist(el,p,b,c,r={}){const all=[...p.historial.map(usoH),{fecha:p.creado?.fecha||p.fecha,quien:p.creado?.quien||'',item:'Presupuesto',que:'Creado',antes:'',despues:p.creado?.nota||''}],n=k=>all.filter(x=>tipoH(x)===k).length,f=HF.some(x=>x[0]===r.hf)?r.hf:'',L=f?all.filter(x=>tipoH(x)===f):all;
  el.innerHTML=`<div class="seg" role="group" aria-label="Filtrar cambios">${HF.map(([k,l])=>`<button class="${k===f?'on':''}" aria-pressed="${k===f}" data-hf="${k}">${l} (${k?n(k):all.length})</button>`).join('')}</div>${histHTML(L.slice(0,r.all?1e9:300),{vacio:'Sin cambios de este tipo.'})}${L.length>300&&!r.all?'<div class="bar"><button class="paco-button ghost" id="hmas">Mostrar todo</button></div>':''}
<p class="note">El efecto es cuánto movió el total sin IVA. Los cambios de antes de esta versión no lo traen todos. Los de un insumo o una matriz están en su ficha.</p>`;
  el.querySelectorAll('[data-hf]').forEach(x=>x.onclick=()=>go({...r,hf:x.dataset.hf,all:0},true));const h=$('#hmas');if(h)h.onclick=()=>go({...r,all:1},true);
}
window.startApp=async t=>{trick=t;const se=t.sendEvent.bind(t);t.sendEvent=(n,d)=>se(n,{...(d||{}),actor:yo().id});if(!history.state?.r){const pr=window.trickParams||{};history.replaceState({r:pr.cot?{v:'cot',token:String(pr.cot)}:pr.proyecto?{v:'obra',obraId:pr.proyecto}:{v:'proyectos'}},'');}
  $('#view').innerHTML='<p class="muted">Cargando…</p>';await load();render();await pendientes();vigila();};
// ---------- rejilla tipo Excel ----------
const _NF2=new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});const n2=v=>(v<0?'−':'')+_NF2.format(Math.abs(+v||0));
const CWK=CLIPK.replace('clip','colw')+'2:';// v0.18.2 · anchos nuevos: los guardados antes no aplican
const GDEF={pres:[40,72,104,290,60,104,104,136,40],exp:[150,380,64,110,116,130]};
const GFLEX={pres:3,exp:1},GMIN={pres:{8:36}};
// en celular la tabla cabe completa: No., clave, unidad y PU bajan a una segunda línea de la descripción (ancho 0). Al agregar un concepto se ven todas
const GDEFM={pres:[30,0,0,120,0,66,0,88,30],exp:[0,190,0,0,0,96]},GMQ=[36,72,96,150,60,84,92,104,36];
const mini=k=>mob()&&!(k==='pres'&&(QADD||PADD)),partir=s=>esc(s).replace(/([.\-_/])(?=.)/g,'$1<wbr>');
const GSTK={pres:4,exp:2};
let cur=null,gFoc=null;const gScroll={};
const mob=()=>innerWidth<=760;
matchMedia('(max-width:760px)').addEventListener('change',()=>{if(S.obras.length&&route().v!=='cot'&&!ocupado())keepScroll(render);});
function colW(k){if(mob())return (mini(k)?GDEFM[k]:GMQ).slice();const d=GDEF[k];try{let s=JSON.parse(localStorage.getItem(CWK+k)||'[]');if(s.length!==d.length)s=[];const mn=(GMIN[k]||{});return d.map((x,i)=>s[i]>=Math.max(24,mn[i]||0)?s[i]:x);}catch(e){return d.slice();}}
function gridCss(k,w){if(mob()&&k==='pres')return '';let n=GSTK[k],sum=0;for(let i=0;i<n;i++)sum+=w[i];while(n>1&&sum>innerWidth*0.72){n--;sum-=w[n];}
  let l=0,css='';for(let i=0;i<n;i++){const c=`tr>*:nth-child(${i+1})`;css+=`#xg-${k} tbody ${c}{position:sticky;left:${l}px;z-index:1}#xg-${k} thead ${c},#xg-${k} tfoot ${c}{left:${l}px;z-index:5}`;if(i===n-1)css+=`#xg-${k} ${c}{border-right:1px solid var(--xg-edge)}`;l+=w[i];}
  return css;}
function grid(k,cols,body,foot){const w=colW(k);
  return `<style id="xgs-${k}">${gridCss(k,w)}</style><div class="xgw" tabindex="0" data-grid="${k}" aria-label="Tabla"><table class="xg${mini(k)?' mini':''}" id="xg-${k}" style="width:max(100%,${w.reduce((a,b)=>a+b,0)}px)"><colgroup>${w.map((x,i)=>i===GFLEX[k]?'<col>':`<col style="width:${x}px">`).join('')}</colgroup><thead><tr>${cols.map((c,i)=>`<th class="${c[1]}">${c[0]}<span class="rz" data-rz="${i}" title="Arrastra para cambiar el ancho"></span></th>`).join('')}</tr></thead><tbody>${body}</tbody><tfoot>${foot}</tfoot></table></div>`;}
const parseN=t=>{t=String(t).trim().replace(/\s/g,'').replace('−','-');if(t.includes(',')){if(/^-?\d{1,3}(,\d{3})+(\.\d*)?$/.test(t))t=t.replace(/,/g,'');else if(!t.includes('.')&&/^-?\d*,\d+$/.test(t))t=t.replace(',','.');else return NaN;}return t===''?NaN:+t;};
document.addEventListener('mousedown',e=>{if(!e.target.closest('.xgw'))gFoc=null;},true);
// v0.23.1 · las columnas de números crecen hasta el importe más largo; la descripción cede el espacio. Cuenta letras, no mide: no cuesta en tablas de 2,000 renglones
function ajustaCol(tb,k,w,st){const m=w.map(()=>0),ce=mob()?12:22,L=mob()?6.9:7.6;for(const f of [...tb.tBodies[0].rows,...(tb.tFoot?tb.tFoot.rows:[])]){if(f.cells.length!==w.length)continue;for(let i=0;i<w.length;i++){const c=f.cells[i];if(w[i]&&i!==GFLEX[k]&&c.classList.contains('num')){const n=c.textContent.length;if(n>m[i]&&n<24)m[i]=n;}}}
  let ch=0;m.forEach((n,i)=>{const z=Math.ceil(n*L+ce);if(n&&z>w[i]){w[i]=z;ch=1;}});if(!ch)return;const g=GFLEX[k],W=tb.parentElement.clientWidth,o=w.reduce((a,b,i)=>i===g?a:a+b,0);if(o+w[g]>W)w[g]=Math.max(mob()?84:220,Math.floor(W-o));
  const C=tb.querySelectorAll('col');w.forEach((x,i)=>{if(i!==g)C[i].style.width=x+'px';});tb.style.width='max(100%,'+w.reduce((a,b)=>a+b,0)+'px)';st.textContent=gridCss(k,w);}
function bindGrid(el,k,o){const wrap=el.querySelector(`[data-grid="${k}"]`);if(!wrap)return;const tb=wrap.querySelector('table'),st=el.querySelector('#xgs-'+k);
  if(gScroll[k]){wrap.scrollLeft=gScroll[k][0];wrap.scrollTop=gScroll[k][1];}
  wrap.addEventListener('scroll',()=>gScroll[k]=[wrap.scrollLeft,wrap.scrollTop]);
  const w=colW(k);ajustaCol(tb,k,w,st);
  wrap.querySelectorAll('[data-rz]').forEach(h=>{h.onclick=e=>e.stopPropagation();h.onpointerdown=e=>{if(mob())return;e.preventDefault();e.stopPropagation();const i=+h.dataset.rz,x0=e.clientX,w0=i===GFLEX[k]?h.parentElement.getBoundingClientRect().width:w[i];h.setPointerCapture(e.pointerId);h.classList.add('on');
    h.onpointermove=ev=>{w[i]=Math.max(24,Math.round(w0+ev.clientX-x0));if(i!==GFLEX[k])tb.querySelectorAll('col')[i].style.width=w[i]+'px';tb.style.width='max(100%,'+w.reduce((a,b)=>a+b,0)+'px)';st.textContent=gridCss(k,w);};
    h.onpointerup=h.onpointercancel=()=>{h.onpointermove=null;h.classList.remove('on');try{localStorage.setItem(CWK+k,JSON.stringify(w));}catch(e){}};};});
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

// ---------- concepto: hoja horizontal a todo el ancho (decisión 29dic26). El precio se edita en su renglón y el impacto sale antes de aplicar ----------
let CARD=null;
const CATORD=['Materiales','MO','Auxiliares','Subcontratos','Indirectos','Por asignar'];
{const r0=render;render=function(){r0();completa();if(NCH){const r=route();if(r.v!=='proy'||r.proyId!==NCH.pid||(r.tab||'presupuesto')!=='presupuesto')cierraNuevo();}if(!CARD)return;const r=route();if(r.v!=='proy'||r.proyId!==CARD.pid||!['presupuesto','conceptos'].includes(r.tab||'presupuesto'))cerrarCard();else pintaCard();};}
const cardPos=()=>{if(!CARD)return;const nv=document.querySelector('nav.side');CARD.el.style.left=(nv?Math.max(0,nv.getBoundingClientRect().right):0)+'px';};
function cerrarCard(){if(!CARD)return;const C=CARD;CARD=null;C.el.remove();document.removeEventListener('keydown',cardEsc,true);removeEventListener('resize',cardPos);document.documentElement.classList.remove('conhoja');
  // regresa al mismo renglón, con el mismo desplazamiento y las mismas partidas abiertas
  const g=document.querySelector('[data-grid="pres"]');if(g){gFoc='pres';g.focus({preventScroll:true});g.scrollLeft=C.sc[0];g.scrollTop=C.sc[1];}scrollTo(0,C.sc[2]);}
// Volver o Esc con un precio a medias: se queda abierta y lo dice junto a los botones
function volverCard(){if(!CARD)return;const pe=Object.keys(CARD.pp).length;if(pe||CARD.dr){if(pe&&CARD.imp)CARD.imp();CARD.el.querySelectorAll('#cimsg,#cdmsg').forEach(m=>{m.hidden=false;m.scrollIntoView({block:'nearest'});});return;}cerrarCard();}
function cardEsc(e){if(e.key==='Escape'&&CARD&&!document.querySelector('dialog[open]')&&!CARD.el.querySelector('.ta-l:not([hidden])')){e.preventDefault();e.stopPropagation();volverCard();}}
function abrirCard(p,clave){if(cliCerrado(p))return;// la hoja del concepto trae costos
  if(CARD)cerrarCard();const g=document.querySelector('[data-grid="pres"]'),sc=[g?g.scrollLeft:0,g?g.scrollTop:0,scrollY];
  const el=document.createElement('section');el.className='chj';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','Concepto '+clave);
  document.body.append(el);document.documentElement.classList.add('conhoja');CARD={el,pid:p.id,clave,pp:{},dr:null,conf:false,sc};cardPos();addEventListener('resize',cardPos);document.addEventListener('keydown',cardEsc,true);pintaCard();el.querySelector('.back')?.focus({preventScroll:true});}
// calcula con los precios tecleados sin guardarlos: siempre los regresa
function conPrecios(B,pp,fn,p){const pr0=p&&p.precios;if(pr0&&Object.keys(pp).some(k=>pr0[k]))p.precios=Object.fromEntries(Object.entries(pr0).map(([k,v])=>[k,+pp[k]>0?{...v,precio:+pp[k]}:v]));const a=Object.keys(pp).map(k=>[E.ins(B,k),+pp[k]]).filter(([i,v])=>i&&v>0).map(([i,v])=>{const x=[i,i.precio];i.precio=v;return x;});try{return fn();}finally{a.forEach(([i,v])=>i.precio=v);if(pr0)p.precios=pr0;}}
const totSuelto=(B,x)=>calcP(B,{...x,arbol:structuredClone(x.arbol)}).total;
// ---------- v0.21.1 · un concepto se cambia en la base: se mueve en todos los presupuestos abiertos que lo usan. Para que cambie solo aquí se crea un tipo A ----------
// CARD.dr = cambio sin aplicar {desc,udm,lineas,log:[[qué,antes,después]]}
const conCpt=(b,k,x)=>({...b,conceptos:b.conceptos.map(c=>c.clave===k?{...c,desc:x.desc,udm:x.udm,lineas:x.lineas}:c)});
// los demás presupuestos que usan el concepto (directo o dentro de otro). no = por qué no cambia
function otrosCpt(B,p,clave,x){const cb=E.con(B,clave),B2=conCpt(B,clave,x),t=(b,y)=>E.calcular(congelado(y)?baseDe(y):efBase(b,y),{...y,arbol:structuredClone(y.arbol)}).total,out=[];
  for(const y of S.proyectos){if(y.id===p.id||y.baseId!==B.id)continue;const fr=soloLectura(y),eb=fr?baseDe(y):E.efectiva(B,y),K=new Set([clave,...E.conceptosAfectados(eb,clave)]);let usa=false;E.walk(y.arbol||[],n=>{if(n.tipo==='concepto'&&K.has(n.clave))usa=true;});if(!usa)continue;
    const o=!fr&&(y.overrides||{})[clave],a=t(B,y);if(fr){out.push({y,a,d:a,no:y.estatus.toLowerCase()});continue;}
    if(o){const mas=[['desc','la descripción'],['udm','la unidad']].filter(([k])=>o[k]===undefined&&x[k]!==cb[k]).map(z=>z[1]);out.push({y,a,d:a,no:'tiene su propio ajuste',mas});continue;}
    out.push({y,a,d:t(B2,y)});}
  const or=z=>!z.no?0:soloLectura(z.y)?2:1;return out.sort((a,z)=>or(a)-or(z));}
const ocultosDe=B=>(PV&&PV.otros||{})[B.id]||0,nomPres=(y,o)=>esc((y.obraId!==o.id?(obra(y.obraId)?.nombre||'')+' ':'')+(y.version||y.nombre));
const filasOtros=(R,o)=>R.map(({y,a,d,no,mas})=>`<tr><td>${nomPres(y,o)}${no?` <span class="muted">(${esc(no)})</span>`:''}</td><td class="num">${no?`${M(a)} No cambia${mas&&mas.length?', solo '+mas.join(' y '):''}`:a===d?`${M(a)} Mismo total`:`${M(a)} → <b>${M(d)}</b>`}</td></tr>`).join('');
const ocultosTx=B=>{const n=ocultosDe(B);return n?`<p>También puede cambiar ${n===1?'1 presupuesto de otro proyecto que no ves':n+' presupuestos de otros proyectos que no ves'}.</p>`:'';};
const historialOtros=(R,p,clave)=>R.filter(z=>!z.no).map(({y,a,d})=>({id:y.id,hist:[{item:clave,que:'Concepto cambiado desde '+presLbl(p)+(a===d?'. Mismo total':'. Total'),antes:M(a),despues:M(d)}]}));
// manda el cambio y, si el servidor lo acepta, lo repite aquí. Regresa '' o el error
async function guardaConcepto(B,x){const k='base:'+B.id,z=await enCola(async()=>{let r;try{r=await sendDoc('con:'+B.id,JSON.stringify(x));}catch(e){console.error(e);return {red:'No se pudo guardar. Revisa tu conexión y vuelve a intentar'};}
    if(r&&r.ok===false)return {error:r.error||'No se pudo guardar'};await trasCambio(r,()=>FP.ponConcepto(viva(k)||B,S.proyectos,x,QUIEN,hoy(),y=>['Admin','Presupuestador','Revisor'].includes(rolP(y))));return {};});
  if(z.error)await load();return z;}
const letras=n=>{let t='';for(;n>0;n=Math.floor((n-1)/26))t=String.fromCharCode(65+(n-1)%26)+t;return t;};
// siguiente clave libre: X-A, X-B… (el tipo de un tipo sigue la misma serie)
function tipoLibre(B,clave){const c=E.con(B,clave),k0=(c&&c.tipoDe)||clave,ps=S.proyectos.filter(p=>p.baseId===B.id);for(let n=1;;n++){const l=letras(n),k=k0+'-'+l;if(!E.con(B,k)&&!E.ins(B,k)&&!ps.some(p=>(p.subIns||[]).some(i=>i.clave===k)))return {k,l};}}
function pintaCard(){if(!CARD)return;{const a=document.activeElement;if(a&&a.id==='cak_q'&&!a.value)CARD.foco=1;}const p=proy(CARD.pid);if(!p){cerrarCard();return;}const clave=CARD.clave,el=CARD.el,st=el.scrollTop,o=obra(p.obraId)||{nombre:''};
  const B=base(p.baseId),cerrado=soloLectura(p),ro=cerrado||!puedeEditarP(p),EB0=baseDe(p),dr=!cerrado&&CARD.dr,EB=dr?conCpt(EB0,clave,dr):EB0,c=E.con(EB,clave),cb=E.con(B,clave);
  const cab=(tit,der)=>`<div class="crumb">${esc(o.nombre)} / ${ro||!c?`Presupuesto ${esc(p.version||'')} / <b>${esc(clave)}</b>`:`<b>Presupuesto ${esc(p.version||'')}</b>`}</div><div class="fhead"><b class="htit">${tit}</b><span class="grow"></span><button type="button" class="back">‹ Volver</button>${der||''}</div>`;
  if(!c){el.innerHTML=cab(esc(clave))+'<p class="muted">Este concepto no está en la base.</p>';el.querySelector('.back').onclick=cerrarCard;return;}
  const ov=!cerrado&&p.overrides&&p.overrides[clave];
  const L=E.lineas(EB,c.lineas),cd=E.cdC(EB,c),pp=E.pie(cd,p.pie);
  const puB=cb?E.pie(E.cdC(B,cb),p.pie).pu:0,dPu=E.r(pp.pu-puB);
  let cant=0;const en=new Set();E.walk(p.arbol,(n,d,par)=>{if(n.tipo==='concepto'&&n.clave===clave){cant+=+n.cantidad||0;if(par)en.add(par.nombre);}});
  const tot=calcP(B,p).total,edPre=!ro&&puedeBase();
  // el precio se escribe aquí solo si es propio del insumo; auxiliares, cuadrillas y subcontratos adjudicados salen de otro lado
  const propio=k=>!cerrado&&!!(p.precios&&p.precios[k]);
  const precio=l=>{const i=l.ins,rec=i&&i.receta&&i.receta.length,bi=i&&E.ins(B,l.clave);
    return (l.pct?`<span class="muted">× ${n2(l.costo)}</span>`:rec?verRec(l,esStaff()&&!!bi):i&&i.mo?`${n2(l.costo)}<small>De la cuadrilla</small>`:!edPre||!bi?n2(l.costo):`<input class="paco-field sm num" type="number" step="0.01" min="0" data-pk="${esc(l.clave)}" value="${esc(CARD.pp[l.clave]??i.precio)}" aria-label="Precio de ${esc(l.clave)}"><small data-antes="${esc(l.clave)}" ${l.clave in CARD.pp?'':'hidden'}>Antes ${M(i.precio)}</small>`)+(propio(l.clave)?`<small class="prop">Solo en este presupuesto. Base ${M(bi?.precio)}${edPre?` <button type="button" class="lnkb" data-pb="${esc(l.clave)}">Usar el de la base</button>`:''}</small>`:'');};
  const cats={};L.forEach(l=>{const k=l.ins?.cat||'Sin categoría';cats[k]=(cats[k]||0)+l.importe;});
  const catR=Object.entries(cats).sort((a,b)=>(CATORD.indexOf(a[0])+99)%99-(CATORD.indexOf(b[0])+99)%99).map(([k,v])=>{const pc=cd?v/cd*100:0;return `<div class="cbar"><span>${esc(k==='MO'?'Mano de obra':k)}</span><i><b style="width:${Math.max(0,Math.min(100,pc)).toFixed(1)}%"></b></i><span class="num">${n2(v)}</span><span class="num muted">${pc.toFixed(1)}%</span></div>`;}).join('');
  const pr=(l,v,cls)=>`<tr class="${cls||''}"><td>${l}</td><td class="num">${M(v)}</td></tr>`;
  // un ajuste propio de este presupuesto (de versiones anteriores o de un paquete adjudicado) se sigue editando aquí y no sale a la base
  const enBase=!ro&&puedeBase()&&!!cb,dePaq=enBase&&c.lineas.some(l=>!E.ins(B,l.clave)&&!E.con(B,l.clave)&&!cb.lineas.some(z=>z.clave===l.clave)),nuevoX=ov?{desc:ov.desc??cb?.desc,udm:ov.udm??cb?.udm,lineas:ov.lineas||cb?.lineas||[]}:dr;
  const OT=enBase&&nuevoX&&(dr||CARD.conf)?otrosCpt(B,p,clave,nuevoX):[],nCam=OT.filter(z=>!z.no).length,viejo=!c.lineas.length&&+c.precio>0,TL=enBase&&!dePaq&&!viejo?tipoLibre(B,clave):null;// viejo = PU capturado sin insumos: se respeta hasta que se arme su receta
  const pu0=dr?E.pie(E.cdC(EB0,E.con(EB0,clave)),p.pie).pu:0,tot1=dr?E.calcular(EB,{...p,arbol:structuredClone(p.arbol)}).total:0,cam=(l,a,d)=>`<tr><td>${l}</td><td class="num">${a===d?M(a)+' No cambia':`${M(a)} → <b>${M(d)}</b>`}</td></tr>`;
  const pqO=c.tipoDe&&!cerrado?(o.paquetes||[]).filter(q=>!q.ganador&&(q.conceptos||[]).includes(c.tipoDe)&&!q.conceptos.includes(clave)&&!conceptosP(p).some(n=>n.clave===c.tipoDe)):[];
  const nk=ro?-1:esNva('hoja:'+clave,c.lineas);el.innerHTML=cab(ro?esc(c.desc):`<span class="mono">${esc(clave)}</span>`,`${esCli(p)?'':`<button class="paco-button ghost" id="chis" aria-expanded="${!!CARD.his}">Historial</button>`}<button class="paco-button ghost" id="xlsC">Exportar</button>${TL&&!dr?`<button class="paco-button" id="ctipo">Crear tipo ${TL.l}</button>`:''}`)+`
${ro?'':`<div class="dfr dtit"><div class="fld w3"><label for="cdesc">Descripción</label>${titIn('cdesc',c.desc)}</div><div class="fld w1"><label for="cudm">Unidad</label>${udmIn('id="cudm"',c.udm)}</div></div>`}
<div class="chm">${ro?`<span class="mono">${esc(clave)}</span>`:''}<span>${cant?`${qn(cant)} ${esc(c.udm)}${en.size?' en '+[...en].map(esc).join(', '):''}`:'No está en Partidas'}</span><span>PU <b>${M(pp.pu)}</b> por ${esc(c.udm)}</span>${viejo&&!esCli(p)?SIN_INS:''}${cant?`<span>Importe <b>${M(E.r(cant*pp.pu))}</b></span>`:''}${c.tipoDe?`<span>Tipo de <span class="mono">${esc(c.tipoDe)}</span></span>`:''}${ov?'<span class="pill adj">Ajustado</span>':''}${cerrado?`<span class="est est-verde">${esc(p.estatus)}</span>`:ro?'<span class="pill">Solo lectura</span>':''}</div>
${ro?'':`<p class="note cnota">${ov?'Este concepto tiene su propio ajuste: tus cambios se quedan en este presupuesto.':`Tus cambios entran en los presupuestos abiertos que usan este concepto.${TL?` Para cambiar solo este, crea un tipo ${TL.l}.`:''}`} En un precio eliges dónde cambia.</p>`}
${cerrado?`<div class="note frz chav"><span>Precios congelados${p.congelado?' al '+fmtF(p.congelado.fecha):''}. Para editar esta matriz crea una nueva versión del presupuesto.</span><span class="grow"></span>${puedeEditarP(p)?'<button class="paco-button primary" id="cnv">Crear nueva versión</button>':''}</div>`:''}
${ov?`<div class="note adjn chav"><span>Esta matriz se cambió solo para este presupuesto${ov.fecha?' ('+fmtF(ov.fecha)+')':''}. PU en la base ${M(puB)}, aquí ${M(pp.pu)}${dPu?` <b class="${dPu>0?'pos':'neg'}">${difTx(dPu)}</b>`:''}.</span><span class="grow"></span>${ro?'':CARD.conf?'':`<button class="lnkb" id="crs">Deshacer ajuste</button>${dePaq?`<span class="muted">Su costo viene de un paquete${(p.subIns||[]).some(i=>c.lineas.some(l=>l.clave===i.clave)&&(PQS(p).find(q=>q.id===i.paq)||{}).ganador)?' adjudicado':''}</span>`:enBase?'<button class="paco-button" id="cgb">Guardar en la base</button>':''}`}</div>`:''}
${pqO.length?`<div class="note chav"><span>${pqO.length===1?`El paquete ${esc(pqO[0].nombre)} sigue`:`Los paquetes ${pqO.map(q=>esc(q.nombre)).join(', ')} siguen`} con ${esc(c.tipoDe)}. Agrega ahí este tipo si lo vas a cotizar.</span></div>`:''}
${ov&&CARD.conf&&!ro?`<div class="chimp"><div class="grow"><b>Guardar ${esc(clave)} en la base ${esc(B.nombre)}</b><table>${cam('PU en la base',puB,pp.pu)}${filasOtros(OT,o)}</table>${nCam?'':'<p>Ningún otro presupuesto cambia.</p>'}${ocultosTx(B)}<p class="falt" role="alert" id="cderr" hidden></p></div><button class="paco-button ghost" id="cgno">Cancelar</button><button class="paco-button primary" id="cgsi">Guardar en la base</button></div>`:''}
${CARD.his?histMat(B,cb||c,c.lineas,p):''}
<div class="chg">${ro?'':`<div class="bar addl">${taHTML('cak','Agregar insumo: clave o palabra…')}<input class="paco-field" id="caq" type="number" step="any" min="0" value="" placeholder="Cantidad" aria-label="Cantidad"><button class="paco-button" id="cab">Agregar</button>${puedeBase()&&!c.lineas.length?'<button type="button" class="lnkb" id="ccer">Capturar el precio cerrado de un proveedor</button>':''}</div>${nk<0?'':nvaTx(EB,L,nk,!!dr)}`}
${matTabla(EB,L,{ro,nva:nk,udm:c.udm,precio,idcd:'ccd',cd0:c.precio,vacio:esCli(p)?'Este concepto no trae desglose.':ro?'Sin insumos.':viejo?`PU de ${M(pp.pu)} capturado sin insumos. Se queda así hasta que agregues el primero; desde ahí el PU sale de sus insumos.`:'Sin insumos. Agrega uno para que tenga PU.'})}
${dr?`<div class="chimp cnc" role="status"><div class="grow"><b>${nCam?`Este cambio también mueve ${nCam===1?'otro presupuesto':nCam+' presupuestos más'}`:OT.some(z=>z.no)||!ocultosDe(B)?'Ningún otro presupuesto cambia':'Este cambio va a la base'}</b><table>${cam('PU de este concepto',pu0,pp.pu)}${cam(`Total de ${esc(p.version||'')}, sin IVA`,tot,tot1)}${filasOtros(OT,o)}</table>${ocultosTx(B)}${TL?`<p>El tipo ${TL.l} deja el original como está y entra solo en este presupuesto.</p>`:''}<p id="cdmsg" class="falt" role="alert" hidden>Tienes un cambio sin aplicar. Aplícalo o cancélalo antes de volver.</p><p id="cderr" class="falt" role="alert" hidden></p></div><button class="paco-button ghost" id="cdno">Cancelar</button>${TL?`<button class="paco-button" id="ctipo">Crear tipo ${TL.l}</button>`:''}<button class="paco-button primary" id="cdsi">Aplicar</button></div>`:''}
<div id="cimp"></div>
<details class="mas cdet" ${CARD.pie?'open':''}><summary>Cómo se forma el PU</summary><div class="cdg"><div><h3>Pie de precio</h3><table class="chpie">${pr('Costo directo',pp.cd)}${pr('Indirectos de oficina '+p.pie.io+'%',pp.io)}${pr('Indirectos de campo '+p.pie.ic+'%',pp.ic)}${pr('Financiamiento '+p.pie.fin+'%',pp.fin)}${pr('Utilidad '+p.pie.util+'%',pp.util)}${pr('Cargos adicionales '+p.pie.adic+'%',pp.adic)}${pr('PU',pp.pu,'tot')}</table></div>
<div><h3>Costo por categoría</h3><div class="cbars">${catR||`<p class="muted">${esCli(p)?'Este concepto no trae desglose.':'Sin insumos.'}</p>`}</div></div></div></details></div>`;
  el.scrollTop=st;const $c=s=>el.querySelector(s);bindNva(el);
  $c('.cdet').ontoggle=e=>{CARD&&(CARD.pie=e.target.open);};if($c('#chis'))$c('#chis').onclick=()=>{CARD.his=!CARD.his;pintaCard();};el.querySelectorAll('[data-aux]').forEach(x=>x.onclick=()=>{if(Object.keys(CARD.pp).length||CARD.dr)return volverCard();const r=route();go({v:'matriz',baseId:B.id,clave:x.dataset.aux,de:{r:{v:'proy',proyId:p.id,tab:r.tab||'presupuesto'},card:clave,t:clave}});});
  $c('.back').onclick=volverCard;$c('#xlsC').onclick=()=>xls(clave+' · '+p.nombre.split(' ')[0],[FX.concepto(E,EB,p,clave)]);
  const nv=$c('#cnv');if(nv)nv.onclick=()=>{cerrarCard();if(obra(p.obraId))nuevoPresupuesto(obra(p.obraId),p);};
  if(ro)return;
  // ---- precio en su renglón ----
  let base0=null;const HP=()=>Object.keys(CARD.pp);
  const impacto=()=>{const box=$c('#cimp');if(!HP().length){box.innerHTML='';L.forEach((l,k)=>{const t=$c(`[data-im="${k}"]`);if(t)t.textContent=n2(l.importe);});GRUPOS.forEach(([t])=>{const x=$c(`[data-gr="${t}"]`);if(x)x.textContent=n2(L.filter(l=>l.tipo===t).reduce((s,l)=>s+l.importe,0));});$c('#ccd').textContent=n2(cd);return;}
    const ps=S.proyectos.filter(x=>x.baseId===B.id);base0=base0||new Map(ps.map(x=>[x.id,totSuelto(B,x)]));
    const mal=HP().some(k=>!(+CARD.pp[k]>0));
    const z=mal?null:conPrecios(B,CARD.pp,()=>{const eb=dr?conCpt(baseDe(p),clave,dr):baseDe(p),l=E.lineas(eb,E.con(eb,clave).lineas),d=E.r(l.reduce((s,y)=>s+y.importe,0));return {l,cd:d,pu:E.pie(d,p.pie).pu,t:new Map(ps.map(x=>[x.id,totSuelto(B,x)]))};},p);
    if(z){z.l.forEach((l,k)=>{const t=$c(`[data-im="${k}"]`);if(t)t.textContent=n2(l.importe);});GRUPOS.forEach(([t])=>{const x=$c(`[data-gr="${t}"]`);if(x)x.textContent=n2(z.l.filter(l=>l.tipo===t).reduce((s,l)=>s+l.importe,0));});$c('#ccd').textContent=n2(z.cd);}
    const cl=new Set(conceptosP(p).map(n=>n.clave)),nm=new Set(HP().flatMap(k=>E.conceptosAfectados(EB,k)).filter(k=>cl.has(k))).size;
    const fl=(l,a,d)=>`<tr><td>${l}</td><td class="num">${a===d?'No cambia':`${M(a)} → <b>${M(d)}</b>`}</td></tr>`;
    const otros=ps.filter(x=>x.id!==p.id),dif=z?E.r(z.t.get(p.id)-base0.get(p.id)):0;
    box.innerHTML=`<div class="chimp"><div class="grow">${z?`<b>${HP().length>1?'Estos precios mueven':'Este precio mueve'} ${nm} concepto${nm===1?'':'s'} de ${esc(p.version||'este presupuesto')}</b><table>${fl('PU de este concepto',pp.pu,z.pu)}${fl(`Total de ${esc(p.version||'')}, sin IVA`,base0.get(p.id),z.t.get(p.id))}${otros.map(x=>fl(`${esc((obra(x.obraId)?.id!==o.id?(obra(x.obraId)?.nombre||'')+' ':'')+(x.version||x.nombre))} (${esc(String(x.estatus||'').toLowerCase())})`,base0.get(x.id),z.t.get(x.id))).join('')}</table>${otros.length?'<p>Los otros presupuestos solo cambian si lo mandas también a la base.</p>':''}`:'<b>Pon un precio mayor a cero para ver qué cambia</b>'}<p id="cimsg" class="falt" role="alert" hidden>Tienes un precio sin aplicar. Aplícalo o cancélalo antes de volver.</p></div><b class="chdif">${z?difTx(dif):''}</b><button class="paco-button ghost" id="cpno">Cancelar</button><button class="paco-button" id="cpsi">También en la base</button><button class="paco-button primary" id="cpaq">Solo en este presupuesto</button></div>`;
    $c('#cpno').onclick=()=>{CARD.pp={};pintaCard();};
    const malos=()=>{clearTimeout(tm);let m1=null;for(const k of HP()){const i=$c(`[data-pk="${CSS.escape(k)}"]`),m=precioMal(i);if(m){campoErr(i,m);m1=m1||i;}}if(m1)m1.focus();return !!m1;};
    $c('#cpaq').onclick=async()=>{if(malos())return;const z=CARD.pp,t0=calcP(B,p).total;CARD.pp={};p.precios={...(p.precios||{})};for(const k of Object.keys(z)){logP(p,k,'Precio (solo este presupuesto)',M(E.ins(EB,k).precio),M(+z[k]));p.precios[k]={precio:+z[k],fecha:hoy(),quien:QUIEN};}const t1=calcP(B,p).total;if(t1!==t0)logP(p,'Presupuesto','Total recalculado',M(t0),M(t1));if(await save('proy',p)){toast('Precio aplicado solo en este presupuesto');render();}};
    $c('#cpsi').onclick=async()=>{if(malos())return;
      const z=CARD.pp;CARD.pp={};if(p.precios){Object.keys(z).forEach(k=>delete p.precios[k]);if(!Object.keys(p.precios).length)delete p.precios;await save('proy',p,1);}await aplicarPrecios(B,Object.keys(z).map(k=>{const i=E.ins(B,k);return {i,p:+z[k],prov:pAct(i)?.nombre||''};}));};};
  CARD.imp=impacto;let tm;el.querySelectorAll('input[data-pk]').forEach(x=>{const i=E.ins(EB,x.dataset.pk);x.oninput=()=>{const k=x.dataset.pk,v=x.validity.badInput?'':x.value;if(v.trim()!==''&&+v===+i.precio)delete CARD.pp[k];else CARD.pp[k]=v;$c(`[data-antes="${CSS.escape(k)}"]`).hidden=!(k in CARD.pp);
      const e=x.nextElementSibling;if(e&&e.matches('.ferr'))e.remove();x.classList.remove('bad');clearTimeout(tm);tm=setTimeout(()=>CARD&&x.isConnected&&impacto(),150);};
    x.onchange=()=>{if(!(x.dataset.pk in CARD.pp))return;const mal=precioMal(x);if(mal)campoErr(x,mal);};
    x.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();clearTimeout(tm);impacto();$c('#cpsi')?.focus();}};});
  if(HP().length)impacto();
  el.querySelectorAll('[data-pb]').forEach(x=>x.onclick=async()=>{const k=x.dataset.pb,a=p.precios[k].precio;p.precios={...p.precios};delete p.precios[k];if(!Object.keys(p.precios).length)delete p.precios;logP(p,k,'Precio propio quitado, usa el de la base',M(a),M(E.ins(B,k).precio));if(await save('proy',p))render();});
  const igual=x=>cb&&x.desc===cb.desc&&x.udm===cb.udm&&JSON.stringify(x.lineas)===JSON.stringify(cb.lineas);
  const falla=async z=>{if(!CARD)return;el.inert=false;if(z.red){const m=$c('#cderr');if(m){m.textContent=z.red;m.hidden=false;m.scrollIntoView({block:'nearest'});}else toast(z.red);return;}const dr=CARD.dr,B1=base(p.baseId),c1=E.con(B1,clave),b0=previo();CARD.dr=null;CARD.conf=false;
    if(dr&&c1&&!FJ.eq(b0,{desc:c1.desc,udm:c1.udm,lineas:c1.lineas})){const J=(k)=>FJ.junta({[k]:b0.lineas},{[k]:dr.lineas},{[k]:c1.lineas},'base'),L=J('renglones'),D=FJ.junta({desc:b0.desc,udm:b0.udm},{desc:dr.desc,udm:dr.udm},{desc:c1.desc,udm:c1.udm},'base');
      if(!L.ch.length&&!D.ch.length){CARD.dr={...D.doc,lineas:L.doc.renglones,log:dr.log};render();toast('Alguien cambió este concepto. Tu cambio quedó encima: revísalo y aplica');return;}
      render();dialog(`<h2 class="paco-dialog-title">Tu cambio no se guardó</h2><p class="note">Alguien cambió antes este concepto. Ya ves la versión de hoy: revísala y repite tu cambio.</p><div class="card"><table class="chqt"><thead><tr><th>Lo que ibas a guardar</th><th>Antes</th><th>Lo tuyo</th></tr></thead><tbody>${dr.log.map(([q,a,d])=>`<tr><td>${esc(q)}</td><td>${esc(a)}</td><td><b>${esc(d)}</b></td></tr>`).join('')}</tbody></table></div>`,null,'');return;}
    render();toast(z.error);};
  const previo=()=>({desc:cb.desc,udm:cb.udm,lineas:cb.lineas}),bit=log=>log.map(([que,antes,despues])=>({que,antes:String(antes),despues:String(despues)})).reverse();
  // aplica el cambio en la base: este presupuesto y los demás abiertos lo leen de ahí
  const aplica=async()=>{const z=CARD.dr;if(!z||el.inert)return;el.inert=true;const h=bit(z.log),R=OT_(z),B2=conCpt(B,clave,z),t0=calcP(B,p).total,t1=E.calcular(efBase(B2,p),{...p,arbol:structuredClone(p.arbol)}).total,b0=E.pie(E.cdC(B,cb),p.pie).pu,b1=E.pie(E.cdC(B2,E.con(B2,clave)),p.pie).pu;
    const x={op:'edita',clave,desc:z.desc,udm:z.udm,lineas:z.lineas,previo:previo(),hist:[...(b0!==b1?[{que:'PU, cambiado desde '+presLbl(p),antes:M(b0),despues:M(b1)}]:[]),...h],
      pres:[{id:p.id,hist:[...(t0!==t1?[{item:'Presupuesto',que:'Total recalculado',antes:M(t0),despues:M(t1)}]:[]),...h.map(y=>({item:clave,...y,que:y.que+ENB}))]},...historialOtros(R,p,clave)]};
    const e=await guardaConcepto(B,x);if(e.red||e.error){if(CARD)await falla(e);return;}el.inert=false;if(CARD)CARD.dr=null;const n=R.filter(y=>!y.no).length;render();toast(n?`Aplicado aquí y en ${n} presupuesto${n===1?'':'s'} más`:'Guardado');};
  const OT_=z=>otrosCpt(B,p,clave,z);
  // tipo A: concepto nuevo con lo que se ve en la hoja; entra en los renglones de este presupuesto y el original no se toca
  const creaTipo=async()=>{if(!TL||el.inert)return;el.inert=true;const {k,l}=TL,z=CARD.dr,de=cb.tipoDe||clave,t0=calcP(B,p).total,x={op:'nuevo',clave:k,de,desc:c.desc,udm:c.udm,lineas:c.lineas,hist:[...(z?bit(z.log):[]),{que:'Creado',antes:'—',despues:`Copia de ${clave}, desde ${presLbl(p)}`}],pres:[]};
    const e=await guardaConcepto(B,x);if(e.red||e.error){if(CARD)await falla(e);return;}
    let n=0;E.walk(p.arbol,y=>{if(y.tipo==='concepto'&&y.clave===clave){y.clave=k;n++;}});if(n)logP(p,k,`Tipo ${l} en lugar de ${clave}`,clave,k);const t1=calcP(B,p).total;if(t1!==t0)logP(p,'Presupuesto','Total recalculado',M(t0),M(t1));
    el.inert=false;if(n&&!await save('proy',p)){return;}if(CARD){CARD.clave=k;CARD.dr=null;CARD.conf=false;CARD.his=false;el.setAttribute('aria-label','Concepto '+k);el.scrollTop=0;}render();toast(n?`${k} entró en ${n===1?'su renglón':n+' renglones'}. ${clave} no cambió`:`${k} creado. Agrégalo en Partidas`);};
  // fn cambia {desc,udm,lineas}. Con ajuste propio se guarda ahí; si no, es un cambio de la base y espera Aplicar solo cuando otro presupuesto lo usa
  const cambia=async(fn,que,a,d)=>{if(ov){const t0=tot;ov.lineas=ov.lineas||JSON.parse(JSON.stringify(c.lineas));fn(ov);if(igual(ov))delete p.overrides[clave];logP(p,clave,que+' (solo este proyecto)',a,d);const t1=calcP(B,p).total;if(t1!==t0)logP(p,'Presupuesto','Total recalculado',M(t0),M(t1));if(!await save('proy',p))return;render();return;}
    if(!enBase)return;const z=CARD.dr?{...CARD.dr,lineas:structuredClone(CARD.dr.lineas),log:[...CARD.dr.log]}:{desc:cb.desc,udm:cb.udm,lineas:structuredClone(cb.lineas),log:[]};fn(z);const y=/^Línea/.test(que)?-1:z.log.findIndex(w=>w[0]===que);if(y>=0){z.log[y]=[que,z.log[y][1],d];if(String(z.log[y][1])===String(d))z.log.splice(y,1);}else z.log.push([que,a,d]);
    CARD.dr=igual(z)?null:z;const arma=!cb.lineas.length&&+cb.precio>0&&z.lineas.length>0;/* un PU viejo pasa a salir de sus insumos: antes se ve el cambio */if(CARD.dr&&!arma&&!ocultosDe(B)&&!OT_(z).some(w=>w.no!==w.y.estatus.toLowerCase()))await aplica();else pintaCard();};
  el.querySelectorAll('#ctipo').forEach(x=>x.onclick=creaTipo);if($c('#cdno'))$c('#cdno').onclick=()=>{CARD.dr=null;pintaCard();};if($c('#cdsi'))$c('#cdsi').onclick=aplica;
  enterGuarda($c('#cdesc'));el.querySelector('#cdesc').onchange=e=>{const v=e.target.value.trim();if(!v||v===c.desc){e.target.value=c.desc;return;}cambia(z=>{z.desc=v;},'Descripción',c.desc,v);};
  el.querySelector('#cudm').onchange=async e=>{const i=e.target,mu=udmMal(i);if(mu){i.value=c.udm;return void campoErr(i,mu);}const a=c.udm,v=udmVal(i.value);if(v===a)return;await udmGuarda(v);cambia(z=>{z.udm=v;},'Unidad',a,v);};
  el.querySelectorAll('input[data-k]').forEach(x=>x.onchange=()=>{const k=+x.dataset.k,e=L[k],v=cantIn(x,e);const l=c.lineas[k];if(x.value.trim()===''||!(v>=0)){x.value=e.pct?E.pct(l.cantidad):l.cantidad;return;}if(v===l.cantidad)return;const a=l.cantidad;cambia(z=>{z.lineas[k].cantidad=v;},(e.pct?'Porcentaje de ':'Cantidad de ')+l.clave,cantTx(e,a),cantTx(e,v));});
  el.querySelectorAll('[data-sobre]').forEach(x=>x.onchange=()=>{const k=+x.dataset.sobre,e=L[k];cambia(z=>ponSobre(z.lineas[k],e.ins,x.value),'Base de '+e.clave,E.SOBRE[e.base],E.SOBRE[x.value]);});
  el.querySelectorAll('[data-rm]').forEach(x=>x.onclick=()=>{const k=+x.dataset.rm,l=c.lineas[k];cambia(z=>{z.lineas.splice(k,1);},'Línea quitada',l.clave+' × '+l.cantidad,'—');});
  if(CARD.foco){const q=$c('#cak_q');q.focus({preventScroll:true});if(document.activeElement===q)CARD.foco=0;}$c('#cak_q').addEventListener('focus',subeLista);// antes de taBind: así vuelve al buscador sin abrir la lista encima del renglón nuevo
  taBind(el,'cak',()=>B.insumos.filter(i=>i.clave!==clave),()=>{const q=el.querySelector('#caq');ponTasa(B,el.querySelector('#cak').value,q);q.focus();q.select();},puedeBase()?t=>editInsumo(B,null,true,{desc:t},k=>{pintaCard();const i=E.ins(B,k),h=el.querySelector('#cak');h.value=k;el.querySelector('#cak_q').value=k+' · '+i.desc;const q=el.querySelector('#caq');ponTasa(B,k,q);q.focus();}):null);{const q=el.querySelector('#caq');if(q)q.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();el.querySelector('#cab').click();}};}
  {const x=$c('#ccer');if(x)x.onclick=()=>editInsumo(B,null,'SUB',{desc:c.desc,udm:c.udm},async k=>{const nl=lineaDe(B,k,1);ponNva('hoja:'+clave,k);if(CARD)CARD.foco=1;await cambia(z=>{z.lineas.push(nl);},'Línea agregada','—',k+' × '+lineaTx(B,nl));});}
  el.querySelector('#cab').onclick=()=>{const k=el.querySelector('#cak').value,q=+el.querySelector('#caq').value;el.querySelectorAll('.addl .ferr').forEach(e=>e.remove());if(!k){campoErr(el.querySelector('#cak_q').closest('.ta'),'Elige un insumo de la lista');return;}if(!(q>0)){campoErr(el.querySelector('#caq'),'Pon la cantidad');return;}const nl=lineaDe(B,k,q);ponNva('hoja:'+clave,k);CARD.foco=1;cambia(z=>{z.lineas.push(nl);},'Línea agregada','—',k+' × '+lineaTx(B,nl));};
  const rs=el.querySelector('#crs');if(rs)rs.onclick=async()=>{delete p.overrides[clave];logP(p,clave,'Matriz restablecida a la base','ajustada',M(puB));if(!await save('proy',p))return;render();toast('Matriz restablecida a la base');};
  const gb=el.querySelector('#cgb');if(gb)gb.onclick=()=>{CARD.conf=true;pintaCard();};
  const gn=el.querySelector('#cgno');if(gn)gn.onclick=()=>{CARD.conf=false;pintaCard();};
  const gs=el.querySelector('#cgsi');if(gs)gs.onclick=async()=>{if(el.inert)return;el.inert=true;const z=nuevoX,R=OT_(z),h=[];if(cb.desc!==z.desc)h.push({que:'Descripción',antes:cb.desc,despues:z.desc});if(cb.udm!==z.udm)h.push({que:'Unidad',antes:cb.udm,despues:z.udm});h.unshift({que:'Matriz actualizada desde '+presLbl(p),antes:M(puB),despues:M(pp.pu)});
    const e=await guardaConcepto(B,{op:'edita',clave,desc:z.desc,udm:z.udm,lineas:z.lineas,previo:previo(),hist:h,pres:historialOtros(R,p,clave)});if(e.red||e.error){if(CARD)await falla(e);return;}
    el.inert=false;CARD&&(CARD.conf=false);delete p.overrides[clave];logP(p,clave,'Matriz guardada en la base',M(puB),M(pp.pu));if(!await save('proy',p))return;render();toast('Guardado en la base');};}

// ---------- Importar de Opus ----------
// v0.23 · una hoja con tres pasos: Subir, Leer, Revisar. El error se queda en la zona de carga y se puede cancelar en cualquier momento
function hojaOpus(){const PS=['Subir','Leer','Revisar'];let vivo=null;
  const d=dialog(`<h2 class="paco-dialog-title">Importar de Opus</h2><ol class="pasos">${PS.map((x,k)=>`<li data-ps="${k}">${x}</li>`).join('')}</ol><div class="card opz" id="opz"><b id="opst">Elige tu respaldo de Opus</b><p class="muted" id="opsb">Archivo .bak, o un .zip que lo contenga. También puedes arrastrarlo aquí.</p><progress id="oppr" max="100" value="0" hidden></progress><div class="opbt"><button type="button" class="paco-button primary" id="opel">Elegir archivo</button><button type="button" class="paco-button" id="opca" hidden>Cancelar</button></div><input type="file" id="opfi" accept=".bak,.zip" hidden></div>`,null,'');d.classList.add('opusd');
  const $o=s=>d.querySelector(s),paso=n=>d.querySelectorAll('[data-ps]').forEach(x=>{const k=+x.dataset.ps;x.className=k===n?'on':k<n?'ok':'';if(k===n)x.setAttribute('aria-current','step');else x.removeAttribute('aria-current');});
  const quieto=(err)=>{vivo=null;paso(0);$o('#oppr').hidden=true;$o('#opca').hidden=true;$o('#opel').hidden=false;$o('#opel').textContent=err?'Elegir otro archivo':'Elegir archivo';$o('#opst').textContent=err||'Elige tu respaldo de Opus';$o('#opsb').textContent=(err?'Se acepta un':'A')+(err?' .bak de Opus':'rchivo .bak')+', o un .zip que lo contenga.'+(err?' No se guardó nada.':' También puedes arrastrarlo aquí.');$o('#opz').classList.toggle('mal',!!err);if(err)$o('#opst').setAttribute('role','alert');else $o('#opst').removeAttribute('role');};
  const di=(t,s,p)=>{$o('#opst').textContent=t;$o('#opsb').textContent=s;const b=$o('#oppr');b.hidden=false;if(p==null)b.removeAttribute('value');else b.value=p;};
  const sube=async file=>{if(vivo)return;if(!/\.(bak|zip)$/i.test(file.name))return quieto(file.name+' no es un respaldo de Opus');
    const yo_=vivo={},sigue=()=>vivo===yo_&&d.open;$o('#opz').classList.remove('mal');$o('#opst').removeAttribute('role');$o('#opel').hidden=true;$o('#opca').hidden=false;paso(0);
    try{let blob=file,gz=false;di('Subiendo '+file.name,'Preparando el archivo');
      if(window.CompressionStream){blob=await new Response(file.stream().pipeThrough(new CompressionStream('gzip'))).blob();gz=true;}
      const buf=new Uint8Array(await blob.arrayBuffer()),C=72000,n=Math.ceil(buf.length/C),up=E.uid()+E.uid();
      for(let i=0;i<n;i++){if(!sigue())return;let s='';const c=buf.subarray(i*C,(i+1)*C);for(let j=0;j<c.length;j+=8192)s+=String.fromCharCode.apply(null,c.subarray(j,j+8192));
        const r=await trick.sendEvent('opus_chunk',{upload:up,seq:i,data:btoa(s)});if(!sigue())return;if(r&&r.ok===false)throw new Error(r.error);const q=Math.round((i+1)/n*100);di('Subiendo '+file.name,q+'%',q);}
      paso(1);di('Leyendo '+file.name,'Insumos, matrices y partidas. Un respaldo grande tarda más.');
      const r=await trick.sendEvent('opus_parse',{upload:up,n,gz,nombre:file.name});if(!sigue())return;
      if(!r||!r.ok)return quieto(r&&r.error||'No se pudo leer '+file.name);
      paso(2);r.archivo=file.name;vivo=null;d.close('cancel');vistaPreviaOpus(r);
    }catch(e){console.error(e);if(sigue())quieto('No se pudo importar: '+(e.message||e));}};
  $o('#opel').onclick=()=>$o('#opfi').click();$o('#opfi').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)sube(f);};$o('#opca').onclick=()=>quieto();
  const z=$o('#opz');z.ondragover=e=>{e.preventDefault();z.classList.add('enc');};z.ondragleave=()=>z.classList.remove('enc');z.ondrop=e=>{e.preventDefault();z.classList.remove('enc');const f=e.dataTransfer.files[0];if(f)sube(f);};
  d.addEventListener('close',()=>{vivo=null;});paso(0);d.sube=sube;return d;}
function vistaPreviaOpus(r){const {base:b,obra:o,proy:p,resumen:x}=r;
  let k=o.clave,i=2;while(S.obras.some(z=>z.clave===k))k=o.clave+'-'+(i++);o.clave=k;p.nombre=k+' · '+o.nombre;
  const t=E.calcular(b,p),dif=E.r(t.total-x.opusTotal);
  const malos=b.conceptos.filter(c=>c.opus&&Math.abs(E.cdMatriz(b,c.lineas)-c.opus.cd)>0.005);
  const fila=(a,v)=>`<dt>${a}</dt><dd>${v}</dd>`;
  const I=armarReporteImp(b,p,x,r.archivo||''),ceros=b.insumos.filter(i=>!(+i.precio>0)&&i.udm!=='(%)tr'&&!(i.receta&&i.receta.length)&&!i.mo),por=motivosImp(I);
  dialog(`<h2 class="paco-dialog-title">Revisar antes de importar</h2><ol class="pasos"><li class="ok">Subir</li><li class="ok">Leer</li><li class="on" aria-current="step">Revisar</li></ol>
<p class="note">Se crea un proyecto y una base <b>nuevos</b>; no se toca nada de lo existente.</p>
<dl class="kv">${fila('Proyecto',`<b>${esc(k)}</b> · ${esc(o.nombre)}`)}${fila('Datos',esc(b.nombre))}
${fila('Insumos',x.insumos+` <span class="muted">(${x.auxiliares} auxiliares con receta)</span>`)}${fila('Conceptos (matrices)',x.conceptos)}
${fila('Partidas',x.partidas)}${fila('Renglones de concepto',x.renglones)}
${fila('Pie de precio',`Ind. oficina ${p.pie.io}%<br>Ind. campo ${p.pie.ic}%<br>Financ. ${p.pie.fin}% · Utilidad ${p.pie.util}%<br>IVA ${p.pie.iva}%`)}
${fila('<b>Total sin IVA (FIMA)</b>','<b>'+M(t.total)+'</b>')}${fila('Total sin IVA en Opus',M(x.opusTotal))}
${fila('Diferencia',dif===0?'<span class="pill">Cuadra</span> '+M(0):'<b>'+M(dif)+'</b>')}
${por.length?fila('Por qué',por.map(z=>esc(z)).join('<br>')):''}${ceros.length?fila('<b class="falt">Precio en cero</b>',`<b class="falt">${ceros.length} insumo${ceros.length===1?'':'s'}</b><br>${ceros.slice(0,5).map(i=>esc(i.clave)+' '+esc(i.desc)).join('<br>')}${ceros.length>5?'<br>y '+(ceros.length-5)+' más':''}`):''}
${fila('Matrices que no cuadran con Opus',malos.length?malos.map(c=>esc(c.clave)).join(', '):'ninguna')}</dl>
${x.avisos.length?`<p class="note">Avisos: ${x.avisos.map(esc).join(' · ')}</p>`:''}<p class="note">Al importar se abre el reporte de importación completo (por partida, renglones que no cuadran y avisos). Queda en el proyecto, pestaña "Reporte de importación".</p>`,async()=>{
    p.importacion=I;
    b.orden=S.bases.length;S.bases.push(b);S.obras.push(o);S.proyectos.push(p);
    if(!await saveAll([['base',b],['obra',o],['proy',p]]))return;toast('Proyecto importado de Opus');go({v:'proy',proyId:p.id,tab:'importacion'});},'Importar').classList.add('opusd');}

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
// motivo de la diferencia en una línea por causa: "Redondeo en 1 renglón"
const MOTC=m=>/^PU distinto: la matriz/.test(m)?'Matriz distinta':/^PU distinto/.test(m)?'PU distinto con la misma matriz':'Redondeo';
function motivosImp(I){const m=new Map();I.filas.forEach(f=>{const k=MOTC(f.mot),x=m.get(k)||m.set(k,{n:0,d:0}).get(k);x.n++;x.d+=f.impF-f.impO;});return [...m].map(([k,x])=>`${k} en ${x.n} ${x.n===1?'renglón':'renglones'}: ${x.d>0?'+':''}${M(E.r(x.d))}`);}
function impDatos(p,b,c){const I=p.importacion,rows=[];
  const walk=(ns,pre,d)=>{let i=0;for(const n of ns){if(n.tipo!=='grupo')continue;i++;const no=pre?pre+'.'+String(i).padStart(2,'0'):String(i).padStart(2,'0');
    const o=I.part[n.id];// la diferencia de un renglón se ve en su partida aunque el total que trae Opus ya venga corregido
    const ids=new Set();E.walk([n],y=>ids.add(y.id));const fs=I.filas.filter(f=>ids.has(f.id)),rd=E.r(fs.reduce((s,f)=>s+f.impF-f.impO,0)),dt=o?E.r(n._imp-o[0]):null;
    rows.push({id:n.id,no,d,nombre:n.nombre,opus:o?o[0]:null,fima:n._imp,nr:fs.length,dif:dt===null?null:Math.abs(dt)>=0.005?dt:rd,deR:dt!==null&&Math.abs(dt)<0.005&&!!rd});walk(n.hijos||[],no,d+1);}};
  walk(p.arbol,'',0);return rows;}
function tImport(t,p,b,c){const I=p.importacion;if(!I){t.innerHTML='<p class="note">Este presupuesto no se importó de Opus.</p>';return;}
  const dif=E.r(c.total-I.opus.total),difI=E.r(I.fima.total-I.opus.total),parts=impDatos(p,b,c),pmal=parts.filter(x=>x.nr||x.dif),sinHija=pmal.filter(x=>!pmal.some(y=>y!==x&&y.no.startsWith(x.no+'.'))),AVN=AVT.filter(([k])=>(I.av[k]||{}).n),por=motivosImp(I);
  const nAv=AVT.reduce((s,[k])=>s+((I.av[k]||{}).n||0),0);
  const ok=v=>Math.abs(v)<0.005?'<span class="pill">Cuadra</span>':'<b class="neg">'+(v>0?'+':'')+M(v)+'</b>';
  t.innerHTML=`<div class="imprep">
<div class="bar"><b>Reporte de importación</b><span class="muted">${esc(I.archivo||I.nombre||'')} · importado el ${fmtF(I.fecha)} por ${esc(I.quien||'')}</span><span class="grow"></span><button class="paco-button ghost sm" id="irxls">Exportar a Excel</button><button class="paco-button ghost sm" id="irprt">Imprimir / PDF</button></div>
<div class="card pqenp ires ${Math.abs(difI)<0.005&&!I.nf?'':'falta'}"><div><b>${Math.abs(difI)<0.005&&!I.nf?'Cuadra con Opus':Math.abs(difI)<0.005?'El total cuadra; '+I.nf+(I.nf===1?' renglón no':' renglones no'):'No cuadra: '+(difI>0?'+':'')+M(difI)}</b><div class="muted">${por.length?por.map(esc).join('. ')+'.':'Todos los renglones coinciden al centavo.'}</div></div></div>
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
${AVN.length?`<section class="irs"><h3>Avisos (${nAv})</h3>${AVN.map(([k,l,d])=>{const a=I.av[k]||{n:0,items:[]};return `<div class="irav"><div><b>${l}</b>: ${a.n}${d?` <span class="muted">· ${d}</span>`:''}</div>${a.n?`<ul>${a.items.map(it=>`<li>${esc(it.clave||it.en||'')}${it.texto?esc(it.texto):''}${it.desc?' · '+esc(it.desc):''}${it.tipo?' <span class="muted">('+esc(it.tipo)+')</span>':''}${it.n?' · '+it.n+' veces':''}${it.id?' · recurso '+esc(it.id):''}${it.importe?' · '+M(it.importe):''}</li>`).join('')}${a.n>a.items.length?`<li class="muted">… y ${a.n-a.items.length} más</li>`:''}</ul>`:''}</div>`;}).join('')}</section>`:''}
<section class="irs"><h3>Por partida</h3><p class="note">${parts.length} partidas · ${pmal.length?`${parts.length-pmal.length} cuadran, ${pmal.length} con diferencia`:'todas cuadran'}.</p>
<table class="irt irp"><thead><tr><th>Partida</th><th class="num hd">Opus</th><th class="num hd">FIMA hoy</th><th class="num">Diferencia</th></tr></thead><tbody>
${parts.map(x=>`<tr class="d${Math.min(x.d,3)}${x.nr||x.dif?' mal':''}"><td style="padding-left:${8+x.d*14}px"><span class="muted">${x.no}</span> ${esc(x.nombre)}<small class="sec hm">${x.opus===null?'':'Opus '+M(x.opus)+' · '}FIMA ${M(x.fima)}</small>${x.nr?`<small class="sec">${x.nr} ${x.nr===1?'renglón no cuadra':'renglones no cuadran'}${x.deR?'. El total de Opus ya trae la corrección':''}</small>`:''}</td><td class="num hd">${x.opus===null?'—':M(x.opus)}</td><td class="num hd">${M(x.fima)}</td><td class="num">${x.dif===null?'—':x.dif?'<b>'+(x.dif>0?'+':'')+M(x.dif)+'</b>':'0.00'}</td></tr>`).join('')}</tbody></table></section>
<section class="irs"><h3>Renglones que no cuadran (${I.nf})</h3>${I.nf?`<table class="irt"><thead><tr><th>Renglón</th><th class="num hd">Opus</th><th class="num hd">FIMA</th><th class="num">Diferencia</th></tr></thead><tbody>
${I.filas.map(f=>`<tr><td>${esc(f.clave)}<small class="sec">${esc(f.mot)}</small><small class="sec hm">Opus ${M(f.impO)} · FIMA ${M(f.impF)}</small></td><td class="num hd">${M(f.impO)}<small class="sec">${f.cantO} × ${M(f.puO)}</small></td><td class="num hd">${M(f.impF)}<small class="sec">${n2(f.cant)} × ${M(f.puF)}</small></td><td class="num">${M(E.r(f.impF-f.impO))}</td></tr>`).join('')}</tbody></table>${I.nf>I.filas.length?`<p class="note">Se muestran ${I.filas.length} de ${I.nf}.</p>`:''}`:'<p>Todos los renglones cuadran con Opus.</p>'}</section>
${I.nMats?`<section class="irs"><h3>Matrices que no cuadran (${I.nMats})</h3><table class="irt"><thead><tr><th>Clave</th><th class="num">CD FIMA</th><th class="num">CD Opus</th><th class="num">Dif.</th></tr></thead><tbody>${I.mats.map(m=>`<tr><td>${esc(m.clave)}</td><td class="num">${M(m.cdF)}</td><td class="num">${M(m.cdO)}</td><td class="num">${M(E.r(m.cdF-m.cdO))}</td></tr>`).join('')}</tbody></table></section>`:''}
</div>`;
  // una hoja: si cuadra, cuánto, por qué y qué falta revisar
  $('#irprt').onclick=()=>hojaImp('Reporte de importación',p,b,`<h2>${Math.abs(difI)<0.005&&!I.nf?'Cuadra con Opus':Math.abs(difI)<0.005?'El total cuadra con Opus':'No cuadra con Opus'}</h2><p class="muted">${esc(I.archivo||'')} · importado el ${fmtF(I.fecha)} por ${esc(I.quien||'')}</p>
<table><tr><th>Sin IVA</th><th class="n">Opus</th><th class="n">FIMA</th><th class="n">Diferencia</th></tr><tr><td>Total al importar</td><td class="n">${M(I.opus.total)}</td><td class="n">${M(I.fima.total)}</td><td class="n">${M(difI)}</td></tr><tr><td>Total de hoy</td><td class="n">${M(I.opus.total)}</td><td class="n">${M(c.total)}</td><td class="n">${M(dif)}</td></tr></table>
<h3>Motivo</h3><p>${por.map(esc).join('<br>')||'Sin diferencias.'}</p>${sinHija.length?`<table><tr><th>Partida</th><th class="n">Renglones</th><th class="n">Diferencia</th></tr>${sinHija.slice(0,15).map(x=>`<tr><td>${x.no} ${esc(x.nombre)}</td><td class="n">${x.nr||''}</td><td class="n">${x.dif===null?'':M(x.dif)}</td></tr>`).join('')}</table>${sinHija.length>15?`<p class="muted">y ${sinHija.length-15} partidas más en la app.</p>`:''}`:''}
<h3>Pendientes</h3>${AVN.length||I.nMats?`<table>${AVN.map(([k,l])=>`<tr><td>${l}</td><td class="n">${I.av[k].n}</td><td>${I.av[k].items.slice(0,3).map(it=>esc(it.clave||it.en||it.texto||'')).filter(Boolean).join(', ')}</td></tr>`).join('')}${I.nMats?`<tr><td>Matrices que no cuadran</td><td class="n">${I.nMats}</td><td>${I.mats.slice(0,3).map(m=>esc(m.clave)).join(', ')}</td></tr>`:''}</table>`:'<p>Nada por revisar.</p>'}`,{una:1});
  $('#irxls').onclick=()=>{const H=a=>({cells:a.map(v=>({v,s:4}))}),rows=[{cells:[{v:'Reporte de importación de Opus',s:1}]},{cells:['Proyecto',{v:p.nombre,s:1}]},{cells:['Archivo',I.archivo||'']},{cells:['Importado',I.fecha+' · '+(I.quien||'')]},{cells:[]},
      H(['','Opus','FIMA','Diferencia']),{cells:['Total sin IVA al importar',{v:I.opus.total,s:2},{v:I.fima.total,s:2},{v:difI,s:2}]},{cells:['Total sin IVA hoy',{v:I.opus.total,s:2},{v:c.total,s:2},{v:dif,s:2}]},{cells:['Costo directo',{v:I.opus.cd,s:2},{v:c.cd,s:2},{v:E.r(c.cd-I.opus.cd),s:2}]},{cells:[]},
      H(['Importado','Cantidad']),...[['Conceptos (matrices)',I.cont.conceptos],['Insumos',I.cont.insumos],['Auxiliares con receta',I.cont.auxiliares],['Partidas',I.cont.partidas],['Renglones de concepto',I.cont.renglones],['Renglones que cuadran',I.nOk],['Renglones que no cuadran',I.nf],['Matrices que no cuadran',I.nMats],['Renglones con cantidad de más de 2 decimales (regla de redondeo)',I.red]].map(([a,v])=>({cells:[a,v]})),{cells:[]},
      H(['Aviso','Total']),...(AVN.length?AVN.map(([k,l])=>({cells:[l,I.av[k].n]})):[{cells:['Sin avisos',0]}])];
    const sp={name:'Por partida',cols:[10,60,16,16,14],rows:[H(['No.','Partida','Opus','FIMA hoy','Diferencia']),...parts.map(x=>({lvl:x.d,cells:[x.no,x.nombre,x.opus===null?'':{v:x.opus,s:2},{v:x.fima,s:2},x.dif===null?'':{v:x.dif,s:2}]}))]};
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
// ---------- v0.17.3 · + Concepto en línea: buscar en la base o capturar uno nuevo en el mismo renglón ----------
let QADD=null; // {pid,gid,dr}: dr = lo tecleado {m:'buscar'|'ex'|'nuevo',q,k,u,c,kv,lin}
// agrega el concepto al final de la partida y guarda; bases = el concepto es nuevo y también se guardan las bases. Si no se guarda, el renglón no se queda
async function ponEnPartida(p,gid,clave,cant,bases){const g=findNode(p.arbol,gid)?.n;if(!g){toast('Esa partida ya no existe');return false;}const n={id:E.uid(),tipo:'concepto',clave,cantidad:cant};g.hijos.push(n);abreN(p,g);logP(p,clave,'Concepto agregado','—',String(cant));
  sel=n.id;msel=new Set([n.id]);saveFondo([...(bases?S.bases.map(y=>['base',y]):[]),['proy',p]]);return true;}
// hoja completa de Nuevo concepto encima de Partidas: al volver la tabla y lo tecleado siguen donde estaban
let NCH=null;const nchPos=()=>{if(NCH){const nv=document.querySelector('nav.side');NCH.el.style.left=(nv?Math.max(0,nv.getBoundingClientRect().right):0)+'px';}};
const nchEsc=e=>{if(e.key==='Escape'&&NCH&&!document.querySelector('dialog[open]')&&!e.target.closest?.('#apunew,.ta,#apucpw')){e.preventDefault();e.stopPropagation();$('#fcvol')?.click();}};
function cierraNuevo(){if(!NCH)return;NCH.el.remove();NCH=null;removeEventListener('resize',nchPos);document.removeEventListener('keydown',nchEsc,true);document.documentElement.classList.remove('conhoja');}
function abrirNuevo(p,g,CD,mat){const gr=document.querySelector('[data-grid="pres"]'),sc=[gr?gr.scrollLeft:0,gr?gr.scrollTop:0,scrollY],el=document.createElement('section');el.className='chj';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','Nuevo concepto');document.body.append(el);document.documentElement.classList.add('conhoja');
  NCH={el,pid:p.id};nchPos();addEventListener('resize',nchPos);document.addEventListener('keydown',nchEsc,true);const fin=()=>{cierraNuevo();render();const z=document.querySelector('[data-grid="pres"]');if(z){z.scrollLeft=sc[0];z.scrollTop=sc[1];}scrollTo(0,sc[2]);};
  nuevoConcepto({v:'nuevoConcepto',baseId:p.baseId},el,{p,g,CD,mat,dr:QADD.dr||{},volver:dr=>{if(QADD)QADD.dr=dr;fin();},listo:()=>{QADD={pid:p.id,gid:g.id};fin();}});}
// v0.21 · nombre de partida en la misma tabla: PADD = renglón nuevo (par: partida que la contiene), REN = partida que se renombra
let PADD=null,REN=null;
function nomRow(el,p){const nuevo=PADD&&PADD.pid===p.id&&PADD,ren=!nuevo&&REN&&REN.pid===p.id&&REN;if(!nuevo&&!ren)return;if(soloLectura(p)||!puedeEditarP(p)){PADD=REN=null;return;}
  const tb=el.querySelector('[data-grid=pres] table');if(!tb)return;const par=nuevo&&nuevo.par?findNode(p.arbol,nuevo.par)?.n:null,g=ren?findNode(p.arbol,ren.id)?.n:null;if(ren&&!g||nuevo&&nuevo.par&&!par){PADD=REN=null;return;}
  const html=`<div class="pnom"><input class="paco-field pn-k" maxlength="12" placeholder="Clave" aria-label="Clave de la partida, opcional" value="${esc(g?.pc||'')}"><span class="pn-w"><input class="paco-field pn-n" placeholder="${par?'Nombre de la subpartida':'Nombre de la partida'}" aria-label="${par?'Nombre de la subpartida':'Nombre de la partida'}" value="${esc(g?.nombre||'')}" autocomplete="off"></span><button type="button" class="paco-button primary pn-ok">${ren?'Guardar':'Agregar'}</button><button type="button" class="paco-button ghost pn-no">Cancelar</button></div>`;
  let w;if(ren){const tr=tb.querySelector(`tr[data-id="${g.id}"]`);if(!tr){REN=null;return;}tr.classList.add('pren');tr.draggable=false;while(tr.cells.length>4)tr.deleteCell(4);w=tr.cells[3];w.colSpan=6;w.innerHTML=html;}
  else{const tr=document.createElement('tr');tr.className='padd';let d=0;if(par)E.walk(p.arbol,(x,k)=>{if(x.id===par.id)d=k+1;});tr.innerHTML=`<td></td><td class="mono qplus">+</td><td colspan="7" style="padding-left:${8+d*18}px">${html}</td>`;w=tr.cells[2];
    const R=[...tb.tBodies[0].rows];let at=null;if(par){const ids=new Set([par.id]);E.walk(par.hijos,x=>ids.add(x.id));R.forEach(r=>{if(ids.has(r.dataset.id))at=r;});}if(at)at.after(tr);else{if(!p.arbol.length)tb.tBodies[0].innerHTML='';tb.tBodies[0].append(tr);}}
  const k=w.querySelector('.pn-k'),n=w.querySelector('.pn-n'),fuera=()=>{PADD=REN=null;render();};
  w.onclick=w.ondblclick=e=>e.stopPropagation();w.querySelector('.pn-no').onclick=fuera;
  const ok=async()=>{const nm=n.value.trim(),pc=k.value.trim();if(!nm){campoErr(n,'Ponle nombre');w.parentElement.scrollIntoView({block:'center'});return;}
    if(ren){const a=(g.pc?g.pc+' ':'')+g.nombre,z=(pc?pc+' ':'')+nm;REN=null;if(a===z){render();return;}g.nombre=nm;g.pc=pc;logP(p,a,'Renombrada',a,z);}
    else{const x={id:E.uid(),tipo:'grupo',nombre:nm,pc,hijos:[],abierto:true};(par?par.hijos:p.arbol).push(x);PADD=null;sel=x.id;msel.clear();logP(p,(pc?pc+' ':'')+nm,par?'Subpartida nueva':'Partida nueva','—',nm);}
    render();if(await save('proy',p))toast(ren?'Guardado':nm+' agregada');};
  w.querySelector('.pn-ok').onclick=ok;w.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter'&&e.target.tagName==='INPUT'){e.preventDefault();ok();}else if(e.key==='Escape'){e.preventDefault();fuera();}};
  setTimeout(()=>{if(!n.isConnected)return;w.parentElement.scrollIntoView({block:'center'});n.focus({preventScroll:true});if(ren)n.select();},20);}
// v0.21 · arrastrar filas a otra partida o a otro lugar; en teléfono y teclado sigue el menú ⋯
let DRG=null;
function arrastra(el,p){if(mob())return;const R=[...el.querySelectorAll('tr[data-sel]')],limpia=()=>R.forEach(x=>x.classList.remove('dr-in','dr-a','dr-z'));
  const zona=(x,e)=>{const f=findNode(p.arbol,x.dataset.sel);if(!f||!DRG||DRG.dentro.has(f.n.id))return null;const b=x.getBoundingClientRect(),y=(e.clientY-b.top)/b.height;if(f.n.tipo==='grupo')return DRG.gr&&y<.25?{f,pos:'a'}:{f,pos:'in'};return DRG.gr||!f.par?null:{f,pos:y<.5?'a':'z'};};
  R.forEach(x=>{if(x.classList.contains('pren'))return;x.draggable=true;
    x.ondragstart=e=>{if(el.querySelector('.xged')||e.target.closest?.('input')){e.preventDefault();return;}const id=x.dataset.sel;if(!msel.has(id)){msel=new Set([id]);sel=id;}const ns=topSel(p),dentro=new Set();E.walk(ns,n=>dentro.add(n.id));DRG={ids:ns.map(n=>n.id),dentro,gr:ns.every(n=>n.tipo==='grupo')};e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',ns.map(n=>n.nombre||n.clave).join(', '));};
    x.ondragover=e=>{const z=zona(x,e);if(!z)return;e.preventDefault();limpia();x.classList.add('dr-'+z.pos);};x.ondragleave=()=>x.classList.remove('dr-in','dr-a','dr-z');
    x.ondragend=()=>{DRG=null;limpia();};
    x.ondrop=async e=>{const z=zona(x,e);if(!z)return;e.preventDefault();const ids=DRG.ids;DRG=null;limpia();const ns=ids.map(i=>findNode(p.arbol,i)?.n).filter(Boolean);if(z.pos==='in')await mueveA(p,ns,z.f.n);else await mueveA(p,ns,z.f.par,z.f.n,z.pos==='z');};});}
// mueve filas a una partida (dst null = primer nivel), al final o junto a otro renglón; ofrece Deshacer
async function mueveA(p,ns,dst,junto,tras){const alto=n=>n.tipo==='grupo'?1+Math.max(0,...(n.hijos||[]).map(alto)):0;let nd=0;if(dst)E.walk(p.arbol,(x,k)=>{if(x.id===dst.id)nd=k+1;});if(ns.some(n=>nd+alto(n)>8)){toast('Máximo 8 niveles de partidas');return;}
  const nomP=x=>x?(x.pc?x.pc+' ':'')+x.nombre:'el primer nivel',orig=ns.map(n=>{const f=findNode(p.arbol,n.id);return {id:n.id,par:f.par?f.par.id:null,i:f.i};}),de=[...new Set(ns.map(n=>nomP(findNode(p.arbol,n.id).par)))].join(', ');
  ns.forEach(n=>{const f=findNode(p.arbol,n.id);f.arr.splice(f.i,1);});const L=dst?dst.hijos:p.arbol;if(junto)L.splice(L.indexOf(junto)+(tras?1:0),0,...ns);else L.push(...ns);
  if(orig.every((o,k)=>{const f=findNode(p.arbol,o.id);return (f.par?f.par.id:null)===o.par&&f.i===o.i;})){render();return;}
  if(dst)abreN(p,dst);logP(p,ns.map(n=>n.tipo==='concepto'?n.clave+' × '+n2(n.cantidad):n.nombre).join(', ').slice(0,120),'Movido a partida',de,nomP(dst));
  msel=new Set(ns.map(n=>n.id));sel=ns[ns.length-1].id;anchor=sel;const ok=await save('proy',p);render();if(ok)toast((ns.length===1?'1 fila movida':ns.length+' filas movidas')+' a '+nomP(dst),['Deshacer',()=>regresaMov(p.id,orig,nomP(dst))]);}
function qaddRow(el,p,b,CD){if(!QADD||QADD.pid!==p.id)return;const g=findNode(p.arbol,QADD.gid)?.n;if(!g||g.tipo!=='grupo'){QADD=null;return;}
  const tb=el.querySelector('[data-grid=pres] table');if(!tb)return;const B=base(p.baseId);
  const ids=new Set();E.walk(g.hijos,x=>ids.add(x.id));let after=tb.querySelector(`tr[data-id="${g.id}"]`);if(!after)return;
  for(const tr of tb.tBodies[0].rows){if(ids.has(tr.dataset.id))after=tr;}
  const r1=document.createElement('tr'),r2=document.createElement('tr');r1.className='qadd';r2.className='qres';
  r1.innerHTML=`<td></td><td></td><td class="mono" id="qk"></td><td><input class="paco-field" id="qq" placeholder="Busca un concepto o escribe uno nuevo" autocomplete="off" aria-label="Buscar o escribir concepto"></td><td id="qu"></td><td class="num"><input class="paco-field num" id="qc" type="number" step="any" min="0" placeholder="Cant." aria-label="Cantidad"></td><td class="num" id="qp"></td><td class="num" id="qi"></td><td></td>`;
  r2.innerHTML=`<td colspan="3" class="qvac"></td><td colspan="6"><div class="qbox"><div id="ql" class="qlist" role="listbox"></div><div class="qact"><button type="button" class="paco-button primary" id="qok">Agregar</button><button type="button" class="paco-button" id="qhoja">Abrir hoja completa</button><button type="button" class="paco-button ghost" id="qno">Cancelar</button><span class="muted" id="qh"></span></div></div></td>`;
  after.after(r1,r2);[r1,r2].forEach(r=>{r.onclick=e=>e.stopPropagation();r.ondblclick=e=>e.stopPropagation();r.onkeydown=e=>e.stopPropagation();});
  const $q=s=>tb.querySelector(s),qq=$q('#qq'),qc=$q('#qc');let mode='buscar',pick=null,hi=0,L=[],cel=false;
  const puDe=c=>{const pp=E.pie(E.cdConcepto(b,c.clave),p.pie);return CD?pp.cd:pp.pu;};
  const imp=()=>{const q=E.r(+qc.value||0);let u=0;if(mode==='ex'&&pick)u=puDe(pick);else if(mode==='nuevo'&&lin)u=puLin();$q('#qi').textContent=mode==='buscar'?'':n2(E.r(q*u));guardaDr();};
  // v0.25.2 · lo tecleado vive en QADD.dr: sigue ahí al volver de la hoja completa o si la tabla se vuelve a pintar
  let lin=null;const puLin=()=>{const x=E.pie(E.cdMatriz(efBase(baseTodas(B),p),lin),p.pie);return CD?x.cd:x.pu;};
  const guardaDr=()=>{if(!QADD)return;const kv=$q('#qkv')?.value.trim().toUpperCase()||'';QADD.dr={m:mode,q:qq.value,k:pick?.clave,u:$q('#qud')?.value||'',c:qc.value,kv:kv&&kv!==claveSug(S.bases,'5',famTxt(qq.value)||'GEN')?kv:'',lin};};
  const hoja=mat=>{guardaDr();if(mode==='ex'){abrirCard(p,pick.clave);return;}const d=QADD.dr;if(mode==='buscar'&&/^5[A-Z0-9][A-Z0-9-]*$/i.test(d.q.trim())&&/\d/.test(d.q.slice(1))){d.kv=d.q.trim().toUpperCase();d.q='';}abrirNuevo(p,g,CD,mat);};
  const lkPU=t=>`<a href="#" class="qpl" id="qpl">${t}</a>`,bindPU=()=>{const a=$q('#qpl');if(a)a.onclick=e=>{e.preventDefault();hoja(true);};},puVacio=()=>{$q('#qp').innerHTML=lkPU('Armar PU');bindPU();};
  const lista=()=>{const t=qq.value.trim();if(!t){L=[];return;}const f=E.match(t);L=E.rank(t,b.conceptos.filter(f)).slice(0,8);};
  const draw=()=>{if(mode!=='buscar'){$q('#ql').innerHTML='';return;}lista();const t=qq.value.trim();if(hi>L.length)hi=0;
    $q('#ql').innerHTML=L.map((c,k)=>`<div class="qopt ${k===hi?'on':''}" data-k="${k}" role="option"><span class="mono">${esc(c.clave)}</span><span class="d">${esc(c.desc)}</span><span class="udmb">${esc(c.udm)}</span><span class="num">${M(puDe(c))}</span></div>`).join('')
      +(t?`<div class="qopt qnew ${hi===L.length?'on':''}" data-k="${L.length}" role="option"><b>+ Crear concepto nuevo:</b> <span class="d">«${esc(t)}»</span></div>`:'');
    if(t&&!L.length)hi=0;$q('#qh').textContent=t?(L.length?'Enter para elegir':'Enter para crearlo'):'';
    if(t)r2.scrollIntoView({block:'nearest'});
    $q('#ql').querySelectorAll('[data-k]').forEach(x=>x.onmousedown=e=>{e.preventDefault();hi=+x.dataset.k;elegir();});};
  const elegir=sinTx=>{const t=qq.value.trim();if(!t&&!sinTx){toast('Escribe la descripción o clave');return;}
    if(hi<L.length){pick=L[hi];mode='ex';qq.value=pick.desc;qq.readOnly=true;$q('#qk').textContent=pick.clave;$q('#qu').textContent=pick.udm;$q('#qp').innerHTML=lkPU(sinPrecioC(pick)?'Armar PU':n2(puDe(pick)));bindPU();}
    else{mode='nuevo';pick=null;const d=dr0||{};dr0=null;lin=d.lin||null;cel=mob();r1.classList.toggle('qcel',cel);r1.classList.toggle('qlin',!!lin);/* CEL-08: en celular solo descripción, unidad y cantidad */$q('#qk').innerHTML='<input class="paco-field" id="qkv" maxlength="80" aria-label="Clave">';claveViva($q('#qkv'),{bases:S.bases,tipo:()=>'5',desc:()=>t},!!d.kv);if(d.kv)$q('#qkv').value=d.kv;
      $q('#qu').innerHTML=`${udmIn('id="qud" aria-label="Unidad" placeholder="Unidad"')}`;
      if(d.u)$q('#qud').value=d.u;$q('#qud').addEventListener('input',guardaDr);$q('#qkv').addEventListener('input',guardaDr);
      $q('#qp').innerHTML=lin?lkPU(n2(puLin()))+'<small class="sec">De sus insumos</small>':lkPU('Armar PU');bindPU();}
    $q('#qh').textContent='Enter para agregar';
    acomoda();draw();imp();if(!vuelve)(mode==='nuevo'?$q('#qud'):qc).focus();};
  const reset=()=>{mode='buscar';pick=null;hi=0;qq.readOnly=false;r1.classList.remove('qcel','qlin');lin=null;['#qk','#qu','#qp','#qi'].forEach(s=>$q(s).innerHTML='');puVacio();acomoda();guardaDr();draw();};
  const acomoda=()=>{const nv=mode==='nuevo'&&!mob(),z=r2.cells;$q('#qp').rowSpan=nv?2:1;z[1].colSpan=nv?3:6;if(z[2])z[2].remove();if(nv){const c=r2.insertCell();c.className='qrs';c.colSpan=2;}};
  let ocup=false;const guardar=async()=>{if(mode==='buscar'){elegir();return;}const cant=qc.value===''?NaN:+qc.value;if(!(cant>=0))return campoErr(qc,'Pon la cantidad');
    let clave,fuera=null;if(mode==='ex')clave=pick.clave;
    else{const ds=qq.value.trim(),u=udmVal($q('#qud').value),ya=k=>S.bases.some(y=>E.con(y,k)||E.ins(y,k));if(!ds)return campoErr(qq,'Pon la descripción');if(udmMal($q('#qud')))return campoErr($q('#qud'),udmMal($q('#qud')));
      clave=$q('#qkv').value.trim().toUpperCase();const mk=!/^5\S+$/.test(clave)?'La clave empieza con 5':ya(clave)?clave+' ya existe':'';if(mk){r1.classList.remove('qcel');return campoErr($q('#qkv'),mk);}
      if(ocup)return;ocup=true;udmGuarda(u);fuera=altaCon({clave,desc:ds,udm:u,lineas:JSON.parse(JSON.stringify(lin||[])),creado:{quien:QUIEN,fecha:hoy(),nota:'Capturado al presupuestar '+(p.nombre||'')+(lin?'':' · sin precio')}},baseTodas(B));}
    const nuevoSin=mode!=='ex'&&!lin;if(!await ponEnPartida(p,g.id,clave,cant,mode!=='ex')){ocup=false;if(fuera)fuera();return;}QADD={pid:p.id,gid:g.id};toast('Agregado '+clave+(nuevoSin?'. Falta armar su PU':''));render();};
  qq.oninput=()=>{guardaDr();if(mode!=='buscar')return;hi=0;draw();};
  qq.onkeydown=e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();if(mode!=='buscar'&&!qq.readOnly){QADD=null;render();return;}if(mode!=='buscar'){qq.value='';reset();qq.focus();return;}QADD=null;render();return;}
    if(mode==='buscar'){const n=L.length+(qq.value.trim()?1:0);if(e.key==='ArrowDown'&&n){e.preventDefault();hi=(hi+1)%n;draw();}else if(e.key==='ArrowUp'&&n){e.preventDefault();hi=(hi-1+n)%n;draw();}else if(e.key==='Enter'){e.preventDefault();elegir();}}
    else if(e.key==='Enter'){e.preventDefault();guardar();}else if(qq.readOnly&&(e.key==='Backspace'||e.key==='Delete')){e.preventDefault();qq.value='';reset();}};
  qc.oninput=imp;r1.addEventListener('keydown',e=>{if(e.target===qq)return;if(e.key==='Enter'){e.preventDefault();guardar();}else if(e.key==='Escape'){e.preventDefault();QADD=null;render();}});
  $q('#qok').onclick=guardar;$q('#qhoja').onclick=()=>hoja(false);$q('#qno').onclick=()=>{QADD=null;render();};
  let dr0=QADD.dr||null,vuelve=!!dr0;puVacio();
  if(dr0){const d=dr0;qq.value=d.q||'';qc.value=d.c||'';if(d.m==='ex'&&E.con(b,d.k)){L=[E.con(b,d.k)];hi=0;elegir();dr0=null;}else if(d.m==='nuevo'){L=[];hi=0;elegir(true);}else{dr0=null;draw();}}else draw();vuelve=false;
  setTimeout(()=>{if(CARD||NCH||!r1.isConnected)return;r1.scrollIntoView({block:'nearest'});(mode==='buscar'?qq:qc).focus();},20);}
// after(claves, cantidades, solo): se usa desde un paquete (PQ); ahí todo va a costo directo
function pickConceptos(p,b,after,PQ){const enP=k=>after&&!p._sin&&!alPresOn(d)?enPresCant(p,k):null,val=c=>after?pu(c).cd:pu(c).pu;const B=base(p.baseId);const pk=new Map();let foc=null,q='',fam='',kcat='',ksub='';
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
<div class="cpk-top"><input class="paco-field" id="kq" placeholder="Buscar por clave, descripción o categoría" autocomplete="off" aria-label="Buscar concepto"><select class="paco-field" id="kf" aria-label="Familia"><option value="">Todas las familias</option>${fams.map(f=>`<option>${esc(f)}</option>`).join('')}</select><select class="paco-field" id="kcat" aria-label="Categoría" title="Categoría de los insumos de la matriz"><option value="">Todas las categorías</option>${catNames.map(f=>`<option>${esc(f)}</option>`).join('')}</select><select class="paco-field" id="ksub" aria-label="Subcategoría" disabled><option value="">Todas las subcategorías</option></select><button type="button" class="paco-button" id="knb">+ Nuevo concepto</button></div><div id="kn"></div>
<div class="cpk"><div class="cpk-list" id="kl" role="listbox" aria-multiselectable="true"></div><div class="cpk-det" id="kd"></div></div>
<h3 style="margin:14px 0 0">Seleccionados <span class="muted" id="kc"></span></h3><div id="ks"></div>
${after?alPres(p,PQ):`<div class="fld" style="margin-top:10px"><label>En la partida</label><select class="paco-field" name="g">${grupos.length?'<option value="">Elige la partida</option>':''}${grupos.map(([n,dd])=>`<option value="${n.id}" ${!after&&sel===n.id?'selected':''}>${'· '.repeat(dd)}${esc((n.pc?n.pc+' ':'')+n.nombre)}</option>`).join('')||'<option value="">Raíz del presupuesto</option>'}</select></div>`}${p._sin?'<p class="note">Quedan solo en el paquete. Cuando haya presupuesto los agregas desde Paquetes.</p>':''}`,
    async fd=>{if(!pk.size){toast('No seleccionaste conceptos');return false;}for(const[k,v]of pk)if(!((enP(k)??+v)>0))return campoErr(d.querySelector(`[data-q="${CSS.escape(k)}"]`),'Pon la cantidad');if(p._sin){await after([...pk.keys()],pk);toast(pk.size+' concepto'+(pk.size>1?'s':'')+' en el paquete');render();return;}
      if(after){const solo=!alPresOn(d);for(const k of pk.keys()){const n=enP(k);if(n!=null)pk.set(k,n);}if(!solo){let g=fd.g&&findNode(p.arbol,fd.g)?.n;if(!g){g={id:E.uid(),tipo:'grupo',nombre:PQ.nombre,pc:'',hijos:[],abierto:true};p.arbol.push(g);logP(p,'Partida '+PQ.nombre,'Partida creada','—','desde paquete');}for(const[k,cant]of pk){g.hijos.push({id:E.uid(),tipo:'concepto',clave:k,cantidad:E.r(+cant)});logP(p,k,'Concepto agregado','—',String(cant));}}
        await after([...pk.keys()],pk,solo);if(!await save('proy',p))return;toast(pk.size+' concepto'+(pk.size>1?'s':'')+' en el paquete');render();return;}
      if(grupos.length&&!fd.g)return campoErr(d.querySelector('[name=g]'),'Elige la partida');const g=findNode(p.arbol,fd.g);const dest=g?g.n.hijos:p.arbol;if(g)abreN(p,g.n);
      for(const[k,cant]of pk){dest.push({id:E.uid(),tipo:'concepto',clave:k,cantidad:+cant||0});logP(p,k,'Concepto agregado','—',String(cant));}
      toast(pk.size+' concepto'+(pk.size>1?'s':'')+' agregado'+(pk.size>1?'s':''));if(!await save('proy',p))return;render();},'Agregar');
  d.classList.add('cpkd');if(after)alPresBind(d,()=>pinta());const okB=d.querySelector('button[value=ok]');
  const $d=s=>d.querySelector(s);
  d.querySelectorAll('input').forEach(i=>{});d.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'){e.preventDefault();if(e.target.id==='kq'&&foc){toggle(foc);}}});
  const catOk=c=>{if(!kcat)return true;const cs=catsC(c);return [...cs].some(x=>{const[a,z]=x.split('\u0001');return a===kcat&&(!ksub||z===ksub);});};
  const catTxt=c=>[...catsC(c)].map(x=>x.replace('\u0001',' ')).join(' ').toLowerCase();
  const lista=()=>{const t=q.trim().toLowerCase();return b.conceptos.filter(c=>(!fam||famDe(c)===fam)&&catOk(c)&&(!t||c.clave.toLowerCase().includes(t)||String(c.desc).toLowerCase().includes(t)||catTxt(c).includes(t)));};
  function toggle(k){if(pk.has(k))pk.delete(k);else pk.set(k,'');foc=k;pinta();}
  function pinta(){const L=lista();if(foc&&!L.some(c=>c.clave===foc))foc=L[0]?.clave||null;if(!foc&&L[0])foc=L[0].clave;
    $d('#kl').innerHTML=L.slice(0,300).map(c=>`<div class="cpk-row ${pk.has(c.clave)?'on':''} ${foc===c.clave?'foc':''}" data-k="${esc(c.clave)}" role="option" aria-selected="${pk.has(c.clave)}"><input type="checkbox" ${pk.has(c.clave)?'checked':''} tabindex="-1" aria-label="Seleccionar ${esc(c.clave)}"><span class="mono">${esc(c.clave)}</span><span class="d" title="${esc(c.desc)}">${esc(c.desc)}</span><span class="pu">${M(val(c))} <span class="udmb" title="Unidad de medida">/ ${esc(c.udm)}</span></span></div>`).join('')
      +(L.length?'':`<div class="cpk-empty">No hay conceptos${q?` con «${esc(q)}»`:''}${kcat?` en ${esc(kcat)}${ksub?' › '+esc(ksub):''}`:''} en esta base.</div>`)
      +(L.length>300?`<div class="cpk-empty">Se muestran 300 de ${L.length}. Busca para ver más.</div>`:'');
    $d('#kl').querySelectorAll('[data-k]').forEach(r=>{r.onclick=e=>{const k=r.dataset.k;if(e.target.type==='checkbox'||foc===k)toggle(k);else{foc=k;pinta();}};r.ondblclick=()=>{if(!pk.has(r.dataset.k))toggle(r.dataset.k);};});
    const c=foc&&E.con(b,foc);
    if(c){const pp=pu(c),bd=E.lineas(b,c.lineas),rows=GRUPOS.map(([t,n])=>[n,E.r(bd.filter(l=>l.tipo===t).reduce((s,l)=>s+l.importe,0))]).filter(x=>x[1]);if(!bd.length&&pp.cd)rows.push(['Precio directo',pp.cd]);if(!after)rows.push(['Indirectos, financ. y utilidad',E.r(pp.pu-pp.cd)]);const PT=after?pp.cd:pp.pu;
      $d('#kd').innerHTML=`<h4><span class="mono">${esc(c.clave)}</span> <span class="udmb" title="Unidad de medida">UdM: ${esc(c.udm)}</span></h4><div class="muted">${esc(c.desc)}</div>${catsC(c).size?`<div class="muted" style="font-size:12px;margin-top:4px">Categorías: ${[...catsC(c)].map(x=>esc(x.replace('\u0001',' › '))).join(' · ')}</div>`:''}
<div style="display:flex;justify-content:space-between;align-items:baseline;margin-top:8px"><span>${after?'Costo directo':'PU'} por ${esc(c.udm)}</span><span class="big">${M(PT)}</span></div>${after?'':`<div class="muted" style="text-align:right">Costo directo ${M(pp.cd)}</div>`}
<div class="cpk-bd">${rows.map(([n,v])=>`<span>${n}</span><i><b style="width:${PT?Math.max(0,Math.min(100,v/PT*100)).toFixed(1):0}%"></b></i><span class="num">${M(v)}</span>`).join('')}</div>
${c.lineas.length||c.precio?'':'<p class="note">Matriz vacía: el PU es $0 hasta que captures su matriz.</p>'}
<div style="margin-top:10px"><button type="button" class="paco-button ${pk.has(c.clave)?'ghost':'primary'}" id="ktg">${pk.has(c.clave)?'Quitar de la selección':'Seleccionar'}</button></div>`;
      $d('#ktg').onclick=()=>toggle(c.clave);}
    else $d('#kd').innerHTML='<p class="muted">Elige un concepto para ver su PU y desglose.</p>';
    let tot=0;$d('#kc').textContent=pk.size?'('+pk.size+')':'';
    $d('#ks').innerHTML=pk.size?`<table class="cpk-pk"><tr><th>Concepto</th><th class="num">Cantidad</th><th class="num">Importe</th><th></th></tr>${[...pk].map(([k,v])=>{const c=E.con(b,k),x=val(c),n=enP(k),im=E.r((n??(+v||0))*x);tot+=im;return `<tr><td>${esc(c.desc)}<small class="mono">${esc(k)}</small></td><td class="num"><input class="paco-field" type="number" step="any" min="0" value="${n??v}" data-q="${esc(k)}" ${n!=null?'disabled':''} aria-label="Cantidad de ${esc(k)} en ${esc(c.udm)}"><small>${esc(c.udm)}${n!=null?', del presupuesto':''}</small></td><td class="num"><span data-im="${esc(k)}">${M(im)}</span><small>${M(x)} ${after?'costo directo':'PU'}</small></td><td><button type="button" class="tog" data-x="${esc(k)}" aria-label="Quitar ${esc(k)}">✕</button></td></tr>`;}).join('')}<tr><td><b>Total a agregar</b></td><td></td><td class="num"><b id="kt">${M(E.r(tot))}</b></td><td></td></tr></table>`:'<p class="muted" style="font-size:13px">Marca uno o varios conceptos de la lista.</p>';
    $d('#ks').querySelectorAll('[data-q]').forEach(i=>i.oninput=()=>{const k=i.dataset.q;pk.set(k,i.value);let t=0;pk.forEach((v,kk)=>{const im=E.r((enP(kk)??(+v||0))*val(E.con(b,kk)));t+=im;const cell=$d(`[data-im="${CSS.escape(kk)}"]`);if(cell)cell.textContent=M(im);});$d('#kt').textContent=M(E.r(t));});
    $d('#ks').querySelectorAll('[data-x]').forEach(x=>x.onclick=()=>{pk.delete(x.dataset.x);pinta();});
    okB.textContent=pk.size>1?`Agregar ${pk.size} conceptos`:'Agregar';okB.disabled=!pk.size;}
  const verN=on=>{d.querySelectorAll('.cpk-top,.cpk').forEach(x=>x.hidden=on);if(!on)$d('#kn').innerHTML='';};$d('#knb').onclick=()=>nuevo();
  function nuevo(){verN(true);const t=q.trim(),pareceClave=/^5\S*$/i.test(t);
    $d('#kn').innerHTML=`<div class="cpk-new"><div class="fld" style="margin:0"><label>Clave</label><input class="paco-field" id="nk" value="${esc(pareceClave?t.toUpperCase():'')}"></div><div class="fld" style="margin:0"><label>Descripción</label><input class="paco-field" id="nd" value="${esc(pareceClave?'':t)}"></div><div class="fld" style="margin:0"><label>UdM</label>${udmIn('id="nu"')}</div><div style="display:flex;gap:6px"><button type="button" class="paco-button primary" id="nok">Crear</button><button type="button" class="paco-button ghost" id="nno">Cancelar</button></div><p class="note" style="grid-column:1/-1;margin:0">Su matriz queda vacía. La capturas después en Conceptos, si hace falta.</p></div>`;
    $d('#nd').addEventListener('input',claveViva($d('#nk'),{bases:B,tipo:()=>'5',desc:()=>$d('#nd').value},pareceClave));$d('#nno').onclick=()=>verN(false);$d('#nd').focus();
    $d('#nok').onclick=async()=>{const k=$d('#nk').value.trim().toUpperCase(),ds=$d('#nd').value.trim();
      if(!/^5\S+$/.test(k))return campoErr($d('#nk'),'La clave empieza con 5');if(E.con(B,k)||E.ins(B,k))return campoErr($d('#nk'),k+' ya existe');if(!ds)return campoErr($d('#nd'),'Pon la descripción');{const mu=udmMal($d('#nu'));if(mu)return campoErr($d('#nu'),mu);}const un=udmVal($d('#nu').value);await udmGuarda(un);
      const c={clave:k,desc:ds,udm:un,lineas:[],creado:{quien:QUIEN,fecha:hoy(),nota:'Capturado al presupuestar '+(p.nombre||'')}};B.conceptos.push(c);if(b!==B&&!E.con(b,k))b.conceptos.push(c);
      (B.historial=B.historial||{});audit(B,k,'Concepto creado','—',ds);if(!await save('base',B))return;pk.set(k,'');foc=k;q='';$d('#kq').value='';fam='';$d('#kf').value='';kcat='';ksub='';$d('#kcat').value='';$d('#ksub').value='';$d('#ksub').disabled=true;verN(false);pinta();toast('Concepto '+k+' creado');};}
  $d('#kq').oninput=e=>{q=e.target.value;pinta();};$d('#kf').onchange=e=>{fam=e.target.value;pinta();};
  $d('#kcat').onchange=e=>{kcat=e.target.value;ksub='';const ss=kcat?[...(CM[kcat]||[])].sort((x,y)=>x.localeCompare(y,'es')):[];const sb=$d('#ksub');sb.innerHTML='<option value="">Todas las subcategorías</option>'+ss.map(x=>`<option>${esc(x)}</option>`).join('');sb.disabled=!ss.length;pinta();};
  $d('#ksub').onchange=e=>{ksub=e.target.value;pinta();};
  pinta();setTimeout(()=>$d('#kq').focus(),30);}
// ---------- sidebar plegable + rejilla a toda altura ----------
const SBK='fima-demo:sidebar:v1';
function sbSet(c,save){document.querySelector('.shell')?.classList.toggle('sbc',c);if(save)localStorage.setItem(SBK,c?'1':'0');fitGrid();setTimeout(fitGrid,200);}
function sbInit(){const v=localStorage.getItem(SBK);sbSet(v===null?innerWidth<1200:v==='1',false);}
const sbToggle=()=>sbSet(!document.querySelector('.shell').classList.contains('sbc'),true);
document.addEventListener('click',e=>{if(e.target.closest('[data-sbt]')){e.preventDefault();sbToggle();}
  const su=e.target.closest('details.xmenu > summary');document.querySelectorAll('details.xmenu[open]').forEach(x=>{if(!su||su.parentElement!==x)x.open=false;});});
document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;const x=document.querySelector('details.xmenu[open]');if(x){x.open=false;x.querySelector('summary').focus();}});
document.addEventListener('keydown',e=>{if(e.key!=='['||e.ctrlKey||e.metaKey||e.altKey)return;if(e.target.closest&&e.target.closest('input,textarea,select,dialog,[contenteditable]'))return;e.preventDefault();sbToggle();});
function fitGrid(){const w=document.querySelector('#tab .xgw[data-grid=pres]');if(!w)return;if(innerWidth<=760){w.style.maxHeight='';return;}w.style.maxHeight=Math.max(220,innerHeight-w.getBoundingClientRect().top-scrollY-(document.querySelector('.selbar')?84:20))+'px';}
addEventListener('resize',fitGrid);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',sbInit);else sbInit();

// ---------- Categorías FIMA (catálogo por base) ----------
function catsOf(b){if(!b)return [];if(!b.cats){b.cats=Object.entries(E.CATS).map(([n,ss])=>({id:E.uid(),nombre:n,subs:ss.map(x=>({id:E.uid(),nombre:x}))}));
    (b.insumos||[]).forEach(i=>{if(!i.cat)return;let c=b.cats.find(x=>x.nombre===i.cat);if(!c){c={id:E.uid(),nombre:i.cat,subs:[]};b.cats.push(c);}if(i.sub&&!c.subs.some(x=>x.nombre===i.sub))c.subs.push({id:E.uid(),nombre:i.sub});});}
  return b.cats;}
const catMap=b=>Object.fromEntries(catsOf(b).map(c=>[c.nombre,c.subs.map(x=>x.nombre)]));
const usoCat=(b,c,sb)=>b.insumos.filter(i=>i.cat===c&&(sb==null||i.sub===sb));
// ---------- Pestañas Conceptos / Insumos dentro del presupuesto (v0.12) ----------
function cmtPorClave(p){const o={};for(const x of hilosDe(p)){if(x.resuelto||!x.ref||x.ref.tipo!=='concepto')continue;const f=findNode(p.arbol,x.ref.id);if(f&&f.n.clave)o[f.n.clave]=(o[f.n.clave]||0)+1;}return Object.keys(o).length?o:null;}
function tConceptosP(el,p,b,c,r){conceptos({...r,baseId:p.baseId,_p:p},el);el.querySelectorAll('.crumb,h1,.basesel').forEach(x=>x.remove());if(r.open){history.replaceState({...history.state,r:{...r,open:undefined,_p:undefined}},'');abrirCard(p,r.open);}}

// ---------- Insumos de la organización (v0.13): una lista por clave sobre todas las bases ----------
function insOrgMapa(){const m=new Map();for(const b of S.bases)for(const i of b.insumos){if(!m.has(i.clave))m.set(i.clave,[]);m.get(i.clave).push([b,i]);}return m;}
function insOrgInfo(es,costo=E.costo){const ps=new Map();es.forEach(([b])=>(usoMapa(b).get(es.find(x=>x[0]===b)[1].clave)||new Set()).forEach(p=>ps.set(p.id,[p,b])));
  const pr=es.map(([b,i])=>[b,i,costo(b,i.clave)]);const cnt={};pr.forEach(x=>cnt[x[2]]=(cnt[x[2]]||0)+[...ps.values()].filter(([p,b])=>b===x[0]).length+1e-3);
  const modal=+Object.keys(cnt).sort((a,c)=>cnt[c]-cnt[a])[0];const dist=new Set(pr.map(x=>x[2])).size>1;
  const nDif=dist?([...ps.values()].filter(([p,b])=>pr.find(x=>x[0]===b)[2]!==modal).length||pr.filter(x=>x[2]!==modal).length):0;
  return {ps:[...ps.values()].map(x=>x[0]),modal,dist,nDif,vals:[...new Set(pr.map(x=>x[2]))].sort((a,c)=>a-c),i:(pr.find(x=>x[2]===modal)||pr[0])[1],b:(pr.find(x=>x[2]===modal)||pr[0])[0]};}
function insumosOrg(r,m){const ed=puedeBase(),ps=r.solo&&proy(r.solo);let MAP=insOrgMapa();const TN={SUB:'Subcontratos',CAR:'Cargos'};
  // solo = insumos que salen en la explosión de un presupuesto
  let XP=null;if(ps){XP=new Map(E.explosion(baseDe(ps),ps).filas.filter(f=>f.importe||!f.pct).map(f=>[f.clave,f.importe]));MAP=new Map([...MAP].filter(([k])=>XP.has(k)));}
  const PR=es=>es.find(([b])=>ps&&b.id===ps.baseId)||es[0],I0=[...MAP.values()].map(es=>PR(es)[1]),nT={};I0.forEach(i=>{const t=E.tipoI(i);nT[t]=(nT[t]||0)+1;});
  const cand=new Set(S.bases.flatMap(b=>E.candTrab(b)).map(i=>i.clave)),RV={desg:['Sin receta',faltaReceta],sinprov:['Sin proveedor',i=>i.udm!=='(%)tr'&&!i.mo&&!(i.receta&&i.receta.length)&&!faltaReceta(i)&&!pAct(i)?.nombre],viejo:['Precio de más de '+CFG.diasViejo+' días',i=>i.udm!=='(%)tr'&&dias(i.fecha)>CFG.diasViejo],candtra:['Parecen destajo',i=>cand.has(i.clave)]};
  const f=RV[r.f]||E.TIPOS[r.f]?r.f:'todos',okT=i=>f==='todos'||(RV[f]?RV[f][1](i):E.tipoI(i)===f);
  const F=[['todos','Todos los tipos · '+MAP.size],...['MAT','MO','TRA','HER','EQ','AUX','FLE','SUB','CAR'].filter(t=>nT[t]||t===f).map(t=>[t,(TN[t]||E.TIPOS[t])+' · '+(nT[t]||0)])],REV=Object.entries(RV).map(([k,[t,fn]])=>[k,t,I0.filter(fn).length]).filter(x=>x[2]||x[0]===f).map(([k,t,n])=>[k,t+' · '+n]);
  const QM=E.match(r.q),all=[...MAP.values()].filter(es=>{const i=PR(es)[1];return okCat(i,r)&&okT(i)&&QM(i);}),nsc=I0.filter(sinCat).length,enSC=r.cat===SINCAT&&ed;
  const LIM=r.all?1e9:300,ord=r.q?E.rank(r.q,all.map(es=>({clave:es[0][1].clave,es}))).map(x=>x.es):XP?all.sort((a,z)=>XP.get(z[0][1].clave)-XP.get(a[0][1].clave)):all,list=ord.slice(0,LIM),nc=6+(enSC?1:0)+(XP?1:0);
  const uso=(ps,k)=>!ps.length?'<span class="muted">—</span>':ps.length===1?`<a href="#" class="ulink" data-go='${G({v:'proy',proyId:ps[0].id,tab:'presupuesto'})}'>${esc(presLbl(ps[0]))}</a>`:`<details class="usd"><summary>${ps.length} presupuestos</summary>${ps.map(p=>`<a href="#" class="ulink" data-go='${G({v:'proy',proyId:p.id,tab:'presupuesto'})}'>${esc(presLbl(p))}</a>`).join('')}</details>`;
  m.innerHTML=`<h1>Insumos</h1>
<div class="bar">${lupa(r,'Buscar clave o palabra')}${filtrosIns(r,f,F,REV,I0.filter(okT))}<span class="grow"></span>${ed&&S.bases.length?`<button class="paco-button ${enSC?'':'primary'}" id="nio">+ Nuevo ${f==='CAR'?'cargo':'insumo'}</button>`:''}</div>
${ps?`<p class="note">Solo los de ${esc(presLbl(ps))}, del más caro al más barato. <button class="lnkb" id="solox">Ver todos los insumos</button></p>`:''}
${enSC&&all.length?`<div class="card pqenp falta" id="lote"><div class="lotx"><b id="lotn"></b><div class="muted">Marca los que van juntos.</div></div><div class="dfr g12 lotc">${catFields()}</div><button class="paco-button primary" id="lotok">Clasificar</button></div>`:nsc&&ed&&f==='todos'&&!r.cat&&!r.q?`<div class="card pqenp falta"><div><b>${nsc} de ${MAP.size} insumos sin clasificar</b><div class="muted">Les falta categoría o subcategoría.</div></div><span class="grow"></span><button class="paco-button" id="irsc">Clasificar</button></div>`:''}
<div class="card" style="overflow-x:auto"><table class="instab orgt${enSC?' sc':''}"><tr>${enSC?'<th class="lk"><input type="checkbox" id="lotall" aria-label="Marcar todos"></th>':''}<th>Clave</th><th>Descripción</th><th class="hide-m">Categoría</th><th class="hide-m">Proveedor</th><th class="num">Precio</th>${XP?'<th class="num hide-m">En el presupuesto</th>':''}<th class="hide-m">Usado en</th></tr>
${list.map(es=>{const x=insOrgInfo(es),i=x.i,b=x.b,j=PR(es)[1],car=i.udm==='(%)tr',rec=i.receta&&i.receta.length,fijo=car||rec||i.mo,pa=pAct(i);
return `<tr class="click" data-pk="${esc(i.clave)}">${enSC?`<td class="lk"><input type="checkbox" data-lot="${esc(i.clave)}" aria-label="Marcar ${esc(i.clave)}"></td>`:''}<td class="n" style="white-space:nowrap">${tag(i.clave)}</td><td>${esc(i.desc)}${faltaReceta(i)?' <span class="pill warn">Sin receta</span>':''}</td><td class="hide-m">${j.cat&&j.cat!=='Por asignar'?esc(nomCat(j.cat))+(j.sub?`<small class="orig">${esc(j.sub)}</small>`:'<small class="orig falt">Falta subcategoría</small>'):'<span class="falt">Sin categoría</span>'}</td><td class="hide-m">${rec?'<span class="muted">Receta</span>':i.mo?'<span class="muted">Cuadrilla</span>':car?'<span class="muted">—</span>':provTx(pa)}</td><td class="num" style="white-space:nowrap">${car?PC(E.tasa0(b,i)):x.dist?x.vals.slice(0,3).map(M).join(' y ')+(x.vals.length>3?' y '+(x.vals.length-3)+' más':''):M(x.modal)+` <span class="muted">/ ${esc(i.udm)}</span>`}<div class="muted" style="font-size:11px">${car?'de '+E.SOBRE[E.sobreDe(null,i)].toLowerCase():rec?'con receta':i.mo?'cuadrilla':x.dist?'según el presupuesto':fmtF(i.fecha)}</div>${fijo?'':`<a href="#" class="hplink" data-hpo="${esc(i.clave)}">Historial de precios (${precHist(es).length})</a>`}</td>${XP?`<td class="num hide-m">${n2(XP.get(i.clave))}</td>`:''}
<td class="usado hide-m">${uso(x.ps,i.clave)}</td></tr>`;}).join('')||`<tr><td colspan=${nc} class="muted">${r.cat===SINCAT&&!r.q&&f==='todos'?'Todos los insumos ya tienen categoría.':r.q?`Nada con «${esc(r.q)}».${ed?' <button class="lnkb" id="increa">Crear este insumo</button>':''}`:'Nada con ese filtro.'}</td></tr>`}</table></div>
${all.length>list.length?`<div class="bar"><button class="paco-button ghost" id="vermas">Mostrar los ${all.length} resultados</button></div>`:''}<p class="note">${all.length} de ${MAP.size} insumos. ${ed?'Toca un insumo para ver su ficha, cambiar su precio o su categoría.':'Solo consulta: tu rol no cambia precios.'}</p>`;
  const nuevo=pre=>editInsumo(base((S.proyectos.find(p=>p.vigente)||{}).baseId)||S.bases[0],null,E.TIPOS[f]?f:true,pre);
  {const nb=$('#nio');if(nb)nb.onclick=()=>nuevo();const nz=$('#increa');if(nz)nz.onclick=()=>nuevo({desc:r.q});{const b=m.querySelector('.bar'),l=b.querySelector('.lupa');if(mob()&&l){l.classList.add('fija');b.before(l);}}/* CEL-17: buscador fijo arriba */const s=$('#irsc');if(s)s.onclick=()=>go({...r,cat:SINCAT},true);const z=$('#solox');if(z)z.onclick=()=>go({...r,solo:undefined},true);}
  bindFiltros(r);bindLupa(r);const vm=$('#vermas');if(vm)vm.onclick=()=>go({...r,all:1},true);
  const ficha=(k,h)=>{const x=insOrgInfo(MAP.get(k)),b=ps?PR(MAP.get(k))[0]:x.b;go({v:'insumo',baseId:b.id,clave:k,org:1,...(h?{hist:1}:{})});};
  m.querySelectorAll('tr[data-pk]').forEach(tr=>tr.onclick=e=>{if(e.target.closest('a,input,details,.lk'))return;ficha(tr.dataset.pk);});
  m.querySelectorAll('[data-hpo]').forEach(a=>a.onclick=e=>{e.preventDefault();e.stopPropagation();ficha(a.dataset.hpo,1);});
  const lt=$('#lote');if(!lt)return;const L=()=>[...m.querySelectorAll('[data-lot]:checked')].map(x=>x.dataset.lot),pinta=()=>{const n=L().length;$('#lotn').textContent=n?n+(n===1?' insumo marcado':' insumos marcados'):all.length+(all.length===1?' insumo':' insumos')+' sin clasificar';$('#lotall').checked=n===list.length;};
  bindCat(lt,{},base(ps?ps.baseId:S.bases[0].id));m.querySelectorAll('[data-lot]').forEach(x=>x.onchange=()=>{lt.querySelector('.lerr')?.remove();pinta();});$('#lotall').onchange=e=>{m.querySelectorAll('[data-lot]').forEach(x=>x.checked=e.target.checked);pinta();};pinta();
  $('#lotok').onclick=async()=>{const K=L();lt.querySelector('.lerr')?.remove();if(!K.length){lt.querySelector('.lotx').insertAdjacentHTML('beforeend','<small class="ferr lerr" role="alert">Marca al menos un insumo</small>');return;}if(!catOk(lt))return;const g=n=>lt.querySelector('[name='+n+']').value;if(await clasificar(K,{cat:g('cat'),sub:g('sub')})){toast(K.length+(K.length===1?' insumo clasificado':' insumos clasificados'));keepScroll(render);}};}
// ---------- v0.25.2 · Conceptos de la empresa: una lista por clave sobre todas las bases, fuera de un presupuesto ----------
function conOrgMapa(){const m=new Map();for(const b of S.bases)for(const c of b.conceptos){if(!m.has(c.clave))m.set(c.clave,[]);m.get(c.clave).push([b,c]);}return m;}
const conOrgInfo=es=>insOrgInfo(es,E.cdConcepto),baseCat=()=>base((S.proyectos.find(p=>p.vigente)||{}).baseId),nMat=c=>(c.lineas||[]).length?c.lineas.length+' insumo'+(c.lineas.length===1?'':'s'):sinInsC(c)?SIN_INS:'Sin matriz';
const usoLk=ps=>ps.map(p=>`<a href="#" class="ulink" data-go='${G({v:'proy',proyId:p.id,tab:'presupuesto'})}'>${esc(presLbl(p))}</a>`),usoOrg=ps=>!ps.length?'<span class="muted">—</span>':ps.length===1?usoLk(ps)[0]:`<details class="usd"><summary>${ps.length} presupuestos</summary>${usoLk(ps).join('')}</details>`;
// copia de b con lo que solo tienen las otras bases, para armar una matriz con cualquier insumo de la empresa. No toca b
function baseTodas(b){catsOf(b);const I=new Set(b.insumos.map(i=>i.clave)),C=new Set(b.conceptos.map(c=>c.clave)),w={...b,insumos:[...b.insumos],conceptos:[...b.conceptos]};
  for(const x of S.bases){if(x===b)continue;for(const i of x.insumos)if(!I.has(i.clave)&&!C.has(i.clave)){I.add(i.clave);w.insumos.push(i);}for(const c of x.conceptos)if(!C.has(c.clave)&&!I.has(c.clave)){C.add(c.clave);w.conceptos.push(c);}}return w;}
// agrega a x lo que las líneas usan y no tiene. Lo que ya existe se queda como está
function completaBase(x,de,L){let n=0;const cp=o=>JSON.parse(JSON.stringify(o)),f=L=>(L||[]).forEach(l=>{if(E.ins(x,l.clave)||E.con(x,l.clave))return;const i=E.ins(de,l.clave),c=!i&&E.con(de,l.clave);if(!i&&!c)return;n++;(i?x.insumos:x.conceptos).push(cp(i||c));f(i?i.receta:c.lineas);});f(L);return n;}
// v0.25.3 · da de alta un concepto o auxiliar en todas las bases, con los insumos que a cada una le falten. de = base de trabajo donde están todos. Regresa cómo quitarlo si no se guardó
function altaCon(c,de){const L=c.lineas||c.receta||[],an=S.bases.map(y=>[y,y.insumos,y.conceptos,y.historial]);
  for(const y of S.bases){y.insumos=[...y.insumos];y.conceptos=[...y.conceptos];y.historial={...(y.historial||{})};completaBase(y,de,L);(c.receta?y.insumos:y.conceptos).push(JSON.parse(JSON.stringify(c)));audit(y,c.clave,'Creado','—',c.desc+(L.length?' · '+L.length+(L.length===1?' insumo':' insumos'):c.receta?'':' · Sin PU'));}
  if(c.receta)E.TMAP[c.clave]='AUX';USOC.clear();return ()=>{an.forEach(([y,i,k,h])=>{y.insumos=i;y.conceptos=k;y.historial=h;});USOC.clear();};}
// miles de renglones: los primeros se ven de inmediato y el resto entra por tramos, sin congelar la pantalla
function porTramos(t){const L=t?[...t.rows].slice(LIMQ+1):[];L.forEach(x=>{x.hidden=true;});let k=0;const f=()=>{if(!t.isConnected||k>=L.length)return;for(const z=k+400;k<z&&k<L.length;k++)L[k].hidden=false;setTimeout(f,0);};if(L.length)requestAnimationFrame(()=>setTimeout(f,0));}
function conceptosOrg(r,m){const ed=puedeBase(),MAP=conOrgMapa(),f=E.match(r.q),all=[...MAP.values()].filter(es=>es.some(([,c])=>f(c))),ord=r.q?E.rank(r.q,all.map(es=>({clave:es[0][1].clave,es}))).map(x=>x.es):all,list=ord.slice(0,r.all?1e9:LIMQ);
  m.innerHTML=`<h1>Conceptos</h1><div class="bar">${lupa(r,'Buscar clave o palabra')}<span class="grow"></span>${ed&&S.bases.length?`<button class="paco-button primary" id="nco">+ Nuevo concepto</button>`:''}</div>
<div class="card"><table class="instab orgt cono"><tr><th>Clave</th><th>Descripción</th><th class="hide-m">Unidad</th><th class="hide-m">Matriz</th><th class="num">Costo directo</th><th class="hide-m">Usado en</th></tr>
${list.map(es=>{const x=conOrgInfo(es),c=x.i;return `<tr class="click" data-ck="${esc(c.clave)}" tabindex="0"><td class="n">${tag(c.clave)}</td><td>${esc(c.desc)}<small class="orig solo-c">${esc(c.udm)} · ${nMat(c)}${x.ps.length?` · ${x.ps.length} presupuesto${x.ps.length===1?'':'s'}`:''}</small></td><td class="hide-m">${esc(c.udm)}</td><td class="hide-m">${(c.lineas||[]).length||sinInsC(c)?nMat(c):'<span class="muted">Sin matriz</span>'}</td><td class="num">${x.dist?x.vals.slice(0,3).map(M).join(' y ')+(x.vals.length>3?' y '+(x.vals.length-3)+' más':'')+'<div class="muted" style="font-size:11px">según el presupuesto</div>':sinPrecioC(c)?'<span class="muted">Sin precio</span>':M(x.modal)}</td><td class="usado hide-m">${usoOrg(x.ps)}</td></tr>`;}).join('')||`<tr><td colspan="6" class="muted">${r.q?`Nada con «${esc(r.q)}».${ed?' <button class="lnkb" id="ccrea">Crear este concepto</button>':''} <button class="lnkb" id="climp">Limpiar la búsqueda</button>`:'Todavía no hay conceptos.'}</td></tr>`}</table></div>${masBtn(ord.length,list.length)}
<p class="note">${ord.length} de ${MAP.size} conceptos. ${ed?'Toca uno para ver o cambiar su matriz.':'Solo consulta: tu rol no cambia conceptos.'}</p>`;
  const nuevo=desc=>go({v:'nuevoConcepto',org:1,desc,q:r.q}),on=(s,fn)=>{const x=$(s);if(x)x.onclick=fn;};on('#nco',()=>nuevo());on('#ccrea',()=>nuevo(r.q));on('#climp',()=>go({...r,q:''},true));on('#vermas',()=>{go({...r,all:1},true);porTramos($('#view table.cono'));});
  {const b=m.querySelector('.bar'),l=b.querySelector('.lupa');if(mob()){l.classList.add('fija');b.before(l);}}bindLupa(r,100);
  m.querySelectorAll('tr[data-ck]').forEach(t=>{const a=()=>{COV={q:r.q,all:r.all,y:scrollY};go({v:'concepto',clave:t.dataset.ck});};t.onclick=e=>{if(!e.target.closest('a,details'))a();};t.onkeydown=e=>{if(e.target===t&&e.key==='Enter')a();};});}
// COD = {clave,v: versión que se ve cuando las bases no traen la misma, ap: 'todos'|'solo', his, dr: cambio sin aplicar {desc,udm,lineas,log}}
let COD=null;
function conceptoOrg(r,m){const es=conOrgMapa().get(r.clave);if(!es){go({v:'conceptosorg',q:r.clave},true);return;}const clave=r.clave,ed=puedeBase();if(!COD||COD.clave!==clave)COD={clave,v:0,ap:'todos',dr:null};
  const VM=new Map();es.forEach(z=>{const j=JSON.stringify([z[1].desc,z[1].udm,z[1].lineas||[],z[1].precio??null]);VM.has(j)?VM.get(j).push(z):VM.set(j,[z]);});const V=[...VM.values()],vg=baseCat();V.sort((a,z)=>z.some(x=>x[0]===vg)-a.some(x=>x[0]===vg));if(!V[COD.v])COD.v=0;
  const G_=V[COD.v],[b,c]=G_[0],w=baseTodas(b),dr=COD.dr,x=dr||c,lin=JSON.parse(JSON.stringify(x.lineas||[])),info=conOrgInfo(es),T=()=>COD.ap==='solo'?G_:es,nomV=g=>{const n=g.flatMap(([y])=>S.proyectos.filter(p=>p.baseId===y.id).map(presLbl));return n.length?n.slice(0,3).join(', ')+(n.length>3?' y '+(n.length-3)+' más':''):g[0][0].nombre;};
  const viejo=!(x.lineas||[]).length&&+c.precio>0,de=c.tipoDe||clave,TL=(()=>{for(let n=1;;n++){const l=letras(n),k=de+'-'+l;if(!S.bases.some(y=>E.con(y,k)||E.ins(y,k))&&!S.proyectos.some(p=>(p.subIns||[]).some(i=>i.clave===k)))return {k,l};}})(),pinta=()=>keepScroll(render);
  m.innerHTML=`<div class="crumb"><a href="#" id="covm">Conceptos</a>${ed?'':` / <b>${esc(clave)}</b>`}</div><div class="fhead rech"><h1>${ed?`<span class="mono">${esc(clave)}</span>`:esc(x.desc)}</h1><span class="grow"></span><button type="button" class="back" id="covol">‹ Volver</button><button type="button" class="paco-button ghost" id="cohis" aria-expanded="${!!COD.his}">Historial</button>${ed&&!dr&&!viejo?`<button type="button" class="paco-button" data-cotipo>Crear tipo ${TL.l}</button>`:''}</div>
${V.length>1?`<div class="dfr covs"><div class="fld"><label for="cover">No es igual en todos los presupuestos. Ver el de</label><select class="paco-field no-lock" id="cover" ${dr?'disabled':''}>${V.map((g,k)=>`<option value="${k}" ${k===COD.v?'selected':''}>${esc(nomV(g))} · ${M(E.cdConcepto(g[0][0],clave))}</option>`).join('')}</select></div></div>`:''}
${ed?`<div class="dfr dtit"><div class="fld w3"><label for="codesc">Descripción</label>${titIn('codesc',x.desc)}</div><div class="fld w1"><label for="coudm">Unidad</label>${udmIn('id="coudm"',x.udm)}</div></div>`:''}
<div class="chm">${ed?'':`<span class="mono">${esc(clave)}</span><span>${esc(x.udm)}</span>`}<span>${nMat({...x,precio:c.precio})}</span><span>Costo directo <b>${info.dist?info.vals.slice(0,3).map(M).join(' y ')+' según el presupuesto':sinPrecioC(c)?'sin precio':M(info.modal)}</b></span>${c.tipoDe?`<span>Tipo de <a href="#" class="ulink" data-go='${G({v:'concepto',clave:c.tipoDe})}'>${esc(c.tipoDe)}</a></span>`:''}<span>${info.ps.length?'Usado en '+usoLk(info.ps).join(', '):'Ningún presupuesto lo usa'}</span></div>
${ed?'<p class="note">Tus cambios entran en los presupuestos abiertos que usan este concepto. Los aprobados no cambian.</p>':'<p class="note">Solo consulta: tu rol no cambia conceptos.</p>'}
${COD.his?histMat(b,c,c.lineas||[]):''}
${!(x.lineas||[]).length&&+c.precio>0?`<p class="note">Costo directo ${M(c.precio)}, capturado sin insumos. Se queda así hasta que agregues el primero; desde ahí sale de sus insumos.</p>`:''}<div id="apuw"></div><div id="coimp"></div>`;
  const sal=()=>{if(COD&&COD.dr){const e=$('#comsg');e.textContent='Tienes un cambio sin aplicar. Aplícalo o cancélalo antes de volver.';e.hidden=false;e.scrollIntoView({block:'nearest'});return;}go({v:'conceptosorg',q:COV.q,all:COV.all});scrollTo(0,COV.y||0);};
  $('#covol').onclick=sal;$('#covm').onclick=e=>{e.preventDefault();sal();};$('#cohis').onclick=()=>{COD.his=!COD.his;pinta();};const sv=$('#cover');if(sv)sv.onchange=()=>{COD.v=+sv.value;pinta();};
  const cambia=(que,a,d,fn)=>{const z=dr||{desc:c.desc,udm:c.udm,lineas:JSON.parse(JSON.stringify(c.lineas||[])),log:[]};fn(z);const y=/^Línea|^Matriz/.test(que)?-1:z.log.findIndex(q=>q[0]===que);if(y>=0)z.log[y]=[que,z.log[y][1],d];else z.log.push([que,a,d]);
    COD.dr=z.desc===c.desc&&z.udm===c.udm&&JSON.stringify(z.lineas)===JSON.stringify(c.lineas||[])?null:z;pinta();};
  apuMount($('#apuw'),w,lin,{ro:!ed,pend:!!dr,sinPU:true,udm:()=>x.udm,self:c,links:!dr,cd0:c.precio,cerrado:()=>x,aux:k=>go({v:'matriz',baseId:b.id,clave:k,de:{r:route(),t:clave}}),onChange:(q,a,d)=>{cambia(q,a,d,z=>{z.lineas=lin;});return false;}});
  if(!ed)return;const ds=$('#codesc'),us=$('#coudm');enterGuarda(ds);
  ds.onchange=()=>{const v=ds.value.trim();if(!v)return void campoErr(ds,'Pon la descripción');if(v!==x.desc)cambia('Descripción',x.desc,v,z=>{z.desc=v;});};us.onchange=()=>{const e=udmMal(us);if(e)return void campoErr(us,e);const v=udmVal(us.value);if(v!==x.udm)cambia('Unidad',x.udm,v,z=>{z.udm=v;});};
  const conF=y=>{const B={...y,insumos:[...y.insumos],conceptos:[...y.conceptos]};completaBase(B,w,x.lineas);return B;};
  const bit=()=>(dr?dr.log:[]).map(([que,antes,despues])=>({que,antes:String(antes),despues:String(despues)})).reverse();
  const falla=(z,hechas)=>{if(z.red){const e=$('#comsg');if(e){e.textContent=z.red;e.hidden=false;}else toast(z.red);return;}const L=dr?dr.log:[];if(COD)COD.dr=null;render();dialog(`<h2 class="paco-dialog-title">Tu cambio no se guardó${hechas?' en todos los presupuestos':''}</h2><p class="note">${esc(z.error)}</p>${L.length?`<div class="card"><table class="chqt"><thead><tr><th>Lo que ibas a guardar</th><th>Antes</th><th>Lo tuyo</th></tr></thead><tbody>${L.map(([q,a,d])=>`<tr><td>${esc(q)}</td><td>${esc(a)}</td><td><b>${esc(d)}</b></td></tr>`).join('')}</tbody></table></div>`:''}`,null,'');};
  // manda el concepto base por base; antes completa los insumos que a esa base le falten
  const manda=async(ids,fn)=>{if(m.inert)return false;m.inert=true;let n=0;try{if(dr)await udmGuarda(x.udm);for(const id of ids){const y=base(id);if(completaBase(y,w,x.lineas)&&!await save('base',y)){falla({red:'No se pudo guardar. Revisa tu conexión y vuelve a intentar'},n);return false;}const z=await guardaConcepto(base(id),fn(base(id)));if(z.red||z.error){falla(z,n);return false;}n++;}return true;}finally{m.inert=false;}};
  const tipoN=async()=>{const h=[...bit(),{que:'Creado',antes:'—',despues:'Copia de '+clave+', desde Conceptos'}];if(await manda(es.map(([y])=>y.id),()=>({op:'nuevo',clave:TL.k,de,desc:x.desc,udm:x.udm,lineas:JSON.parse(JSON.stringify(x.lineas||[])),hist:h,pres:[]}))){COD=null;go({v:'concepto',clave:TL.k},true);toast(`${TL.k} creado. ${clave} no cambió`);}};
  if(dr){const R=T().flatMap(([y])=>otrosCpt(conF(y),{id:null},clave,x)),n=R.filter(z=>!z.no).length,oc=T().reduce((s,[y])=>s+ocultosDe(y),0),cd0=E.cdConcepto(b,clave),cd1=E.cdC(conCpt(w,clave,x),{...c,...x});
    $('#coimp').innerHTML=`<div class="chimp cnc" role="status"><div class="grow"><b>${n?`Este cambio entra en ${n} presupuesto${n===1?' abierto':'s abiertos'}`:'Ningún presupuesto abierto cambia'}</b>${V.length>1?`<label class="ipres"><input type="checkbox" id="coap" ${COD.ap==='todos'?'checked':''}> También donde hoy es distinto (quedan iguales)</label>`:''}<table><tr><td>Costo directo</td><td class="num">${cd0===cd1?M(cd0)+' No cambia':`${M(cd0)} → <b>${M(cd1)}</b>`}</td></tr>${filasOtros(R,{id:null})}</table>${oc?`<p>También puede cambiar ${oc===1?'1 presupuesto de otro proyecto que no ves':oc+' presupuestos de otros proyectos que no ves'}.</p>`:''}${viejo?'':`<p>El tipo ${TL.l} deja el original como está.</p>`}<p id="comsg" class="falt" role="alert" hidden></p></div><button type="button" class="paco-button ghost" id="cono">Cancelar</button>${viejo?'':`<button type="button" class="paco-button" data-cotipo>Crear tipo ${TL.l}</button>`}<button type="button" class="paco-button primary" id="cosi">Aplicar</button></div>`;
    $('#cono').onclick=()=>{COD.dr=null;pinta();};const ap=$('#coap');if(ap)ap.onchange=()=>{COD.ap=ap.checked?'todos':'solo';pinta();};
    $('#cosi').onclick=async()=>{const H=bit(),nota=cd0!==cd1?[{que:'Costo directo, cambiado desde Conceptos',antes:M(cd0),despues:M(cd1)}]:[];if(await manda(T().map(([y])=>y.id),y=>{const k=E.con(y,clave);return {op:'edita',clave,desc:x.desc,udm:x.udm,lineas:JSON.parse(JSON.stringify(x.lineas)),previo:{desc:k.desc,udm:k.udm,lineas:k.lineas},hist:[...nota,...H],pres:historialOtros(otrosCpt(y,{id:null},clave,x),{nombre:'Conceptos'},clave)};})){if(COD)COD.dr=null;pinta();toast(n?`Aplicado en ${n} presupuesto${n===1?'':'s'}`:'Guardado');}};}
  m.querySelectorAll('[data-cotipo]').forEach(z=>z.onclick=tipoN);}
let COV={};
// v0.17.14 · porcentaje de un cargo: nuevo valor, base de cálculo y a qué matrices se aplica, con impacto en vivo
function cargoDlg(es){if(!puedeBase()){toast('Tu rol no cambia porcentajes');return;}const [b0,i]=es[0],clave=i.clave;
  const T=new Map();es.forEach(([b])=>E.tasas(b,clave).forEach(([v,n])=>T.set(v,(T.get(v)||0)+n)));const TS=[...T].sort((a,c)=>c[1]-a[1]),nT=TS.reduce((s,x)=>s+x[1],0);
  const hoyT=i.pct!=null?+i.pct:(TS[0]||[0])[0],sb0=E.sobreDe(null,i),mz=n=>n+' matri'+(n===1?'z':'ces');
  const ps=es.flatMap(([b])=>S.proyectos.filter(p=>p.baseId===b.id).map(p=>[p,b]));
  const ovs=ps.filter(([p])=>!soloLectura(p)&&Object.values(p.overrides||{}).some(o=>(o.lineas||[]).some(l=>l.clave===clave))).length;
  const lins=()=>es.flatMap(([b])=>[...b.conceptos.map(c=>c.lineas),...b.insumos.map(x=>x.receta||[])]).flatMap(L=>L.filter(l=>l.clave===clave));
  // cambia líneas e insumo; regresa cómo deshacerlo
  const poner=(v,sb,ap)=>{const LS=lins(),old=LS.map(l=>[l,l.cantidad,l.sobre]),oi=es.map(([,j])=>[j,j.pct,j.sobre]);
    LS.forEach(l=>{const era=E.sobreDe(l,i);if(ap==='todas'||(ap!=='nuevas'&&+l.cantidad===+ap)){l.cantidad=v;delete l.sobre;}else if(era!==sb)l.sobre=era;else delete l.sobre;});es.forEach(([,j])=>{j.pct=v;j.sobre=sb;});
    return ()=>{old.forEach(([l,q,s])=>{l.cantidad=q;if(s===undefined)delete l.sobre;else l.sobre=s;});oi.forEach(([j,p,s])=>{if(p===undefined)delete j.pct;else j.pct=p;if(s===undefined)delete j.sobre;else j.sobre=s;});};};
  const t0=ps.map(([p,b])=>calcP(b,p).total);
  const d=dialog(`<h2 class="paco-dialog-title">Porcentaje · ${esc(clave)}</h2><p class="note">${esc(i.desc)} · ${TS.length?'hoy '+TS.slice(0,4).map(([v,n])=>'<b>'+PC(v)+'</b> en '+mz(n)).join(', '):'todavía no se usa en ninguna matriz'}</p>
<div class="fld"><label>Porcentaje (%)</label><input class="paco-field" name="pct" type="number" step="any" min="0" value="${E.pct(hoyT)}"></div>
<div class="fld"><label>Se calcula sobre</label><select class="paco-field" name="sobre">${sobreOpts(sb0)}</select></div>
<div class="fld"><label>Aplicar en</label><select class="paco-field" name="ap">${TS.length>1?TS.slice(0,4).map(([v,n])=>`<option value="${v}">${n===1?'La matriz que hoy trae':'Las '+n+' matrices que hoy traen'} ${PC(v)}</option>`).join(''):''}${nT?`<option value="todas">${nT===1?'La matriz que lo usa':'Todas las matrices que lo usan ('+nT+')'}</option>`:''}<option value="nuevas">Solo matrices nuevas</option></select></div>${clasHTML(i)}
<h2 style="font-size:16px">Dónde impacta</h2><div id="imp" class="card"></div>${ovs?`<p class="note">${ovs===1?'Un presupuesto tiene':ovs+' presupuestos tienen'} matrices ajustadas solo para el proyecto. Esas conservan su porcentaje.</p>`:''}<h2 style="font-size:16px">Historial</h2>${hist(b0,clave,i.creado)}`,async fd=>{
    const v=E.dePct(+fd.pct);if(String(fd.pct).trim()===''||!(v>=0))return campoErr($d('pct'),'Pon un porcentaje válido');if(!clasOk(d))return false;
    poner(v,fd.sobre,fd.ap);const txt=(p,s)=>PC(p)+' de '+E.SOBRE[s].toLowerCase(),don=fd.ap==='todas'?'todas las matrices':fd.ap==='nuevas'?'solo matrices nuevas':'matrices con '+PC(+fd.ap);
    es.forEach(([b])=>audit(b,clave,'Porcentaje ('+don+')',txt(fd.ap==='todas'||fd.ap==='nuevas'?hoyT:+fd.ap,sb0),txt(v,fd.sobre)));
    const mov=[];for(const[n,[p,b]]of ps.entries()){const t=calcP(b,p).total;if(t!==t0[n]&&anotaP(p)){mov.push(['proy',p]);p.historial.unshift({fecha:hoy(),ts:ahora(),quien:QUIEN,item:clave,que:'Porcentaje de cargo recalculado',antes:M(t0[n]),despues:M(t)});}}
    if(!await saveAll([...es.map(([b])=>['base',b]),...mov]))return;toast('Porcentaje aplicado');render();},'Aplicar');
  const $d=n=>d.querySelector('[name='+n+']');
  const upd=()=>{const v=E.dePct(+$d('pct').value);if(!(v>=0))return;const un=poner(v,$d('sobre').value,$d('ap').value);let t1;try{t1=ps.map(([p,b])=>calcP(b,p).total);}finally{un();}
    d.querySelector('#imp').innerHTML=`<table class="impc"><tr><th>Presupuesto</th><th class="num">Antes</th><th class="num">Después</th><th class="num">Dif.</th></tr>${ps.map(([p],n)=>{const x=E.r(t1[n]-t0[n]);return `<tr class="tot"><td>${esc(p.nombre)} · ${esc(p.version||'')}${soloLectura(p)?' <span class="muted">precios congelados</span>':''}</td><td class="num">${M(t0[n])}</td><td class="num">${M(t1[n])}</td><td class="num"><span class="${x>0?'pos':x<0?'neg':''}">${x>0?'+':''}${M(x)}</span></td></tr>`;}).join('')||'<tr><td colspan=4 class="muted">No se usa en ningún presupuesto.</td></tr>'}</table>`;};
  let tm;$d('pct').oninput=()=>{clearTimeout(tm);tm=setTimeout(()=>d.isConnected&&d.open&&upd(),200);};$d('sobre').onchange=$d('ap').onchange=upd;upd();clasBind(d,b0,i);return d;}
function precioOrg(es){const x=insOrgInfo(es),i=x.i,fuera=new Set();
  if(i.mo||(i.receta&&i.receta.length)){go({v:'insumo',baseId:x.b.id,clave:i.clave,org:1});return;}if(!puedeBase()){toast('Tu rol no cambia precios');return;}if(i.udm==='(%)tr')return cargoDlg(es);
  // v0.18 · con precios distintos se cambia un presupuesto a la vez; igualarlos todos se elige aparte
  const EP=es.filter(([,j])=>!j.mo&&!(j.receta&&j.receta.length)),nomB=bb=>S.proyectos.filter(y=>y.baseId===bb.id).map(y=>y.nombre).join(', ')||bb.nombre||bb.id;const vg=S.proyectos.filter(y=>y.vigente).map(y=>y.baseId);const n0=Math.max(0,EP.findIndex(([bb])=>vg.includes(bb.id)));
  const ap=()=>{const s=d.querySelector('[name=ap]');return !s||s.value==='todas'?EP:[EP[+s.value]];};
  const d=dialog(`<h2 class="paco-dialog-title">Nuevo precio · ${esc(i.clave)}</h2><p class="note">${esc(i.desc)}${x.dist?' · hoy tiene precios distintos según el presupuesto':''}</p>
${x.dist?`<div class="fld"><label>Aplicar en</label><select class="paco-field" name="ap">${EP.map(([bb,j],n)=>`<option value="${n}" ${n===n0?'selected':''}>Solo ${esc(nomB(bb))} · hoy ${M(j.precio)}</option>`).join('')}<option value="todas">Igualar el precio en todos</option></select></div>`:''}
${pactFld(x.dist?EP[n0][1].precio:x.modal,x.dist?EP[n0][1]:i)}<div class="fld"><label>Precio nuevo</label><input class="paco-field" name="precio" type="number" step="0.01" min="0" value=""></div>${provFld(pAct(x.dist?EP[n0][1]:i)?.nombre)}${COMENT_FLD}
${clasHTML(i)}<h2 style="font-size:16px">Dónde impacta</h2><div id="imp" class="card"></div>${precHistHTML(es)}`,async fd=>{
    const pi_=d.querySelector('[name=precio]'),mal=precioMal(pi_);if(mal)return campoErr(pi_,mal);if(!clasOk(d)||!algunPres(d))return false;const p=+fd.precio,LS=ap(),pr1=canonProv(fd.prov),tocado=pvi.dataset.toc;const nota=(fd.nota||'').trim();
    for(const[b,j]of LS)if(!await apartar(b,j,fuera))return;
    const mov=[];for(const[b,j]of LS){const ps=S.proyectos.filter(y=>y.baseId===b.id),tot0=ps.map(y=>calcP(b,y).total);
      ponPrecio(b,j,p,tocado||LS.length===1?pr1:pAct(j)?.nombre||'',{nota,que:'Precio (Insumos org)',hoyF:1});
      ps.forEach((y,n)=>{const t=calcP(b,y).total;if(t!==tot0[n]&&anotaP(y)){mov.push(['proy',y]);y.historial.unshift({fecha:hoy(),ts:ahora(),quien:QUIEN,item:j.clave,que:'Precio de insumo recalculado (Insumos org)',antes:M(tot0[n]),despues:M(t)});}});}
    if(!await saveAll([...LS.map(([b])=>['base',b]),...mov]))return;
    toast(LS.length===1&&x.dist?'Precio aplicado en '+nomB(LS[0][0]):'Precio aplicado');render();},'Aplicar');
  const upd=()=>{const v=+d.querySelector('[name=precio]').value;const df=(a,c)=>{const y=E.r(c-a);return `<span class="${y>0?'pos':y<0?'neg':''}">${y>0?'+':''}${M(y)}</span>`;};let rows='';
    if(!(v>0)){d.querySelector('#imp').innerHTML=SINP;return;}for(const[b,j]of ap()){const im=impactoPrecio(b,j.clave,v);rows+=im.proys.map(y=>`<tr class="tot"><td>${presTd(y,fuera)}</td><td class="num">${M(y.antes)}</td><td class="num">${M(presFin(y,fuera))}</td><td class="num">${df(y.antes,presFin(y,fuera))}</td></tr>`).join('');}
    d.querySelector('#imp').innerHTML=`<table class="impc"><tr><th>Presupuesto</th><th class="num">Antes</th><th class="num">Después</th><th class="num">Dif.</th></tr>${rows||'<tr><td colspan=4 class="muted">No se usa en ningún presupuesto.</td></tr>'}</table>${otrosTx(ap().map(z=>z[0]))}`;};eligePres(d,fuera,()=>upd());
  const pvi=d.querySelector('[name=prov]');pvi.addEventListener('input',()=>{pvi.dataset.toc=1;});let tm;d.querySelector('[name=precio]').oninput=()=>{clearTimeout(tm);tm=setTimeout(()=>d.isConnected&&d.open&&upd(),150);};
  const sa=d.querySelector('[name=ap]');if(sa)sa.onchange=()=>{const j=sa.value==='todas'?null:EP[+sa.value][1];d.querySelector('.pact').innerHTML=pactHTML(j?j.precio:null,j);if(!pvi.dataset.toc)pvi.value=j?pAct(j)?.nombre||'':'';upd();};upd();clasBind(d,x.b,i);d.querySelector('[name=precio]').focus();return d;}
// ---------- Catálogos (v0.12, igual que FIMA Control) ----------
// v0.20 · categorías de la organización: la unión de las de cada presupuesto, por nombre
function catsOrg(){const m=new Map();for(const b of S.bases){for(const c of catsOf(b)){if((c.io||'Egreso')!=='Egreso'||c.nombre==='Por asignar')continue;const s=m.get(c.nombre)||m.set(c.nombre,new Set()).get(c.nombre);c.subs.forEach(x=>s.add(x.nombre));}
    for(const i of b.insumos)if(i.cat&&i.cat!=='Por asignar'){const c=catsOf(b).find(x=>x.nombre===i.cat);if(c&&(c.io||'Egreso')!=='Egreso')continue;const s=m.get(i.cat)||m.set(i.cat,new Set()).get(i.cat);if(i.sub)s.add(i.sub);}}return m;}
// renombra, agrega y quita en todas las bases; los insumos siguen a su subcategoría. L = [{de,a}] (de vacío = nueva). Un presupuesto aprobado no se reescribe: lee la categoría de la base (E.clasif)
async function catGuardar(c0,n,L,quit){const M=new Map(L.filter(x=>x.de).map(x=>[x.de,x.a]));
  for(const b of S.bases){const C=catsOf(b);let c=C.find(x=>x.nombre===c0),ch=false;if(!c){c={id:E.uid(),nombre:c0,io:'Egreso',subs:[]};C.push(c);ch=true;}
    for(const i of b.insumos){if(i.cat!==c0)continue;const s=M.get(i.sub);if(s&&s!==i.sub){audit(b,i.clave,'Subcategoría',i.sub,s);i.sub=s;ch=true;}if(n!==c0){audit(b,i.clave,'Categoría',i.cat,n);i.cat=n;ch=true;}}
    const v0=JSON.stringify([c.nombre,c.subs.map(x=>x.nombre)]),resto=c.subs.filter(x=>!M.has(x.nombre)&&!quit.includes(x.nombre)&&!L.some(y=>y.a===x.nombre));
    c.subs=[...L.map(x=>({id:(c.subs.find(y=>y.nombre===x.de)||{}).id||E.uid(),nombre:x.a})),...resto];c.nombre=n;if(ch||JSON.stringify([c.nombre,c.subs.map(x=>x.nombre)])!==v0){if(!await save('base',b))return false;}}
  for(const p of S.proyectos){if(soloLectura(p)||!puedeEditarP(p))continue;let ch=0;(p.subIns||[]).forEach(i=>{if(i.cat!==c0)return;const s=M.get(i.sub);if(s&&s!==i.sub){i.sub=s;ch=1;}if(n!==c0){i.cat=n;ch=1;}});if(ch&&!await save('proy',p,1))return false;}return true;}
// hoja de categoría: un renglón por subcategoría con los insumos que la usan
function catDlg(c0,nom){const nueva=!c0,subs=nueva?[]:[...(catsOrg().get(c0)||[])],I=[...insOrgMapa().values()].map(e=>e[0][1]),usa=s=>I.filter(i=>i.cat===c0&&i.sub===s).length,quit=[];let L=subs.map(s=>({de:s,a:s,n:usa(s)}));if(nueva)L=[{de:'',a:'',n:0}];
  const d=dialog(`<h2 class="paco-dialog-title">${nueva?'Nueva categoría':'Editar '+esc(nomCat(c0))}</h2><div class="fld"><label>Nombre</label><input class="paco-field" name="n" maxlength="60" autocomplete="off" value="${esc(nueva?nom||'':nomCat(c0))}"></div><div class="card"><table class="cted"><thead><tr><th>Subcategoría</th><th class="num">Insumos</th><th></th></tr></thead><tbody></tbody></table></div><div class="bar"><button type="button" class="paco-button" id="ctmas">+ Subcategoría</button></div>${nueva?'':'<p class="note">Si cambias un nombre, sus insumos cambian con él. También en los presupuestos aprobados; sus precios y totales no cambian.</p>'}`,async()=>{
    const fn=d.querySelector('[name=n]'),n0=fn.value.replace(/\s+/g,' ').trim(),n=!nueva&&n0===nomCat(c0)?c0:n0;if(!n0)return campoErr(fn,'Pon un nombre');
    const ya=[...catsOrg().keys(),'Por asignar'].find(x=>x!==c0&&(normT(x)===normT(n)||normT(nomCat(x))===normT(n)));if(ya){campoErr(fn,nomCat(ya)+' ya existe. ');if(ya!=='Por asignar'){const a=document.createElement('button');a.type='button';a.className='lnkb';a.textContent='Abrirla';a.onclick=()=>{d.close('cancel');go({v:'categorias',open:ya},true);};fn.parentElement.querySelector('.ferr').append(a);}return false;}
    const R=L.map((x,k)=>({...x,a:x.a.replace(/\s+/g,' ').trim(),el:d.querySelector(`[data-sn="${k}"]`)})).filter(x=>x.a||x.de),vis=new Set();if(!R.length)return campoErr(d.querySelector('[data-sn]')||fn,'Pon al menos una subcategoría');
    for(const x of R){if(!x.a)return campoErr(x.el,'Pon un nombre');if(vis.has(normT(x.a)))return campoErr(x.el,'Está repetida');vis.add(normT(x.a));}
    if(await catGuardar(c0||n,n,R,quit)){history.replaceState({r:{...route(),open:n,q:''}},'');toast(nueva?'Categoría creada':'Guardada');render();}},nueva?'Crear':'Guardar');
  const pinta=foc=>{d.querySelector('.cted tbody').innerHTML=L.map((x,k)=>`<tr><td><input class="paco-field" data-sn="${k}" maxlength="60" autocomplete="off" value="${esc(x.a)}" aria-label="Subcategoría ${k+1}" ${x.de?'':'placeholder="Nombre de la subcategoría"'}></td><td class="num">${x.n||'<span class="muted">0</span>'}</td><td class="num">${x.n?'<span class="muted">En uso</span>':`<button type="button" class="lnkb" data-sq="${k}">Quitar</button>`}</td></tr>`).join('');
    d.querySelectorAll('[data-sn]').forEach(x=>{x.oninput=()=>{L[+x.dataset.sn].a=x.value;};x.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$m.click();}};});d.querySelectorAll('[data-sq]').forEach(x=>x.onclick=()=>{const [y]=L.splice(+x.dataset.sq,1);if(y.de)quit.push(y.de);pinta();});if(foc)d.querySelector(`[data-sn="${L.length-1}"]`).focus();};
  const $m=d.querySelector('#ctmas');$m.onclick=()=>{L.push({de:'',a:'',n:0});pinta(1);};pinta();return d;}
function categorias(r,m){const ed=puedeBase(),C=catsOrg(),q=normT(r.q),I=[...insOrgMapa().values()].map(e=>e[0][1]);
  // costo directo de cada categoría en los presupuestos en uso
  const CD=new Map(),SB=new Map();let nP=0;S.obras.filter(veObra).forEach(o=>{const p=presDe(o).find(x=>x.vigente);if(!p||cliCerrado(p))return;nP++;E.porCat(E.explosion(baseDe(p),p)).G.forEach(z=>{CD.set(z.k,E.r((CD.get(z.k)||0)+z.t));z.subs.forEach(s=>SB.set(z.k+'|'+s.k,E.r((SB.get(z.k+'|'+s.k)||0)+s.t)));});});
  const hit=s=>q&&normT(s).includes(q),L=[...C].map(([k,s])=>({k,subs:[...s].sort((a,z)=>a.localeCompare(z,'es')),n:I.filter(i=>i.cat===k).length,t:CD.get(k)||0})).filter(c=>!q||hit(nomCat(c.k))||c.subs.some(hit)).sort((a,z)=>z.t-a.t||nomCat(a.k).localeCompare(nomCat(z.k),'es'));
  const nsc=I.filter(sinCat).length,tsc=CD.get('Sin clasificar')||0,mk=s=>hit(s)?`<mark>${esc(s)}</mark>`:esc(s),col=ed?5:4;
  m.innerHTML=`<h1>Categorías</h1><div class="bar">${lupa(r,'Buscar categoría o subcategoría')}<span class="grow"></span>${ed?`<button class="paco-button solo-e" id="cimp">Importar CSV</button><button class="paco-button primary" id="cnew">+ Nueva categoría</button>`:''}</div>
${nsc&&!q?`<div class="card pqenp falta"><div><b>${nsc} insumo${nsc===1?'':'s'} sin clasificar${tsc?': '+M(tsc):''}</b><div class="muted">Les falta categoría o subcategoría.</div></div><span class="grow"></span>${ed?`<button class="paco-button" data-go="${G({v:'insumosorg',cat:SINCAT})}">Clasificar</button>`:''}</div>`:''}
<div class="card"><table class="ctt"><thead><tr><th>Categoría</th><th class="num">Insumos</th><th class="num">Costo directo</th>${ed?'<th></th>':''}</tr></thead><tbody>${L.map(c=>{const op=q?c.subs.some(hit)||r.open===c.k:r.open===c.k;return `<tr class="ctr" data-xo="${esc(c.k)}"><td><button class="ib pqtg" aria-expanded="${op}" aria-label="${op?'Cerrar':'Abrir'} ${esc(nomCat(c.k))}">${SVG(op?ICO.abajo:ICO.der,14)}</button><b>${mk(nomCat(c.k))}</b> <span class="muted">${c.subs.length} subcategoría${c.subs.length===1?'':'s'}</span></td><td class="num">${c.n?`<a href="#" data-go="${G({v:'insumosorg',cat:c.k})}">${c.n}</a>`:'<span class="muted">0</span>'}</td><td class="num">${c.t?n2(c.t):'<span class="muted">0.00</span>'}</td>${ed?`<td class="num"><button class="paco-button" data-ced="${esc(c.k)}">Editar</button></td>`:''}</tr>`+(op?c.subs.map(s=>{const n=I.filter(i=>i.cat===c.k&&i.sub===s).length,t=SB.get(c.k+'|'+s)||0;return `<tr class="cts"><td>${mk(s)}</td><td class="num">${n?`<a href="#" data-go="${G({v:'insumosorg',cat:c.k,sub:s})}">${n}</a>`:'<span class="muted">0</span>'}</td><td class="num">${t?n2(t):'<span class="muted">0.00</span>'}</td>${ed?'<td></td>':''}</tr>`;}).join('')+(ed?`<tr class="cts"><td colspan="${col-1}"><span class="ctad"><input class="paco-field" data-ns="${esc(c.k)}" maxlength="60" autocomplete="off" placeholder="Agregar subcategoría" aria-label="Agregar subcategoría a ${esc(nomCat(c.k))}"><button class="paco-button" data-na="${esc(c.k)}">Agregar</button></span></td></tr>`:''):'');}).join('')||`<tr><td colspan="${col}" class="muted">${q?`Nada con «${esc(r.q)}».${ed?` <button class="lnkb" id="ccre">Crear la categoría ${esc(r.q.trim())}</button>`:''}`:'Aún no hay categorías.'}</td></tr>`}</tbody></table></div>
<p class="note">El costo directo suma ${nP===1?'el presupuesto en uso':'los '+nP+' presupuestos en uso, uno por proyecto'}.</p>`;
  bindLupa(r);const abre=k=>keepScroll(()=>{history.replaceState({r:{...r,open:r.open===k?null:k}},'');render();});m.querySelectorAll('.ctr').forEach(x=>x.onclick=e=>{if(e.target.closest('a,[data-ced]'))return;abre(x.dataset.xo);m.querySelector(`[data-xo="${CSS.escape(x.dataset.xo)}"] .pqtg`)?.focus({preventScroll:true});});
  if(!ed)return;$('#cnew').onclick=()=>catDlg('');const z=$('#ccre');if(z)z.onclick=()=>catDlg('',r.q.trim());m.querySelectorAll('[data-ced]').forEach(x=>x.onclick=()=>catDlg(x.dataset.ced));
  m.querySelectorAll('[data-na]').forEach(x=>{const k=x.dataset.na,i=m.querySelector(`[data-ns="${CSS.escape(k)}"]`);i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();x.click();}};x.onclick=async()=>{const n=i.value.replace(/\s+/g,' ').trim(),ya=[...C.get(k)].find(s=>normT(s)===normT(n));if(!n)return campoErr(i,'Pon un nombre');if(ya)return campoErr(i,ya+' ya existe');if(await catAlta(k,n)){toast(n+' creada');keepScroll(render);m.querySelector(`[data-ns="${CSS.escape(k)}"]`)?.focus({preventScroll:true});}};});
  $('#cimp').onclick=()=>{const inp=document.createElement('input');inp.type='file';inp.accept='.csv,text/csv';inp.onchange=async()=>{const rows=parseCSV(await inp.files[0].text());let n=0;for(const b of S.bases){const B=catsOf(b);let k=0;for(const x of rows){const cn=(x[0]||'').trim(),sn=(x[1]||'').trim();if(!cn||/^categor/i.test(cn))continue;let c=B.find(y=>normT(y.nombre)===normT(cn)||normT(nomCat(y.nombre))===normT(cn));if(!c){c={id:E.uid(),nombre:cn,io:'Egreso',subs:[]};B.push(c);k++;}if(sn&&!c.subs.some(y=>normT(y.nombre)===normT(sn))){c.subs.push({id:E.uid(),nombre:sn});k++;}}if(k&&!await save('base',b))return;n=Math.max(n,k);}toast(n+' agregadas');render();};inp.click();};}


// ---------- v0.21 · la unidad se escribe en su campo, con las que ya existen como sugerencia; una nueva se crea al guardar ----------
const udmTodas=()=>{const m=new Map(E.UDM.filter(u=>u[0]!=='(%)tr').map(u=>[u[0].toLowerCase(),u]));S.bases.forEach(b=>[...b.insumos,...b.conceptos].forEach(x=>{const k=String(x.udm||'').toLowerCase();if(k&&k!=='(%)tr'&&!m.has(k))m.set(k,[x.udm,'']);}));return m;};
const udmIn=(at,v='')=>`<input class="paco-field" ${at} data-udm list="udms" value="${esc(v)}" maxlength="12" autocomplete="off" autocapitalize="off" spellcheck="false">`;
const udmVal=t=>{t=String(t||'').trim();const k=udmTodas().get(t.toLowerCase());return k?k[0]:t;};
const udmMal=i=>!i.value.trim()?'Pon la unidad':i.value.trim()==='(%)tr'?'Esa unidad es solo para cargos':false;
async function udmGuarda(u){if(!u||u==='(%)tr'||E.UDM.some(x=>x[0].toLowerCase()===u.toLowerCase()))return;if(!esAdmin())return;CFG.unidades=[...CFG.unidades.map(x=>[...x]),[u,u]];CFG.historial=[...histCfg([['Unidad nueva','',u]]),...(CFG.historial||[])].slice(0,500);aplicarCfg();await save('config',CFG,1);}
document.addEventListener('focusin',e=>{if(!e.target.matches||!e.target.matches('[data-udm]'))return;let l=document.getElementById('udms');if(!l){l=document.createElement('datalist');l.id='udms';document.body.append(l);}l.innerHTML=[...udmTodas().values()].map(([u,n])=>`<option value="${esc(u)}">${esc(n)}</option>`).join('');});
document.addEventListener('input',e=>{const i=e.target;if(!i.matches||!i.matches('[data-udm]'))return;let h=i.parentElement.querySelector('.udmh');const v=i.value.trim(),nv=v&&v!=='(%)tr'&&!udmTodas().has(v.toLowerCase());if(!nv){if(h)h.remove();return;}if(!h){h=document.createElement('small');h.className='sec udmh';i.parentElement.append(h);}h.textContent='Unidad nueva';});
document.addEventListener('change',e=>{const i=e.target;if(i.matches&&i.matches('[data-udm]')){const v=udmVal(i.value);if(v!==i.value)i.value=v;}},true);
// ---------- Configuración de la organización (solo Admin edita; el backend lo valida) ----------
const UDM0=E.UDM.map(u=>[...u]);
const CFG0=()=>({id:'org',nombre:ORG,rfc:'',direccion:'',logo:'',iva:16,pie:{io:E.PIE0.io,ic:E.PIE0.ic,fin:E.PIE0.fin,util:E.PIE0.util,adic:E.PIE0.adic},unidades:UDM0.map(u=>[...u]),claves:{prefijo:'',sep:'-',digitos:3},diasViejo:90});
let CFG=CFG0();
function aplicarCfg(){window.FIMA_CFG=CFG;E.UDM=CFG.unidades;E.PIEORG={...CFG.pie,iva:CFG.iva};}
const udmUsos=u=>{let n=0;S.bases.forEach(b=>{b.insumos.forEach(i=>{if(i.udm===u)n++;});b.conceptos.forEach(c=>{if(c.udm===u)n++;});});return n;};
// formato de claves: <letra de tipo><prefijo><familia><separador><consecutivo>
// b = una base o varias: el consecutivo sigue al más alto y la clave no existe en ninguna. mas = claves que todavía no se guardan
function claveSug(b,tipo,fam,mas=[]){const k=CFG.claves,BB=[].concat(b),pre=tipo+(k.prefijo||'')+(fam||'').toUpperCase()+(k.sep||''),ya=new Set(mas);BB.forEach(y=>[...y.insumos,...y.conceptos].forEach(x=>ya.add(String(x.clave))));let mx=0;
  ya.forEach(c=>{if(c.startsWith(pre)){const m=c.slice(pre.length).match(/^\d+/);if(m&&+m[0]<1e6)mx=Math.max(mx,+m[0]);}});
  let c;do c=pre+String(++mx).padStart(+k.digitos||1,'0');while(ya.has(c));return c;}
// v0.23.1 · clave propuesta en toda alta: sigue al tipo y a la descripción hasta que alguien la escribe. Si se borra, se vuelve a proponer
// o = {bases, tipo:()=>'1', desc:()=>texto}. Regresa la función que la actualiza
function claveViva(i,o,mano){i.classList.add('mono');i.spellcheck=false;i.autocomplete='off';let m=!!mano;const sug=()=>{if(m)return;const d=o.desc().trim();i.value=claveSug(o.bases,o.tipo(),famTxt(d)||'GEN');};
  i.addEventListener('input',()=>{m=!!i.value.trim();});i.addEventListener('blur',()=>{if(!i.value.trim()){m=false;sug();i.dispatchEvent(new Event('change',{bubbles:true}));}});sug();return sug;}
// v0.23 · qué cambió contra lo guardado: alimenta la barra de cambios y el historial
const PIEL=[['io','Indirectos de oficina'],['ic','Indirectos de campo'],['fin','Financiamiento'],['util','Utilidad'],['adic','Cargos adicionales']];
function cfgCambios(a,z){const out=[],c=(l,x,y)=>{if(String(x??'')!==String(y??''))out.push([l,String(x??'')||'vacío',String(y??'')||'vacío']);};c('Razón social',a.nombre,z.nombre);c('RFC',a.rfc,z.rfc);c('Dirección',a.direccion,z.direccion);if((a.logo||'')!==(z.logo||''))out.push(['Logo',a.logo?'con logo':'sin logo',z.logo?'logo nuevo':'sin logo']);
  c('IVA',a.iva+'%',z.iva+'%');PIEL.forEach(([k,l])=>c(l,a.pie[k]+'%',z.pie[k]+'%'));const A=new Map(a.unidades.map(u=>[u[0],u[1]])),vis=new Set();z.unidades.forEach(([k,n,de])=>{const o=de===undefined?(A.has(k)?k:''):de;if(!o||!A.has(o)){out.push(['Unidad nueva','',(k||'sin clave')+(n&&n!==k?' · '+n:'')]);return;}vis.add(o);if(o!==k)out.push(['Unidad renombrada',o,k||'sin clave']);else if(A.get(o)!==n)out.push(['Nombre de la unidad '+k,A.get(o),n]);});a.unidades.forEach(([k])=>{if(!vis.has(k))out.push(['Unidad borrada',k,'']);});
  c('Prefijo de claves',a.claves.prefijo,z.claves.prefijo);c('Separador de claves',a.claves.sep||'ninguno',z.claves.sep||'ninguno');c('Dígitos de claves',a.claves.digitos,z.claves.digitos);c('Precio viejo después de (días)',a.diasViejo,z.diasViejo);return out;}
const histCfg=L=>L.map(([que,antes,despues])=>({fecha:hoy(),ts:ahora(),quien:QUIEN,item:'Configuración',que,antes,despues}));
function configView(r,m){const ed=esAdmin(),c=CFG,n=CFG_DRAFT||{...conSN(structuredClone(CFG),CFG),unidades:CFG.unidades.map(([u,x])=>[u,x,u])},dis=ed?'':'disabled',ab=k=>CFGAB.has(k)?'open':'';
  const HG=[...(CFG.historial||[]),...((MO&&MO.historial)||[]).map(x=>({...x,item:'Mano de obra · '+x.item}))].sort((x,y)=>String(y.ts||y.fecha||'').localeCompare(String(x.ts||x.fecha||'')));
  // CEL-21 · en celular cada sección se abre al tocarla
  const sec=(k,t,c)=>mob()?`<details class="card cfpd cfgs" data-cfd="${k}" ${ab(k)}><summary><b>${t}</b></summary>${c}</details>`:`<section class="card cfgs"><h3>${t}</h3>${c}</section>`;
  m.innerHTML=`<div class="crumb">Organización · ${esc(n.nombre||ORG)}</div><h1>Configuración</h1>
<p class="note">${ed?'Lo que cambies aquí aplica a toda la organización.':'Solo un Admin cambia la configuración.'}</p><div id="cf-bar"></div>
<div class="cfg1 no-lock">
${sec('datos','Datos de la constructora',`<p class="muted">Salen en el encabezado de los Excel y PDF.</p>
<div class="dfr g12"><div class="fld s4"><label>Razón social</label><input class="paco-field" id="cf-nombre" value="${esc(n.nombre)}" ${dis}></div><div class="fld s3"><label>RFC</label><input class="paco-field" id="cf-rfc" maxlength="13" value="${esc(n.rfc)}" ${dis}></div><div class="fld s5"><label>Dirección</label><input class="paco-field" id="cf-dir" value="${esc(n.direccion)}" ${dis}></div></div>
<div class="logorow">${n.logo?`<img src="${n.logo}" alt="Logo" class="logoprev">`:'<span class="muted">Sin logo</span>'}${ed?`<input type="file" id="cf-logo" accept="image/png,image/jpeg" hidden><button class="paco-button" id="cf-logob" type="button">${n.logo?'Cambiar':'Subir'} logo</button>${n.logo?'<button class="paco-button ghost" id="cf-logox" type="button">Quitar</button>':''}<span class="muted">PNG o JPG, máximo 300 KB</span>`:''}</div>`)}
${sec('pie','Pie de precio',`<p class="muted">Lo copian los proyectos nuevos; los ya creados no cambian. Factor de sobrecosto <b id="cf-fsc">${E.fsc(n.pie).toFixed(4)}</b></p>
<div class="dfr gf">${PIEL.map(([k,l])=>`<div class="fld"><label>${l}</label>${unq(`<input class="paco-field num" type="number" step="0.01" min="0" data-pie="${k}" value="${n.pie[k]}" aria-label="${l}" ${dis}>`,'%')}</div>`).join('')}<div class="fld"><label>IVA</label>${unq(`<input class="paco-field num" type="number" step="0.01" min="0" id="cf-iva" value="${n.iva}" aria-label="IVA" ${dis}>`,'%')}</div></div>`)}
${sec('claves','Precios viejos y claves',`<div class="dfr gf"><div class="fld"><label>Precio viejo después de</label>${unq(`<input class="paco-field num" type="number" min="1" id="cf-dias" value="${n.diasViejo}" aria-label="Días" ${dis}>`,'días')}</div><div class="fld"><label>Prefijo de claves</label><input class="paco-field" id="cf-pre" maxlength="6" value="${esc(n.claves.prefijo)}" ${dis}></div><div class="fld"><label>Separador</label><select class="paco-field" id="cf-sep" ${dis}>${[['-','Guion -'],['.','Punto .'],['_','Guion bajo _'],['','Ninguno']].map(([v,l])=>`<option value="${v}" ${v===n.claves.sep?'selected':''}>${l}</option>`).join('')}</select></div><div class="fld"><label>Dígitos</label><input class="paco-field num" type="number" min="1" max="6" id="cf-dig" value="${n.claves.digitos}" ${dis}></div></div>
<p class="muted">En Insumos, el filtro de tipo trae <a href="#" data-go="${G({v:'insumosorg',f:'viejo'})}">Precio de más de ${CFG.diasViejo} días</a>. Una clave nueva se ve así: <b class="mono" id="cf-ej"></b></p>`)}
<details class="card cfpd" data-cfd="udm" ${ab('udm')}><summary><b>Unidades de medida</b><span class="muted">${n.unidades.length} unidades</span></summary>
<table class="cfgt cfu"><tr><th>Clave</th><th>Nombre</th><th class="num">En uso</th><th></th></tr>${n.unidades.map(([u,x],i)=>{const k=udmUsos(u);return `<tr><td><input class="paco-field" data-uk="${i}" value="${esc(u)}" aria-label="Clave" ${dis}></td><td><input class="paco-field" data-un="${i}" value="${esc(x)}" aria-label="Nombre" ${dis}></td><td class="num">${k||'<span class="muted">—</span>'}</td><td class="num">${ed&&!k?`<button class="lnkb" data-udel="${i}">Borrar</button>`:''}</td></tr>`;}).join('')}</table>${ed?'<button class="paco-button" id="cf-uadd" type="button">+ Unidad</button>':''}</details>
<details class="card cfpd" data-cfd="hist" ${ab('hist')}><summary><b>Historial</b><span class="muted">${HG.length} cambio${HG.length===1?'':'s'} de configuración y mano de obra</span></summary>${histHTML(HG.slice(0,200),{imp:false})}</details>
</div>`;
  const v=id=>m.querySelector(id);m.querySelectorAll('[data-cfd]').forEach(d=>anotaAb(d,CFGAB,d.dataset.cfd));
  const ej=()=>{v('#cf-ej').textContent='1'+(n.claves.prefijo||'')+'BLOCK'+(n.claves.sep||'')+'1'.padStart(+n.claves.digitos||1,'0');};ej();
  if(!ed){m.querySelectorAll('.cfg1 input,.cfg1 select').forEach(comoTexto);return;}
  const rd=()=>{n.nombre=v('#cf-nombre').value.trim();n.rfc=v('#cf-rfc').value.trim().toUpperCase();n.direccion=v('#cf-dir').value.trim();n.iva=v('#cf-iva').value===''?NaN:+v('#cf-iva').value;
    m.querySelectorAll('[data-pie]').forEach(x=>n.pie[x.dataset.pie]=x.value===''?NaN:+x.value);n.claves={prefijo:v('#cf-pre').value.trim().toUpperCase(),sep:v('#cf-sep').value,digitos:Math.min(6,Math.max(1,+v('#cf-dig').value||3))};n.diasViejo=Math.max(1,Math.round(+v('#cf-dias').value||90));
    m.querySelectorAll('[data-uk]').forEach(x=>{n.unidades[+x.dataset.uk][0]=x.value.trim();});m.querySelectorAll('[data-un]').forEach(x=>{n.unidades[+x.dataset.un][1]=x.value.trim();});};
  // barra de cambios, igual que en Mano de obra: sale con el primer cambio y dice cuáles son
  const barra=()=>{const L=cfgCambios(CFG,n),B=v('#cf-bar');CFG_DRAFT=L.length?n:null;if(!L.length){B.innerHTML='';return;}const t=`${L.length} cambio${L.length>1?'s':''} sin guardar`,s=L.slice(0,3).map(x=>x[0]).join(', ')+(L.length>3?` y ${L.length-3} más`:'');if(B.firstChild){v('#cf-bn').textContent=t;v('#cf-bt').textContent=s;return;}
    B.innerHTML=`<div class="card pend" role="status"><div><b id="cf-bn">${t}</b><div class="muted" id="cf-bt">${esc(s)}</div></div><span class="grow"></span><button class="paco-button" id="cf-desc">Descartar</button><button class="paco-button primary" id="cf-save">Guardar</button></div>`;v('#cf-desc').onclick=()=>{CFG_DRAFT=null;render();};v('#cf-save').onclick=guarda;};
  const otra=()=>{CFG_DRAFT=n;keepScroll(()=>configView(route(),m));};
  m.querySelectorAll('input,select').forEach(x=>x.addEventListener('input',()=>{rd();ej();if(![...m.querySelectorAll('[data-pie]')].some(malCero))v('#cf-fsc').textContent=E.fsc(n.pie).toFixed(4);barra();}));
  v('#cf-uadd').onclick=()=>{rd();n.unidades.push(['','','']);CFGAB.add('udm');otra();m.querySelector(`[data-uk="${n.unidades.length-1}"]`).focus();};
  m.querySelectorAll('[data-udel]').forEach(x=>x.onclick=()=>{rd();n.unidades.splice(+x.dataset.udel,1);otra();});
  const lb=v('#cf-logob');lb.onclick=()=>v('#cf-logo').click();v('#cf-logo').onchange=e=>{const f=e.target.files[0];if(!f)return;if(f.size>300*1024){campoErr(lb,'El logo pesa más de 300 KB');return;}const fr=new FileReader();fr.onload=()=>{rd();n.logo=fr.result;otra();};fr.readAsDataURL(f);};
  const lx=v('#cf-logox');if(lx)lx.onclick=()=>{rd();n.logo='';otra();};
  const guarda=async()=>{rd();
    if(!n.nombre)return campoErr(v('#cf-nombre'),'Pon la razón social');
    if(n.rfc&&!/^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/.test(n.rfc))return campoErr(v('#cf-rfc'),'RFC no válido. Ejemplo: ABC010203XY9');
    const mp=[...m.querySelectorAll('[data-pie],#cf-iva')].find(x=>x.value===''||!(+x.value>=0));if(mp)return campoErr(mp,'Pon cero o más');
    const ks=n.unidades.map(u=>u[0]),iu=ks.findIndex((k,i)=>!k||ks.indexOf(k)!==i);if(iu>=0){v('[data-cfd=udm]').open=true;return campoErr(v(`[data-uk="${iu}"]`),ks[iu]?'Ya existe':'Pon la clave');}
    const L=cfgCambios(CFG,n);
    // renombres: se propagan a insumos y conceptos que la usan
    const ren=n.unidades.filter(x=>x[2]&&x[2]!==x[0]).map(x=>[x[2],x[0]]);
    const borr=CFG.unidades.filter(([u])=>!ks.includes(u)&&!ren.some(r=>r[0]===u)&&udmUsos(u));if(borr.length){toast('No se puede borrar '+borr[0][0]+': está en uso');return;}
    const prev=CFG,z={...n,unidades:n.unidades.map(([u,x])=>[u,x]),historial:[...histCfg(L),...(CFG.historial||[])].slice(0,500)};CFG=z;if(!await save('config',z)){if(CFG===z)CFG=prev;return;}CFG_DRAFT=null;
    for(const[a,z]of ren)for(const b of S.bases){let ch=0;b.insumos.forEach(i=>{if(i.udm===a){i.udm=z;ch++;}});b.conceptos.forEach(x=>{if(x.udm===a){x.udm=z;ch++;}});if(ch){audit(b,'UdM','Unidad renombrada',a,z);await save('base',b,1);}}
    aplicarCfg();toast('Configuración guardada');render();};
  barra();}
const CFGAB=new Set();
// salir con cambios sin guardar: no se pierden en silencio, se puede volver
function sueltaCambios(r){if(COD&&(r.v!=='concepto'||r.clave!==COD.clave)){const d=COD;COD=null;if(d.dr)toast('Cambio sin guardar en '+d.clave,['Volver',()=>{COD=d;go({v:'concepto',clave:d.clave});}]);}
  if(r.v!=='config'&&CFG_DRAFT){const d=CFG_DRAFT,n=cfgCambios(CFG,d).length;CFG_DRAFT=null;if(n)toast(`${n} cambio${n>1?'s':''} sin guardar en Configuración`,['Volver',()=>{CFG_DRAFT=d;go({v:'config'});}]);}
  if(r.v!=='mo'&&MO_DRAFT){const d=MO_DRAFT,n=moCambios(MO,d).length;MO_DRAFT=null;if(n)toast(`${n} cambio${n>1?'s':''} sin aplicar en Mano de obra`,['Volver',()=>{MO_DRAFT=d;go({v:'mo'});}]);}}
let CFG_DRAFT=null;
// PDF: hoja imprimible con encabezado de la constructora
// v0.23 · letra de la app en las hojas para imprimir (la ventana nueva no trae los estilos)
const fuentes=()=>{const u=f=>new URL('fonts/'+f,document.baseURI).href;return [[400,'inter-400'],[600,'inter-600'],[700,'inter-700']].map(([w,f])=>`@font-face{font-family:Inter;font-weight:${w};src:url('${u(f+'.woff2')}') format('woff2')}`).join('')+`@font-face{font-family:'JetBrains Mono';src:url('${u('jetbrains-mono-400.woff2')}') format('woff2')}`;};
const HOJACSS="*{box-sizing:border-box}body{font:10px/1.4 Inter,Arial,sans-serif;margin:0;color:#111;-webkit-print-color-adjust:exact;print-color-adjust:exact}.ph{display:flex;gap:16px;align-items:center;border-bottom:2px solid #111;padding-bottom:10px;margin-bottom:12px}.ph img{max-height:50px;max-width:150px}.ph span{display:block;color:#555}.pho{flex:1}.phr{text-align:right}table{width:100%;border-collapse:collapse}th,td{padding:3px 5px;border-bottom:1px solid #ddd;vertical-align:top;text-align:left;font-weight:400}th{font-weight:600;border-bottom:1px solid #111}.n,.num{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.mono{font-family:'JetBrains Mono',monospace;font-size:.9em;white-space:nowrap}b,.t td,.t1 td,.g td,.rg td,.tot td{font-weight:600}.g td,.rg td,.exr td{background:#f3f2ee}.g2 td,.rs td{font-weight:600}.rpi{padding-left:18px}.t td,.t1 td,.tot td{border-top:1.5px solid #111}.muted,small{color:#555}small{display:block;font-size:.9em}.hm{display:none}h2{font-size:14px;margin:2px 0 4px}h3{font-size:12px;margin:14px 0 6px}p{margin:0 0 8px}thead{display:table-header-group}tfoot{display:table-row-group}tr{break-inside:avoid}.rhead{display:flex;justify-content:space-between;gap:16px;margin-bottom:10px}.rbig{text-align:right}.rbig b{display:block;font-size:17px}.rbig span{display:block;color:#555}.kpis{display:flex;flex-wrap:wrap;gap:8px 24px;margin-bottom:10px}.kpi span{display:block;color:#555}.kpi b{font-size:12px}.rcols{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-top:12px;break-inside:avoid}.card+.card{margin-top:10px}.rpqh{display:flex;justify-content:space-between;gap:12px;margin:12px 0 4px}.rpqk span{margin-left:12px}a{color:inherit;text-decoration:none}.pie{margin-top:14px;color:#555;display:flex;justify-content:space-between}";
// una sola manera de abrir una hoja: encabezado de la constructora, márgenes de 2 cm y pie después de la tabla. o={ancho:horizontal, una:cabe en una hoja}
function hojaImp(t,p,b,cuerpo,o={}){const w=open('','_blank');if(!w){toast('Permite ventanas emergentes para imprimir');return null;}
  w.document.write(`<!doctype html><html lang="es-MX"><head><meta charset="utf-8"><title>${esc(p.nombre)} · ${esc(t)}</title><style>${fuentes()}${HOJACSS}@page{size:letter${o.ancho?' landscape':''};margin:20mm;@bottom-right{content:counter(page) ' de ' counter(pages);font:9px Inter,Arial,sans-serif;color:#555}}${o.css||''}</style></head><body>${encHTML(t,p,b)}${cuerpo}<div class="pie"><span>${esc(CFG.nombre||ORG)}</span><span>${esc(QUIEN)} · ${fmtF(hoy())}</span></div><script>onload=()=>setTimeout(()=>{const AN=${o.ancho?902:664};document.body.style.width=AN+'px';const sw=Math.max(...[...document.querySelectorAll('table')].map(t=>t.scrollWidth),0);document.body.style.width='';if(sw>AN)document.body.style.zoom=Math.max(.5,AN/sw);${o.una?`document.body.style.width='${o.ancho?902:664}px';const h=document.body.scrollHeight,z=Math.min(1,${o.ancho?650:890}/h);document.body.style.width='';if(z<(+document.body.style.zoom||1))document.body.style.zoom=Math.max(.5,z);`:''}print();},300)<\/script></body></html>`);w.document.close();return w;}
// imprime lo que se ve en un reporte, sin botones ni selectores
function imprimeRep(el,t,p,b,o){const c=el.cloneNode(true);c.querySelectorAll('.bar,.seg,button,select,input,.noimp').forEach(x=>x.remove());return hojaImp(t,p,b,c.innerHTML,o);}
function encHTML(t,p,b){const c=CFG;return `<header class="ph"><div>${c.logo?`<img src="${c.logo}" alt="">`:''}</div><div class="pho"><b>${esc(c.nombre||ORG)}</b>${c.rfc?`<span>RFC ${esc(c.rfc)}</span>`:''}${c.direccion?`<span>${esc(c.direccion)}</span>`:''}</div><div class="phr"><b>${esc(t)}</b><span>${esc(p.nombre)}</span><span>Versión ${esc(String(p.version??''))}${p.estatus?' · '+esc(p.estatus):''} · ${fmtF(hoy())}</span></div></header>`;}
// v0.21 · antes de imprimir se piden vigencia, notas y firma; quedan guardadas en p.impresion para la siguiente vez
function imprimirPres(p,b,c,o){const I=p.impresion||{},ob=obra(p.obraId)||{};if(!puedeEditarP(p)){pdfPres(p,b,c,o);return;}
  const d=dialog(`<h2 class="paco-dialog-title">Imprimir ${esc(p.version||'presupuesto')}</h2><div class="dfr g12"><div class="fld s4"><label>Vigencia en días (opcional)</label><input class="paco-field" name="vig" type="number" step="any" value="${esc(I.vig||'')}"></div><div class="fld s4"><label>Firma por ${esc(CFG.nombre||ORG)} (opcional)</label><input class="paco-field" name="firma" value="${esc(I.firma||'')}" placeholder="Nombre y puesto"></div></div><div class="fld"><label>Notas y condiciones (opcional)</label><textarea class="paco-field" name="notas" rows="4" maxlength="3000" placeholder="Forma de pago, qué no incluye, tiempo de entrega">${esc(I.notas||'')}</textarea></div>
<p class="note">Cliente: ${ob.cliente?`<b>${esc(ob.cliente)}</b>`:'<b>sin capturar</b>. Se agrega en el proyecto, con Editar'}. ${CFG.logo?'Lleva tu logo.':'Todavía no hay logo: un Admin lo sube en Configuración.'}</p>`,fd=>{
    if(fd.vig!==''&&!(+fd.vig>=1&&Number.isInteger(+fd.vig)))return campoErr(d.querySelector('[name=vig]'),'Pon los días, por ejemplo 15');const x={vig:+fd.vig||0,firma:fd.firma.trim(),notas:fd.notas.trim()};
    if(JSON.stringify(x)!==JSON.stringify({vig:I.vig||0,firma:I.firma||'',notas:I.notas||''})){p.impresion=x;save('proy',p,1);}pdfPres(p,b,c,o);},'Imprimir');}
const masDias=(f,n)=>{const d=new Date(f+'T12:00');d.setDate(d.getDate()+n);return d.toISOString().slice(0,10);};
function pdfPres(p,b,c,o){o=o||{};const I=p.impresion||{},ob=obra(p.obraId)||{};const isO=o.isO||(()=>true),CD=!!o.cd;const IMP=n=>CD?n._cdImp:n._imp;const rows=[];const COL=window.FIMA_XCOLOR?E.colores(p.arbol):new Map();const gs=n=>{const k=COL.get(n.id);return k?` style="background:#${E.tinte(k)};box-shadow:inset 4px 0 0 ${k.hex}"`:'';};const rec=(ns,d)=>ns.forEach(n=>{if(n.tipo==='grupo'){const op=isO(n);rows.push(`<tr class="g${op?'':' gc'}"${gs(n)}><td>${esc(n.pc||'')}</td><td style="padding-left:${d*12+4}px">${op?'':'▸ '}${esc(n.nombre)}</td><td></td><td></td><td></td><td class="n">${M(IMP(n))}</td></tr>`);if(op)rec(n.hijos||[],d+1);}else{const cc=E.con(b,n.clave);const k=COL.get(n.id);rows.push(`<tr${k?` style="box-shadow:inset 3px 0 0 #${E.mix(k.hex,.55)}"`:''}><td>${esc(n.clave)}</td><td style="padding-left:${d*12+4}px">${esc(cc?.desc||'')}</td><td>${esc(cc?.udm||'')}</td><td class="n">${n2(n.cantidad)}</td><td class="n">${M(CD?n._cd:n._pu)}</td><td class="n">${M(IMP(n))}</td></tr>`);}});rec(p.arbol,0);
  const a=c.alFinal,pi=p.pie,FL=(t,v,cl)=>`<tr${cl?` class="${cl}"`:''}><td></td><td>${t}</td><td></td><td></td><td></td><td class="n">${M(v)}</td></tr>`;
  const foot=o.pie?FL('Costo directo',a.cd,'t')+FL('Indirectos de oficina '+pi.io+'%',a.io)+FL('Indirectos de campo '+pi.ic+'%',a.ic)+FL('Subtotal',a.sub,'s')+FL('Financiamiento '+pi.fin+'%',a.fin)+FL('Utilidad '+pi.util+'%',a.util)+FL('Cargos adicionales '+pi.adic+'%',a.adic)+FL('Redondeo de precios unitarios',a.red)+FL('Total sin IVA',a.total,'t')+FL('IVA '+pi.iva+'%',a.iva)+FL('Total con IVA',a.conIva,'t'):CD?FL('Costo directo',c.cd,'t'):FL('Total sin IVA',c.total,'t')+FL('IVA '+pi.iva+'%',c.iva)+FL('Total con IVA',c.conIva,'t');
  const w=open('','_blank');if(!w){toast('Permite ventanas emergentes para el PDF');return;}
  w.document.write(`<!doctype html><html lang="es-MX"><head><meta charset="utf-8"><title>${esc(p.nombre)}${CD?' · costo directo':''}</title><style>${fuentes()}body{font:11px Inter,system-ui,sans-serif;margin:0;color:#111}.ph{display:flex;gap:16px;align-items:center;border-bottom:2px solid #111;padding-bottom:10px;margin-bottom:12px}.ph img{max-height:56px;max-width:160px}.ph span{display:block;color:#555}.pho{flex:1}.phr{text-align:right}table{width:100%;border-collapse:collapse}th,td{padding:3px 4px;border-bottom:1px solid #ddd;vertical-align:top}th{text-align:left;background:#eee}.n{text-align:right;white-space:nowrap}.g td{font-weight:600;background:#f6f5f2}.t td{font-weight:700;border-top:2px solid #111}.s td{font-weight:600}.gc td{font-style:italic}tr{break-inside:avoid}thead{display:table-header-group}tfoot{display:table-row-group}.cli{display:flex;flex-wrap:wrap;gap:8px 32px;margin:0 0 14px}.cli span,.fir span{display:block;color:#555}.not{margin-top:18px;break-inside:avoid}.not p{white-space:pre-wrap;margin:4px 0}.fir{display:flex;gap:60px;margin-top:64px;break-inside:avoid}.fir>div{flex:1;text-align:center}.fir i{display:block;border-top:1px solid #111;margin-bottom:6px}@page{size:letter;margin:20mm}</style></head><body>${encHTML('Presupuesto',p,b)}<div class="cli">${ob.cliente?`<div><span>Cliente</span><b>${esc(ob.cliente)}</b></div>`:''}<div><span>Proyecto</span><b>${esc(ob.nombre||p.nombre)}</b></div>${ob.ubicacion?`<div><span>Ubicación</span><b>${esc(ob.ubicacion)}</b></div>`:''}${I.vig>0?`<div><span>Precios vigentes hasta</span><b>${fmtF(masDias(hoy(),I.vig))}</b></div>`:''}</div>
<table><thead><tr><th>Clave</th><th>Descripción</th><th>UdM</th><th class="n">Cantidad</th><th class="n">${CD?'PU (CD)':'PU'}</th><th class="n">${CD?'Importe (CD)':'Importe'}</th></tr></thead><tbody>${rows.join('')}</tbody>
<tfoot>${foot}</tfoot></table>${I.notas?`<div class="not"><b>Notas y condiciones</b><p>${esc(I.notas)}</p></div>`:''}<div class="fir"><div><i></i>${esc(I.firma||CFG.nombre||ORG)}${I.firma?`<span>${esc(CFG.nombre||ORG)}</span>`:''}</div><div><i></i>${esc(ob.cliente||'Cliente')}<span>Acepto el presupuesto</span></div></div><script>onload=()=>setTimeout(()=>print(),200)<\/script></body></html>`);w.document.close();}
// ---------- comentarios (general, por partida, por concepto) ----------
let CJUMP=null,HILO=null;
// v0.23 · un hilo = comentario original con sus respuestas (resp). En todos lados se cuentan los hilos pendientes
const hilosDe=(p,tipo,id)=>{const all=(p.comentarios||[]).map((x,i)=>({...x,_i:i})),ids=new Set(all.filter(x=>!x.resp).map(x=>x.id).filter(Boolean)),R=all.filter(x=>!x.resp||!ids.has(x.resp));return R.filter(x=>tipo===undefined||(tipo?x.ref&&x.ref.tipo===tipo&&x.ref.id===id:!x.ref)).map(x=>({...x,rs:x.id?all.filter(y=>y.resp===x.id):[]}));};
const cmtPend=p=>hilosDe(p).filter(x=>!x.resuelto).length;
// globo con lo pendiente junto al nombre, solo donde hay comentarios; comentar está en el menú de la fila
function cGlobo(p,tipo,id){const cm=hilosDe(p,tipo,id),k=cm.length;if(!k)return '';const ab=cm.filter(x=>!x.resuelto).length,t=ab?`${ab} comentario${ab===1?'':'s'} pendiente${ab===1?'':'s'}`:`${k} comentario${k===1?'':'s'} resuelto${k===1?'':'s'}`;return `<button class="cgl${ab?'':' done'}" data-cmt="${tipo}" data-cmb="${id}" tabindex="-1" aria-label="${t}">${SVG(ICO.globo,14)}${ab||''}</button>`;}
function refInfo(p,ref){if(!ref)return {t:'General',l:'Presupuesto'};const f=findNode(p.arbol,ref.id);if(!f)return {t:ref.tipo==='partida'?'Partida':'Concepto',l:'(ya no está en el presupuesto)',gone:true};const n=f.n;
  if(n.tipo==='grupo')return {t:'Partida',l:(n.pc?n.pc+' ':'')+n.nombre};const c=E.con(baseDe(p),n.clave);return {t:'Concepto',l:n.clave+(c?' · '+c.desc:'')};}
function cmtHTML(p,x,link){const pc=puedeEstatus(p),ri=refInfo(p,x.ref),cab=y=>`<b>${esc(y.quien)}</b> <span class="muted">${y.rol?esc(y.rol)+' · ':''}${cuando(y).replace('<small class="sec">',', ').replace('</small>','')}</span>`;
  return `<div class="cmt${x.resuelto?' res':''}"><div class="cmh">${cab(x)}${!esCli(p)&&FP.visible(x)?` <span class="pill cvis">${x.rol==='Cliente'?'Cliente':'Visible para el cliente'}</span>`:''}</div>${link&&x.ref?`<div class="cmr">${ri.gone?`<span class="muted">${ri.t} ${esc(ri.l)}</span>`:`<a href="#" class="cjump" data-jt="${x.ref.tipo}" data-ji="${esc(x.ref.id)}">${ri.t} ${esc(ri.l)}</a>`}</div>`:''}<div class="cmtx">${mTxt(x.texto)}</div>
${x.rs&&x.rs.length?`<div class="cmrs">${x.rs.map(y=>`<div class="cmrp"><div class="cmh">${cab(y)}</div><div class="cmtx">${mTxt(y.texto)}</div></div>`).join('')}</div>`:''}
<div class="cma">${x.resuelto?`<span class="muted">Resuelto${x.resueltoPor?' por '+esc(x.resueltoPor):''}${x.resueltoFecha?', '+fmtF(x.resueltoFecha):''}</span>`:x.id&&puedeComentar(p)?`<button type="button" class="lnkb" data-resp="${esc(x.id)}">Responder</button>`:''}${pc?`<button type="button" class="lnkb" data-res="${x._i}" data-v="${x.resuelto?'':1}">${x.resuelto?'Volver a abrir':'Marcar como resuelto'}</button>`:''}</div></div>`;}
// pendientes primero (los más nuevos arriba); los resueltos quedan cerrados al final
const CMAB=new Set();
function hilosHTML(p,L,link){const o=(a,b)=>String(b.ts||b.fecha).localeCompare(String(a.ts||a.fecha))||b._i-a._i,A=L.filter(x=>!x.resuelto).sort(o),R=L.filter(x=>x.resuelto).sort(o);
  return A.map(x=>cmtHTML(p,x,link)).join('')+(R.length?`<details class="cmres" ${CMAB.has(p.id)?'open':''}><summary>Resueltos (${R.length})</summary>${R.map(x=>cmtHTML(p,x,link)).join('')}</details>`:'');}
function bindHilos(root,p,after){bindRes(root,p,after);const d=root.querySelector('.cmres');if(d)anotaAb(d,CMAB,p.id);
  root.querySelectorAll('[data-resp]').forEach(x=>x.onclick=()=>{const w=x.closest('.cmt'),y=root.querySelector('.cmresp');if(y){const mio=w.contains(y);y.remove();if(mio)return;}const c=(p.comentarios||[]).find(z=>z.id===x.dataset.resp),f=document.createElement('div');f.className='cmresp';
    f.innerHTML=`${esCli(p)?'':`<p class="muted cdest">${FP.visible(c)?'La ve el cliente.':'Nota interna, el cliente no la ve.'}</p>`}${ccomp('rtx','Escribe tu respuesta')}`;w.append(f);bindComp(f,'rtx',async v=>{if(await addCmt(p,c.ref||null,v,FP.visible(c),c.id))after();},p,()=>FP.visible(c));f.querySelector('textarea').focus();f.scrollIntoView({block:'nearest'});});}
const puedeComentar=p=>!!rolP(p);
// v0.19 · un comentario viaja solo (cmt:<presupuesto>); el servidor pone quién, rol y fecha. cli = lo ve el cliente; si no, es nota interna
async function mandaCmt(p,x){const r=await enCola(async()=>{let r;try{r=await sendDoc('cmt:'+p.id,JSON.stringify(x));}catch(e){console.error(e);return {ok:false,red:true};}
    if(r&&r.ok===false)return r;await trasCambio(r,()=>{const q=viva('proy:'+p.id)||p,y=FP.comentar({'usuarios:org':USR,['obra:'+p.obraId]:obra(p.obraId),['proy:'+p.id]:q},yo().id,'cmt:'+p.id,x,ahora());if(y.doc)q.comentarios=y.doc.comentarios;});const q=viva('proy:'+p.id);if(q&&q!==p)p.comentarios=q.comentarios;return {ok:true};});
  if(r.ok)return true;if(r.red){toast('No se envió. Revisa tu conexión y vuelve a intentar');return false;}toast(r.error||'Sin permiso');await load();render();return false;}
async function addCmt(p,ref,t,cli,resp){t=(t||'').trim();if(!t)return false;const x={op:'add',id:E.uid(),texto:t,cli:!!cli},mm=mIds(t);if(mm.length)x.mentions=mm;if(ref)x.ref=ref;if(resp)x.resp=resp;if(await mandaCmt(p,x)){toast(resp?'Respuesta agregada':'Comentario agregado');return true;}return false;}
function bindRes(root,p,after){root.querySelectorAll('[data-res]').forEach(x=>x.onclick=async()=>{const i=+x.dataset.res,c=p.comentarios[i];if(!c)return;if(await mandaCmt(p,{op:'res',i,...(c.id?{id:c.id}:{}),v:!!x.dataset.v}))after();});}
// @menciones
const mUsers=()=>UL().filter(u=>u.activo!==false&&u.nombre);
// a quién se puede mencionar: Admins y equipo del proyecto
const mEquipo=p=>{const eq=((p&&obra(p.obraId))||{}).equipo||{};return mUsers().filter(u=>u.admin||eq[u.id]);},esCliU=(p,u)=>!u.admin&&(((obra(p.obraId)||{}).equipo||{})[u.id]==='Cliente');
const mIds=t=>mUsers().filter(u=>t.includes('@'+u.nombre)).map(u=>u.id);
function mTxt(t){let h=esc(t);mUsers().slice().sort((a,b)=>b.nombre.length-a.nombre.length).forEach(u=>{const n='@'+esc(u.nombre);h=h.split(n).join('\u0001'+u.id+'\u0002');});return h.replace(/\u0001([^\u0002]*)\u0002/g,(_,id)=>`<span class="cmen">@${esc(usr(id)?.nombre||'')}</span>`);}
const SENDSVG='<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ccomp=(id,ph)=>`<div class="ccomp"><textarea id="${id}" rows="2" placeholder="${ph||'Escribe un comentario o usa @'}" aria-label="${ph||'Escribe un comentario'}"></textarea><button class="csend" data-send="${id}" aria-label="Enviar">${SENDSVG}</button><div class="cmdd" hidden role="listbox"></div></div>`;
const compHTML=(id,ph,p)=>`${esCli(p)?'<p class="muted cdest">Lo lee el equipo del proyecto.</p>':`<div class="cdest" role="radiogroup" aria-label="Quién lo ve"><label><input type="radio" name="${id}_v" value="" checked> Nota interna</label><label><input type="radio" name="${id}_v" value="1"> Visible para el cliente</label></div>`}${ccomp(id,ph)}`;
function bindComp(root,id,send,p,fijo){const t=root.querySelector('#'+id);if(!t)return;const w=t.closest('.ccomp'),dd=w.querySelector('.cmdd'),btn=w.querySelector('.csend');let L=[],k=0,q=null;
  const upd=()=>btn.classList.toggle('on',!!t.value.trim());
  const hide=()=>{dd.hidden=true;q=null;};
  const draw=()=>{dd.innerHTML=L.map((u,i)=>`<div class="cmo${i===k?' on':''}" role="option" data-mi="${i}"><span class="cav">${esc(u.nombre.split(/\s+/).map(x=>x[0]).slice(0,2).join('').toUpperCase())}</span><span><b>${esc(u.nombre)}</b>${esCliU(p,u)?' <span class="pill">Cliente</span>':''}<small>${esc(u.correo||'')}</small></span></div>`).join('');dd.querySelectorAll('[data-mi]').forEach(o=>o.onmousedown=e=>{e.preventDefault();pick(L[+o.dataset.mi]);});};
  const scan=()=>{const pos=t.selectionStart,b=t.value.slice(0,pos),m=b.match(/(^|\s)@([^\s@]{0,30})$/);if(!m){hide();return;}q={s:pos-m[2].length-1,e:pos};const f=m[2].toLowerCase();L=mEquipo(p).filter(u=>u.nombre.toLowerCase().split(/\s+/).some(x=>x.startsWith(f))||u.nombre.toLowerCase().startsWith(f)).slice(0,8);if(!L.length){hide();return;}k=0;dd.hidden=false;draw();};
  const pick=u=>{if(!q||!u)return;const ins='@'+u.nombre+' ';t.value=t.value.slice(0,q.s)+ins+t.value.slice(q.e);const c=q.s+ins.length;t.setSelectionRange(c,c);hide();t.focus();upd();};
  const go=async()=>{if(!t.value.trim())return;hide();const cli=fijo?fijo():esCli(p)||!!root.querySelector(`[name="${id}_v"][value="1"]:checked`),mc=cli?[]:mEquipo(p).filter(u=>esCliU(p,u)&&t.value.includes('@'+u.nombre));if(mc.length){const w=t.closest('.ccomp');let e=root.querySelector('.cmal');if(!e){e=document.createElement('p');e.className='ferr cmal';e.setAttribute('role','alert');w.after(e);}e.textContent=mc[0].nombre+' es cliente y no ve las notas internas. '+(fijo?'Quita la mención.':'Marca Visible para el cliente o quita la mención.');return;}await send(t.value,cli);};
  root.querySelectorAll(`[name="${id}_v"]`).forEach(x=>x.onchange=()=>{const e=root.querySelector('.cmal');if(e)e.remove();});
  t.oninput=()=>{scan();upd();};t.onclick=scan;t.onblur=()=>setTimeout(hide,120);btn.onclick=go;
  t.onkeydown=e=>{e.stopPropagation();if(!dd.hidden){if(e.key==='ArrowDown'){e.preventDefault();k=(k+1)%L.length;draw();return;}if(e.key==='ArrowUp'){e.preventDefault();k=(k-1+L.length)%L.length;draw();return;}if(e.key==='Enter'||e.key==='Tab'){e.preventDefault();pick(L[k]);return;}if(e.key==='Escape'){e.preventDefault();hide();return;}}if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();go();}};upd();}
const CFK='fima-demo:cmt-filtro';
// Me mencionan: solo cuando otra persona te mencionó
const meMenc=x=>[x,...(x.rs||[])].some(y=>(y.mentions||[]).includes(yo().id)&&y.quien!==yo().nombre);
function tComent(el,p){const all=hilosDe(p),mm=all.filter(meMenc),f=sessionStorage.getItem(CFK)==='mias'?'mias':'pend',ls=f==='mias'?mm:all,ab=l=>l.filter(x=>!x.resuelto).length;
  el.innerHTML=`<div class="card no-lock cmtw">${compHTML('cmtx','Comentario general, usa @ para mencionar',p)}
${all.length?`<div class="tabs cfil" role="tablist">${[['pend','Pendientes',ab(all)],['mias','Me mencionan',ab(mm)]].map(([k,l,n])=>`<button role="tab" aria-selected="${k===f}" class="${k===f?'on':''}" data-cf="${k}">${l} (${n})</button>`).join('')}</div>${ab(ls)?'':`<p class="muted cmv">${f==='mias'?'Nadie te menciona en un comentario pendiente.':'No hay comentarios pendientes.'}</p>`}${hilosHTML(p,ls,true)}`:`<p class="muted cmv">Todavía no hay comentarios. Para comentar una partida o un concepto, usa el menú de su renglón en Partidas.</p>`}</div>`;
  el.querySelectorAll('[data-cf]').forEach(x=>x.onclick=()=>{sessionStorage.setItem(CFK,x.dataset.cf);render();});
  el.querySelectorAll('.cjump').forEach(x=>x.onclick=e=>{e.preventDefault();const id=x.dataset.ji;let a=findNode(p.arbol,id);while(a&&a.par){abreN(p,a.par);a=findNode(p.arbol,a.par.id);}CJUMP={pid:p.id,tipo:x.dataset.jt,id};sel=id;msel=new Set([id]);go({v:'proy',proyId:p.id,tab:'presupuesto'});});
  bindHilos(el,p,render);
  bindComp(el,'cmtx',async(v,c)=>{if(await addCmt(p,null,v,c))render();},p);}
function cerrarHilo(){if(!HILO)return;HILO.el.remove();document.body.classList.remove('conhilo');document.querySelectorAll('tr.hilo').forEach(x=>x.classList.remove('hilo'));removeEventListener('resize',HILO.pos);document.removeEventListener('keydown',HILO.esc,true);HILO=null;}
// v0.23 · el hilo es una hoja a todo el ancho abajo; la tabla sigue visible y se puede usar
function abrirHilo(p,tipo,id){cerrarHilo();if(typeof cerrarCard==='function')cerrarCard();const el=document.createElement('section');el.className='hojah';
  const esc_=e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]')){e.preventDefault();e.stopPropagation();cerrarHilo();}},pos=()=>{const nv=document.querySelector('nav.side');el.style.left=(nv?Math.max(0,nv.getBoundingClientRect().right):0)+'px';},fila=()=>document.querySelector(`tr[data-id="${CSS.escape(id)}"]`);
  document.addEventListener('keydown',esc_,true);addEventListener('resize',pos);HILO={el,esc:esc_,pos};document.body.append(el);document.body.classList.add('conhilo');pos();
  const pinta=()=>{const q=proy(p.id)||p,ri=refInfo(q,{tipo,id}),cm=hilosDe(q,tipo,id);el.setAttribute('aria-label','Comentarios de '+ri.l);
    el.innerHTML=`<div class="hh-h"><div><span class="muted">Comentarios · ${ri.t}</span><b>${esc(ri.l)}</b></div><button class="paco-button" id="hx">Cerrar</button></div>
<div class="hh-b"><div class="hh-l">${cm.length?hilosHTML(q,cm,false):`<p class="muted cmv">Todavía no hay comentarios en ${tipo==='partida'?'esta partida':'este concepto'}.</p>`}</div><div class="hh-c">${compHTML('htx','',q)}</div></div>`;
    const tras=()=>{render();if(HILO)pinta();};el.querySelector('#hx').onclick=cerrarHilo;bindHilos(el,q,tras);
    bindComp(el,'htx',async(v,c)=>{if(await addCmt(q,{tipo,id},v,c)){tras();el.querySelector('#htx')?.focus();}},q);document.querySelectorAll('tr.hilo').forEach(x=>x.classList.remove('hilo'));fila()?.classList.add('hilo');};
  pinta();const tr=fila();if(tr){const y=()=>tr.getBoundingClientRect(),z=el.getBoundingClientRect().top,q=Math.max(140,z/2);if(y().bottom>z-60||y().top<120){const w=tr.closest('.xgw');if(w)w.scrollTop+=y().top-q;scrollBy(0,y().top-q);}}el.querySelector('#htx')?.focus({preventScroll:true});}
{const r1=render;render=function(){r1();if(!HILO)return;const r=route();if(r.v!=='proy'||(r.tab||'presupuesto')!=='presupuesto')cerrarHilo();};}
