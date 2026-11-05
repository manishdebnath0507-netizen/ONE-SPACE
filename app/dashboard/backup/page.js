"use client";
import {useRef,useState} from "react";
import Link from "next/link";
import {getSupabase} from "@/lib/supabase";
import ScheduledBackupPanel from "./ScheduledBackupPanel";

const tables=[
  "personal_entries","personal_contacts","personal_transactions","personal_subscriptions",
  "personal_memories","personal_password_vault","vault_settings","personal_notification_settings","vault_folders",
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
  personal_notification_settings:["browser_alerts_enabled","overdue_alerts_enabled","upcoming_alerts_enabled","quiet_hours_enabled","quiet_start","quiet_end","updated_at"],
  vault_folders:["id","vault_type","name","created_at"],
  user_files:["id","name","storage_path","mime_type","size_bytes","category","is_favorite","updated_at","file_hash","created_at"],
  vault_files:["id","vault_type","name","storage_path","mime_type","size_bytes","is_encrypted","encryption_salt","encryption_iv","original_mime_type","folder_name","category","is_favorite","updated_at","created_at"]
};
const order=["vault_settings","personal_notification_settings","vault_folders","personal_entries","personal_contacts","personal_transactions","personal_subscriptions","personal_memories","personal_password_vault","user_files","vault_files"];
const BUCKETS={user_files:"personal-files",vault_files:"personal-vault"};
const MAX_FILE_BYTES=50*1024*1024;
const MAX_TOTAL_FILE_BYTES=150*1024*1024;
const MAX_IMPORT_BYTES=220*1024*1024;
const safeName=name=>(name||"file").replace(/[^a-zA-Z0-9._-]/g,"_").slice(0,180);
function bufferToBase64(buffer){
 const bytes=new Uint8Array(buffer);let binary="";
 for(let offset=0;offset<bytes.length;offset+=0x8000)binary+=String.fromCharCode(...bytes.subarray(offset,Math.min(offset+0x8000,bytes.length)));
 return btoa(binary);
}
async function sha256Hex(buffer){
 const digest=await crypto.subtle.digest("SHA-256",buffer);
 return Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,"0")).join("");
}
function base64ToBytes(value){
 const binary=atob(value);const bytes=new Uint8Array(binary.length);
 for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
 return bytes;
}

