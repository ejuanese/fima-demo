// v0.19 · Permisos: reglas y vistas por rol. Las usan la app y la demo; scripts/auth.py y scripts/vista.py hacen lo mismo en el servidor.
// Si cambias una regla aquí, cámbiala allá: la prueba paridad.py compara los dos lados.
(function(){const E=typeof module!=='undefined'?require('./engine.js'):window.FE;const FP={};
const CERR=['Aprobado','Contratado'],DEC=['Aprobado','Contratado','Rechazado'],PRES_EST=['Borrador','En revisión','Enviado al cliente'],REVISOR_OK=['estatus','historial','comentarios','congelado','tasas'];
const UDM0=['pza','mL','m2','m3','kg','hr','jor','servicio','(%)tr'];
// v0.24.2 · precio válido: número mayor a cero. Sin él solo van los cargos %, la mano de obra con cuadrilla y los auxiliares (su precio sale de la receta)
const precioOk=x=>typeof x==='number'?x>0&&x<Infinity:typeof x==='string'&&/^ *[0-9]+(\.[0-9]+)? *$/.test(x)&&+x>0;
const exigeP=i=>i.udm!=='(%)tr'&&!i.mo&&!(i.receta&&i.receta.length)&&E.tipoI(i)!=='AUX',obj=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
const orden=v=>Array.isArray(v)?v.map(orden):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,orden(v[k])])):v===undefined?null:v;
const eq=(a,b)=>JSON.stringify(orden(a))===JSON.stringify(orden(b));
const de=(d,t)=>Object.keys(d).filter(k=>k.startsWith(t+':')&&d[k]).map(k=>d[k]);
FP.lista=d=>(d['usuarios:org']&&d['usuarios:org'].lista)||null;
const act=u=>u.activo!==false;
// quién entra: el elegido en Ver como; si no existe o está dado de baja, el primer Admin activo (prototipo sin login)
FP.quien=(d,id)=>{const L=(FP.lista(d)||[]).filter(act);return L.find(u=>u.id===id)||L.find(u=>u.admin)||L[0]||null;};
FP.rolEn=(d,u,o)=>u.admin?'Admin':((o&&o.equipo)||{})[u.id]||null;
FP.presAlguno=(d,u)=>!!u.admin||de(d,'obra').some(o=>(o.equipo||{})[u.id]==='Presupuestador');
// ---- adjudicar: solo un Admin, a cualquier monto. El Presupuestador propone (q.propuesta) y el paquete queda Por aprobar
const nodos=(ar,f)=>(ar||[]).forEach(n=>{if(n.tipo==='concepto')f(n);if(n.hijos)nodos(n.hijos,f);});
FP.montoPq=(d,o,q,t)=>{const c=d['cot:'+t],con=q.contrato&&q.contrato.token===t?+q.contrato.total||0:0;if(!c)return con;
  const p=(q.presId&&d['proy:'+q.presId])||de(d,'proy').find(x=>x.obraId===o.id&&x.vigente),qt={};if(p)nodos(p.arbol,n=>qt[n.clave]=(qt[n.clave]||0)+(+n.cantidad||0));
  const L=(q.conceptos||[]).map(k=>[k in qt?E.r(qt[k]):E.r(+((q.cant||{})[k])||0),+((c.precios||{})[k])||0]).concat((c.partidas||[]).map(x=>[+x.cant||0,+x.pu||0]));
  const sum=f=>E.r(L.reduce((s,[a,b])=>s+E.r(a*E.r(E.r(b)*f)),0)),s=sum(1),ds=c.descuento,nom=ds&&+ds.valor>0?Math.min(s,ds.tipo==='monto'?+ds.valor:s*Math.min(100,+ds.valor)/100):0;
  return Math.max(con,s>0?sum(1-nom/s):0);};
