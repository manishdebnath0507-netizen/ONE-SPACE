"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect,useState } from "react";
import { getSupabase } from "@/lib/supabase";
const apps={
 gmail:["Gmail","Email","Read, search and send email through Google OAuth and the Gmail API."],
 google_photos:["Google Photos","Photos","Use the Photos Picker API to select photos the user explicitly chooses."],
 whatsapp:["WhatsApp","Messaging","Official WhatsApp Business Cloud API. Personal inbox mirroring is not supported."],
 telegram:["Telegram","Messaging","Bot API conversations only; not a full personal-account inbox."],
 x:["X","Social","Capabilities depend on the current API tier, quotas and approved scopes."],
 snapchat:["Snapchat","Social","Approved developer/business APIs only; no general private-chat inbox access."],
 instagram:["Instagram","Social","Meta Graph API for eligible professional accounts and approved messaging scopes."],
 facebook_messenger:["Messenger","Messaging","Page-based Messenger Platform access; not personal inbox mirroring."],
 outlook:["Outlook","Email","Microsoft Graph mail APIs with user consent."],
 onedrive:["OneDrive","Files","Microsoft Graph file access with user consent."],
 teams:["Microsoft Teams","Work","Microsoft Graph / Teams APIs; some permissions require tenant admin consent."],
 slack:["Slack","Work","Slack OAuth scopes and workspace approval where required."],
 google_calendar:["Google Calendar","Calendar","Google Calendar API with separate read/write permissions."],
 microsoft_calendar:["Microsoft Calendar","Calendar","Microsoft Graph calendar access."]
};
export default function AppPanel(){
 const {provider}=useParams();const app=apps[provider];const [connection,setConnection]=useState(null);const [messages,setMessages]=useState([]);const [loading,setLoading]=useState(true);
 useEffect(()=>{(async()=>{const sb=getSupabase();const {data:{user}}=await sb.auth.getUser();if(!user){window.location.href="/login";return;}const [{data:c},{data:m}]=await Promise.all([sb.from("integration_connections").select("connection_status,account_label,account_email,last_sync_at").eq("provider",provider).limit(1).maybeSingle(),sb.from("integration_messages").select("sender_name,subject,preview,received_at").eq("provider",provider).order("received_at",{ascending:false}).limit(30)]);setConnection(c||null);setMessages(m||[]);setLoading(false);})();},[provider]);
 if(!app)return <div className="connect-page"><h1>App not found</h1><Link href="/dashboard/connections">Back to ONE CONNECT</Link></div>;
 return <div className="connect-page"><div className="connect-top"><Link href="/dashboard/connections" className="back-link">← All integrations</Link><div className="eyebrow">INDIVIDUAL APP PANEL</div><h1>{app[0]}</h1><p className="muted">{app[2]}</p></div>
 <div className="app-panel-status"><div><span className="provider-icon">◈</span><b>{connection?.account_label||connection?.account_email||"No account connected"}</b><small>{connection?.connection_status||"Not connected"}</small></div><Link className="outline" href="/dashboard/connections">Manage connection</Link></div>
 {loading?<div className="empty">Loading app panel…</div>:messages.length?<div className="inbox-list">{messages.map((m,i)=><article className="inbox-row" key={i}><div className="inbox-content"><b>{m.sender_name||"Message"}</b><strong>{m.subject||"Conversation"}</strong><p>{m.preview||""}</p></div><time>{m.received_at?new Date(m.received_at).toLocaleString():""}</time></article>)}</div>:<div className="empty"><h3>{connection?.connection_status==="connected"?"No synced items yet":"This app is not connected yet"}</h3><p>Once its official provider connection is configured and approved, this panel will show the data you authorize.</p><Link className="primary" href="/dashboard/connections">Review connection setup</Link></div>}
 </div>;
}
