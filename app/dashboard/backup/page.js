"use client";
import {useRef,useState} from "react";
import Link from "next/link";
import {getSupabase} from "@/lib/supabase";

const tables=[
  "personal_entries","personal_contacts","personal_transactions","personal_subscriptions",
  "personal_memories","personal_password_vault","vault_settings","vault_folders",
  "user_files","vault_files"
];
const allowed={
  personal_entries:["id","kind","title","body","due_at","completed","priority","created_at","updated_at"],
  personal_contacts:["id","full_name","email","phone","company","notes","created_at","updated_at"],
  personal_transactions:["id","entry_type","amount","currency","category","description","occurred_on","payment_method","created_at","updated_at"],
  personal_subscriptions:["id","name","amount","currency","billing_cycle","next_billing_date","category","status","website_url","notes","created_at","updated_at"],
  personal_memories:["id","title","content","category","memory_date","tags","created_at","updated_at"],
  personal_password_vault:["id","encrypted_payload","encryption_salt","encryption_iv","created_at","updated_at"],
  vault_settings:["verification_salt","verification_iv","verification_ciphertext","created_at","updated_at"],
  vault_folders:["id","vault_type","name","created_at"],
  user_files:["id","name","storage_path","mime_type","size_bytes","category","is_favorite","updated_at","file_hash","created_at"],
  vault_files:["id","vault_type","name","storage_path","mime_type","size_bytes","is_encrypted","encryption_salt","encryption_iv","original_mime_type","folder_name","category","is_favorite","updated_at","created_at"]
};
const order=["vault_settings","vault_folders","personal_entries","personal_contacts","personal_transactions","personal_subscriptions","personal_memories","personal_password_vault","user_files","vault_files"];