const limpio=ar=>(ar||[]).map(n=>{const o={};Object.keys(n).forEach(k=>{if(k[0]!=='_'&&k!=='abierto')o[k]=k==='hijos'?limpio(n[k]):n[k];});return o;});
// ---- ¿se puede guardar? null = sí; texto = por qué no
FP.check=(d,actor,key,nw,accion)=>{if(nw&&/^cot:/.test(key)&&!/^cot:[A-Za-z0-9]{12,}$/.test(key))return 'Link no válido';const us=FP.lista(d);if(!us)return null;if(key.startsWith('cot:')&&nw&&(!nw.capturada||eq((d[key]||{}).capturada,nw.capturada)))return null;// el proveedor manda la suya con su link, sin usuario
  const u=us.find(x=>x.id===actor&&act(x));if(!u)return 'Usuario no válido';const nom=u.nombre||'';
  if(accion==='reset')return u.admin?null:nom+' no es Admin';if(accion==='opus')return u.admin?null:'Solo un Admin importa proyectos de Opus';
  const kind=key.split(':')[0],old=d[key]||null;nw=nw||null;
  if(kind==='config'){if(!u.admin)return 'Solo un Admin cambia la configuración';if(!nw)return 'La configuración no se borra';const q=new Set((nw.unidades||[]).map(x=>x[0])),fu=(old&&old.unidades?old.unidades.map(x=>x[0]):UDM0).filter(x=>!q.has(x));
    if(fu.length)for(const b of de(d,'base'))for(const i of [...(b.insumos||[]),...(b.conceptos||[])])if(fu.includes(i.udm))return 'La unidad '+i.udm+' está en uso en '+(b.nombre||'una base');return null;}
  if(kind==='usuarios'){if(!u.admin)return 'Solo un Admin da de alta usuarios';if(!nw||!(nw.lista||[]).some(x=>x.admin&&act(x)))return 'Debe quedar al menos un Admin activo';return null;}
  if(kind==='acceso'){if(u.admin)return null;return nw&&key==='acceso:'+u.id&&nw.id===u.id&&JSON.stringify(nw).length<500?null:'Solo puedes pedir acceso para ti';}
  if(kind==='mo'){if(!nw)return 'El catálogo de mano de obra no se borra';if(!FP.presAlguno(d,u))return nom+' no puede editar mano de obra (solo Admin o Presupuestador)';return E.TASAS[E.anioMO(nw)]&&E.anioMO(nw)>=E.anioMO(old)?null:'Esas tasas no son de un año disponible';}
  if(kind==='prov'){if(!nw)return 'El catálogo de proveedores no se borra';return FP.presAlguno(d,u)?null:nom+' no puede dar de alta proveedores (solo Admin o Presupuestador)';}
  // v0.22 · archivo para cotizar (plano, alcance): se agrega o se quita, nunca se reemplaza
  if(kind==='arch'){const x=nw||old;if(!x)return 'Archivo no válido';if(!['Admin','Presupuestador'].includes(FP.rolEn(d,u,d['obra:'+x.obraId])))return nom+' no puede adjuntar archivos';if(!nw)return null;
    if(old&&!eq(old,nw))return 'Ese archivo ya existe';return FP.archOk(d,key,nw)?null:'Archivo no válido: usa PDF, JPG o PNG de hasta 4 MB';}
  if(kind==='base'){if(!FP.presAlguno(d,u))return nom+' no puede editar bases (solo Admin o Presupuestador)';if(!old||!nw)return null;
    // v0.20 · lo nuevo entra con categoría, subcategoría y precio; lo que ya existía sin clasificar se puede seguir guardando
    const sc=i=>!i.cat||!i.sub||i.cat==='Por asignar',M=new Map((old.insumos||[]).map(i=>[i.clave,i]));let otras=null;
    // v0.24.2 · un precio que ya venía mal se puede seguir guardando igual; lo que se rechaza es ponerlo o cambiarlo ahora
    const igual=(L,i)=>L.some(x=>x.clave===i.clave&&eq(x.precio,i.precio));
    for(const i of nw.insumos||[]){let a=M.get(i.clave);const k=String(i.clave),mal=sc(i),sinp=exigeP(i)&&!precioOk(i.precio)&&!igual(old.insumos||[],i);if(!mal&&!sinp)continue;
      if(!a||sinp)otras=otras||de(d,'base').filter(b=>b.id!==nw.id).flatMap(b=>b.insumos||[]);if(sinp&&(a||!igual(otras,i)))return k+' necesita un precio mayor a cero';if(!a)a=otras.filter(x=>x.clave===i.clave).pop();
      if(mal&&(!a||!sc(a)))return k+' necesita categoría y subcategoría';}
    return null;}
  if(kind==='obra'){if(!u.admin){if(!old)return 'Solo un Admin crea proyectos';if(!nw)return 'Solo un Admin borra proyectos';
      if(!eq(old.equipo||{},nw.equipo||{}))return 'Solo un Admin asigna el equipo';if(!!old.abierto!==!!nw.abierto)return 'Solo un Admin abre los costos al cliente';
      if(FP.rolEn(d,u,old)!=='Presupuestador')return nom+' no puede editar este proyecto';}
    if(u.admin||!old||!nw)return null;
    const A=new Map((old.paquetes||[]).map(q=>[q.id,q])),Z=new Map((nw.paquetes||[]).map(q=>[q.id,q]));
    for(const id of new Set([...A.keys(),...Z.keys()])){const a=A.get(id)||{},z=Z.get(id)||{},g0=a.ganador||null,g1=z.ganador||null,nq=z.nombre||a.nombre||'El paquete';
      if(g0!==g1)return nq+': solo un Admin adjudica o deshace una adjudicación. Propón al ganador y queda Por aprobar';
      if(g0){if(['adjudicado','presId'].some(k=>!eq(a[k],z[k])))return nq+' ya está adjudicado: solo un Admin cambia lo contratado';
        // paquetes viejos sin contrato: se completa solo si es igual a lo que cotizó el ganador
        if(!eq(a.contrato,z.contrato)&&!(!a.contrato&&z.contrato&&z.contrato.token===g0&&Math.abs((+z.contrato.total||0)-FP.montoPq(d,old,a,g0))<0.02))return nq+' ya está adjudicado: solo un Admin cambia lo contratado';}
      if((z.ctl||{}).est==='Adjudicado'&&(a.ctl||{}).est!=='Adjudicado'&&!g1)return nq+' todavía no está adjudicado';
      if(z.regresada&&!eq(a.regresada,z.regresada))return 'Solo un Admin regresa una propuesta';
      const x=z.propuesta;if(x&&!eq(a.propuesta,x)){if(g1||x.id!==u.id||x.quien!==nom||String(x.nota||'').length>500||!(z.invit||[]).some(i=>i.token===x.token)||!d['cot:'+x.token])return nq+': la propuesta no es válida';
        if(!(Math.abs((+x.monto||0)-FP.montoPq(d,nw,{...z,contrato:null},x.token))<0.02))return nq+': la cotización cambió. Vuelve a abrir el paquete y propón otra vez';}}
    return null;}
  if(kind==='proy'){const ref=old||nw||{},o=d['obra:'+ref.obraId],rol=FP.rolEn(d,u,o),ea=(old||{}).estatus,en=(nw||{}).estatus,rt=nom+' ('+(rol||'sin rol')+')';
    if(old&&nw&&old.obraId!==nw.obraId&&!u.admin)return 'Solo un Admin mueve un presupuesto de proyecto';
    if(old&&nw&&ea!==en){if(!['Admin','Revisor','Presupuestador'].includes(rol))return rt+' no puede cambiar el estatus';
      if(rol==='Presupuestador'&&(!PRES_EST.includes(en)||DEC.includes(ea)))return 'Solo el Revisor del proyecto o un Admin puede aprobar o cambiar un presupuesto '+String(DEC.includes(ea)?ea:en).toLowerCase();}
    else if(!old&&nw&&DEC.includes(en)&&!['Admin','Revisor'].includes(rol))return 'Solo el Revisor o un Admin puede aprobar';
    if(old&&nw&&en&&en!=='Borrador'&&!eq(old.tasas,nw.tasas))return 'Las tasas nuevas entran cuando el presupuesto vuelve a borrador';
    if(old&&!nw&&CERR.includes(ea)&&rol!=='Admin')return 'Un presupuesto '+ea.toLowerCase()+' no se borra';
    if(rol==='Revisor'&&old&&nw){const bad=[...new Set([...Object.keys(old),...Object.keys(nw)])].filter(k=>!REVISOR_OK.includes(k)&&!(k==='arbol'?eq(limpio(old.arbol),limpio(nw.arbol)):eq(old[k],nw[k])));return bad.length?'Revisor solo puede comentar o cambiar estatus (intentó: '+bad.sort().join(', ')+')':null;}
    if(rol!=='Admin'&&rol!=='Presupuestador')return rt+' no puede editar este presupuesto';
    if(old&&nw&&CERR.includes(ea)&&ea===en&&(!eq(limpio(old.arbol),limpio(nw.arbol))||['pie','overrides','subIns','precios','costoPq'].some(k=>!eq(old[k],nw[k]))))return 'Está '+ea.toLowerCase()+': crea una nueva versión para cambiarlo';
    if(rol==='Presupuestador'&&nw){const ya=new Set(((old||{}).subIns||[]).map(i=>i.clave+'|'+i.precio)),// v0.25.1 · en un borrador, usar una cotización recibida como costo es editar el presupuesto: no hace falta adjudicar
      cz=nw.costoPq||{},gan=new Set(((o||{}).paquetes||[]).filter(q=>q.ganador||!CERR.includes(en)&&cz[q.id]&&(q.invit||[]).some(i=>i.token===cz[q.id].token)&&d['cot:'+cz[q.id].token]).map(q=>q.id));
      if((nw.subIns||[]).some(i=>i.paq&&!ya.has(i.clave+'|'+i.precio)&&!gan.has(i.paq)))return 'Ese paquete todavía no está adjudicado';}
    // v0.24 · antes, adjudicar metía el costo del proveedor al presupuesto. Una pestaña que sigue abierta con esa versión no puede mover así el precio al cliente
    if(old&&nw){const ya=new Set((old.subIns||[]).map(i=>i.clave+'|'+i.precio));if((nw.subIns||[]).some(i=>i.paq&&!ya.has(i.clave+'|'+i.precio)&&!(nw.costoPq||{})[i.paq]))return FP.VIEJA;}
    // v0.24.2 · el precio propio de este presupuesto sigue la misma regla. Conservar el que ya tenía, el de la base o el del presupuesto que se copia sí se puede
    if(nw){const pr=obj(nw.precios),val=x=>obj(x).precio;let I=null;for(const k of Object.keys(pr)){if(pr[k]==null||precioOk(val(pr[k])))continue;I=I||(d['base:'+nw.baseId]||{}).insumos||[];const i=I.find(x=>x.clave===k);if(!exigeP(i||{clave:k})||i&&eq(i.precio,val(pr[k])))continue;
      if(!(old?[old]:de(d,'proy')).some(z=>obj(z.precios)[k]!=null&&eq(val(obj(z.precios)[k]),val(pr[k]))))return k+' necesita un precio mayor a cero en este presupuesto';}}
    return null;}
  if(kind==='cot'){if(!nw)return u.admin?null:'Sin permiso';if(!nw.capturada||eq((old||{}).capturada,nw.capturada))return null;const o=de(d,'obra').find(x=>(x.paquetes||[]).some(q=>(q.invit||[]).some(i=>i.token===key.slice(4))));return ['Admin','Presupuestador'].includes(FP.rolEn(d,u,o))?null:nom+' no puede capturar cotizaciones';}
  return u.admin?null:'Sin permiso';};