export default function BackupPage(){
 const [busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[counts,setCounts]=useState(null);
 const fileRef=useRef(null);
 async function currentUser(){const sb=getSupabase();const {data:{user},error}=await sb.auth.getUser();if(error||!user)throw new Error("Please sign in again.");return {sb,user};}
 async function exportBackup(){
  setBusy(true);setNotice("");setCounts(null);
  try{
   const {sb,user}=await currentUser();
   setNotice("Collecting your personal records…");
   const results=await Promise.all(tables.map(async table=>{const {data,error}=await sb.from(table).select("*").eq("user_id",user.id);if(error)throw new Error(table+": "+error.message);return [table,data||[]];}));
   const records=Object.fromEntries(results);
   const sourceFiles=[
    ...(records.user_files||[]).map(row=>({table:"user_files",row,bucket:BUCKETS.user_files})),
    ...(records.vault_files||[]).map(row=>({table:"vault_files",row,bucket:BUCKETS.vault_files}))
   ];
   const fileContents=[];let totalBytes=0;
   for(let i=0;i<sourceFiles.length;i++){
    const item=sourceFiles[i];
    setNotice("Backing up file "+(i+1)+" of "+sourceFiles.length+": "+item.row.name);
    if(Number(item.row.size_bytes||0)>MAX_FILE_BYTES)throw new Error(item.row.name+" is larger than the 50 MB file limit. No backup was downloaded.");
    const {data,error}=await sb.storage.from(item.bucket).download(item.row.storage_path);
    if(error||!data)throw new Error("Could not read "+item.row.name+" from private storage. Check the file and try again. "+(error?.message||""));
    if(data.size>MAX_FILE_BYTES)throw new Error(item.row.name+" exceeds the 50 MB file limit.");
    totalBytes+=data.size;
    if(totalBytes>MAX_TOTAL_FILE_BYTES)throw new Error("Your files exceed the 150 MB per-backup limit. No partial backup was downloaded.");
    const arrayBuffer=await data.arrayBuffer();
    fileContents.push({table:item.table,record_id:item.row.id,name:item.row.name,mime_type:item.row.mime_type||"application/octet-stream",size_bytes:data.size,sha256:await sha256Hex(arrayBuffer),content_base64:bufferToBase64(arrayBuffer)});
   }
   setNotice("Preparing your complete backup file…");
   const payload={
    product:"ONE SPACE",backup_version:4,created_at:new Date().toISOString(),account:user.email||null,
    records:records,files:fileContents,
    backup_notice:"Version 4 includes SHA-256 integrity checks for file contents. File contents are included as base64 data. Files from My Vaults are copied in their stored form; Private Vault files remain encrypted and still require the original Private Vault passphrase. Keep this backup private."
   };
   const blob=new Blob([JSON.stringify(payload)],{type:"application/json"});
   const url=URL.createObjectURL(blob),a=document.createElement("a");
   a.href=url;a.download="one-space-complete-backup-"+new Date().toISOString().slice(0,10)+".json";
   document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
   setNotice("Complete backup downloaded, including "+fileContents.length+" actual file(s). Store it somewhere private and safe.");
   setCounts({...Object.fromEntries(results.map(([k,v])=>[k,v.length])),backup_file_contents:fileContents.length});
  }catch(e){setNotice(e.message||"Backup could not be created.");}
  finally{setBusy(false);}
 }
 async function restoreBackup(event){
  const file=event.target.files?.[0];event.target.value="";
  if(!file)return;
  setBusy(true);setNotice("");setCounts(null);
  const uploadedPaths=[];
  let sbForCleanup=null;
  try{
   if(file.size>MAX_IMPORT_BYTES)throw new Error("This backup is larger than 220 MB. Choose a smaller backup file.");
   const payload=JSON.parse(await file.text());
   if(payload?.product!=="ONE SPACE"||![1,2,3,4].includes(payload.backup_version)||!payload.records||typeof payload.records!=="object")throw new Error("This is not a supported ONE SPACE backup file.");
   if(payload.backup_version>=3&&!Array.isArray(payload.files))throw new Error("The complete backup file is missing its file-content section.");
   const {sb,user}=await currentUser();sbForCleanup=sb;
   const total=order.reduce((n,t)=>n+(Array.isArray(payload.records[t])?payload.records[t].length:0),0);
   if(total===0)throw new Error("No supported personal records were found in this backup.");
   if((payload.files||[]).length>5000)throw new Error("This backup contains more than 5,000 file contents.");
   const fileMap=new Map();
   for(const item of payload.files||[]){
    if(!item||!["user_files","vault_files"].includes(item.table)||typeof item.record_id!=="string"||typeof item.content_base64!=="string")throw new Error("The backup contains an invalid file-content record.");
    const key=item.table+":"+item.record_id;
    if(fileMap.has(key))throw new Error("The backup contains duplicate file records. Create a fresh backup and try again.");
    fileMap.set(key,item);
   }
   const backedFileCount=fileMap.size;
   const missingFileRows=["user_files","vault_files"].reduce((n,t)=>n+(Array.isArray(payload.records[t])?payload.records[t].filter(r=>!fileMap.has(t+":"+r.id)).length:0),0);
   if(!window.confirm("Restore "+total+" records and "+backedFileCount+" file contents into your signed-in account? Existing matching records will be kept unchanged."))return;
   const restored={};let restoredFileCount=0,totalRestoredBytes=0;
   for(const table of order){
    const rows=payload.records[table];
    if(!Array.isArray(rows)||rows.length===0){restored[table]=0;continue;}
    if(rows.length>5000)throw new Error("The "+table+" section has more than 5,000 records. Split the backup before restoring.");
    let safe=rows.filter(row=>row&&typeof row==="object"&&!Array.isArray(row)).map(row=>{
     const clean={};for(const key of allowed[table])if(Object.prototype.hasOwnProperty.call(row,key))clean[key]=row[key];
     clean.user_id=user.id;return clean;
    }).filter(row=>(table==="vault_settings"||table==="personal_notification_settings")?row.user_id:(!!row.id));
    const uniqueRows=new Map();
    for(const row of safe){const key=table==="vault_settings"||table==="personal_notification_settings"?row.user_id:row.id;if(!uniqueRows.has(key))uniqueRows.set(key,row);}
    safe=[...uniqueRows.values()];
    if(table==="user_files"||table==="vault_files"){
     const {data:existing,error:lookupError}=await sb.from(table).select("id,storage_path").eq("user_id",user.id);
     if(lookupError)throw new Error("Could not check existing file records: "+lookupError.message);
     const existingIds=new Set((existing||[]).map(x=>x.id));
     const existingPaths=new Set((existing||[]).map(x=>x.storage_path));
     safe=safe.filter(row=>!existingIds.has(row.id)&&!existingPaths.has(row.storage_path));
     if(payload.backup_version>=3){
      safe=safe.filter(row=>fileMap.has(table+":"+row.id));
      for(let i=0;i<safe.length;i++){
       const row=safe[i],item=fileMap.get(table+":"+row.id);
       if(item.content_base64.length>Math.ceil(MAX_FILE_BYTES/3)*4+8)throw new Error((item.name||"A file")+" exceeds the 50 MB file limit.");
       const bytes=base64ToBytes(item.content_base64);
       if(bytes.byteLength>MAX_FILE_BYTES)throw new Error((item.name||"A file")+" exceeds the 50 MB file limit.");
       if(item.size_bytes!==undefined&&Number(item.size_bytes)!==bytes.byteLength)throw new Error((item.name||"A file")+" has an invalid file size in the backup.");
       totalRestoredBytes+=bytes.byteLength;
       if(totalRestoredBytes>MAX_TOTAL_FILE_BYTES)throw new Error("The backup exceeds the 150 MB combined file-content limit.");
       if(payload.backup_version>=4){
        if(typeof item.sha256!=="string"||await sha256Hex(bytes)!==item.sha256.toLowerCase())throw new Error((item.name||"A file")+" failed its SHA-256 integrity check. No further files were restored.");
       }
       const bucket=BUCKETS[table];
       const path=table==="vault_files"
        ?user.id+"/"+(row.vault_type||"important")+"/"+crypto.randomUUID()+"-"+safeName(row.name)
        :user.id+"/"+crypto.randomUUID()+"-"+safeName(row.name);
       const {error:uploadError}=await sb.storage.from(bucket).upload(path,new Blob([bytes],{type:row.mime_type||"application/octet-stream"}),{contentType:row.mime_type||"application/octet-stream",upsert:false});
       if(uploadError)throw new Error("Could not restore file "+row.name+": "+uploadError.message);
       uploadedPaths.push({bucket,path});
       row.storage_path=path;
       restoredFileCount++;
      }
     }else{
      safe=safe.filter(row=>typeof row.storage_path==="string"&&row.storage_path.split("/")[0]===user.id);
     }
    }
    if(table==="vault_folders"&&safe.length){
     const {data:existing,error:lookupError}=await sb.from(table).select("vault_type,name").eq("user_id",user.id);
     if(lookupError)throw new Error("Could not check existing folders: "+lookupError.message);
     const seen=new Set((existing||[]).map(x=>x.vault_type+"::"+x.name));
     safe=safe.filter(row=>{const key=row.vault_type+"::"+row.name;if(seen.has(key))return false;seen.add(key);return true;});
    }
    if(!safe.length){restored[table]=0;continue;}
    const conflict=(table==="vault_settings"||table==="personal_notification_settings")?"user_id":"id";
    const {error}=await sb.from(table).upsert(safe,{onConflict:conflict,ignoreDuplicates:true});
    if(error)throw new Error("Restore stopped at "+table+": "+error.message);
    restored[table]=safe.length;
   }
   uploadedPaths.length=0;
   setCounts({...restored,backup_file_contents:restoredFileCount});
   setNotice("Restore finished. Restored "+restoredFileCount+" actual file(s). "+(missingFileRows?"The backup had "+missingFileRows+" older file record(s) without file contents; those files were not recreated. ":"")+"Existing matching records were left unchanged.");
  }catch(e){
   if(sbForCleanup&&uploadedPaths.length){
    for(const item of uploadedPaths){try{await sbForCleanup.storage.from(item.bucket).remove([item.path]);}catch{}}
   }
   setNotice(e.message||"Restore could not be completed. Any files uploaded during the failed restore were cleaned up where possible.");
  }finally{setBusy(false);}
 }
 const labels={
  personal_entries:"Tasks, notes and reminders",personal_contacts:"Contacts",personal_transactions:"Income and expenses",
  personal_subscriptions:"Subscriptions",personal_memories:"Digital memories",personal_notification_settings:"Notification preferences",personal_password_vault:"Encrypted password-vault records",
  vault_settings:"Private Vault unlock settings",vault_folders:"Vault folders",user_files:"Personal Library file records",
  vault_files:"My Vaults file records",backup_file_contents:"Actual file contents included"
 };
 return <div className="page-content">
  <div className="content-heading"><div><div className="eyebrow">PERSONAL SPACE · DATA CONTROL</div><h2>Backup & recovery</h2><p>Protect your personal records, photos and documents with a complete downloadable backup.</p></div><Link href="/dashboard" className="text-action">← Personal Space</Link></div>
  {notice&&<div className="toast-note">{notice}<button onClick={()=>setNotice("")}>×</button></div>}
  <ScheduledBackupPanel />
  <section className="panel-card">
   <div className="panel-head"><div><h3>Complete personal backup</h3><p>One JSON file containing your records and the actual contents of your uploaded files.</p></div><span className="tag tag-active">BACKUP V4</span></div>
   <div className="entry-list">
    {["Tasks, notes and reminders","Contacts, income, expenses and subscriptions","Digital memories and encrypted password records","Notification preferences, Private Vault settings and folder structure","Personal Library photos and documents","Important Documents and encrypted Private Vault files"].map(x=><div className="entry-row" key={x}><span className="metric-icon green">✓</span><div className="entry-text"><b>{x}</b><small>Included when the source file is available</small></div></div>)}
   </div>
   <button className="btn btn-primary" onClick={exportBackup} disabled={busy} style={{marginTop:18}}>{busy?"Preparing complete backup…":"↓ Download complete personal backup"}</button>
   <div className="info-note" style={{marginTop:14}}><p>Each file can be up to 50 MB. The combined file-content limit is 150 MB per backup. The export stops if any stored file cannot be read, so it will not silently create an incomplete backup.</p></div>
  </section>
  <section className="panel-card" style={{marginTop:16}}>
   <div className="panel-head"><div><h3>Restore a complete backup</h3><p>Restore records and actual file contents into your signed-in account.</p></div><span className="tag">MERGE ONLY</span></div>
   <p>Restore adds missing records and files. It does not overwrite matching records or delete your current information. Files are uploaded to your private storage under your account.</p>
   <input ref={fileRef} type="file" accept=".json,application/json" onChange={restoreBackup} disabled={busy} style={{display:"none"}}/>
   <button className="btn btn-secondary" onClick={()=>fileRef.current?.click()} disabled={busy}>↑ Choose backup file</button>
   <div className="info-note" style={{marginTop:14}}><p>Restore supports older ONE SPACE backups (versions 1–3) and integrity-checked complete backups (version 4). Older backups contain file details only, not file contents. Maximum import size: 220 MB.</p></div>
  </section>
  {counts&&<section className="panel-card" style={{marginTop:16}}><h3>Backup / restore record counts</h3><div className="entry-list">{Object.entries(counts).filter(([,n])=>n>0).map(([k,n])=><div className="entry-row" key={k}><div className="entry-text"><b>{labels[k]||k}</b></div><strong>{n}</strong></div>)}</div></section>}
  <section className="panel-card" style={{marginTop:16}}><h3>Important recovery information</h3><p>Private Vault files are backed up in their encrypted stored form. You still need your original Private Vault passphrase to open them after restore. If you lose that passphrase, ONE SPACE cannot decrypt those files. Keep this backup in a secure location because it contains your personal records and encrypted file contents. This is a manual download and restore feature; automatic scheduled cloud backups are not enabled yet.</p></section>
 </div>;
}
