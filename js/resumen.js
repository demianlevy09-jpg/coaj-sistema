// COHAJ Sistema — Resumen de cuenta imprimible
// Parte del código de la app (antes todo estaba en index.html). Se cargan en orden, como scripts comunes: comparten las variables globales.
/* ------- RESUMEN DE CUENTA (imprimible, 3 por A4) ------- */
function emisor(){ return escObj(Object.assign({nombre:'',domicilio:'',condicion:'',alias:'',cvu:'',titular:'',titulo:'Resumen de cuenta — no válido como factura',leyenda:''},(CONFIG.raw&&CONFIG.raw.emisor)||{})); } // escapado: se pinta en HTML y en value="…"
function armarResumen(c,periodo){ // periodo = último día del mes (ISO)
  const d=new Date(periodo+'T12:00:00'); const y=d.getFullYear(), m=d.getMonth();
  const ini=`${y}-${String(m+1).padStart(2,'0')}-01`;
  const saldo=saldoDe(c,periodo);
  const cm=consumoMes(c,y,m);
  const enMes=f=>f&&f.slice(0,10)>=ini&&f.slice(0,10)<=periodo;
  let cobros=0, ajustes=0;
  c.movs.forEach(x=>{ if(!enMes(x[0]))return; if(x[1]==='Cobro') cobros+=-x[2]; else if(x[1]==='Ajuste') ajustes+=x[2]; });
  LIVE.movs.forEach(x=>{ if(x.cli!==c.id||!enMes(x.f))return; if(x.tipo==='Cobro') cobros+=x.imp; else if(x.tipo==='Ajuste') ajustes+=x.imp; });
  const anterior=saldo-cm.tot-ajustes+cobros;
  // v101: cada publicación lleva sus líneas (días de la semana, cantidad, precio, importe, días del mes) y los días sin entrega
  const detalle=Object.entries(cm.agg).map(([pub,a])=>Object.assign({pub,n:a.n,tot:a.tot,lineas:a.lineas||[]},a.sin?{sin:a.sin}:{}));
  return {cliente_id:c.id,periodo,saldo_anterior:+anterior.toFixed(2),consumo:+cm.tot.toFixed(2),cobros:+cobros.toFixed(2),ajustes:+ajustes.toFixed(2),saldo:+saldo.toFixed(2),detalle};
}
function htmlResumen(c,r){
  const e=emisor(); const d=new Date(r.periodo+'T12:00:00');
  const mes0=MESES[d.getMonth()]; const per=mes0.charAt(0).toUpperCase()+mes0.slice(1)+' '+d.getFullYear();
  const f=n=>(n<0?'−':'')+'$'+Math.abs(n).toLocaleString('es-AR',{maximumFractionDigits:0});
  // v101: consumo detallado como en NewsPaper: cantidad · publicación (días) · precio · importe, con los días del mes en que se entregó
  let detalle=r.detalle||[];
  if(detalle.some(x=>!x.lineas)){ // resumen guardado antes de v101: mismos números (si no, se habría rehecho) → el detalle se arma de nuevo
    const fr=armarResumen(c,r.periodo).detalle; detalle=detalle.map(x=>x.lineas?x:Object.assign({},x,(fr.find(y=>y.pub===x.pub)||{}),{n:x.n,tot:x.tot})); }
  const filas=detalle.flatMap(x=>{
    const ls=(x.lineas&&x.lineas.length)?x.lineas:[{dias:'',n:x.n,p:0,tot:x.tot,fechas:''}];
    const fl=ls.map(l=>`<tr><td class="q">${l.n}</td><td>${x.pub}${l.dias?' ('+l.dias+')':''}${l.fechas?` <span class="fx">· días ${l.fechas}</span>`:''}</td><td class="pu">${l.p?f(l.p):(l.sp?'sin precio':'')}</td><td>${l.tot?f(l.tot):'—'}</td></tr>`);
    if(x.sin) fl.push(`<tr class="sx"><td></td><td colspan="3">${x.pub}: no se entregó el ${x.sin}</td></tr>`);
    return fl; });
  const det=filas.length?`<tr class="det"><td colspan="2"><table class="dt"><tr class="dh"><td class="q">Cant.</td><td>Publicación (días) · días del mes</td><td class="pu">Precio</td><td>Importe</td></tr>${filas.join('')}</table></td></tr>`:'';
  // ajustes del mes uno por uno (revistas, ventas a cuenta, descuentos)
  const aj=ajustesDelMes(c,r.periodo);
  const detAj=(r.ajustes&&aj.length)?`<tr class="det"><td colspan="2"><table class="dt">${aj.map(a=>`<tr><td class="q">${a.f.slice(8,10)}/${a.f.slice(5,7)}</td><td colspan="2">${esc(a.nota)}</td><td>${f(a.imp)}</td></tr>`).join('')}</table></td></tr>`:'';
  return `<div class="res">
    <div class="rh"><div class="em"><b>${e.nombre}</b><div>${e.domicilio}</div><div>${e.condicion}</div></div>
      <div class="nr"><div>Resumen Nº <b>${String(r.numero||'').padStart(6,'0')}</b></div><div>Emitido: ${fecha(hoyISO())}</div><div>Período: <b>${per}</b></div></div></div>
    <div class="rt">${e.titulo}</div>
    <div class="cl"><div><b>${c.d}</b><br>${c.n||''}</div><div style="text-align:right">Cliente Nº ${c.id}</div></div>
    <table>
      <tr><td>Saldo anterior</td><td>${f(r.saldo_anterior)}</td></tr>
      <tr><td>Consumo de ${per}</td><td>${f(r.consumo)}</td></tr>${det}
      ${r.ajustes?`<tr><td>${aj.length?'Otros cargos y ajustes':'Ajustes'}</td><td>${f(r.ajustes)}</td></tr>${detAj}`:''}
      ${r.cobros?`<tr><td>Pagos recibidos en ${per}</td><td>−${f(r.cobros)}</td></tr>`:''}
      <tr class="tot"><td>Saldo al ${fecha(r.periodo)}</td><td>${f(r.saldo)}</td></tr>
    </table>
    <div class="pago"><div>Transferencia: Alias <b>${e.alias}</b> · CVU <b>${e.cvu}</b><br>Titular: ${e.titular}</div><div style="text-align:right">Efectivo: en el puesto</div></div>
    ${(()=>{const u=ultimosCobros(c,3); return u.length?`<div class="ult"><b>Últimos pagos:</b> ${u.map(x=>fecha(x.f)+' '+f(x.imp)+(x.medio?' ('+x.medio.toLowerCase()+')':'')).join(' · ')}</div>`:'';})()}
    ${e.leyenda?`<div class="ley">${e.leyenda}</div>`:''}
  </div>`;
}
// ajustes del mes (NewsPaper + cargados acá), por fecha: revistas entregadas, ventas a cuenta, correcciones
function ajustesDelMes(c,periodo){
  const ini=periodo.slice(0,8)+'01', en=f=>f&&f.slice(0,10)>=ini&&f.slice(0,10)<=periodo, l=[];
  c.movs.forEach(m=>{ if(m[1]==='Ajuste'&&en(m[0])) l.push({f:m[0].slice(0,10),nota:'Ajuste',imp:m[2]}); });
  LIVE.movs.forEach(m=>{ if(m.cli===c.id&&m.tipo==='Ajuste'&&en(m.f)) l.push({f:m.f.slice(0,10),nota:unesc(m.nota)||'Ajuste',imp:m.imp}); });
  return l.sort((a,b)=>a.f.localeCompare(b.f));
}
// últimos N cobros del cliente (NewsPaper + cargados acá), más reciente primero
function ultimosCobros(c,nn){
  const l=[];
  c.movs.forEach(m=>{ if(m[1]==='Cobro') l.push({f:(m[0]||'').slice(0,10),imp:Math.abs(m[2]),medio:m[3]||''}); });
  LIVE.movs.forEach(m=>{ if(m.cli===c.id&&m.tipo==='Cobro') l.push({f:(m.f||'').slice(0,10),imp:Math.abs(m.imp),medio:m.medio||''}); });
  return l.sort((a,b)=>b.f.localeCompare(a.f)).slice(0,nn||3);
}
function resumenCambio(g,fr){ const k=['saldo_anterior','consumo','cobros','ajustes','saldo'];
  if(k.some(x=>Math.abs((+g[x]||0)-(fr[x]||0))>0.5)) return true;
  const a=JSON.stringify((g.detalle||[]).map(x=>[x.pub,x.n,Math.round(x.tot)])), b=JSON.stringify((fr.detalle||[]).map(x=>[x.pub,x.n,Math.round(x.tot)])); return a!==b; }
