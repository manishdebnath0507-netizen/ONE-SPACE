"use client";
import {useCallback,useEffect,useMemo,useState} from "react";
import {getSupabase} from "@/lib/supabase";

const TYPES=[["doc","ONE Docs","▤"],["sheet","ONE Sheets","▦"],["slides","ONE Slides","▣"]];
const blankContent=(type)=>type==="doc"?{body:""}:type==="sheet"?{rows:12,cols:8,cells:Array.from({length:12},()=>Array(8).fill(""))}:{slides:[{title:"Presentation title",body:"Add your key points here."}],activeIndex:0};
const fileLabel=(type)=>TYPES.find(x=>x[0]===type)?.[1]||"Office file";
const csvEscape=(v)=>'"'+String(v??"").replace(/"/g,'""')+'"';

export default function OfficePage(){
 const [requestedScope,setRequestedScope]=useState("personal"),[requestedWorkspace,setRequestedWorkspace]=useState(null),[requestedType,setRequestedType]=useState("doc"),[routeReady,setRouteReady]=useState(false);
 useEffect(()=>{const params=new URLSearchParams(window.location.search);setRequestedScope(params.get("scope")==="work"?"work":"personal");setRequestedWorkspace(params.get("workspace_id"));setRequestedType(TYPES.some(x=>x[0]===params.get("type"))?params.get("type"):"doc");setRouteReady(true);},[]);
 const sb=getSupabase();
 const [user,setUser]=useState(null),[scope,setScope]=useState(requestedScope),[workspace,setWorkspace]=useState(null),[workspaces,setWorkspaces]=useState([]);
 const [files,setFiles]=useState([]),[active,setActive]=useState(null),[type,setType]=useState(requestedType),[title,setTitle]=useState("Untitled document"),[content,setContent]=useState(blankContent(requestedType));
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[query,setQuery]=useState(""),[canManageWorkspace,setCanManageWorkspace]=useState(false);
 const [canEdit,setCanEdit]=useState(true);
 const load=useCallback(async()=>{
  setLoading(true);const {data:{user:u},error:authError}=await sb.auth.getUser();
  if(authError||!u){setNotice("Please sign in to use ONE Office.");setLoading(false);return;}setUser(u);
  let selectedWorkspace=null,workspaceList=[];
  if(requestedScope==="work"){
   const {data:w,error:we}=await sb.from("workspaces").select("id,name").order("created_at",{ascending:true});
   if(we){setNotice(we.message);setLoading(false);return;}
   workspaceList=w||[];setWorkspaces(workspaceList);
   selectedWorkspace=workspaceList.find(x=>x.id===requestedWorkspace)||workspaceList[0]||null;
   if(!selectedWorkspace){setNotice("No company workspace is available for this account.");setLoading(false);return;}
   const {data:m,error:me}=await sb.from("workspace_members").select("role").eq("workspace_id",selectedWorkspace.id).eq("user_id",u.id).maybeSingle();
   if(me||!m){setNotice(me?.message||"You do not have access to this company workspace.");setLoading(false);return;}
   setCanManageWorkspace(["owner","admin","manager"].includes(m.role));setCanEdit(true);
  }else{setCanEdit(true);setCanManageWorkspace(false);setWorkspaces([]);}
  setScope(requestedScope);setWorkspace(selectedWorkspace);
  let q=sb.from("office_files").select("*").order("updated_at",{ascending:false});
  q=requestedScope==="work"?q.eq("workspace_id",selectedWorkspace.id):q.eq("owner_id",u.id).is("workspace_id",null);
  const {data,error}=await q;
  if(error){setNotice(error.message);setFiles([]);}else{setFiles(data||[]);setActive(null);setType(requestedType);setTitle("Untitled "+(requestedType==="doc"?"document":requestedType==="sheet"?"spreadsheet":"presentation"));setContent(blankContent(requestedType));}
  setLoading(false);
 },[sb,requestedScope,requestedWorkspace,requestedType]);
 useEffect(()=>{if(routeReady)load();},[load,routeReady]);
 const filtered=useMemo(()=>files.filter(f=>(f.title||"").toLowerCase().includes(query.toLowerCase())),[files,query]);
 function newFile(nextType){
  setActive(null);setCanEdit(true);setType(nextType);setTitle("Untitled "+(nextType==="doc"?"document":nextType==="sheet"?"spreadsheet":"presentation"));setContent(blankContent(nextType));setNotice("");loadListOnly();
 }
 function openFile(file){setActive(file.id);setType(file.app_type);setTitle(file.title);setContent({...blankContent(file.app_type),...(file.content||{})});setCanEdit(requestedScope==="personal"||file.created_by===user?.id||canManageWorkspace);}
 function updateCell(r,c,value){setContent(old=>({...old,cells:old.cells.map((row,ri)=>ri===r?row.map((v,ci)=>ci===c?value:v):row)}));}
 async function saveFile(){
  if(!user||!title.trim())return;setBusy(true);
  const row={app_type:type,title:title.trim().slice(0,180),content,updated_at:new Date().toISOString(),...(scope==="work"?{workspace_id:workspace.id,owner_id:null,created_by:active?undefined:user.id}:{owner_id:user.id,workspace_id:null,created_by:null})};
  let result;
  if(active){const update={...row};delete update.created_by;result=await sb.from("office_files").update(update).eq("id",active).select().single();}
  else result=await sb.from("office_files").insert(row).select().single();
  setBusy(false);
  if(result.error){setNotice(result.error.message);return;}
  setActive(result.data.id);setNotice("Saved to "+(scope==="work"?"company":"your personal")+" ONE Drive.");await loadListOnly();
 }
 async function deleteActive(){
  if(!active||!window.confirm("Delete this office file permanently?"))return;
  const {error}=await sb.from("office_files").delete().eq("id",active);
  if(error){setNotice(error.message);return;}
  setNotice("File deleted.");newFile(type);await loadListOnly();
 }
 async function loadListOnly(){
  let q=sb.from("office_files").select("*").order("updated_at",{ascending:false});
  q=scope==="work"?q.eq("workspace_id",workspace.id):q.eq("owner_id",user.id).is("workspace_id",null);
  const {data,error}=await q;if(error)setNotice(error.message);else setFiles(data||[]);
 }
 function downloadFile(){
  let text="",mime="text/plain",extension="txt";
  if(type==="doc")text=content.body||"";
  if(type==="sheet"){text=(content.cells||[]).map(row=>row.map(csvEscape).join(",")).join("\r\n");mime="text/csv";extension="csv";}
  if(type==="slides"){text=(content.slides||[]).map((s,i)=>"SLIDE "+(i+1)+"\n"+s.title+"\n"+s.body).join("\n\n");}
  const blob=new Blob([text],{type:mime+";charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=(title||"one-space-file").replace(/[^a-z0-9-_ ]/gi,"").trim().replace(/\s+/g,"-")+"."+extension;a.click();URL.revokeObjectURL(url);
 }
 function printFile(){window.print();}
 function updateSlide(index,key,value){setContent(old=>({...old,slides:old.slides.map((slide,i)=>i===index?{...slide,[key]:value}:slide)}));}
 const activeSlide=Math.min(content.activeIndex||0,(content.slides||[]).length-1);
 if(loading)return <div className="page-content"><div className="skeleton hero-skeleton"/><div className="skeleton-grid"><div className="skeleton"/><div className="skeleton"/></div></div>;
 return <div className="page-content office-page">
  <section className="office-hero"><div><div className="eyebrow light">ONE SPACE PRODUCTIVITY SUITE</div><h1>ONE Office</h1><p>{scope==="work"?"Create and share company documents, spreadsheets and presentations.":"Write, calculate and present—all inside your private space."}</p><span className="office-scope">{scope==="work"?"▦ "+(workspace?.name||"Company workspace"):"◇ Personal and private"}</span></div><div className="office-hero-mark">O<span>+</span></div></section>
  {notice&&<div className="toast-note" role="status">{notice}<button onClick={()=>setNotice("")}>×</button></div>}
  {scope==="work"&&workspaces.length>1&&<div className="office-workspace-select"><label>Company workspace<select value={workspace?.id||""} onChange={e=>{const u=new URL(window.location.href);u.searchParams.set("workspace_id",e.target.value);window.location.href=u.toString();}}>{workspaces.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label></div>}
  <div className="office-layout">
   <aside className="office-library panel-card">
    <div className="panel-head"><div><h3>{scope==="work"?"Company Drive":"My Office files"}</h3><p>{files.length} saved {files.length===1?"file":"files"}</p></div><button className="text-action" onClick={loadListOnly}>↻ Refresh</button></div>
    <input className="office-search" placeholder="Find a file…" value={query} onChange={e=>setQuery(e.target.value)}/>
    <div className="office-new-grid">{TYPES.map(([id,label,icon])=><button key={id} onClick={()=>newFile(id)}><b>{icon}</b><span>New {label.replace("ONE ","")}</span></button>)}</div>
    <div className="office-file-list">{filtered.length===0?<div className="office-empty">No saved {type==="doc"?"documents":type==="sheet"?"spreadsheets":"presentations"} yet. Create one to get started.</div>:filtered.map(file=><button className={"office-file-row "+(active===file.id?"selected":"")} key={file.id} onClick={()=>openFile(file)}><span className={"office-file-icon "+file.app_type}>{TYPES.find(x=>x[0]===file.app_type)?.[2]}</span><span><b>{file.title}</b><small>{fileLabel(file.app_type)} · {new Date(file.updated_at).toLocaleDateString()}</small></span></button>)}</div>
   </aside>
   <section className="office-editor panel-card">
    <div className="office-editor-top"><div><div className="eyebrow">{fileLabel(type).toUpperCase()}</div><input className="office-title-input" value={title} onChange={e=>setTitle(e.target.value)} placeholder="File name" disabled={!canEdit}/><small>{active?"Saved file":"New file"} · {scope==="work"?"Company space":"Personal space"}</small></div><div className="office-toolbar"><button className="btn btn-secondary" onClick={downloadFile}>↓ Export</button><button className="btn btn-secondary" onClick={printFile}>Print</button>{active&&canEdit&&<button className="btn btn-secondary" onClick={deleteActive}>Delete</button>}<button className="btn btn-primary" onClick={saveFile} disabled={busy||!canEdit}>{busy?"Saving…":"Save"}</button></div></div>
    <div className="office-type-tabs">{TYPES.map(([id,label])=><button key={id} className={type===id?"selected":""} onClick={()=>newFile(id)}>{label}</button>)}</div>
    {!canEdit&&<div className="office-readonly">You can view this file, but only its creator or a company manager can edit it.</div>}
    {type==="doc"&&<div className="office-doc-editor"><div className="office-format-bar"><span>Normal text</span><span>B</span><span><i>I</i></span><span>U</span><span>• List</span><span>↔ Align</span><small>Simple text editor</small></div><textarea value={content.body||""} onChange={e=>setContent(old=>({...old,body:e.target.value}))} placeholder="Start writing your document…" disabled={!canEdit}/><div className="office-editor-foot">Your writing is saved when you press Save.</div></div>}
    {type==="sheet"&&<div className="office-sheet-wrap"><div className="office-sheet-hint">Spreadsheet · Click any cell to edit · Export as CSV</div><div className="office-sheet-scroll"><table className="office-sheet"><thead><tr><th>#</th>{Array.from({length:content.cols||8},(_,c)=><th key={c}>{String.fromCharCode(65+c)}</th>)}</tr></thead><tbody>{(content.cells||[]).map((row,r)=><tr key={r}><th>{r+1}</th>{row.map((cell,c)=><td key={c}><input aria-label={"Cell "+(r+1)+","+String.fromCharCode(65+c)} value={cell} onChange={e=>updateCell(r,c,e.target.value)} disabled={!canEdit}/></td>)}</tr>)}</tbody></table></div><div className="office-sheet-actions"><button className="btn btn-secondary" onClick={()=>setContent(old=>({...old,rows:old.rows+1,cells:[...old.cells,Array(old.cols).fill("")]}))} disabled={!canEdit}>＋ Add row</button><button className="btn btn-secondary" onClick={()=>setContent(old=>({...old,cols:old.cols+1,cells:old.cells.map(row=>[...row,""])}))} disabled={!canEdit}>＋ Add column</button></div></div>}
    {type==="slides"&&<div className="office-slides-editor"><div className="office-slide-rail">{(content.slides||[]).map((slide,i)=><button key={i} className={activeSlide===i?"selected":""} onClick={()=>setContent(old=>({...old,activeIndex:i}))}><small>SLIDE {i+1}</small><b>{slide.title||"Untitled slide"}</b></button>)}<button className="office-add-slide" onClick={()=>setContent(old=>({...old,slides:[...old.slides,{title:"New slide",body:"Add your points here."}],activeIndex:old.slides.length}))} disabled={!canEdit}>＋ Add slide</button></div><div className="office-slide-canvas"><div className="office-slide-paper"><input value={content.slides?.[activeSlide]?.title||""} onChange={e=>updateSlide(activeSlide,"title",e.target.value)} placeholder="Slide title" disabled={!canEdit}/><textarea value={content.slides?.[activeSlide]?.body||""} onChange={e=>updateSlide(activeSlide,"body",e.target.value)} placeholder="Add your content…" disabled={!canEdit}/><small>ONE SLIDES · {activeSlide+1} / {content.slides?.length||1}</small></div></div></div>}
   </section>
  </div>
  <div className="office-footer-note">ONE Office is an early built-in editor. Documents are saved to your ONE SPACE account or selected company workspace. External Google/Microsoft file sync and live multi-user editing are separate integration stages.</div>
 </div>;
}
