// Datos de ejemplo de la demo. Todo es inventado: obra, cantidades, precios, salarios y proveedores.
(function(){
const HOY='2026-12-08', QUIEN='Usuario Demo';
const P1='Materiales Ficticios Uno',P2='Aceros Imaginarios Dos',P3='Acabados de Mentira Tres',P4='Cuadrilla Inventada Cuatro',P5='Rentas Ficticias Cinco',P6='Selladores Inventados Seis';
// [clave, desc, udm, cat, sub, precio, est?, proveedor]
const INS=[
['1BLK-12','Block hueco de cemento 12x20x40 cm','pza','Materiales','Prefabricados',16.40,0,P1],
['1CEM-GRIS','Cemento gris, saco de 50 kg','pza','Materiales','Cementantes',247.60,0,P1],
['1ARENA','Arena cribada','m3','Materiales','Agregados',431.70,0,P1],
['1GRAVA','Grava de 3/4"','m3','Materiales','Agregados',468.90,0,P1],
['1VAR-04','Varilla corrugada de 1/2"','kg','Materiales','Acero de Refuerzo',23.65,0,P2],
['1ALAMBRE','Alambre recocido','kg','Materiales','Acero de Refuerzo',37.20,0,P2],
['1CAST-ARM','Castillo armado prefabricado 12x12','mL','Materiales','Acero de Refuerzo',56.80,0,P2],
['1TRIPLAY','Triplay de cimbra, por uso','m2','Materiales','Cimbra',94.30,1,P1],
['1PISO-CER','Piso cerámico 45x45 cm','m2','Materiales','Pisos',213.40,0,P3],
['1ADHESIVO','Adhesivo para piso, saco de 20 kg','pza','Materiales','Cementantes',138.70,0,P3],
['1PINT-VIN','Pintura vinílica','pza','Materiales','Pinturas',1486.00,0,P3],
['1EMULSION','Emulsión asfáltica, cubeta de 19 L','pza','Materiales','Impermeabilizantes',917.30,0,P6],
['2TRAZO-MO','Limpieza y trazo, mano de obra','m2','MO','Albañilería',13.90,0,P4],
['2EXCAV-MO','Excavación en cepa, mano de obra','m3','MO','Albañilería',386.40,0,P4],
['2RELL-MO','Relleno compactado, mano de obra','m3','MO','Albañilería',174.60,0,P4],
['2COLADO-MO','Colado de concreto, mano de obra','m3','MO','Albañilería',692.80,0,P4],
['2ARMADO-MO','Habilitado y armado de acero, mano de obra','kg','MO','Albañilería',11.35,0,P4],
['2CIMBRA-MO','Cimbrado y descimbrado, mano de obra','m2','MO','Albañilería',147.20,0,P4],
['2MURO-MO','Muro de block de 12 cm, mano de obra','m2','MO','Albañilería',158.90,0,P4],
['2APLAN-MO','Aplanado fino, mano de obra','m2','MO','Albañilería',126.30,0,P4],
['2PISO-MO','Colocación de piso, mano de obra','m2','MO','Albañilería',169.50,0,P4],
['2PINT-MO','Pintura a dos manos, mano de obra','m2','MO','Albañilería',48.60,1,P4],
['3REVOLV','Revolvedora de un saco','hr','Indirectos','Obra',92.70,0,P5],
['3BAILAR','Bailarina compactadora','hr','Indirectos','Obra',118.40,0,P5],
['7IMPER-SBS','Membrana impermeable prefabricada, instalada','m2','Subcontratos','Impermeabilización',287.90,0,P6],
['7IMPER-PRE','Sellado impermeable de pretil, instalado','mL','Subcontratos','Impermeabilización',113.80,1,P6],
['7VENT-ALU','Ventana corrediza de aluminio 1.50x1.20 m, instalada','pza','Subcontratos','Herrería',5328.00,0,P3],
['7PTA-MET','Puerta metálica de servicio 0.90x2.10 m, instalada','pza','Subcontratos','Herrería',6874.00,1,P3],
['%HERR','Herramienta menor, % de trabajos','(%)tr','Auxiliares','Herramientas',0,0,'Cálculo interno'],
['%EPP','Equipo de protección personal, % de trabajos','(%)tr','Auxiliares','EPP',0,0,'Cálculo interno'],
['%IMSS','Cuotas IMSS, % de trabajos','(%)tr','Auxiliares','IMSS',0,0,'Cálculo interno'],
];
// auxiliares con receta: su precio sale de los insumos
const AUX=[
['4CONC-200',"Concreto f'c=200 hecho en obra",'m3',[['1CEM-GRIS',7.3],['1ARENA',.54],['1GRAVA',.67],['3REVOLV',1.4]]],
['4CONC-100',"Concreto f'c=100 hecho en obra",'m3',[['1CEM-GRIS',4.8],['1ARENA',.58],['1GRAVA',.71],['3REVOLV',1.3]]],
['4MORT-14','Mortero cemento-arena 1:4','m3',[['1CEM-GRIS',8.6],['1ARENA',1.17]]],
];
const CARGOS=[['%HERR',.035],['%EPP',.018],['%IMSS',.274]];
// [clave, desc, udm, lineas]
const CON=[
['5PRE-01','Limpieza, trazo y nivelación del terreno','m2',[['2TRAZO-MO',1],...CARGOS]],
['5PRE-02','Excavación en cepa a mano, material blando','m3',[['2EXCAV-MO',1],...CARGOS]],
['5PRE-03','Relleno compactado con material de la excavación','m3',[['2RELL-MO',1],['3BAILAR',.42],...CARGOS]],
['5CIM-01',"Plantilla de concreto f'c=100 de 6 cm",'m2',[['4CONC-100',.063],['2COLADO-MO',.063],...CARGOS]],
['5CIM-02','Zapata corrida de 70x20 cm','mL',[['4CONC-200',.147],['1VAR-04',6.7],['1ALAMBRE',.19],['1TRIPLAY',.44],['2ARMADO-MO',6.7],['2CIMBRA-MO',.44],['2COLADO-MO',.147],...CARGOS]],
['5CIM-03','Contratrabe de 20x40 cm','mL',[['4CONC-200',.084],['1VAR-04',5.9],['1ALAMBRE',.17],['1TRIPLAY',.86],['2ARMADO-MO',5.9],['2CIMBRA-MO',.86],['2COLADO-MO',.084],...CARGOS]],
['5CIM-04','Impermeabilización de desplante con emulsión','mL',[['1EMULSION',.028],['2PINT-MO',.37],...CARGOS]],
['5EST-01','Muro de block hueco de 12 cm, junteado con mortero','m2',[['1BLK-12',12.9],['4MORT-14',.018],['2MURO-MO',1],...CARGOS]],
['5EST-02','Castillo de 12x20 cm','mL',[['1CAST-ARM',1.06],['4CONC-200',.026],['1TRIPLAY',.43],['2CIMBRA-MO',.43],['2COLADO-MO',.026],...CARGOS]],
['5EST-03','Cerramiento de 12x25 cm','mL',[['4CONC-200',.032],['1VAR-04',3.8],['1ALAMBRE',.11],['1TRIPLAY',.53],['2ARMADO-MO',3.8],['2CIMBRA-MO',.53],['2COLADO-MO',.032],...CARGOS]],
['5EST-04','Losa maciza de concreto de 12 cm','m2',[['4CONC-200',.126],['1VAR-04',9.4],['1ALAMBRE',.28],['1TRIPLAY',1.07],['2ARMADO-MO',9.4],['2CIMBRA-MO',1.07],['2COLADO-MO',.126],...CARGOS]],
['5ACA-01','Aplanado fino en muros, 2 cm','m2',[['4MORT-14',.023],['2APLAN-MO',1],...CARGOS]],
['5ACA-02','Piso cerámico de 45x45 cm','m2',[['1PISO-CER',1.08],['1ADHESIVO',.29],['2PISO-MO',1],...CARGOS]],
['5ACA-03','Pintura vinílica en muros, dos manos','m2',[['1PINT-VIN',.0135],['2PINT-MO',1],...CARGOS]],
['5AZO-01','Impermeabilizante prefabricado en azotea','m2',[['7IMPER-SBS',1]]],
['5AZO-02','Sellado impermeable en pretiles','mL',[['7IMPER-PRE',1]]],
['5HER-01','Ventana corrediza de aluminio de 1.50x1.20 m','pza',[['7VENT-ALU',1]]],
['5HER-02','Puerta metálica de servicio de 0.90x2.10 m','pza',[['7PTA-MET',1]]],
];
const PIE={io:6.8,ic:4,fin:1.3,util:9.5,adic:0,iva:16};
window.DEMO_PIE=PIE;
// salarios diarios de ejemplo (Mano de obra)
window.DEMO_MO=[['PEON','Peón',385],['AYUD','Ayudante general',435],['OFALB','Oficial albañil',595],['FIERR','Fierrero',575],['CARP','Carpintero de obra negra',605],
  ['ELEC','Electricista',715],['PLOM','Plomero',690],['CABO','Cabo de oficios',865]];
window.buildSeed=function(E){ // E = engine
  const cr=nota=>({quien:QUIEN,fecha:HOY,nota}),lin=L=>L.map(([clave,cantidad])=>({clave,cantidad}));
  const insumos=INS.map(([clave,desc,udm,cat,sub,precio,est,prov])=>({clave,desc,udm,cat,sub,precio,fecha:HOY,est:!!est,
    receta:null,proveedores:[{nombre:prov,precio,fecha:HOY,actual:true}],creado:cr('Dato de ejemplo')}));
  AUX.forEach(([clave,desc,udm,L])=>insumos.push({clave,desc,udm,cat:'Materiales',sub:'Cementantes',precio:0,fecha:HOY,receta:lin(L),proveedores:[],creado:cr('Dato de ejemplo')}));
  const conceptos=CON.map(([clave,desc,udm,L])=>({clave,desc,udm,lineas:lin(L),creado:cr('Dato de ejemplo')}));
  const base={id:'demo-base',nombre:'Base de ejemplo',nota:'datos inventados',creado:{quien:QUIEN,fecha:HOY},insumos,conceptos,historial:{},pie:{...PIE}};
  const g=(nombre,hijos)=>({id:E.uid(),tipo:'grupo',nombre,hijos,abierto:true});
  const k=(clave,cantidad)=>({id:E.uid(),tipo:'concepto',clave,cantidad});
  const obra={id:'p-demo',clave:'CE-01',nombre:'Casa Muestra',cliente:'Cliente de Ejemplo',ubicacion:'Ciudad Ejemplo',creado:{quien:QUIEN,fecha:HOY}};
  const proy={id:'demo',obraId:obra.id,nombre:'Casa Muestra',baseId:base.id,version:'08dic26',estatus:'Aprobado',vigente:true,fecha:HOY,
    creado:cr('Primera versión de ejemplo'),pie:{...PIE},historial:[],
    arbol:[
      g('CIMENTACIÓN',[g('Terreno',[k('5PRE-01',118.4),k('5PRE-02',23.7),k('5PRE-03',9.6)]),
        g('Zapatas y contratrabes',[k('5CIM-01',41.8),k('5CIM-02',57.2),k('5CIM-03',61.9),k('5CIM-04',58.7)])]),
      g('ESTRUCTURA',[g('Muros',[k('5EST-01',163.5),k('5EST-02',72.6),k('5EST-03',64.3)]),
        g('Losa de azotea',[k('5EST-04',97.8)])]),
      g('ACABADOS',[k('5ACA-01',294.6),k('5ACA-02',86.2),k('5ACA-03',318.7)]),
      g('AZOTEA',[k('5AZO-01',101.4),k('5AZO-02',43.1)]),
      g('VENTANAS Y PUERTAS',[k('5HER-01',7),k('5HER-02',2)])]};
  // comentarios de ejemplo
  const fnd=(ns,f)=>{for(const n of ns){if(f(n))return n;const r=n.hijos&&fnd(n.hijos,f);if(r)return r;}return null;};
  const mu=fnd(proy.arbol,n=>n.tipo==='grupo'&&n.nombre==='Muros'),im=fnd(proy.arbol,n=>n.clave==='5AZO-01');
  proy.comentarios=[{fecha:'2026-12-09',quien:'Jorge Salas',rol:'Revisor',texto:'Antes de aprobar, revisemos el pie de precio.'},
    {ref:{tipo:'partida',id:mu.id},fecha:'2026-12-10',quien:'Jorge Salas',rol:'Revisor',texto:'¿Los castillos ya incluyen la cimbra?'},
    {ref:{tipo:'concepto',id:im.id},fecha:'2026-12-11',quien:'Andrea Torres',rol:'Presupuestador',texto:'Precio del impermeabilizante actualizado: '+E.money(E.cdConcepto(base,'5AZO-01'))+' por m2.',resuelto:true,resueltoPor:'Jorge Salas',resueltoFecha:'2026-12-12'}];
  return {bases:[base],obras:[obra],proyectos:[proy]};
};
})();