export default function BackupPage(){
 const [busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[counts,setCounts]=useState(null);
 const fileRef=useRef(null);
 async function currentUser(){const sb=getSupabase();const {data:{user},error}=await sb.auth.getUser();if(error||!user)throw new Error("Please sign in again.");return {sb,user};}
 async function exportBackup(){
  setBusy(true);setNotice("");setCounts(null);
  try{
   const {sb,user}=await currentUser();
   const results=await Promise.all(tables.map(async table=>{const {data,error}=await sb.from(table).select("*").eq("user_id",user.id);if(error)throw new Error(table+": "+error.message);return [table,data||[]];}));
   const payload={product:"ONE SPACE",backup_version:2,created_at:new Date().toISOString(),account:user.email||null,records:Object.fromEntries(results),file_notice:"This backup includes personal records, encrypted password-vault payloads, vault settings and file metadata. It does not include the actual bytes of files stored in Personal Library or My Vaults. Keep the original storage account and download important files separately."};
   const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});
   const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="one-space-personal-backup-"+new Date().toISOString().slice(0,10)+".json";document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
   setNotice("Backup downloaded. Store this JSON file somewhere private and safe.");
   setCounts(Object.fromEntries(results.map(([k,v])=>[k,v.length])));
  }catch(e){setNotice(e.message||"Backup could not be created.");}
  finally{setBusy(false);}
 }
 async function restoreBackup(event){
  const file=event.target.files?.[0];event.target.value="";
  if(!file)return;
  setBusy(true);setNotice("");setCounts(null);
  try{
   if(file.size>25*1024*1024)throw new Error("Backup file is too large. Choose a JSON backup under 25 MB.");
   const payload=JSON.parse(await file.text());
   if(payload?.product!=="ONE SPACE"||![1,2].includes(payload.backup_version)||!payload.records||typeof payload.records!=="object")throw new Error("This is not a supported ONE SPACE backup file.");
   const {sb,user}=await currentUser();
   const total=order.reduce((n,t)=>n+(Array.isArray(payload.records[t])?payload.records[t].length:0),0);
   if(total===0)throw new Error("No supported personal records were found in this backup.");
   if(!window.confirm("Restore "+total+" records into your signed-in account? Existing records with the same IDs will be kept unchanged. This adds missing records; it does not replace your current data."))return;
   const restored={};
   for(const table of order){
    const rows=payload.records[table];
    if(!Array.isArray(rows)||rows.length===0){restored[table]=0;continue;}
    if(rows.length>5000)throw new Error("The "+table+" section has more than 5,000 records. Split the backup before restoring.");
    let safe=rows.map(row=>{
     const clean={};for(const key of allowed[table])if(Object.prototype.hasOwnProperty.call(row,key))clean[key]=row[key];
     clean.user_id=user.id;return clean;
    }).filter(row=>table==="vault_settings"?(row.verification_salt&&row.verification_iv&&row.verification_ciphertext):row.id);
    if(table==="user_files"||table==="vault_files"){
     safe=safe.filter(row=>typeof row.storage_path==="string"&&row.storage_path.split("/")[0]===user.id);
     if(safe.length){
      const {data:existing,error:lookupError}=await sb.from(table).select("storage_path").eq("user_id",user.id);
      if(lookupError)throw new Error("Could not check existing file records: "+lookupError.message);
      const paths=new Set((existing||[]).map(x=>x.storage_path));
      safe=safe.filter(row=>!paths.has(row.storage_path));
     }
    }
    if(table==="vault_folders"&&safe.length){
     const {data:existing,error:lookupError}=await sb.from(table).select("vault_type,name").eq("user_id",user.id);
     if(lookupError)throw new Error("Could not check existing folders: "+lookupError.message);
     const seen=new Set((existing||[]).map(x=>x.vault_type+"::"+x.name));
     safe=safe.filter(row=>{const key=row.vault_type+"::"+row.name;if(seen.has(key))return false;seen.add(key);return true;});
    }
    if(!safe.length){restored[table]=0;continue;}
    const conflict=table==="vault_settings"?"user_id":"id";
    const {error}=await sb.from(table).upsert(safe,{onConflict:conflict,ignoreDuplicates:true});
    if(error)throw new Error("Restore stopped at "+table+": "+error.message);
    restored[table]=safe.length;
   }
   setCounts(restored);
   setNotice("Restore finished. Existing matching records were left unchanged. File metadata was restored, but file contents must still exist in the original storage or be uploaded again.");
  }catch(e){setNotice(e.message||"Restore could not be completed.");}
  finally{setBusy(false);}
 }
 const labels={personal_entries:"Tasks, notes and reminders",personal_contacts:"Contacts",personal_transactions:"Income and expenses",personal_subscriptions:"Subscriptions",personal_memories:"Digital memories",personal_password_vault:"Encrypted password-vault records",vault_settings:"Private Vault unlock settings",vault_folders:"Vault folders",user_files:"Personal Library file records",vault_files:"My Vaults file records"};
 return <div className="page-content">
  <div className="content-heading"><div><div className="eyebrow">PERSONAL SPACE · DATA CONTROL</div><h2>Backup & recovery</h2><p>Download a portable copy of your personal records and restore it when needed.</p></div><Link href="/dashboard" className="text-action">← Personal Space</Link></div>
  {notice&&<div className="toast-note">{notice}<button onClick={()=>setNotice("")}>×</button></div>}
  <section className="panel-card">
   <div className="panel-head"><div><h3>Download your personal backup</h3><p>Save your records as one JSON file.</p></div><span className="tag tag-active">PRIVATE EXPORT</span></div>
   <div className="entry-list">{Object.values(labels).map(x=><div className="entry-row" key={x}><span className="metric-icon green">✓</span><div className="entry-text"><b>{x}</b><small>Included in the export</small></div></div>)}</div>
   <button className="btn btn-primary" onClick={exportBackup} disabled={busy} style={{marginTop:18}}>{busy?"Preparing…":"↓ Download personal backup"}</button>
  </section>
  <section className="panel-card" style={{marginTop:16}}>
   <div className="panel-head"><div><h3>Restore from a ONE SPACE backup</h3><p>Import records from a previously downloaded JSON backup.</p></div><span className="tag">MERGE ONLY</span></div>
   <p>Restore adds missing records to your signed-in account. It does not delete or overwrite records already present with the same ID. User ownership is reassigned to your currently signed-in account.</p>
   <input ref={fileRef} type="file" accept=".json,application/json" onChange={restoreBackup} disabled={busy} style={{display:"none"}}/>
   <button className="btn btn-secondary" onClick={()=>fileRef.current?.click()} disabled={busy}>↑ Choose backup JSON</button>
   <div className="info-note" style={{marginTop:14}}><p>Only use a backup file you trust. Restore accepts ONE SPACE backup versions 1 and 2 and imports an allowlist of personal tables.</p></div>
  </section>
  {counts&&<section className="panel-card" style={{marginTop:16}}><h3>Backup record counts</h3><div className="entry-list">{Object.entries(counts).filter(([,n])=>n>0).map(([k,n])=><div className="entry-row" key={k}><div className="entry-text"><b>{labels[k]||k}</b></div><strong>{n}</strong></div>)}</div></section>}
  <section className="panel-card" style={{marginTop:16}}><h3>Important file and recovery limits</h3><p>This JSON contains records and file metadata, not the actual photos, documents or encrypted file contents stored in Personal Library and My Vaults. File metadata alone cannot recreate a missing file. Download important files separately and keep them with this backup. Private Vault passphrase recovery is not possible if you lose the passphrase. Automatic cloud snapshots and trusted-contact emergency access are not enabled.</p></section>
 </div>;
}
