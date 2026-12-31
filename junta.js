// v0.23.1 · Juntar dos cambios hechos al mismo documento desde dos pestañas o por dos personas.
// base = como estaba cuando esta pestaña lo leyó, mia = como está aquí, suya = como quedó en el servidor.
// Lo que cambió un solo lado entra; lo que cambiaron los dos y no es igual sale en `ch` para que la persona decida.
(function(){const FJ={};
const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v),priv=k=>k[0]==='_'||k==='abierto';// _imp y abierto son de la pantalla: nunca chocan
const eq=(a,b)=>{if(a===b||(a==null&&b==null))return true;if(typeof a!=='object'||typeof b!=='object'||!a||!b||Array.isArray(a)!==Array.isArray(b))return false;
  if(Array.isArray(a))return a.length===b.length&&a.every((x,i)=>eq(x,b[i]));for(const k in a)if(!priv(k)&&!eq(a[k],b[k]))return false;for(const k in b)if(!priv(k)&&!(k in a)&&b[k]!=null)return false;return true;};
FJ.eq=eq;
const idDe=x=>typeof x==='string'?x:Array.isArray(x)?(typeof x[0]==='string'?x[0]:null):obj(x)?x.id??x.token??x.clave??null:null;
const mapa=L=>{const m=new Map();for(const x of L){const k=idDe(x);if(k==null||m.has(k))return null;m.set(k,x);}return m;};
// estos datos se leen juntos: si los dos lados tocaron alguno, se elige un lado completo
const PRECIO=['precio','fecha','est','proveedores','mo','receta','udm','tipo','pct','sobre'],ADJ=['ganador','contrato','adjudicado','propuesta','regresada','presId','creados','prev','orig','creadosDe'];
const DINERO=['arbol','pie','overrides','subIns','precios','costoPq','baseId'],ESTADO=['estatus','congelado','tasas'];
FJ.DINERO=[...DINERO,...ESTADO];
const enteros=new Set(['lineas','receta','congelado','importacion','cv','cuad','partidas','pdf']);// se toman completos, no renglón por renglón
const dif=(a,b)=>[...new Set([...Object.keys(a||{}),...Object.keys(b||{})])].filter(k=>!priv(k)&&!eq((a||{})[k],(b||{})[k]));
// orden de una lista: manda quien la reordenó; lo que agregó el otro entra detrás de su vecino
const orden=(b,m,s,vale)=>{const enM=new Set(m),enB=new Set(b),c1=b.filter(k=>enM.has(k)),c2=m.filter(k=>enB.has(k)),reord=c1.some((k,i)=>k!==c2[i]),[A,O]=reord?[m,s]:[s,m],out=A.filter(vale),ya=new Set(out);
  O.forEach((k,i)=>{if(ya.has(k)||!vale(k))return;let j=i-1;while(j>=0&&!ya.has(O[j]))j--;out.splice(j<0?0:out.indexOf(O[j])+1,0,k);ya.add(k);});return out;};
FJ.junta=(base,mia,suya,kind,pref)=>{const ch=[],choca=(ruta,b,m,s,duro)=>{ch.push({ruta,b,m,s,duro:!!duro});return pref==='mia'?m:s;};
  const hoja=(b,m,s,ru,duro)=>eq(m,s)||eq(m,b)?s:eq(s,b)?m:choca(ru,b,m,s,duro);
  const j=(b,m,s,ru)=>{const k=ru[ru.length-1],pa=ru[ru.length-2];if(m===s)return s;
    if(obj(m)&&obj(s)&&!enteros.has(k)&&pa!=='overrides'&&pa!=='costoPq'&&!(pa==='precios'&&kind==='proy'))return objeto(obj(b)?b:{},m,s,ru);
    if(Array.isArray(m)&&Array.isArray(s)&&!enteros.has(k))return lista(Array.isArray(b)?b:[],m,s,ru);return hoja(b,m,s,ru);};
  const objeto=(b,m,s,ru)=>{const o={},pa=ru[ru.length-2],ks=new Set([...Object.keys(s),...Object.keys(m)]);
    if((pa==='insumos'||pa==='subIns')&&kind!=='cot'){const g=x=>Object.fromEntries(PRECIO.map(k=>[k,x[k]]));let z;const B=g(b),M=g(m),Z=g(s);
      if(eq(M,Z)||eq(M,B))z=s;else if(eq(Z,B))z=m;else{const k=PRECIO.find(k=>!eq(M[k],B[k])&&!eq(M[k],Z[k]))||'precio';choca([...ru,k],B[k],M[k],Z[k]);z=pref==='mia'?m:s;}
      PRECIO.forEach(k=>{ks.delete(k);if(z[k]!==undefined)o[k]=z[k];});}
    if(pa==='paquetes'){const a=dif(b,m).filter(k=>k!=='ctl'),z=dif(b,s).filter(k=>k!=='ctl');if(a.length&&z.length&&[...a,...z].some(k=>ADJ.includes(k))&&![...new Set([...a,...z])].every(k=>eq(m[k],s[k]))){choca([...ru,'ganador'],b,m,s,true);return s;}}
    for(const k of ks){if(priv(k)){const v=k in m?m[k]:s[k];if(v!==undefined)o[k]=v;continue;}const v=j(b[k],m[k],s[k],[...ru,k]);if(v!==undefined)o[k]=v;}return o;};
  // de cada elemento con clave: agregado, borrado o cambiado por uno o por los dos
  const uno=(k,B,M,Z,ru)=>{const b=B.get(k),m=M.get(k),s=Z.get(k),r=[...ru,k];if(m!==undefined&&s!==undefined)return j(b,m,s,r);if(m!==undefined)return b===undefined?m:eq(m,b)?undefined:choca(r,b,m,undefined);
    return b===undefined?s:eq(s,b)?undefined:choca(r,b,undefined,s);};
  const lista=(b,m,s,ru)=>{if(ru.includes('historial')){const B=new Set(b.map(x=>JSON.stringify(x))),Z=new Set(s.map(x=>JSON.stringify(x))),n=m.filter(x=>{const t=JSON.stringify(x);return !B.has(t)&&!Z.has(t);});if(!n.length)return s;
      const a=s.filter(x=>!B.has(JSON.stringify(x))),v=s.filter(x=>B.has(JSON.stringify(x)));return [...n,...a].sort((x,y)=>String(y.ts||y.fecha||'').localeCompare(String(x.ts||x.fecha||''))).concat(v);}
    if(ru.length===1&&ru[0]==='arbol'){const t=arbol(b,m,s);if(t)return t;return hoja(b,m,s,ru,true);}
    const B=mapa(b),M=mapa(m),Z=mapa(s);if(!B||!M||!Z)return hoja(b,m,s,ru);
    const v=new Map();for(const k of new Set([...Z.keys(),...M.keys()])){const x=uno(k,B,M,Z,ru);if(x!==undefined)v.set(k,x);}return orden([...B.keys()],[...M.keys()],[...Z.keys()],k=>v.has(k)).map(k=>v.get(k));};
  // partidas y conceptos: cada renglón se compara por su id, aunque haya cambiado de partida
  const plano=ar=>{const m=new Map();let ok=true;const f=(L,par)=>L.forEach(n=>{if(!n||n.id==null||m.has(n.id)){ok=false;return;}const {hijos,...d}=n;m.set(n.id,{d,par,h:hijos?hijos.map(x=>x.id):null});if(hijos)f(hijos,n.id);});f(ar,'');m.raiz=ar.map(x=>x.id);return ok?m:null;};
  const arbol=(b,m,s)=>{const B=plano(b),M=plano(m),Z=plano(s);if(!B||!M||!Z)return null;const D=new Map(),P=new Map(),dn=X=>({get:k=>X.has(k)?X.get(k).d:undefined}),dB=dn(B),dM=dn(M),dZ=dn(Z);
    for(const k of new Set([...Z.keys(),...M.keys()])){const x=uno(k,dB,dM,dZ,['arbol']);if(x===undefined)continue;D.set(k,x);const pb=B.get(k)?.par,pm=M.get(k)?.par,ps=Z.get(k)?.par;
      P.set(k,pm===undefined?ps:ps===undefined?pm:pm===ps||pm===pb?ps:ps===pb?pm:choca(['arbol',k,'partida'],pb,pm,ps));}
    // un lado borró la partida y el otro le puso o le cambió algo: se pregunta, y manda el lado elegido
    const E_=pref==='mia'?M:Z;for(let otra=true;otra;){otra=false;for(const k of [...D.keys()]){const p=P.get(k);if(!p||D.has(p))continue;otra=true;
      if(!ch.some(c=>c.ruta[0]==='arbol'&&(c.ruta[1]===k||c.ruta[1]===p)))choca(['arbol',p],B.get(p)?.d,M.get(p)?.d,Z.get(p)?.d);
      const x=E_.get(p);if(x){const pon=(q,y)=>{D.set(q,y.d);P.set(q,y.par);(y.h||[]).forEach(h=>D.has(h)||pon(h,E_.get(h)));};pon(p,x);}else{D.delete(k);P.delete(k);}}}
    const h=(X,p)=>p===''?X.raiz:X.get(p)?.h||[];let n=0;const arma=p=>orden(h(B,p),h(M,p),h(Z,p),k=>D.has(k)&&P.get(k)===p).map(k=>{n++;const d=D.get(k),g=M.get(k)?.h||Z.get(k)?.h;return g?{...d,hijos:arma(k)}:{...d};});
    const r=arma('');return n===D.size?r:null;};// dos movimientos cruzados pueden dejar renglones sueltos
  if(kind==='proy'&&obj(base)&&base.id){const a=dif(base,mia),z=dif(base,suya),toca=(L,K)=>L.some(k=>K.includes(k)&&!eq(mia[k],suya[k]));if((toca(a,ESTADO)&&toca(z,FJ.DINERO))||(toca(z,ESTADO)&&toca(a,FJ.DINERO)))return {doc:suya,ch:[{ruta:['estatus'],b:base.estatus,m:mia.estatus,s:suya.estatus,duro:true}]};}
  const doc=objeto(obj(base)?base:{},mia,suya,[]);if(kind==='proy')sana(doc,[suya,mia,base]);return {doc,ch};};
// v0.24 · un lado quitó el costo del proveedor y el otro ajustó ese concepto: si la matriz que quedó lo usa, vuelve con ella. Sin él, el concepto valdría cero
const sana=(d,L)=>{const S=new Set((d.subIns||[]).map(i=>i.clave)),B=(d.subIns||[]).slice();let n=0;
  Object.values(d.overrides||{}).forEach(o=>((o&&o.lineas)||[]).forEach(l=>{if(S.has(l.clave))return;for(const x of L){const i=((x&&x.subIns)||[]).find(i=>i.clave===l.clave);if(!i)continue;S.add(l.clave);B.push(i);n++;
    const e=i.paq&&(x.costoPq||{})[i.paq];if(e&&!(d.costoPq||{})[i.paq])d.costoPq={...(d.costoPq||{}),[i.paq]:e};break;}}));if(n)d.subIns=B;};
// qué cambió de a a z, para decir con palabras lo que no se pudo guardar: [{ruta,b,m}]
FJ.difs=(a,z)=>{const r=[],f=(b,m,ru)=>{const k=ru[ru.length-1];if(k==='historial'||eq(b,m))return;const B=Array.isArray(b)&&Array.isArray(m)&&!enteros.has(k)&&mapa(b),M=B&&mapa(m);
    if(B&&M){for(const i of new Set([...B.keys(),...M.keys()]))f(B.get(i),M.get(i),[...ru,i]);return;}if(obj(b)&&obj(m)&&!enteros.has(k)){for(const i of dif(b,m))f(b[i],m[i],[...ru,i]);return;}r.push({ruta:ru,b,m});};f(a||{},z||{},[]);return r;};
if(typeof module!=='undefined')module.exports=FJ;else window.FJ=FJ;})();