FP.archOk=(d,key,x)=>Object.keys(x).every(k=>['id','obraId','paqId','name','data'].includes(k))&&/^[A-Za-z0-9]{4,40}$/.test(String(x.id))&&key==='arch:'+x.id&&typeof x.name==='string'&&!!x.name&&x.name.length<=200&&typeof x.data==='string'&&x.data.length<6e6&&/^data:(application\/pdf|image\/png|image\/jpeg);base64,[A-Za-z0-9+\/=]*$/.test(x.data)&&((d['obra:'+x.obraId]||{}).paquetes||[]).some(q=>q.id===x.paqId);
// ---- comentarios (clave cmt:<presupuesto>): agrega o resuelve sin mandar el presupuesto. El servidor firma quién, rol y fecha. cli = lo ve el cliente
FP.visible=c=>!!c.cli||c.rol==='Cliente';
FP.comentar=(d,actor,key,x,hoy)=>{const u=(FP.lista(d)||[]).find(z=>z.id===actor&&act(z)),p=d['proy:'+key.slice(4)];if(!u||!p)return {error:'Usuario o presupuesto no válido'};const rol=FP.rolEn(d,u,d['obra:'+p.obraId]);if(!rol)return {error:u.nombre+' no tiene rol en este proyecto'};
  const L=[...(p.comentarios||[])];if(!x||typeof x!=='object')return {error:'Comentario no válido'};
  if(x.op==='add'){const t=typeof x.texto==='string'?x.texto.trim():'';if(!t||t.length>5000)return {error:'Escribe el comentario'};const c={id:String(x.id||'').slice(0,40),fecha:hoy.slice(0,10),...(hoy.length>10?{ts:hoy}:{}),quien:u.nombre,rol,texto:t};if(rol==='Cliente'||x.cli===true)c.cli=true;
    if(Array.isArray(x.mentions)&&x.mentions.length)c.mentions=x.mentions.map(String).slice(0,50);if(x.ref&&['partida','concepto'].includes(x.ref.tipo))c.ref={tipo:x.ref.tipo,id:String(x.ref.id)};
    // respuesta: cuelga del comentario original y la ve quien ve ese comentario
    if(x.resp){const y=L.find(z=>z.id===String(x.resp)),z=y&&(y.resp?L.find(w=>w.id===y.resp):y);if(!z||(rol==='Cliente'&&!FP.visible(z)))return {error:'Ese comentario ya no existe'};c.resp=z.id;delete c.cli;if(FP.visible(z))c.cli=true;delete c.ref;if(z.ref)c.ref=z.ref;}
    L.push(c);}
  else if(x.op==='res'){if(rol==='Cliente')return {error:'El equipo del proyecto marca los comentarios como resueltos'};const n=x.id?L.findIndex(c=>c.id===x.id):Number.isInteger(x.i)?x.i:-1;if(!L[n])return {error:'Ese comentario ya no existe'};const c={...L[n],resuelto:!!x.v};if(x.v){c.resueltoPor=u.nombre;c.resueltoFecha=hoy.slice(0,10);}else{delete c.resueltoPor;delete c.resueltoFecha;}L[n]=c;}
  else return {error:'Comentario no válido'};
  return {doc:{...p,comentarios:L}};};
