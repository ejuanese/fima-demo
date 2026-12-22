// Semilla Proyecto Demo (Constructora Ejemplo, APU v10dic26). Ver notas "est" = precio estimado, no viene en el texto del spec.
(function(){
const HOY='2026-12-10', QUIEN='Usuario Demo';
// [clave, desc, udm, cat, sub, precio, est?, proveedor]
const INS=[
['1BLOCK-15','Block de concreto 15x20x40 cm','pza','Materiales','Prefabricados',12.85],
['1VIG-125','Vigueta pretensada 12-5','mL','Materiales','Prefabricados',101.79],
['1BOVEP15','Bovedilla EPS 15x63x123 cm','pza','Materiales','Prefabricados',105.67],
['1ACE-V-003','Varilla corrugada #3 (3/8")','kg','Materiales','Acero de Refuerzo',19.30],
['1ARMEX-1530','Armex 15x30-4','mL','Materiales','Acero de Refuerzo',48.00,1],
['1MALLA-66','Malla electrosoldada 6x6-10/10','m2','Materiales','Acero de Refuerzo',38.50,1],
['1CIMB-MAD','Cimbra de madera (renta y desgaste)','m2','Materiales','Cimbra',180.00,1],
['1POLI-600','Polietileno calibre 600 (barrera de vapor)','m2','Materiales','Impermeabilizantes',18.50,1],
['1SIKAFLEX','Sellador Sikaflex 1A','mL','Materiales','Impermeabilizantes',62.00,1],
['1IMPC-AS','Impermeabilizante asfáltico para cadenas','m2','Materiales','Impermeabilizantes',85.00,1],
['2MBLOCK-001','Muro de block 15x20x40 (mano de obra)','m2','MO','Albañilería',115.03],
['2ACARREO-003','Jornal de acarreo de material en obra','jor','MO','Albañilería',511.25],
['2LOSA-VB','Losa vigueta y bovedilla, mano de obra','m2','MO','Albañilería',306.75],
['2CADC-MO','Cadena de cimentación, mano de obra','mL','MO','Albañilería',204.50],
['2EXC-MO','Excavación a mano','m3','MO','Albañilería',520.00,1],
['2PLANT-MO','Plantilla de concreto, mano de obra','m2','MO','Albañilería',65.00,1],
['2DADO-MO','Dado de concreto, mano de obra','mL','MO','Albañilería',210.00,1],
['2CAST-MO','Castillo, mano de obra','mL','MO','Albañilería',85.00,1],
['2CADN-MO','Cadena de nivelación, mano de obra','mL','MO','Albañilería',110.00,1],
['2FIRM-MO','Firme y barrera de vapor, mano de obra','m2','MO','Albañilería',70.00,1],
['2JUNT-MO','Corte y sellado de juntas, mano de obra','mL','MO','Albañilería',45.00,1],
['3VIBR-001','Vibrador de gasolina Felsa','hr','Indirectos','Obra',79.93],
['4CONC250HO',"Concreto f'c=250 hecho en obra",'m3','Materiales','Cementantes',3789.11],
['4CONC150HO',"Concreto f'c=150 hecho en obra",'m3','Materiales','Cementantes',2502.00],
['4MORPM','Mortero CG:C:P 1:2:7 para pegar muros','m3','Materiales','Cementantes',2421.87],
['4PELD-ESC','Peldaños de escalera','mL','','',520.01],
['7TRAZO-003','Topografía, trazo y nivelación','m2','Indirectos','Obra',15.34,0,'Topoaxis'],
['7KIMI-001','Mortero arquitectónico Kimicolor blanco sascab','m2','Subcontratos','Acabados',334.57],
['7IMPER-CEM','Impermeabilizante cementoso','m2','Subcontratos','Impermeabilización',243.33],
['7LOUVER','Puerta batiente con louver de aluminio 2 hojas','pza','Subcontratos','Louver',9015.15],
['7APLAN-001','Aplanado de mezcla en muros laterales','m2','Subcontratos','Acabados',300.00,1],
['7SELL-001','Sellador para muros','m2','Subcontratos','Acabados',70.00,1],
['%HERR','Herramienta menor, % de trabajos','(%)tr','Auxiliares','Herramientas',0],
['%EPP','Equipo de protección personal, % de trabajos','(%)tr','Auxiliares','EPP',0],
['%IMSS','Cuotas IMSS, % de trabajos','(%)tr','Auxiliares','IMSS',0],
['%LIMP','Limpieza y desalojo','servicio','Indirectos','Obra',1000.00],
];
const CARGOS=(imss)=>[['%HERR',.03],['%EPP',.02],['%IMSS',imss||.25]];
const MURO=[['1BLOCK-15',14.2],['%HERR',.03],['%EPP',.02],['%IMSS',.25],['%LIMP',.02153],['4MORPM',.015],['2MBLOCK-001',1],['2ACARREO-003',.025]];
// [clave, desc, udm, CD objetivo del APU, lineas]
const CON=[
['5TRAZO-001','Trazo y nivelación','m2',22.99,[['7TRAZO-003',1]]],
['5EXC-001','Excavación a mano','m3',912.33,[['2EXC-MO',1],...CARGOS(),['%LIMP',.02153]]],
['5PLANT-001','Plantilla de concreto 5 cm','m2',238.00,[['4CONC150HO',.05],['2PLANT-MO',1],...CARGOS()]],
['5DADO-4040','Dado de concreto 40x40','mL',1475.47,[['4CONC250HO',.16],['1ACE-V-003',8.5],['1CIMB-MAD',1.6],['2DADO-MO',1],['3VIBR-001',.25],...CARGOS()]],
['5CADC-003-PB','Cadena de cimentación doble armex','mL',544.85,[['4CONC250HO',.045],['1ARMEX-1530',2.1],['2CADC-MO',1],...CARGOS()]],
['5IMPCAD-001','Impermeabilización de cadenas','mL',88.23,[['1IMPC-AS',.75],['2FIRM-MO',.1]]],
['5BARR-001','Barrera de vapor','m2',74.22,[['1POLI-600',1.1],['2FIRM-MO',.2],...CARGOS()]],
['5FIRM-001-PB','Firme de concreto 5-7 cm con malla','m2',313.99,[['4CONC150HO',.06],['1MALLA-66',1.1],['2FIRM-MO',1]]],
['5MB15-001-PB','Muro de block hueco de concreto 15x20x40 cm','m2',406.48,MURO],
['5CAST-1515','Castillo 15x15','mL',275.04,[['4CONC250HO',.0225],['1ACE-V-003',2.4],['1CIMB-MAD',.25],['2CAST-MO',1]]],
['5ANCL-001','Anclaje de castillos','mL',48.53,[['1ACE-V-003',1.2],['2CAST-MO',.15]]],
['5CADN-1520','Cadena de nivelación 15x20','mL',384.24,[['4CONC250HO',.03],['1ACE-V-003',3.2],['1CIMB-MAD',.4],['2CADN-MO',1]]],
['5V&B20-EPS-001-PB','Losa vigueta y bovedilla EPS 20 cm','m2',1269.09,[['1VIG-125',1.679],['1BOVEP15',1.7073],['4CONC250HO',.05],['1MALLA-66',1.1],['2LOSA-VB',1],['3VIBR-001',.05],['%HERR',.03],['%EPP',.02],['%IMSS',.143338]]],
['5CORTLOS','Juntas de dilatación, corte y sellado','mL',164.90,[['1SIKAFLEX',1],['2JUNT-MO',1],...CARGOS()]],
['5-DEMO-ESC','Escalera Proyecto Demo','pza',26146.21,[['4MB15-AUX',4.61],['4PELD-ESC',20.09]]],
['5IMPER-004','Impermeabilizante cementoso en losa','m2',269.55,[['7IMPER-CEM',1]]],
['5KIMP-BS01','Mortero arquitectónico Kimicolor blanco sascab','m2',421.22,[['7KIMI-001',1]]],
['5APLAN-001','Aplanado en muros laterales','m2',365.27,[['7APLAN-001',1]]],
['5SELL-001','Sellador en muros laterales','m2',83.41,[['7SELL-001',1]]],
['5CAN-P01','Puerta batiente con louver de aluminio','pza',11349.81,[['7LOUVER',1]]],
];
window.buildSeed=function(E){ // E = engine
  const insumos=INS.map(([clave,desc,udm,cat,sub,precio,est,prov])=>({clave,desc,udm,cat,sub,precio,fecha:HOY,est:!!est,
    receta:null,proveedores:[{nombre:prov||'APU Proyecto Demo',precio,fecha:HOY,actual:true}],creado:{quien:QUIEN,fecha:HOY,nota:'Importado del APU Proyecto Demo'}}));
  insumos.push({clave:'4MB15-AUX',desc:'Muro de block 15x20x40 (auxiliar, dentro de la escalera)',udm:'m2',cat:'',sub:'',precio:0,fecha:HOY,receta:MURO.map(([c,q])=>({clave:c,cantidad:q})),proveedores:[],creado:{quien:QUIEN,fecha:HOY,nota:'Importado del APU Proyecto Demo'}});
  const base={id:'demo-base',nombre:'Proyecto Demo',nota:'importada del APU 10dic26',creado:{quien:QUIEN,fecha:HOY},insumos,conceptos:[],historial:{},pie:{io:5,ic:5,fin:0,util:12,adic:0,iva:16}};
  CON.forEach(([clave,desc,udm,cd,lin],i)=>{
    const c={clave,desc,udm,lineas:lin.map(([k,q])=>({clave:k,cantidad:q})),creado:{quien:QUIEN,fecha:HOY,nota:'Importado del APU Proyecto Demo'}};
    base.conceptos.push(c);
    const got=E.cdMatriz(base,c.lineas);
    const res=Math.round((cd-got)*100)/100;
    if(res>0.004){const k='4SR-'+String(i+1).padStart(2,'0');
      base.insumos.push({clave:k,desc:'Resto del APU sin desglose · '+desc,udm,cat:'Por asignar',sub:'Sin receta',precio:res,fecha:HOY,est:true,sinReceta:true,receta:null,proveedores:[{nombre:'APU Proyecto Demo',precio:res,fecha:HOY,actual:true}],creado:{quien:QUIEN,fecha:HOY,nota:'Saldo para cuadrar el CD del APU'}});
      c.lineas.push({clave:k,cantidad:1});}
    else if(res<-0.004) console.warn('CD excede',clave,res);
  });
  const g=(nombre,hijos)=>({id:E.uid(),tipo:'grupo',nombre,hijos,abierto:true});
  const k=(clave,cantidad)=>({id:E.uid(),tipo:'concepto',clave,cantidad});
  const obra={id:'p-demo',clave:'Proyecto Demo',nombre:'Proyecto Demo, Escenario',cliente:'Constructora Ejemplo',ubicacion:'Proyecto Demo',creado:{quien:QUIEN,fecha:HOY}};
  const proy={id:'demo',obraId:obra.id,nombre:'Proyecto Demo, Escenario',baseId:base.id,version:'10dic26',estatus:'Aprobado',vigente:true,fecha:HOY,
    creado:{quien:QUIEN,fecha:HOY,nota:'Versión 10dic26 del APU Proyecto Demo'},
    pie:{io:5,ic:5,fin:0,util:12,adic:0,iva:16},historial:[],
    arbol:[
      g('ESTRUCTURA',[g('Preliminares',[k('5TRAZO-001',53.31),k('5EXC-001',4.44)]),
        g('Cimentación',[k('5PLANT-001',13.31),k('5DADO-4040',3.6),k('5CADC-003-PB',44.38),k('5IMPCAD-001',44.38)]),
        g('Firme',[k('5BARR-001',9.88),k('5FIRM-001-PB',9.88)]),
        g('Muros',[k('5MB15-001-PB',36.32),k('5CAST-1515',13.5),k('5ANCL-001',7.5),k('5CADN-1520',45.4)]),
        g('Losa',[k('5V&B20-EPS-001-PB',46.95),k('5CORTLOS',44.63)])]),
      g('ESCALERA',[k('5-DEMO-ESC',1)]),
      g('ACABADOS',[k('5IMPER-004',46.95),k('5KIMP-BS01',37.66),k('5APLAN-001',37.66),k('5SELL-001',37.66)]),
      g('LOUVER',[k('5CAN-P01',1)])]};
  // CMT-DEMO: comentarios de ejemplo
  {const fnd=(ns,f)=>{for(const n of ns){if(f(n))return n;const r=n.hijos&&fnd(n.hijos,f);if(r)return r;}return null;};
   const mu=fnd(proy.arbol,n=>n.tipo==='grupo'&&n.nombre==='Muros'),im=fnd(proy.arbol,n=>n.tipo==='concepto'&&n.clave==='5IMPER-004');
   proy.comentarios=[...(proy.comentarios||[]),{fecha:'2026-12-11',quien:'Roberto Vega',rol:'Revisor',texto:'Antes de aprobar, confirmemos el pie de precio con dirección.'},
    ...(mu?[{ref:{tipo:'partida',id:mu.id},fecha:'2026-12-12',quien:'Roberto Vega',rol:'Revisor',texto:'¿Los castillos ya incluyen la cimbra? Revisar cantidades contra planos.'}]:[]),
    ...(im?[{ref:{tipo:'concepto',id:im.id},fecha:'2026-12-13',quien:'Mariana Ruiz',rol:'Presupuestador',texto:'Precio de impermeabilizante actualizado con la cotización nueva.',resuelto:true,resueltoPor:'Roberto Vega',resueltoFecha:'2026-12-14'}]:[])];}
  return {bases:[base],obras:[obra],proyectos:[proy]};
};
})();
