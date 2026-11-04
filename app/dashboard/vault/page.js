"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { getSupabase } from "@/lib/supabase";

const BUCKET = "personal-vault";
const vaults = [
  { id: "important", title: "Important Documents", subtitle: "Identity cards, certificates, legal and financial records.", icon: "▤" },
  { id: "private", title: "Private Vault", subtitle: "Personal files you want kept separate from your regular library.", icon: "◇" }
];
const sizeLabel = n => n < 1024 ? n + " B" : n < 1048576 ? (n/1024).toFixed(1)+" KB" : (n/1048576).toFixed(1)+" MB";

export default function VaultPage() {
  const [user,setUser] = useState(null);
  const [items,setItems] = useState([]);
  const [active,setActive] = useState("important");
  const [loading,setLoading] = useState(true);
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState("");
  const [query,setQuery] = useState("");
  const sb = getSupabase();

  async function load() {
    const {data:{user:u}} = await sb.auth.getUser();
    if (!u) { window.location.href="/login"; return; }
    setUser(u);
    const {data,error} = await sb.from("vault_files").select("*").order("created_at",{ascending:false});
    if (error) setNotice("Vault database is not ready. Run the personal_vault.sql migration in Supabase.");
    else setItems(data||[]);
    setLoading(false);
  }
  useEffect(()=>{load();},[]);

  const visible = useMemo(()=>items.filter(x=>x.vault_type===active && x.name.toLowerCase().includes(query.toLowerCase())),[items,active,query]);
  const count = type => items.filter(x=>x.vault_type===type).length;

  async function upload(e) {
    const files=Array.from(e.target.files||[]);
    e.target.value="";
    if(!files.length||!user)return;
    setBusy(true); setNotice("");
    try {
      for(const file of files) {
        if(file.size>50*1024*1024) throw new Error(file.name+" is larger than the 50 MB limit.");
        const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,"_");
        const path=user.id+"/"+active+"/"+crypto.randomUUID()+"-"+safeName;
        const result=await sb.storage.from(BUCKET).upload(path,file,{contentType:file.type||"application/octet-stream"});
        if(result.error) throw result.error;
        const row=await sb.from("vault_files").insert({user_id:user.id,vault_type:active,name:file.name,storage_path:path,mime_type:file.type||"application/octet-stream",size_bytes:file.size});
        if(row.error) { await sb.storage.from(BUCKET).remove([path]); throw row.error; }
      }
      setNotice("Files saved to "+(active==="important"?"Important Documents":"Private Vault")+".");
      await load();
    } catch(err) { setNotice(err.message||"Upload failed."); }
    finally { setBusy(false); }
  }

  async function download(file) {
    const {data,error}=await sb.storage.from(BUCKET).createSignedUrl(file.storage_path,60);
    if(error) setNotice(error.message);
    else window.open(data.signedUrl,"_blank","noopener,noreferrer");
  }
  async function remove(file) {
    if(!confirm("Permanently delete "+file.name+" from this vault?"))return;
    const stored=await sb.storage.from(BUCKET).remove([file.storage_path]);
    if(stored.error){setNotice(stored.error.message);return;}
    const {error}=await sb.from("vault_files").delete().eq("id",file.id);
    if(error)setNotice(error.message);
    else {setNotice("File deleted.");await load();}
  }

  return <div className="page-content">
    <div className="content-heading"><div><div className="eyebrow">PERSONAL SPACE · PRIVATE STORAGE</div><h2>Your Vaults</h2><p>Keep important records and private files separate from your everyday library.</p></div><Link href="/dashboard" className="text-action">← Personal Space</Link></div>
    <div className="info-note"><b>Private by account</b><p>Vault files are stored in a non-public bucket. Database and storage rules restrict access to your signed-in account. This is not yet end-to-end encryption or biometric/PIN locking; those require a separate security implementation.</p></div>
    {notice&&<div className="toast-note">{notice}<button onClick={()=>setNotice("")}>×</button></div>}
    <div className="vault-choice-grid" style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(240px,1fr))",gap:16,margin:"22px 0"}}>
      {vaults.map(v=><button key={v.id} type="button" onClick={()=>setActive(v.id)} className="panel-card" style={{textAlign:"left",border:active===v.id?"2px solid var(--accent, #7667e8)":"1px solid var(--line, #e7e7ee)",cursor:"pointer"}}>
        <div style={{fontSize:26,marginBottom:8}}>{v.icon}</div><h3>{v.title}</h3><p>{v.subtitle}</p><strong>{count(v.id)} files</strong>
      </button>)}
    </div>
    <section className="panel-card">
      <div className="panel-head"><div><h3>{vaults.find(v=>v.id===active).title}</h3><p>Only files in this vault are shown.</p></div><label className="btn btn-primary">{busy?"Uploading…":"↑ Add files"}<input type="file" multiple onChange={upload} disabled={busy} style={{display:"none"}}/></label></div>
      <input className="search-input" placeholder="Search files in this vault…" value={query} onChange={e=>setQuery(e.target.value)} style={{maxWidth:360,marginBottom:16}}/>
      {loading?<div className="empty-state">Loading your vault…</div>:visible.length===0?<div className="empty-state"><div className="empty-symbol">◇</div><b>This vault is empty</b><p>Add a document or file to get started.</p></div>:<div className="entry-list">{visible.map(f=><div className="entry-row" key={f.id}><div className="entry-text"><b>{f.name}</b><small>{sizeLabel(f.size_bytes||0)} · {new Date(f.created_at).toLocaleDateString()}</small></div><button className="text-action" onClick={()=>download(f)}>Download</button><button className="icon-action" onClick={()=>remove(f)}>×</button></div>)}</div>}
    </section>
  </div>;
}