// ---- v0.21.1 · cambio de un concepto en la base (clave con:<base>). Manda solo el concepto, no la base entera. auth.concepto hace lo mismo
// x = {op:'edita'|'nuevo',clave,de?,desc,udm,lineas,previo?,hist:[{que,antes,despues}],pres:[{id,hist:[{item,que,antes,despues}]}]}
const tx=(v,n)=>String(v??'').slice(0,n),entradas=(L,quien,fecha,con)=>(Array.isArray(L)?L:[]).slice(0,200).map(h=>({fecha:fecha.slice(0,10),...(fecha.length>10?{ts:fecha}:{}),quien,...(con?{item:tx(h.item,200)}:{}),que:tx(h.que,300),antes:tx(h.antes,2000),despues:tx(h.despues,2000)}));
FP.errConcepto=(b,x)=>{const T=v=>typeof v==='string'&&!!v.trim();if(!x||typeof x!=='object'||!['edita','nuevo'].includes(x.op)||!T(x.clave)||x.clave.length>80||!Array.isArray(x.lineas))return 'Cambio no válido';
  if(!T(x.desc))return 'Falta la descripción';if(!T(x.udm))return 'Falta la unidad';const c=(b.conceptos||[]).find(c=>c.clave===x.clave),ocup=c||(b.insumos||[]).some(i=>i.clave===x.clave);
  if(x.op==='nuevo'&&ocup)return 'La clave '+x.clave+' ya existe';if(x.op==='edita'&&!c)return 'Este concepto ya no existe en la base';
  if(x.op==='edita'&&!['desc','udm','lineas'].every(k=>eq((x.previo||{})[k],c[k])))return 'Otra persona cambió este concepto. Ya ves la versión nueva, repite tu cambio';
  const o=x.op==='edita'?c:(b.conceptos||[]).find(c=>c.clave===x.de),ya=(o&&o.lineas)||[],K=new Set([...(b.insumos||[]),...(b.conceptos||[]),...ya].map(i=>i.clave));
  for(const l of x.lineas){if(!l||typeof l!=='object')return 'Cambio no válido';if(ya.some(y=>eq(y,l)))continue;if(!K.has(l.clave))return 'El insumo '+l.clave+' no está en la base';if(typeof l.cantidad!=='number'||!isFinite(l.cantidad)||l.cantidad<0||l.cantidad>=1e12)return 'Revisa la cantidad de '+l.clave;}
  return null;};
