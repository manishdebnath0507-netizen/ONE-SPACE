"use client";
import Link from "next/link";
import { useEffect,useMemo,useState } from "react";
import { getSupabase } from "@/lib/supabase";

const BUCKET="personal-files";
function prettySize(n=0){if(n<1024)return `${n} B`;if(n<1048576)return `${(n/1024).toFixed(1)} KB`;return `${(n/1048576).toFixed(1)} MB`;}
function isImage(f){return (f.mime_type||"").startsWith("image/");}

export default function Dashboard(){
  const [user,setUser]=useState(null),[items,setItems]=useState([]),[loading,setLoading]=useState(true);
  const [uploading,setUploading]=useState(false),[message,setMessage]=useState(""),[query,setQuery]=useState(""),[filter,setFilter]=useState("all");
  const [tab,setTab]=useState("files");
  const supabase=getSupabase();
  async function load(){
    const {data:{user}}=await supabase.auth.getUser();
    if(!user){window.location.href="/login";return;}
    setUser(user);
    const {data,error}=await supabase.from("user_files").select("*").order("created_at",{ascending:false});
    if(error){setMessage(error.message);setItems([]);}else setItems(data||[]);
    setLoading(false);
  }
  useEffect(()=>{load();},[]);
  const visible=useMemo(()=>items.filter(f=>{
    const matches=(f.name||"").toLowerCase().includes(query.toLowerCase());
    const kind=filter==="all"||(filter==="images"&&isImage(f))||(filter==="documents"&&!isImage(f));
    return matches&&kind;
  }),[items,query,filter]);
  async function upload(e){
    const files=Array.from(e.target.files||[]); e.target.value=""; if(!files.length)return;
    setUploading(true);setMessage("");
    try{
      for(const file of files){
        const safe=file.name.replace(/[^a-zA-Z0-9._ -]/g,"_");
        const path=`${user.id}/${crypto.randomUUID()}-${safe}`;
        const {error:upErr}=await supabase.storage.from(BUCKET).upload(path,file,{upsert:false,contentType:file.type||"application/octet-stream"});
        if(upErr)throw upErr;
        const {error:dbErr}=await supabase.from("user_files").insert({user_id:user.id,name:file.name,storage_path:path,mime_type:file.type||"application/octet-stream",size_bytes:file.size});
        if(dbErr){await supabase.storage.from(BUCKET).remove([path]);throw dbErr;}
      }
      setMessage(`${files.length} file(s) uploaded securely.`);await load();
    }catch(err){setMessage(err.message||"Upload failed.");}
    finally{setUploading(false);}
  }
  async function download(file){
    const {data,error}=await supabase.storage.from(BUCKET).createSignedUrl(file.storage_path,60);
    if(error){setMessage(error.message);return;}
    const a=document.createElement("a");a.href=data.signedUrl;a.download=file.name;a.target="_blank";a.rel="noreferrer";a.click();
  }
  async function remove(file){
    if(!window.confirm(`Delete “${file.name}” permanently?`))return;
    const {error:storageErr}=await supabase.storage.from(BUCKET).remove([file.storage_path]);
    if(storageErr){setMessage(storageErr.message);return;}
    const {error}=await supabase.from("user_files").delete().eq("id",file.id);
    if(error){setMessage(error.message);return;}
    setItems(old=>old.filter(x=>x.id!==file.id));setMessage("File deleted.");
  }
  async function signOut(){await supabase.auth.signOut();window.location.href="/login";}
  const images=items.filter(isImage).length;
  return <div className="app-shell">
    <aside className="sidebar"><Link className="brand" href="/">◈ ONE SPACE</Link><div className="space-switch"><span className="active">Personal</span><span title="Planned for a later release">Work · Soon</span></div>
      <div className="nav-label">YOUR SPACE</div><button className={`nav-item ${tab==="files"?"selected":""}`} onClick={()=>setTab("files")}>▤ <span>My Files</span><b>{items.length}</b></button>
      <button className={`nav-item ${tab==="gallery"?"selected":""}`} onClick={()=>{setTab("gallery");setFilter("images");}}>▧ <span>Gallery</span><b>{images}</b></button>
      <div className="nav-label">COMING NEXT</div><div className="nav-disabled">✧ Inbox</div><div className="nav-disabled">◷ Planner & reminders</div><div className="nav-disabled">▣ Private vaults</div><div className="nav-disabled">⟳ Backup</div><div className="nav-disabled">✦ ONE AI</div>
      <div className="sidebar-bottom"><div className="avatar">{(user?.user_metadata?.full_name||user?.email||"U").slice(0,1).toUpperCase()}</div><div className="user-meta"><b>{user?.user_metadata?.full_name||"Your account"}</b><small>{user?.email}</small></div><button className="icon-button" onClick={signOut} title="Sign out">↗</button></div>
    </aside>
    <main className="main-panel"><header className="topbar"><div><span className="crumb">PERSONAL SPACE</span><span className="dot"> / </span><span>{tab==="gallery"?"Gallery":"My Files"}</span></div><div className="top-right"><span className="secure">● Private account</span><button className="outline small-btn" onClick={signOut}>Sign out</button></div></header>
      <section className="content"><div className="welcome-row"><div><div className="eyebrow">YOUR DIGITAL HOME</div><h1>{tab==="gallery"?"Your memories, together.":"Everything in its place."}</h1><p className="muted">A calmer place for the things that matter to you.</p></div><label className={`primary upload-btn ${uploading?"disabled":""}`}>{uploading?"Uploading…":"＋ Upload files"}<input type="file" multiple onChange={upload} disabled={uploading} /></label></div>
      {message&&<div className="notice">{message}<button onClick={()=>setMessage("")}>×</button></div>}
      <div className="stat-grid"><div className="stat-card"><span>YOUR FILES</span><strong>{items.length}</strong><small>Stored in your private space</small></div><div className="stat-card"><span>IMAGES</span><strong>{images}</strong><small>Photos and visual memories</small></div><div className="stat-card"><span>STORAGE USED</span><strong>{prettySize(items.reduce((a,b)=>a+(b.size_bytes||0),0))}</strong><small>Across your uploaded files</small></div></div>
      <div className="section-head"><div><h2>{tab==="gallery"?"Gallery":"Your library"}</h2><p className="muted">{tab==="gallery"?"Image files from your personal collection.":"Only you can access files in this account."}</p></div><div className="controls"><input className="search" placeholder="Search files…" value={query} onChange={e=>setQuery(e.target.value)}/><select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All files</option><option value="images">Images</option><option value="documents">Documents</option></select></div></div>
      {loading?<div className="empty">Loading your private space…</div>:visible.length===0?<div className="empty"><div className="empty-icon">＋</div><h3>Your space starts here.</h3><p>Upload a document, photo or other file to see it in your library.</p><label className="outline upload-empty">Choose files<input type="file" multiple onChange={upload}/></label></div>:
      <div className="file-grid">{visible.map(f=><article className="file-card" key={f.id}><div className="file-preview">{isImage(f)?<div className="image-placeholder">▧</div>:<div className="doc-icon">{(f.name.split(".").pop()||"FILE").slice(0,4).toUpperCase()}</div>}</div><div className="file-info"><b title={f.name}>{f.name}</b><span>{prettySize(f.size_bytes)} · {new Date(f.created_at).toLocaleDateString()}</span></div><div className="file-actions"><button className="outline" onClick={()=>download(f)}>Download</button><button className="danger-ghost" onClick={()=>remove(f)}>Delete</button></div></article>)}</div>}
      <footer className="page-footer">ONE SPACE beta · Personal uploads are stored privately. <span>Work Space and advanced features are in development.</span></footer>
      </section>
    </main>
  </div>;
}