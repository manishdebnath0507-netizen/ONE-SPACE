"use client";
import {useEffect,useState} from "react";
import {getSupabase} from "@/lib/supabase";
function daysAgo(n){const d=new Date();d.setDate(d.getDate()-n);return d.toISOString().slice(0,10);}
export default function MemorySummaryPanel(){
 const sb=getSupabase(),[start,setStart]=useState(daysAgo(30)),[end,setEnd]=useState(new Date().toISOString().slice(0,10)),[rows,setRows]=useState([]),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 async function load(){const {data:{user}}=await sb.auth.getUser();if(!user)return;const {data,error}=await sb.from("personal_memory_summaries").select("*").eq("user_id",user.id).order("created_at",{ascending:false}).limit(12);if(error)setNotice(error.message);else setRows(data||[]);}
 useEffect(()=>{load();},[]);
 async function generate(){setBusy(true);setNotice("");try{const {data:{session}}=await sb.auth.getSession();if(!session?.access_token)throw new Error("Please sign in again.");const response=await fetch("/api/ai/memory-summary",{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+session.access_token},body:JSON.stringify({start,end})});const result=await response.json();if(!response.ok)throw new Error(result.error||"Could not create summary.");setNotice("Your AI memory summary has been saved.");await load();}catch(e){setNotice(e.message||"Could not create summary.");}finally{setBusy(false);}}
 async function remove(row){if(!confirm("Delete this saved AI summary?"))return;const {data:{user}}=await sb.auth.getUser();if(!user)return;const {error}=await sb.from("personal_memory_summaries").delete().eq("id",row.id).eq("user_id",user.id);if(error)setNotice(error.message);else{setNotice("Summary deleted.");await load();}}
 return <section className="panel-card" style={{marginTop:16}}><div className="panel-head"><div><h3>AI Memory Summaries</h3><p>Turn your saved memories, notes and reminders into a factual recap.</p></div><span className="tag">AI</span></div>
 <p>Only saved memories, tasks, notes and reminders in the selected date range are sent to the AI provider. Passwords, Private Vault files, contacts, finance records and connected-app messages are excluded.</p>
 <div className="settings-grid"><label className="settings-form">From<input type="date" value={start} onChange={e=>setStart(e.target.value)}/></label><label className="settings-form">To<input type="date" value={end} onChange={e=>setEnd(e.target.value)}/></label></div>
 <button className="btn btn-primary" style={{marginTop:12}} disabled={busy||!start||!end||start>end} onClick={generate}>{busy?"Creating summary…":"✧ Generate AI memory summary"}</button>
 {notice&&<div className="toast-note" style={{marginTop:12}}>{notice}</div>}
 <div className="panel-head" style={{marginTop:20}}><div><h3>Saved summaries</h3><p>{rows.length} summary(s)</p></div><button className="text-action" onClick={load}>Refresh</button></div>
 {rows.length?rows.map(row=><article className="panel-card" key={row.id} style={{marginTop:10,background:"var(--surface-muted,transparent)"}}><div className="panel-head"><div><b>{row.period_start} to {row.period_end}</b><p>{row.source_count} source records · {new Date(row.created_at).toLocaleString()}</p></div><button className="text-action" onClick={()=>remove(row)}>Delete</button></div><div style={{whiteSpace:"pre-wrap",lineHeight:1.6}}>{row.summary}</div></article>):<div className="empty-state">No AI summaries saved yet. Add your AI provider key to enable generation.</div>}
 <div className="info-note" style={{marginTop:14}}><p>AI generation requires a server-side OPENAI_API_KEY in Vercel. Never add the key to a NEXT_PUBLIC variable or paste it into this chat.</p></div>
 </section>;
}