// aplica el cambio ya revisado sobre la base y anota el historial de los presupuestos abiertos donde puede(p)
FP.ponConcepto=(b,ps,x,quien,fecha,puede)=>{const L=JSON.parse(JSON.stringify(x.lineas));
  if(x.op==='edita')Object.assign(b.conceptos.find(c=>c.clave===x.clave),{desc:x.desc,udm:x.udm,lineas:L});else b.conceptos.push({clave:x.clave,desc:x.desc,udm:x.udm,lineas:L,...(x.de?{tipoDe:x.de}:{}),creado:{quien,fecha:fecha.slice(0,10),nota:x.de?'Tipo de '+x.de:'Capturado a mano'}});
  b.historial=b.historial||{};b.historial[x.clave]=[...entradas(x.hist,quien,fecha),...(b.historial[x.clave]||[])];const toc=[];
  (Array.isArray(x.pres)?x.pres:[]).forEach(z=>{const p=z&&ps.find(p=>p.id===z.id);if(!p||p.baseId!==b.id||CERR.includes(p.estatus)||!puede(p))return;p.historial=[...entradas(z.hist,quien,fecha,1),...(p.historial||[])];toc.push(p);});return toc;};
FP.concepto=(d,actor,key,x,hoy)=>{const u=(FP.lista(d)||[]).find(z=>z.id===actor&&act(z)),b0=d['base:'+key.slice(4)];if(!u)return {error:'Usuario no válido'};
  if(!FP.presAlguno(d,u))return {error:u.nombre+' no puede editar bases (solo Admin o Presupuestador)'};if(!b0)return {error:'Esa base ya no existe'};
  const e=FP.errConcepto(b0,x);if(e)return {error:e};const b=JSON.parse(JSON.stringify(b0)),ps=de(d,'proy').map(p=>({...p})),out={['base:'+b.id]:b};
  FP.ponConcepto(b,ps,x,u.nombre,hoy,p=>['Admin','Presupuestador','Revisor'].includes(FP.rolEn(d,u,d['obra:'+p.obraId]))).forEach(p=>out['proy:'+p.id]=p);return {docs:out};};
// ---- qué documentos recibe cada quien
// v0.24.1 · sin usuario válido no sale ningún dato: solo con quién abre la pantalla (el primer Admin activo)
FP.usuario=(d,id)=>(FP.lista(d)||[]).find(u=>act(u)&&u.id===id)||null;
// el link de un proveedor solo le llega a quien puede cotizar en ese proyecto. Los demás reciben 'x-' y la huella: distingue a un proveedor de otro, pero no abre ni guarda una cotización
FP.alias=t=>'x-'+FP.rev(t);
FP.tokens=o=>((o&&o.paquetes)||[]).flatMap(q=>(q.invit||[]).map(i=>String(i.token||''))).filter(t=>t.length>=12);
const cambia=(s,M)=>{[...M.keys()].sort((a,b)=>b.length-a.length).forEach(a=>{s=s.split(a).join(M.get(a));});return s;};
// lo que se guarda lleva siempre los tokens verdaderos, lo mande quien lo mande
FP.sinAlias=(d,s)=>/x-[0-9a-f]{16}/.test(s)?cambia(s,new Map(de(d,'obra').flatMap(FP.tokens).map(t=>[FP.alias(t),t]))):s;
const toma=(x,ks)=>{const o={};ks.forEach(k=>{if(x[k]!=null)o[k]=x[k];});return o;};
const linV=L=>(L||[]).map(l=>toma(l,['clave','cantidad','sobre']));
// un insumo sin proveedores, precios alternos, flete, notas ni salarios. El de un paquete (paq) conserva a su proveedor, como en subIns
const insV=i=>{const o=toma(i,['clave','desc','udm','tipo','cat','sub','precio','pct','sobre','trab','sinReceta','paq']);if(i.receta&&i.receta.length)o.receta=linV(i.receta);if(i.mo!=null)o.mo={};if(i.paq&&i.proveedores&&i.proveedores.length)o.proveedores=i.proveedores;return o;};
const conV=c=>({...toma(c,['clave','desc','udm','precio','tipoDe']),lineas:linV(c.lineas)});
// claves que usa un presupuesto: las de sus partidas y todo lo que cuelga de ellas en la base, en sus ajustes y en lo congelado
const usaV=(p,b)=>{const fz=p.congelado||{},R=new Map(),pon=(k,L)=>{if(L&&L.length)R.set(k,(R.get(k)||[]).concat(L));},mete=(L,f)=>(L||[]).forEach(x=>pon(x.clave,x[f]));
  mete(b.insumos,'receta');mete(b.conceptos,'lineas');mete(p.subIns,'receta');mete(fz.insumos,'receta');mete(fz.conceptos,'lineas');Object.entries(p.overrides||{}).forEach(([k,o])=>pon(k,(o||{}).lineas));
  const S=new Set(),L=[];nodos(p.arbol,n=>L.push(n.clave));while(L.length){const k=L.pop();if(S.has(k))continue;S.add(k);(R.get(k)||[]).forEach(l=>L.push(l.clave));}return S;};
