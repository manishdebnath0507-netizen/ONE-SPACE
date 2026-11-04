"use client";
import {useEffect,useMemo,useState} from "react";
import Link from "next/link";
import {getSupabase} from "@/lib/supabase";

const pad=n=>String(n).padStart(2,"0");
const key=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const monthLabel=d=>d.toLocaleDateString(undefined,{month:"long",year:"numeric"});
export default function PersonalCalendar(){
 const [items,setItems]=useState([]),[loading,setLoading]=useState(true),[month,setMonth]=useState(()=>new Date(new Date().getFullYear(),new Date().getMonth(),1)),[selected,setSelected]=useState(key(new Date())),[notice,setNotice]=useState(""),[saving,setSaving]=useState(false),[showForm,setShowForm]=useState(false),[draft,setDraft]=useState({title:"",body:"",due_at:"",kind:"reminder"});
 const sb=getSupabase();
 async function load(){const {data:{user}}=await sb.auth.getUser();if(!user){window.location.href="/login";return;}const {data,error}=await sb.from("personal_entries").select("*").not("due_at","is",null).order("due_at");if(error)setNotice(error.message);else setItems(data||[]);setLoading(false);}
 useEffect(()=>{load();},[]);
 const byDay=useMemo(()=>{const map={};items.forEach(x=>{const k=key(new Date(x.due_at));(map[k] ||= []).push(x);});return map;},[items]);
 const cells=useMemo(()=>{const first=new Date(month.getFullYear(),month.getMonth(),1),start=new Date(first);start.setDate(1-first.getDay());return Array.from({length:42},(_,i)=>{const d=new Date(start);d.setDate(start.getDate()+i);return d;});},[month]);
 const selectedItems=byDay[selected]||[];
 async function save(e){e.preventDefault();setSaving(true);const {data:{user}}=await sb.auth.getUser();const {error}=await sb.from("personal_entries").insert({user_id:user.id,kind:draft.kind,title:draft.title.trim(),body:draft.body.trim(),due_at:new Date(draft.due_at).toISOString(),priority:"normal"});setSaving(false);if(error){setNotice(error.message);return;}setNotice("Added to your calendar.");setShowForm(false);setDraft({title:"",body:"",due_at:"",kind:"reminder"});await load();}
 async function toggle(item){const {error}=await sb.from("personal_entries").update({completed:!item.completed,updated_at:new Date().toISOString()}).eq("id",item.id);if(error)setNotice(error.message);else load();}
 return <div className="page-content">
  <div className="content-heading"><div><div className="eyebrow">PERSONAL SPACE · PLANNING</div><h2>My Calendar</h2><p>See your tasks and reminders by date, all in one view.</p></div><Link href="/dashboard" className="text-action">← Personal Space</Link></div>
  {notice&&<div className="toast-note">{notice}<button onClick={()=>setNotice("")}>×</button></div>}
  <section className="panel-card">
   <div className="panel-head"><div><h3>{monthLabel(month)}</h3><p>Choose a date to see what is planned.</p></div><div style={{display:"flex",gap:8}}><button className="btn btn-secondary" onClick={()=>setMonth(new Date(month.getFullYear(),month.getMonth()-1,1))}>←</button><button className="btn btn-secondary" onClick={()=>{const n=new Date();setMonth(new Date(n.getFullYear(),n.getMonth(),1));setSelected(key(n));}}>Today</button><button className="btn btn-secondary" onClick={()=>setMonth(new Date(month.getFullYear(),month.getMonth()+1,1))}>→</button><button className="btn btn-primary" onClick={()=>{setDraft({...draft,due_at:selected+"T09:00"});setShowForm(true);}}>＋ Add</button></div></div>
   <div style={{display:"grid",gridTemplateColumns:"repeat(7,minmax(0,1fr))",gap:6,marginTop:16}}>
    {["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(x=><div key={x} style={{textAlign:"center",padding:8,fontSize:12,fontWeight:700,color:"var(--muted,#777)"}}>{x}</div>)}
    {cells.map(d=>{const k=key(d),current=d.getMonth()===month.getMonth(),list=byDay[k]||[];return <button key={k} onClick={()=>setSelected(k)} style={{minHeight:76,padding:8,textAlign:"left",borderRadius:12,border:selected===k?"2px solid var(--accent,#7667e8)":"1px solid var(--line,#e7e7ee)",background:selected===k?"var(--surface-soft,#f4f2ff)":"var(--surface,#fff)",opacity:current?1:.42,color:"inherit",cursor:"pointer"}}><span style={{fontWeight:selected===k?800:600}}>{d.getDate()}</span>{list.length>0&&<div style={{marginTop:7,display:"flex",gap:3,flexWrap:"wrap"}}>{list.slice(0,3).map((x,i)=><span key={x.id} title={x.title} style={{width:7,height:7,borderRadius:99,background:x.completed?"#9aa0aa":x.kind==="task"?"#477fe8":"#e69a36"}}/>)}{list.length>3&&<small>+{list.length-3}</small>}</div>}</button>})}
   </div>
   <div style={{display:"flex",gap:16,flexWrap:"wrap",marginTop:14,fontSize:12,color:"var(--muted,#777)"}}><span>🔵 Tasks</span><span>🟠 Reminders</span><span>⚪ Completed</span></div>
  </section>
  <section className="panel-card" style={{marginTop:18}}><div className="panel-head"><div><h3>{new Date(selected+"T12:00:00").toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric"})}</h3><p>{selectedItems.length} scheduled item{selectedItems.length===1?"":"s"}</p></div><button className="text-action" onClick={()=>{setDraft({...draft,due_at:selected+"T09:00"});setShowForm(true);}}>＋ Add item</button></div>
   {loading?<div className="empty-state">Loading calendar…</div>:selectedItems.length===0?<div className="empty-state"><div className="empty-symbol">◷</div><b>No plans for this date</b><p>Add a reminder or task to keep track of this day.</p></div>:<div className="entry-list">{selectedItems.map(x=><div className="entry-row" key={x.id}><button className={"task-check "+(x.completed?"checked":"")} onClick={()=>toggle(x)}>{x.completed?"✓":""}</button><div className="entry-text"><b className={x.completed?"strike":""}>{x.title}</b><small>{new Date(x.due_at).toLocaleTimeString(undefined,{hour:"2-digit",minute:"2-digit"})} · {x.body||x.kind}</small></div><span className={"tag tag-"+x.kind}>{x.kind}</span></div>)}</div>}
  </section>
  {showForm&&<div className="modal-backdrop" onClick={()=>setShowForm(false)}><form className="modal-card" onClick={e=>e.stopPropagation()} onSubmit={save}><button type="button" className="modal-close" onClick={()=>setShowForm(false)}>×</button><div className="eyebrow">PERSONAL CALENDAR</div><h2>Add to your day</h2><label>Type<select value={draft.kind} onChange={e=>setDraft({...draft,kind:e.target.value})}><option value="reminder">Reminder</option><option value="task">Task</option></select></label><label>Title<input required maxLength={140} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label><label>Details<textarea rows={3} value={draft.body} onChange={e=>setDraft({...draft,body:e.target.value})}/></label><label>Date and time<input required type="datetime-local" value={draft.due_at} onChange={e=>setDraft({...draft,due_at:e.target.value})}/></label><button className="btn btn-primary btn-block" disabled={saving}>{saving?"Saving…":"Save to calendar"}</button></form></div>}
 </div>;
}
