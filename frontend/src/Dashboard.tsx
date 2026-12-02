import React,{useEffect,useState} from 'react';
export function Dashboard({api,open,user}:{api:any,open:(p:string)=>void,user:any}){
 const [data,setData]=useState<any>(null),[error,setError]=useState('');
 const refresh=()=>{setError('');api('dashboard').then(setData).catch((e:any)=>setError(e.message))};
 useEffect(()=>{refresh();const timer=setInterval(refresh,30000);return()=>clearInterval(timer)},[]);
 const items=data?.items||[];const sum=(key:string)=>items.reduce((n:number,r:any)=>n+(r[key]||0),0);
 const money=(n:number)=>new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'}).format(n/100);
 return <div className="pro-dashboard"><section className="pro-hero"><div><small>UTXJ / CENTRO DE OPERACIONES</small><h2>Cada segundo cuenta.</h2><p>Gestiona tus competencias desde un solo lugar.</p><button onClick={()=>open('Carreras')}>Explorar carreras →</button></div><div className="pro-hero-mark" aria-hidden="true">01<span>RACE CONTROL</span></div></section>
 {error&&<p className="error">{error} <button onClick={refresh}>Reintentar</button></p>}
 {!data&&!error&&<p>Cargando indicadores…</p>}
 {data&&<><div className="pro-section"><h2>Resumen operativo</h2><button className="pro-refresh" onClick={refresh}>↻ Actualizar</button></div><div className="pro-kpis">{[['Carreras',items.length,'⚑'],['Inscripciones abiertas',items.filter((r:any)=>r.status==='abierta').length,'◷'],...(data.operational?[[user.role==='participante'?'Mis inscripciones':'Corredores',sum('runners'),'♙'],['Asistencias',sum('present'),'✓']]:[]),...(data.financial?[['Recaudación',money(sum('paid')),'$']]:[])].map(([label,value,icon])=><article key={String(label)}><span className="pro-kpi-icon">{icon}</span><small>{label}</small><strong>{value}</strong></article>)}</div>
 <div className="pro-section"><h2>Competencias registradas</h2><span className="badge">{items.length} eventos</span></div><div className="pro-races">{items.map((r:any)=><article key={r.id}><div className="pro-race-top"><span className="badge">{r.status}</span><small>{r.date||'Fecha por definir'}</small></div><h3>{r.name}</h3><p>{r.place}</p>{data.operational&&<><div className="pro-progress-label"><span>Asistencia</span><b>{r.present}/{r.runners}</b></div><progress max={Math.max(1,r.runners)} value={r.present}/></>}{data.financial&&<p>Recaudación: <b>{money(r.paid)}</b></p>}</article>)}</div>{!items.length&&<p>No hay carreras disponibles para tu cuenta.</p>}</>}
 </div>
}
