"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import Link from "next/link";
import {getSupabase} from "@/lib/supabase";

const defaults={browser_alerts_enabled:false,overdue_alerts_enabled:true,upcoming_alerts_enabled:true,quiet_hours_enabled:false,quiet_start:"22:00:00",quiet_end:"07:00:00",timezone:"Asia/Kolkata"};
function inQuietHours(settings,now=new Date()){
 if(!settings.quiet_hours_enabled)return false;
 const minutes=now.getHours()*60+now.getMinutes();
 const parse=v=>{const [h,m]=(v||"00:00").split(":").map(Number);return h*60+(m||0);};
 const start=parse(settings.quiet_start),end=parse(settings.quiet_end);
 if(start===end)return true;
 return start<end?minutes>=start&&minutes<end:minutes>=start||minutes<end;
}
export default function NotificationsPage(){
 const [items,setItems]=useState([]),[settings,setSettings]=useState(defaults),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[permission,setPermission]=useState("default"),[pushEnabled,setPushEnabled]=useState(false);
 const notified=useRef(new Set()),sb=getSupabase();
 const sentKey="one-space-notification-history-v1";
 function loadSent(){
  try{
   const saved=JSON.parse(window.localStorage.getItem(sentKey)||"[]");
   const cutoff=Date.now()-7*24*60*60*1000;
   return new Set(saved.filter(x=>x&&typeof x.key==="string"&&Number(x.time)>=cutoff).map(x=>x.key));
  }catch{return new Set();}
 }
 function rememberSent(key){
  notified.current.add(key);
  try{
   const entries=[...notified.current].map(value=>({key:value,time:Date.now()}));
   window.localStorage.setItem(sentKey,JSON.stringify(entries.slice(-300)));
  }catch{}
 }
 const load=useCallback(async()=>{
  const {data:{user},error:userError}=await sb.auth.getUser();
  if(userError||!user){window.location.href="/login";return;}
  const [entries,preferences]=await Promise.all([
   sb.from("personal_entries").select("id,kind,title,body,due_at,completed,priority").eq("user_id",user.id).eq("completed",false).not("due_at","is",null).order("due_at",{ascending:true}),
   sb.from("personal_notification_settings").select("*").eq("user_id",user.id).maybeSingle()
  ]);
  if(entries.error)setNotice(entries.error.message);else setItems(entries.data||[]);
  if(preferences.error)setNotice(preferences.error.message);
  else if(preferences.data)setSettings({...defaults,...preferences.data});
  setLoading(false);
 },[sb]);
 useEffect(()=>{
  notified.current=loadSent();
  load();
  if("Notification"in window)setPermission(Notification.permission);
  if("serviceWorker"in navigator&&"PushManager"in window){navigator.serviceWorker.ready.then(reg=>reg.pushManager.getSubscription()).then(sub=>setPushEnabled(!!sub)).catch(()=>{});}
  const refresh=()=>{if(document.visibilityState==="visible")load();};
  document.addEventListener("visibilitychange",refresh);
  const timer=window.setInterval(()=>{if(document.visibilityState==="visible")load();},60000);
  return()=>{document.removeEventListener("visibilitychange",refresh);window.clearInterval(timer);};
 },[load]);
 const save=async patch=>{
  const previous=settings,next={...settings,...patch};setSettings(next);setBusy(true);setNotice("");
  try{
   const {data:{user},error:userError}=await sb.auth.getUser();
   if(userError||!user)throw new Error("Please sign in again.");
   const {error}=await sb.from("personal_notification_settings").upsert({user_id:user.id,...next,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||"Asia/Kolkata",updated_at:new Date().toISOString()},{onConflict:"user_id"});
   if(error)throw error;
   setNotice("Notification preferences saved.");
  }catch(error){
   setSettings(previous);
   setNotice("Could not save preferences: "+(error.message||"Please try again."));
  }finally{setBusy(false);}
 };
 const quiet=inQuietHours(settings);
 useEffect(()=>{
  if(!settings.browser_alerts_enabled||permission!=="granted")return;
  const check=()=>{
   const now=new Date();if(inQuietHours(settings,now))return;
   const due=items.filter(x=>new Date(x.due_at).getTime()<=now.getTime()+(settings.upcoming_alerts_enabled?60*60*1000:0));
   const eligible=due.filter(x=>new Date(x.due_at).getTime()<now.getTime()?settings.overdue_alerts_enabled:settings.upcoming_alerts_enabled);
   for(const item of eligible){
    const key=item.id+":"+item.due_at;
    if(notified.current.has(key))continue;
    const isLate=new Date(item.due_at).getTime()<now.getTime();
    try{
     const n=new Notification(isLate?"ONE SPACE · Overdue reminder":"ONE SPACE · Upcoming reminder",{body:item.title||"You have a reminder due.",tag:"one-space-"+key});
     n.onclick=()=>{window.focus();window.location.href="/dashboard/calendar";n.close();};
     rememberSent(key);
    }catch{}
   }
  };
  check();const timer=window.setInterval(check,60000);
  return()=>window.clearInterval(timer);
 },[items,settings,permission]);
 function sendTestNotification(){
  if(!("Notification"in window)){setNotice("This browser does not support notifications.");return;}
  if(Notification.permission!=="granted"){setNotice("Allow browser notifications first.");return;}
  try{
   const n=new Notification("ONE SPACE · Test notification",{body:"Browser notifications are working on this device.",tag:"one-space-test"});
   n.onclick=()=>{window.focus();n.close();};
   setNotice("Test notification sent.");
  }catch(error){setNotice("Could not send test notification: "+(error.message||""));}
 }
 async function enableBrowser(){
  if(!("Notification"in window)){setNotice("This browser does not support notifications.");return;}
  const result=await Notification.requestPermission();setPermission(result);
  if(result==="granted")await save({browser_alerts_enabled:true});
  else setNotice(result==="denied"?"Notifications are blocked. Open your browser site permissions, allow notifications for ONE SPACE, then reload this page.":"Notification permission was not granted.");
 }
 function decodeVapidKey(value){const padding="=".repeat((4-value.length%4)%4);const base=(value+padding).replace(/-/g,"+").replace(/_/g,"/");return Uint8Array.from(atob(base),c=>c.charCodeAt(0));}
 async function enableBackgroundPush(){
  const publicKey=process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if(!publicKey){setNotice("Background push is not configured yet. A VAPID public key must be added to the Vercel environment variables first.");return;}
  if(!("serviceWorker"in navigator)||!("PushManager"in window)){setNotice("This browser does not support background push notifications.");return;}
  setBusy(true);setNotice("");
  try{
   const {data:{user},error:userError}=await sb.auth.getUser();if(userError||!user)throw new Error("Please sign in again.");
   const registration=await navigator.serviceWorker.ready;
   const subscription=await registration.pushManager.getSubscription()||await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:decodeVapidKey(publicKey)});
   const data=subscription.toJSON();
   if(!data.endpoint||!data.keys?.p256dh||!data.keys?.auth)throw new Error("The browser returned an incomplete push subscription.");
   const {error}=await sb.from("personal_push_subscriptions").upsert({user_id:user.id,endpoint:data.endpoint,p256dh:data.keys.p256dh,auth_key:data.keys.auth,expiration_time:data.expirationTime?new Date(data.expirationTime).toISOString():null},{onConflict:"endpoint"});
   if(error)throw error;
   setPushEnabled(true);setNotice("Background push subscription saved. Delivery still needs the secure server-side sender to be configured.");
  }catch(e){setNotice("Could not enable background push: "+(e.message||""));}finally{setBusy(false);}
 }
 async function disableBackgroundPush(){
  setBusy(true);try{const registration=await navigator.serviceWorker.ready,subscription=await registration.pushManager.getSubscription();if(subscription){const endpoint=subscription.endpoint;await subscription.unsubscribe();const {error}=await sb.from("personal_push_subscriptions").delete().eq("endpoint",endpoint);if(error)throw error;}setPushEnabled(false);setNotice("Background push subscription removed.");}catch(e){setNotice(e.message||"Could not remove subscription.");}finally{setBusy(false);}
 }
 async function done(item){
  const {data:{user}}=await sb.auth.getUser();if(!user)return;
  const {error}=await sb.from("personal_entries").update({completed:true,updated_at:new Date().toISOString()}).eq("id",item.id).eq("user_id",user.id);
  if(error)setNotice(error.message);else{setNotice("Reminder marked complete.");await load();}
 }
 const now=Date.now(),overdue=items.filter(x=>new Date(x.due_at).getTime()<now),soon=items.filter(x=>{const t=new Date(x.due_at).getTime();return t>=now&&t<=now+24*60*60*1000}),later=items.filter(x=>new Date(x.due_at).getTime()>now+24*60*60*1000);
 function list(title,rows,empty){return <section className="panel-card" style={{marginTop:16}}><div className="panel-head"><div><h3>{title}</h3><p>{rows.length} item{rows.length===1?"":"s"}</p></div></div>{rows.length===0?<div className="empty-state">{empty}</div>:<div className="entry-list">{rows.map(x=><div className="entry-row" key={x.id}><span className={"metric-icon "+(title==="Overdue"?"orange":title==="Due within 24 hours"?"blue":"purple")}>◷</span><div className="entry-text"><b>{x.title}</b><small>{(x.kind||"reminder").toUpperCase()} · {new Date(x.due_at).toLocaleString()} · {x.priority||"normal"} priority</small></div><button className="text-action" onClick={()=>done(x)}>Mark done</button><Link className="icon-action" href="/dashboard/calendar" title="Open calendar">↗</Link></div>)}</div>}</section>}
 return <div className="page-content">
  <div className="content-heading"><div><div className="eyebrow">PERSONAL SPACE · ALERTS</div><h2>Notifications & reminders</h2><p>Choose which reminders ONE SPACE can alert you about.</p></div><Link href="/dashboard" className="text-action">← Personal Space</Link></div>
  {notice&&<div className="toast-note">{notice}<button onClick={()=>setNotice("")}>×</button></div>}
  <section className="panel-card">
   <div className="panel-head"><div><h3>Browser alerts</h3><p>Browser permission: {permission==="granted"?"Allowed":permission==="denied"?"Blocked":"Not requested"}</p></div><div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
    <button className="btn btn-primary" onClick={enableBrowser} disabled={busy||permission==="denied"||settings.browser_alerts_enabled}>{settings.browser_alerts_enabled?"Alerts enabled":"Enable browser alerts"}</button>
    {settings.browser_alerts_enabled&&permission==="granted"&&<button className="btn btn-secondary" onClick={sendTestNotification}>Send test alert</button>}
   </div></div>
   <div className="entry-list">
    <label className="entry-row"><div className="entry-text"><b>Overdue reminders</b><small>Alert when a reminder has passed its due time</small></div><input type="checkbox" checked={settings.overdue_alerts_enabled} onChange={e=>save({overdue_alerts_enabled:e.target.checked})} disabled={busy}/></label>
    <label className="entry-row"><div className="entry-text"><b>Upcoming reminders</b><small>Alert up to one hour before the due time</small></div><input type="checkbox" checked={settings.upcoming_alerts_enabled} onChange={e=>save({upcoming_alerts_enabled:e.target.checked})} disabled={busy}/></label>
   </div>
  </section>
  <section className="panel-card" style={{marginTop:16}}>
   <h3>Quiet hours</h3><p>Suppress reminder pop-ups during the hours you choose. Times use your device's local time.</p>
   <label className="entry-row"><div className="entry-text"><b>Enable quiet hours</b><small>{quiet?"Quiet hours are active now":"Quiet hours are not active now"}</small></div><input type="checkbox" checked={settings.quiet_hours_enabled} onChange={e=>save({quiet_hours_enabled:e.target.checked})} disabled={busy}/></label>
   <div className="settings-grid" style={{marginTop:12}}>
    <label className="settings-form">Start time<input type="time" value={(settings.quiet_start||"22:00").slice(0,5)} onChange={e=>save({quiet_start:e.target.value+":00"})} disabled={busy}/></label>
    <label className="settings-form">End time<input type="time" value={(settings.quiet_end||"07:00").slice(0,5)} onChange={e=>save({quiet_end:e.target.value+":00"})} disabled={busy}/></label>
   </div>
   <button className="btn btn-secondary" style={{marginTop:12}} onClick={()=>save({browser_alerts_enabled:false})} disabled={busy||!settings.browser_alerts_enabled}>Pause browser alerts</button>
   <div className="info-note" style={{marginTop:14}}><p>Alerts are checked while ONE SPACE is open in this browser. Reminder lists refresh every minute and when you return to this tab. Recently sent alerts are remembered on this device to reduce repeat pop-ups. Quiet hours use your device's local time. Alerts do not run when the browser is fully closed; background push delivery needs a later push-service setup.</p></div>
  </section>
  {loading?<div className="empty-state">Loading reminders…</div>:<>{list("Overdue",overdue,"You are all caught up. No overdue items.")}{list("Due within 24 hours",soon,"Nothing is due in the next 24 hours.")}{list("Coming up later",later,"No later reminders scheduled.")}</>}
 </div>;
}
