"use client";
import {useEffect,useMemo,useState} from "react";
import Link from "next/link";
import {getSupabase} from "@/lib/supabase";

const money=(n,c="INR")=>{try{return new Intl.NumberFormat(undefined,{style:"currency",currency:c,maximumFractionDigits:2}).format(Number(n||0));}catch{return Number(n||0).toFixed(2)+" "+c;}};
const today=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
const blankTx={entry_type:"expense",amount:"",currency:"INR",category:"General",description:"",occurred_on:today(),payment_method:""};
const blankSub={name:"",amount:"",currency:"INR",billing_cycle:"monthly",next_billing_date:today(),category:"General",status:"active",website_url:"",notes:""};

export default function FinancePage(){
 const [tab,setTab]=useState("transactions"),[transactions,setTransactions]=useState([]),[subscriptions,setSubscriptions]=useState([]),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[notice,setNotice]=useState(""),[query,setQuery]=useState(""),[open,setOpen]=useState(false),[editing,setEditing]=useState(null),[draft,setDraft]=useState(blankTx);
 const sb=getSupabase();
 async function load(){const {data:{user}}=await sb.auth.getUser();if(!user){window.location.href="/login";return;}const [t,s]=await Promise.all([sb.from("personal_transactions").select("*").order("occurred_on",{ascending:false}),sb.from("personal_subscriptions").select("*").order("next_billing_date",{ascending:true})]);if(t.error)setNotice(t.error.message);else setTransactions(t.data||[]);if(s.error)setNotice(s.error.message);else setSubscriptions(s.data||[]);setLoading(false);}
 useEffect(()=>{load();},[]);
 const visibleTx=useMemo(()=>transactions.filter(x=>(x.description+" "+x.category+" "+x.entry_type).toLowerCase().includes(query.toLowerCase())),[transactions,query]);
 const visibleSubs=useMemo(()=>subscriptions.filter(x=>(x.name+" "+x.category+" "+x.status).toLowerCase().includes(query.toLowerCase())),[subscriptions,query]);
 const totalByCurrency=(rows,amountFn)=>{const totals=rows.reduce((a,x)=>{const currency=x.currency||"INR";a[currency]=(a[currency]||0)+amountFn(x);return a;},{});return Object.entries(totals).map(([currency,total])=>money(total,currency)).join(" · ")||money(0);};
 const income=totalByCurrency(transactions.filter(x=>x.entry_type==="income"),x=>Number(x.amount));
 const expenses=totalByCurrency(transactions.filter(x=>x.entry_type==="expense"),x=>Number(x.amount));
 const activeSubs=subscriptions.filter(x=>x.status==="active");
 const monthlySubs=totalByCurrency(activeSubs,x=>Number(x.amount)*(x.billing_cycle==="yearly"?1/12:x.billing_cycle==="quarterly"?1/3:x.billing_cycle==="weekly"?52/12:1));
 function startNew(){setEditing(null);setDraft(tab==="subscriptions"?blankSub:blankTx);setOpen(true);}
 function startEdit(x){setEditing(x.id);setDraft(tab==="subscriptions"?{...blankSub,...x,amount:String(x.amount)}:{...blankTx,...x,amount:String(x.amount)});setOpen(true);}
 async function save(e){e.preventDefault();const {data:{user}}=await sb.auth.getUser();if(!user){setNotice("Please sign in again.");return;}setSaving(true);const table=tab==="subscriptions"?"personal_subscriptions":"personal_transactions";const payload={...draft,amount:Number(draft.amount),user_id:user.id,updated_at:new Date().toISOString()};const result=editing?await sb.from(table).update(payload).eq("id",editing).eq("user_id",user.id):await sb.from(table).insert(payload);setSaving(false);if(result.error){setNotice(result.error.message);return;}setNotice(editing?"Record updated.":"Record saved.");setOpen(false);setEditing(null);await load();}
 async function remove(x){if(!confirm("Delete this record?"))return;const {data:{user}}=await sb.auth.getUser();if(!user)return;const table=tab==="subscriptions"?"personal_subscriptions":"personal_transactions";const {error}=await sb.from(table).delete().eq("id",x.id).eq("user_id",user.id);if(error)setNotice(error.message);else{setNotice("Record deleted.");await load();}}
 return <div className="page-content">
  <div className="content-heading"><div><div className="eyebrow">PERSONAL SPACE · MONEY</div><h2>Finance & subscriptions</h2><p>Keep a simple record of your income, spending and recurring payments.</p></div><Link href="/dashboard" className="text-action">← Personal Space</Link></div>
  {notice&&<div className="toast-note">{notice}<button onClick={()=>setNotice("")}>×</button></div>}
  <div className="stats-row">
   <div className="metric-card"><span className="metric-icon green">↗</span><div><small>RECORDED INCOME</small><strong>{income}</strong><em>All saved transactions</em></div></div>
   <div className="metric-card"><span className="metric-icon orange">↘</span><div><small>RECORDED EXPENSES</small><strong>{expenses}</strong><em>All saved transactions</em></div></div>
   <div className="metric-card"><span className="metric-icon purple">◷</span><div><small>MONTHLY SUBSCRIPTIONS</small><strong>{monthlySubs}</strong><em>Estimated recurring cost</em></div></div>
   <div className="metric-card"><span className="metric-icon blue">▤</span><div><small>ACTIVE SUBSCRIPTIONS</small><strong>{activeSubs.length}</strong><em>Recurring services</em></div></div>
  </div>
  <section className="panel-card">
   <div className="panel-head"><div><h3>Money manager</h3><p>Only records you enter are included. No bank account is connected.</p></div><button className="btn btn-primary" onClick={startNew}>＋ Add {tab==="subscriptions"?"subscription":"transaction"}</button></div>
   <div className="workspace-tabs"><button className={tab==="transactions"?"selected":""} onClick={()=>{setTab("transactions");setQuery("");}}>Transactions</button><button className={tab==="subscriptions"?"selected":""} onClick={()=>{setTab("subscriptions");setQuery("");}}>Subscriptions</button></div>
   <input className="search-input" placeholder="Search records…" value={query} onChange={e=>setQuery(e.target.value)} style={{maxWidth:400,margin:"14px 0"}}/>
   {loading?<div className="empty-state">Loading your records…</div>:tab==="transactions"?(visibleTx.length===0?<div className="empty-state"><b>No transactions yet</b><p>Add income or expenses to start tracking your money.</p></div>:<div className="entry-list">{visibleTx.map(x=><div className="entry-row" key={x.id}><span className={"metric-icon "+(x.entry_type==="income"?"green":"orange")}>{x.entry_type==="income"?"↗":"↘"}</span><div className="entry-text"><b>{x.description||x.category}</b><small>{x.category} · {new Date(x.occurred_on+"T12:00:00").toLocaleDateString()} {x.payment_method?"· "+x.payment_method:""}</small></div><strong style={{color:x.entry_type==="income"?"#16865b":"inherit"}}>{x.entry_type==="income"?"+":"−"}{money(x.amount,x.currency)}</strong><button className="icon-action" title="Edit" onClick={()=>startEdit(x)}>✎</button><button className="icon-action" title="Delete" onClick={()=>remove(x)}>×</button></div>)}</div>):(visibleSubs.length===0?<div className="empty-state"><b>No subscriptions saved</b><p>Add recurring payments to see upcoming renewal dates and estimated monthly cost.</p></div>:<div className="entry-list">{visibleSubs.map(x=><div className="entry-row" key={x.id}><span className="metric-icon purple">◷</span><div className="entry-text"><b>{x.name}</b><small>{x.category} · {x.billing_cycle} · {x.next_billing_date? "Next: "+new Date(x.next_billing_date+"T12:00:00").toLocaleDateString():"No renewal date"} · {x.status}</small></div><strong>{money(x.amount,x.currency)}</strong><button className="icon-action" title="Edit" onClick={()=>startEdit(x)}>✎</button><button className="icon-action" title="Delete" onClick={()=>remove(x)}>×</button></div>)}</div>)}
  </section>
  <div className="info-note"><b>Privacy & accuracy</b><p>This is a manual personal tracker, not a bank connection or financial advice. Amounts are stored in your private account. Monthly subscription cost is an estimate converted from the billing cycle; all displayed currencies are kept as entered.</p></div>
  {open&&<div className="modal-backdrop" onClick={()=>setOpen(false)}><form className="modal-card" onClick={e=>e.stopPropagation()} onSubmit={save}><button type="button" className="modal-close" onClick={()=>setOpen(false)}>×</button><div className="eyebrow">PERSONAL FINANCE</div><h2>{editing?"Edit record":"Add "+(tab==="subscriptions"?"subscription":"transaction")}</h2>
   {tab==="transactions"?<>
    <label>Type<select value={draft.entry_type} onChange={e=>setDraft({...draft,entry_type:e.target.value})}><option value="expense">Expense</option><option value="income">Income</option></select></label>
    <label>Amount<input required type="number" min="0.01" step="0.01" value={draft.amount} onChange={e=>setDraft({...draft,amount:e.target.value})}/></label>
    <label>Currency<input required maxLength={3} pattern="[A-Za-z]{3}" value={draft.currency} onChange={e=>setDraft({...draft,currency:e.target.value.toUpperCase()})}/></label>
    <label>Category<input required maxLength={80} value={draft.category} onChange={e=>setDraft({...draft,category:e.target.value})}/></label>
    <label>Description<input maxLength={180} value={draft.description} onChange={e=>setDraft({...draft,description:e.target.value})}/></label>
    <label>Date<input required type="date" value={draft.occurred_on} onChange={e=>setDraft({...draft,occurred_on:e.target.value})}/></label>
    <label>Payment method<input maxLength={80} value={draft.payment_method} onChange={e=>setDraft({...draft,payment_method:e.target.value})}/></label>
   </>:<>
    <label>Service name<input required maxLength={120} value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/></label>
    <label>Amount per billing cycle<input required type="number" min="0" step="0.01" value={draft.amount} onChange={e=>setDraft({...draft,amount:e.target.value})}/></label>
    <label>Currency<input required maxLength={3} value={draft.currency} onChange={e=>setDraft({...draft,currency:e.target.value.toUpperCase()})}/></label>
    <label>Billing cycle<select value={draft.billing_cycle} onChange={e=>setDraft({...draft,billing_cycle:e.target.value})}><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option><option value="yearly">Yearly</option></select></label>
    <label>Next billing date<input type="date" value={draft.next_billing_date||""} onChange={e=>setDraft({...draft,next_billing_date:e.target.value||null})}/></label>
    <label>Category<input maxLength={80} value={draft.category} onChange={e=>setDraft({...draft,category:e.target.value})}/></label>
    <label>Status<select value={draft.status} onChange={e=>setDraft({...draft,status:e.target.value})}><option value="active">Active</option><option value="paused">Paused</option><option value="cancelled">Cancelled</option></select></label>
    <label>Website<input type="url" placeholder="https://" value={draft.website_url} onChange={e=>setDraft({...draft,website_url:e.target.value})}/></label>
    <label>Notes<textarea rows={2} value={draft.notes} onChange={e=>setDraft({...draft,notes:e.target.value})}/></label>
   </>}
   <button className="btn btn-primary btn-block" disabled={saving}>{saving?"Saving…":editing?"Save changes":"Save record"}</button>
  </form></div>}
 </div>;
}
