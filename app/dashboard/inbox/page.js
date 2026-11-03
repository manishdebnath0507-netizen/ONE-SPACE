"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { getSupabase } from "@/lib/supabase";
const names={gmail:"Gmail",whatsapp:"WhatsApp",telegram:"Telegram",x:"X",snapchat:"Snapchat",instagram:"Instagram",facebook_messenger:"Messenger",outlook:"Outlook",teams:"Teams",slack:"Slack"};
export default function InboxPage(){
 const [items,setItems]=useState([]);const [loading,setLoading]=useState(true);const [filter,setFilter]=useState("all");const [query,setQuery]=useState("");const [notice,setNotice]=useState("");
 useEffect(()=>{(async()=>{const sb=getSupabase();const {data:{user}}=await sb.auth.getUser();if(!user){window.location.href="/login";return;}const {data,error}=await sb.from("integration_messages").select("id,provider,provider_message_id,thread_id,sender_name,sender_address,subject,preview,received_at,direction,is_read").order("received_at",{ascending:false}).limit(100);if(error)setNotice("Inbox database is not ready: "+error.message);else setItems(data||[]);setLoading(false);})();},[]);
 const visible=useMemo(()=>items.filter(m=>(filter==="all"||m.provider===filter)&&((m.sender_name||"")+" "+(m.sender_address||"")+" "+(m.subject||"")+" "+(m.preview||"")).toLowerCase().includes(query.toLowerCase())),[items,filter,query]);
 const sources=[...new Set(items.map(m=>m.provider))];
 return <div className="connect-page"><div className="connect-top"><Link href="/dashboard/connections" className="back-link">← ONE CONNECT</Link><div className="eyebrow">ONE SPACE · UNIFIED INBOX</div><h1>Your conversations, one view.</h1><p className="muted">Messages from supported, authorized integrations will appear here. No sample or fabricated messages are shown.</p></div>
 <div className="inbox-toolbar"><input className="search" placeholder="Search sender, subject or message…" value={query} onChange={e=>setQuery(e.target.value)}/><select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All apps</option>{sources.map(s=><option key={s} value={s}>{names[s]||s}</option>)}</select><Link className="outline" href="/dashboard/connections">Manage apps</Link></div>
 {notice&&<div className="notice">{notice}</div>}
 {loading?<div className="empty">Loading your inbox…</div>:visible.length===0?<div className="empty"><div className="empty-icon">✉</div><h3>Your unified inbox is ready.</h3><p>Connect an app in ONE CONNECT. New messages will appear here only after its official API is configured and you authorize access.</p><Link className="primary" href="/dashboard/connections">Explore integrations</Link></div>:<div className="inbox-list">{visible.map(m=><article className="inbox-row" key={m.id}><div className="inbox-source">{names[m.provider]||m.provider}</div><div className="inbox-content"><b>{m.sender_name||m.sender_address||"Unknown sender"}</b><strong>{m.subject||"Message"}</strong><p>{m.preview||"No preview available."}</p></div><time>{m.received_at?new Date(m.received_at).toLocaleString(): "Date unavailable"}</time></article>)}</div>}
 </div>;
}