// Cliente con costos abiertos: su presupuesto con sus matrices, sin lo interno. moPu = precio ya calculado de sus cuadrillas (no recibe salarios); jref = jornal de referencia de Reportes, que sale de toda la base
const proyAb=(d,p,S)=>{const {costoPq,importacion,congelado:z,overrides:ov,precios:pr,subIns:si,...v}=p;Object.assign(v,{comentarios:(p.comentarios||[]).filter(FP.visible),historial:[],rec:true});
  const fil=(o,f)=>Object.fromEntries(Object.entries(o).filter(([k,x])=>S.has(k)&&x).map(([k,x])=>[k,f(x)]));
  if(ov&&Object.keys(ov).length)v.overrides=fil(ov,o=>({...toma(o,['desc','udm','fecha']),...(o.lineas&&o.lineas.length?{lineas:linV(o.lineas)}:{})}));if(pr&&Object.keys(pr).length)v.precios=fil(pr,x=>({precio:x.precio}));if(si&&si.length)v.subIns=si.filter(i=>S.has(i.clave));
  if(z)v.congelado={...toma(z,['fecha','total']),insumos:(z.insumos||[]).map(insV),conceptos:(z.conceptos||[]).map(conV)};
  const J=efec(d,p).insumos.filter(i=>i.udm==='jor'&&+i.precio>0&&E.tipoI(i)==='MO').map(i=>+i.precio).sort((a,b)=>a-b);v.jref=J.length?J[Math.floor(J.length/2)]:0;
  if(d['mo:org']){const m={};efec(d,{...p,estatus:''}).insumos.forEach(i=>{if(S.has(i.clave)&&i.mo&&i.mo.cuad&&i.mo.cuad.length)m[i.clave]=i.precio;});if(Object.keys(m).length)v.moPu=m;}return v;};
const baseV=(b,S)=>({...toma(b,['id','nombre','pie','orden']),insumos:(b.insumos||[]).filter(i=>S.has(i.clave)).map(insV),conceptos:(b.conceptos||[]).filter(c=>S.has(c.clave)).map(conV),historial:{},cats:[],rec:true});
const efec=(d,p)=>{const b=d['base:'+p.baseId]||de(d,'base')[0]||{insumos:[],conceptos:[]};if(CERR.includes(p.estatus)&&p.congelado)return {...b,insumos:p.congelado.insumos,conceptos:p.congelado.conceptos};
  const x=E.efectiva(b,p),mo=E.moPara(d['mo:org'],p);return mo?E.conMO(x,mo,{...E.FSR0,...(mo.fsr||{}),...(((d['obra:'+p.obraId]||{}).cfg||{}).fsr||{})}):x;};
const arbolV=ar=>(ar||[]).map(n=>{const o={id:n.id,tipo:n.tipo};if(n.tipo==='concepto'){o.clave=n.clave;o.cantidad=n.cantidad;}else{o.nombre=n.nombre;if(n.pc)o.pc=n.pc;if(n.color)o.color=n.color;if(n.abierto===false)o.abierto=false;o.hijos=arbolV(n.hijos);}return o;});
// cliente con costos cerrados: cada concepto trae solo su PU de venta como precio directo y el pie va en ceros (queda el IVA). Da los mismos totales
const proyCli=(d,p,out)=>{const b=efec(d,p),vis=new Set(),cs=[];nodos(p.arbol,n=>{if(vis.has(n.clave))return;vis.add(n.clave);const c=E.con(b,n.clave);if(c)cs.push({clave:c.clave,desc:c.desc,udm:c.udm,lineas:[],precio:E.pie(E.cdC(b,c),p.pie).pu});});
  const v={id:p.id,obraId:p.obraId,nombre:p.nombre,version:p.version,estatus:p.estatus,vigente:!!p.vigente,fecha:p.fecha,baseId:'cli-'+p.id,pie:{io:0,ic:0,fin:0,util:0,adic:0,iva:p.pie.iva},arbol:arbolV(p.arbol),comentarios:(p.comentarios||[]).filter(FP.visible),historial:[]};
  if(p.impresion)v.impresion=p.impresion;
  if(p.congelado)v.congelado={fecha:p.congelado.fecha,insumos:[],conceptos:cs};out['proy:'+p.id]=v;out['base:cli-'+p.id]={id:'cli-'+p.id,nombre:'',insumos:[],conceptos:cs,historial:{},cats:[]};};