// v97: cada resumen mide 86 mm (3 por hoja). Si el contenido no entra, se achica en pasos; como último recurso crece (antes se cortaba abajo).
function ajustarResumenes(){
  const pa=$('print-area'); const st=pa.getAttribute('style')||'';
  pa.setAttribute('style','display:block;position:absolute;left:-10000px;top:0;width:194mm');
  const rs=[...pa.querySelectorAll('.res')];
  rs.forEach(r=>{ for(const k of ['c1','c2','c3']){ if(r.scrollHeight<=r.clientHeight+1)break; r.classList.add(k); } });
  // v101: con el detalle completo alguno puede crecer (c3); entonces las hojas se arman por alto (hasta 3 × 86 mm por hoja) para que no se desborde la página
  const mm=96/25.4, alto=rs.map(r=>r.getBoundingClientRect().height/mm);
  if(alto.some(h=>h>86.5)){
    let html='', pag=[], suma=0;
    rs.forEach((r,i)=>{ if(pag.length&&suma+alto[i]>258.5){ html+='<div class="pagina">'+pag.join('')+'</div>'; pag=[]; suma=0; } pag.push(r.outerHTML); suma+=alto[i]; });
    if(pag.length) html+='<div class="pagina">'+pag.join('')+'</div>';
    pa.innerHTML=html;
  }
  pa.setAttribute('style',st);
}
async function imprimirResumenes(ids){
  const periodo=cierreISO();
  toast('Armando '+ids.length+' resumen'+(ids.length>1?'es':'')+'…');
  try{
    const {data:prev,error}=await sb.from('resumenes').select('*').in('cliente_id',ids).eq('periodo',periodo).eq('anulado',false).order('numero',{ascending:false});
    if(error)throw error;
    const ya={}; (prev||[]).forEach(r=>{ if(!ya[r.cliente_id]) ya[r.cliente_id]=r; });
    const nuevos=[], viejos=[];
    for(const id of ids){ const c=C.find(x=>x.id===id); if(!c)continue; const fr=armarResumen(c,periodo);
      // v97: si después de imprimirlo se cargó algo de ese mes (un cobro, un ajuste), el guardado quedó viejo → se anula y se emite uno nuevo
      if(ya[id]&&!resumenCambio(ya[id],fr))continue; if(ya[id]) viejos.push(ya[id].id); nuevos.push(fr); }
    if(viejos.length){ const{error:e3}=await sb.from('resumenes').update({anulado:true}).in('id',viejos); if(e3)console.warn('no se pudo anular el resumen viejo',e3); } // el nuevo tiene número más alto: es el que se usa igual
    if(nuevos.length){
      const {data:ins,error:e2}=await sb.from('resumenes').insert(nuevos).select('*'); if(e2)throw e2;
      ins.forEach(r=>{ya[r.cliente_id]=r;});
    }
    const bloques=ids.map(id=>{const c=C.find(x=>x.id===id); const r=ya[id]; return (c&&r)?htmlResumen(c,{...r,saldo_anterior:+r.saldo_anterior,consumo:+r.consumo,cobros:+r.cobros,ajustes:+r.ajustes,saldo:+r.saldo}):'';}).filter(Boolean);
    let html=''; for(let i=0;i<bloques.length;i+=3) html+='<div class="pagina">'+bloques.slice(i,i+3).join('')+'</div>';
    $('print-area').innerHTML=html;
    ajustarResumenes();
    setTimeout(()=>{window.print();},150);
    const nn=nuevos.length-viejos.length;
    if(nuevos.length) toast((nn?nn+' resumen'+(nn>1?'es nuevos':' nuevo'):'')+(nn&&viejos.length?' · ':'')+(viejos.length?viejos.length+' rehecho'+(viejos.length>1?'s':'')+' (habían cambiado los números)':''));
  }catch(e){toast('Error: '+((e&&e.message)||e));}
}
async function guardarEmisor(){
  const v={nombre:$('emn').value.trim(),domicilio:$('emd').value.trim(),condicion:$('emc').value.trim(),alias:$('ema').value.trim(),cvu:$('emv').value.trim(),titular:$('emt').value.trim(),titulo:$('emti').value.trim(),leyenda:$('eml').value.trim()};
  try{ const{error}=await sb.from('config').upsert({clave:'emisor',valor:v}); if(error)throw error; CONFIG.raw=CONFIG.raw||{}; CONFIG.raw.emisor=v; toast('Datos del resumen guardados ✓'); }catch(e){toast('Error: '+((e&&e.message)||e));}
}
function formEmisorHTML(){
  const e=emisor();
  return `<div class="card"><b>Datos del resumen de cuenta</b><div class="mini" style="margin:4px 0 6px">Aparecen en el encabezado y al pie de cada resumen impreso.</div>
    <label>Nombre / razón social</label><input id="emn" value="${e.nombre}">
    <label>Domicilio</label><input id="emd" value="${e.domicilio}">
    <label>Condición (ej. Responsable Inscripto)</label><input id="emc" value="${e.condicion}">
    <div class="grid2"><div><label>Alias</label><input id="ema" value="${e.alias}"></div><div><label>CVU</label><input id="emv" value="${e.cvu}"></div></div>
    <label>Titular de la cuenta</label><input id="emt" value="${e.titular}">
    <label>Título del documento</label><input id="emti" value="${e.titulo}">
    <label>Leyenda al pie</label><input id="eml" value="${e.leyenda}">
    <button class="btn chico" id="emok">Guardar</button></div>`;
}
