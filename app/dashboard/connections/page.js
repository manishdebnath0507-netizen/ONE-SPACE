"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";

const providers = [
  { id:"gmail", name:"Gmail", group:"Email", icon:"✉", access:"Email through Google OAuth and Gmail API.", support:"Official API", detail:"Read, search and send email only after the user grants the requested scopes." },
  { id:"google_photos", name:"Google Photos", group:"Photos", icon:"▧", access:"User-selected photos through the Google Photos Picker API.", support:"Limited API", detail:"This is not unrestricted access to the entire Google Photos library." },
  { id:"whatsapp", name:"WhatsApp", group:"Messaging", icon:"◉", access:"WhatsApp Business Platform / Cloud API.", support:"Business API", detail:"Personal WhatsApp inbox mirroring is not offered by the official Cloud API." },
  { id:"telegram", name:"Telegram", group:"Messaging", icon:"➤", access:"Telegram Bot API for conversations with a connected bot.", support:"Bot access", detail:"A bot cannot read a user's entire personal Telegram account history." },
  { id:"x", name:"X", group:"Social", icon:"𝕏", access:"X API with the access tier and permissions available to the app.", support:"Tier dependent", detail:"Read/search/post capabilities and quotas depend on the current X API plan." },
  { id:"snapchat", name:"Snapchat", group:"Social", icon:"👻", access:"Approved Snap developer / business APIs where eligible.", support:"Limited API", detail:"General private chat inbox access is not available through a normal public API." },
  { id:"instagram", name:"Instagram", group:"Social", icon:"◎", access:"Meta Graph API for eligible professional accounts.", support:"Professional accounts", detail:"Messaging and insights require the correct account type, permissions and Meta review." },
  { id:"facebook_messenger", name:"Messenger", group:"Messaging", icon:"◌", access:"Meta Messenger Platform for eligible Facebook Pages.", support:"Page messaging", detail:"This does not provide access to every personal Messenger conversation." },
  { id:"outlook", name:"Outlook", group:"Email", icon:"▣", access:"Microsoft Graph with user-consented permissions.", support:"Official API", detail:"Mail and calendar access will be requested separately." },
  { id:"onedrive", name:"OneDrive", group:"Files", icon:"☁", access:"Microsoft Graph Files API.", support:"Official API", detail:"Access is limited to the scopes and files the user authorizes." },
  { id:"teams", name:"Microsoft Teams", group:"Work", icon:"▦", access:"Microsoft Graph and approved Teams permissions.", support:"Permission gated", detail:"Some message and meeting APIs require tenant admin consent." },
  { id:"slack", name:"Slack", group:"Work", icon:"#", access:"Slack OAuth and granular bot/user scopes.", support:"Official API", detail:"Workspace admins may need to approve the app." },
  { id:"google_calendar", name:"Google Calendar", group:"Calendar", icon:"▦", access:"Google Calendar API.", support:"Official API", detail:"Calendar read/write scopes will be requested only when needed." },
  { id:"microsoft_calendar", name:"Microsoft Calendar", group:"Calendar", icon:"▦", access:"Microsoft Graph Calendar API.", support:"Official API", detail:"Calendar permissions are separate from Outlook mail permissions." }
];

export default function ConnectionsPage(){
  const [connected,setConnected]=useState([]);
  const [loading,setLoading]=useState(true);
  const [notice,setNotice]=useState("");
  const [group,setGroup]=useState("All");
  useEffect(()=>{(async()=>{const sb=getSupabase();const {data:{user}}=await sb.auth.getUser();if(!user){window.location.href="/login";return;}const {data,error}=await sb.from("integration_connections").select("id,provider,account_label,account_email,connection_status,last_sync_at");if(error)setNotice("Connection registry is not ready yet: "+error.message);else setConnected(data||[]);setLoading(false);})();},[]);
  const groups=["All","Messaging","Email","Social","Photos","Files","Work","Calendar"];
  const shown=providers.filter(p=>group==="All"||p.group===group);
  function stateFor(id){return connected.find(c=>c.provider===id);}
  return <div className="connect-page">
    <div className="connect-top"><Link href="/dashboard" className="back-link">← Personal Space</Link><div className="eyebrow">ONE CONNECT</div><h1>All your apps, connected in one place.</h1><p className="muted">Connect supported services once. Their approved data can then appear in the Unified Inbox and their own app panels.</p></div>
    <div className="connect-stats"><div><b>{connected.filter(c=>c.connection_status==="connected").length}</b><span>Connected apps</span></div><div><b>{providers.length}</b><span>Available integrations</span></div><div><b>2</b><span>Ways to use them</span></div></div>
    <div className="connect-toolbar"><div className="connect-tabs">{groups.map(g=><button key={g} className={group===g?"active":""} onClick={()=>setGroup(g)}>{g}</button>)}</div><div className="connect-actions"><Link className="outline" href="/dashboard/inbox">Open Unified Inbox →</Link></div></div>
    {notice&&<div className="notice">{notice}</div>}
    {loading?<div className="empty">Loading your connected apps…</div>:<div className="provider-grid">{shown.map(p=>{const c=stateFor(p.id);const active=c?.connection_status==="connected";return <article className="provider-card" key={p.id}>
      <div className="provider-head"><div className="provider-icon">{p.icon}</div><div className="provider-title"><b>{p.name}</b><small>{p.group}</small></div><span className={active?"state-connected":"state-off"}>{active?"Connected":"Not connected"}</span></div>
      <div className="provider-support">{p.support}</div><p>{p.detail}</p>
      {active&&<small className="account-label">{c.account_label||c.account_email||"Account connected"}</small>}
      <div className="provider-bottom"><Link href={"/dashboard/apps/"+p.id} className="outline">Open app panel</Link><button className="outline" onClick={()=>setNotice(p.name+": "+p.access+" Provider credentials and OAuth review must be configured before this connection can be activated. No password is requested or stored by ONE SPACE.")}>Connection requirements</button></div>
    </article>})}</div>}
    <div className="connect-security"><b>Security by design</b><p>ONE SPACE will request only the permissions needed, keep provider tokens on the server, show what access was granted, and provide a disconnect/revoke path. Never enter your social-media password into ONE SPACE.</p></div>
  </div>;
}