const cfgMin=c=>c?{id:'org',nombre:c.nombre,rfc:c.rfc,direccion:c.direccion,logo:c.logo,iva:c.iva,...(c.unidades?{unidades:c.unidades}:{})}:null;
FP.vista=(d,actor,cot)=>{const us=FP.lista(d);if(cot)return FP.vistaCot(d,cot);if(!us)return d;const u=FP.usuario(d,actor);if(!u)return {_p:{entra:(FP.quien(d,'')||{}).id||''}};if(u.admin)return d;
  const out={},obs=de(d,'obra').filter(o=>(o.equipo||{})[u.id]),roles=new Set(obs.map(o=>o.equipo[u.id])),staff=roles.has('Presupuestador')||roles.has('Revisor'),pres=roles.has('Presupuestador'),otros={},bases=new Set(),rec=new Map(),eqp=new Set([u.id]);
  obs.forEach(o=>{const rol=o.equipo[u.id],cer=rol==='Cliente'&&!o.abierto;Object.keys(o.equipo).forEach(k=>eqp.add(k));
    if(cer)out['obra:'+o.id]={id:o.id,clave:o.clave,nombre:o.nombre,cliente:o.cliente,ubicacion:o.ubicacion,equipo:o.equipo,creado:o.creado};else{const {paquetes,...sp}=o;out['obra:'+o.id]=rol==='Cliente'?sp:o;if(rol!=='Cliente')(o.paquetes||[]).forEach(q=>(q.invit||[]).forEach(i=>{if(d['cot:'+i.token])out['cot:'+i.token]=d['cot:'+i.token];}));if(rol!=='Cliente')de(d,'arch').filter(x=>x.obraId===o.id).forEach(x=>out['arch:'+x.id]=x);}
    de(d,'proy').filter(p=>p.obraId===o.id).forEach(p=>{if(cer)return proyCli(d,p,out);if(rol!=='Cliente'){bases.add(p.baseId);out['proy:'+p.id]=p;return;}const S=usaV(p,d['base:'+p.baseId]||{});rec.set(p.baseId,new Set([...(rec.get(p.baseId)||[]),...S]));out['proy:'+p.id]=proyAb(d,p,S);});});
  de(d,'base').forEach(b=>{if(pres||bases.has(b.id))out['base:'+b.id]=b;else if(rec.has(b.id))out['base:'+b.id]=baseV(b,rec.get(b.id));});de(d,'proy').forEach(p=>{if(!out['proy:'+p.id]&&out['base:'+p.baseId]&&!CERR.includes(p.estatus))otros[p.baseId]=(otros[p.baseId]||0)+1;});
  if(d['mo:org']&&staff)out['mo:org']=d['mo:org'];const cf=d['config:org'];if(cf)out['config:org']=staff?cf:cfgMin(cf);if(d['acceso:'+u.id])out['acceso:'+u.id]=d['acceso:'+u.id];
  // el selector Ver como necesita los nombres de todos; el correo solo sale para el equipo de sus proyectos
  out['usuarios:org']={id:'org',lista:us.map(x=>{const y={id:x.id,nombre:x.nombre,admin:!!x.admin,activo:x.activo!==false};if(staff&&eqp.has(x.id)){y.correo=x.correo;y.alta=x.alta;}if(!eqp.has(x.id))y.fuera=true;return y;})};
  out._p={yo:u.id,otros};const M=new Map(de(d,'obra').filter(o=>(o.equipo||{})[u.id]!=='Presupuestador').flatMap(FP.tokens).map(t=>[t,FP.alias(t)]));if(!M.size)return out;const s=JSON.stringify(out),z=cambia(s,M);return z===s?out:JSON.parse(z);};
// link del proveedor: solo su paquete, sus conceptos y cantidades, y su propia cotización
FP.vistaCot=(d,t)=>{const out={_p:{cot:true}};if(d['config:org'])out['config:org']=cfgMin(d['config:org']);
  for(const o of de(d,'obra'))for(const q of o.paquetes||[]){const v=(q.invit||[]).find(i=>i.token===t);if(!v)continue;const p=(q.ganador&&q.presId&&d['proy:'+q.presId])||de(d,'proy').find(x=>x.obraId===o.id&&x.vigente);
    const bs=d['base:'+q.sinPres]||de(d,'base')[0]||{insumos:[],conceptos:[]},b=p?efec(d,p):bs,b0=p?d['base:'+p.baseId]||b:bs,ks=new Set(q.conceptos),ns=[];if(p)nodos(p.arbol,n=>{if(ks.has(n.clave))ns.push({id:n.id,tipo:'concepto',clave:n.clave,cantidad:n.cantidad});});const q2={id:q.id,nombre:q.nombre,conceptos:q.conceptos,invit:[v]};
    ['limite','contacto','alcance','archivos'].forEach(k=>{if(q[k])q2[k]=q[k];});(q.archivos||[]).forEach(a=>{const x=d['arch:'+a.id];if(x&&x.obraId===o.id)out['arch:'+a.id]=x;});
    if(q.cant)q2.cant=q.cant;if(q.ganador){q2.ganador=q.ganador===t?t:'otro';if(q.presId)q2.presId=q.presId;if(q.contrato&&q.contrato.cant)q2.contrato={cant:q.contrato.cant};if(q.ganador===t&&q.creados)q2.creados=q.creados;}
    out['obra:'+o.id]={id:o.id,clave:o.clave,nombre:o.nombre,ubicacion:o.ubicacion,paquetes:[q2]};
    out['base:cot']={id:'cot',nombre:'',insumos:[],historial:{},cats:[],conceptos:q.conceptos.map(k=>{const c=E.con(b,k)||E.con(b0,k)||{};return {clave:k,desc:c.desc||k,udm:c.udm||'',lineas:[]};})};
    if(p)out['proy:'+p.id]={id:p.id,obraId:p.obraId,nombre:p.nombre,version:p.version,estatus:'Borrador',vigente:!!p.vigente,fecha:p.fecha,baseId:'cot',pie:{io:0,ic:0,fin:0,util:0,adic:0,iva:p.pie.iva},arbol:ns,historial:[],comentarios:[]};
    if(d['cot:'+t])out['cot:'+t]=d['cot:'+t];return out;}
  return out;};
// ---------- v0.23.1 · servidor de la demo: lo mismo que scripts/store.py, con los documentos en el navegador ----------
// leer() → {clave: doc}, escribir(docs). La revisión es la huella del contenido
FP.rev=v=>{const t=JSON.stringify(v);let a=0xdeadbeef,b=0x41c6ce57;for(let i=0;i<t.length;i++){const c=t.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677);}a=Math.imul(a^a>>>16,2246822507)^Math.imul(b^b>>>13,3266489909);b=Math.imul(b^b>>>16,2246822507)^Math.imul(a^a>>>13,3266489909);return (b>>>0).toString(16).padStart(8,'0')+(a>>>0).toString(16).padStart(8,'0');};
FP.VIEJA='Esta pestaña tiene una versión anterior de fima. Recárgala y repite tu último cambio';FP.CAMBIO='Alguien guardó antes que tú';
FP.servidor=(leer,escribir)=>{const partes={},tipo=k=>k.split(':')[0];
  const choque=(d,k,r,nv)=>{const a=d[k];if(a==null)return r==null||r==='0'?null:{conflict:true,key:k};if(nv!=null&&JSON.stringify(a)===JSON.stringify(nv))return null;
    if(r==null)return ['cot','acceso','arch'].includes(tipo(k))?null:{vieja:true,denied:true};return r===FP.rev(a)?null:{conflict:true,key:k};};
  const no=(error,x)=>({ok:false,error,...x});
  const guarda=(d,actor,k,nv,r)=>{if(typeof k!=='string'||!k||k.length>80||['cmt','con','lote'].includes(tipo(k)))return no('clave inválida');const x=choque(d,k,r,nv);if(x)return no(x.vieja?FP.VIEJA:FP.CAMBIO,x);
    const e=FP.check(d,actor,k,nv);if(e)return no(e,{denied:true});if(k==='mo:org')nv=E.guardaTasas(d[k],{...nv},de(d,'proy'));if(nv===null){delete d[k];return {ok:true,rev:'0'};}d[k]=nv;return {ok:true,rev:FP.rev(nv)};};
  return {query(n,q){q=q||{};if(n!=='get_state')throw new Error(n);const d=leer(),v=FP.vista(d,q.actor,q.cot),revs={},docs={},A={};de(d,'obra').flatMap(FP.tokens).forEach(t=>A['cot:'+FP.alias(t)]='cot:'+t);for(const k in v)if(k!=='_p')revs[k]=FP.rev(v[k].rec?v[k]:d[A[k]||k]||v[k]);const L=q.solo&&q.solo.split(',');for(const k in v)if(!L||(k==='_p'&&v._p)||L.includes(k))docs[k]=v[k];return {ok:true,docs,revs};},
    evento(n,p){p=p||{};const d=leer();if(n==='reset_seed'){const e=FP.check(d,p.actor,'',null,'reset');if(e)return no(e,{denied:true});escribir(null);return {ok:true};}
      if(n!=='save_state')return no('Disponible en la versión completa');
      const k=p.key;let v=p.value;if(p.parts>1){const b=partes[p.upload]=partes[p.upload]||[];b[p.part]=v;if(b.filter(x=>x!=null).length<p.parts)return {ok:true,partial:p.part};v=b.join('');delete partes[p.upload];}
      if(typeof k!=='string'||!k||k.length>80)return no('clave inválida');if(v&&!k.startsWith('cot:'))v=FP.sinAlias(d,typeof v==='string'?v:JSON.stringify(v));const nv=v==null||v===''?null:typeof v==='string'?JSON.parse(v):v;
      if(k.startsWith('cmt:')||k.startsWith('con:')){const h=new Date().toISOString(),z=k.startsWith('cmt:')?FP.comentar(d,p.actor,k,nv,h):FP.concepto(d,p.actor,k,nv,h);if(z.error)return no(z.error,{denied:true});
        const D=z.docs||{['proy:'+k.slice(4)]:z.doc},revs={};for(const i in D){revs[i]=[FP.rev(d[i]),FP.rev(D[i])];d[i]=D[i];}escribir(d);return {ok:true,revs};}
      if(k.startsWith('lote:')){if(!nv||!Array.isArray(nv.docs)||nv.docs.length>200)return no('Guardado no válido');const L=nv.docs.map(x=>({k:x.key,r:String(x.rev),s:x.suma,v:x.suma||x.value===''?null:JSON.parse(x.value)}));
        const keys=[...Object.entries(nv.deps||{}).filter(([i,r])=>(d[i]==null?'0':FP.rev(d[i]))!==r).map(x=>x[0]),...L.filter(x=>choque(d,x.k,x.r,x.v)).map(x=>x.k)];if(keys.length)return no(FP.CAMBIO,{conflict:true,key:keys[0],keys});
        const revs={};for(const x of L){if(x.s){const a=tipo(x.k)==='base'&&d[x.k];if(!a||!Array.isArray(x.s.insumos)||!Array.isArray(x.s.conceptos)||!x.s.historial)return no('Guardado no válido');x.v={...a,insumos:[...(a.insumos||[]),...x.s.insumos],conceptos:[...(a.conceptos||[]),...x.s.conceptos],historial:{...(a.historial||{}),...x.s.historial}};}
          const z=guarda(d,p.actor,x.k,x.v,x.r);if(!z.ok)return z;revs[x.k]=z.rev;}escribir(d);return {ok:true,revs};}// si uno no pasa, no se escribe ninguno
      const z=guarda(d,p.actor,k,nv,p.rev);if(z.ok)escribir(d);return z;}};};
if(typeof module!=='undefined')module.exports=FP;else window.FP=FP;})();
