"use client";
import {useEffect,useState} from "react";
import {getSupabase} from "@/lib/supabase";

const roleName=(role)=>role==="owner"||role==="admin"?"CEO":role==="manager"?"Manager":"Employee";
const fmt=(value)=>value?new Date(value).toLocaleString():"—";

export default function WorkSpace(){
 const sb=getSupabase();
 const [user,setUser]=useState(null),[space,setSpace]=useState(null),[role,setRole]=useState("member");
 const [members,setMembers]=useState([]),[projects,setProjects]=useState([]),[tasks,setTasks]=useState([]),[announcements,setAnnouncements]=useState([]),[attendance,setAttendance]=useState([]),[updates,setUpdates]=useState([]),[leaves,setLeaves]=useState([]),[meetings,setMeetings]=useState([]),[messages,setMessages]=useState([]),[documents,setDocuments]=useState([]);
 const [loading,setLoading]=useState(true),[notice,setNotice]=useState("");
 const [projectName,setProjectName]=useState(""),[taskTitle,setTaskTitle]=useState(""),[taskProject,setTaskProject]=useState(""),[taskDue,setTaskDue]=useState(""),[taskAssignee,setTaskAssignee]=useState(""),[taskPriority,setTaskPriority]=useState("normal");
 const [dailyText,setDailyText]=useState(""),[blockers,setBlockers]=useState(""),[leaveStart,setLeaveStart]=useState(""),[leaveEnd,setLeaveEnd]=useState(""),[leaveReason,setLeaveReason]=useState("");
 const [meetingTitle,setMeetingTitle]=useState(""),[meetingAgenda,setMeetingAgenda]=useState(""),[meetingStart,setMeetingStart]=useState(""),[meetingUrl,setMeetingUrl]=useState("");
 const [chatText,setChatText]=useState(""),[newMemberId,setNewMemberId]=useState(""),[newMemberRole,setNewMemberRole]=useState("member"),[docFile,setDocFile]=useState(null);

 const canManage=["owner","admin","manager"].includes(role);
 const isCEO=["owner","admin"].includes(role);

 async function load(){
  setLoading(true);
  const {data:{user:u}}=await sb.auth.getUser();
  setUser(u);
  if(!u){setLoading(false);return;}
  const {data:w,error:wError}=await sb.from("workspaces").select("*").order("created_at",{ascending:true}).limit(1).maybeSingle();
  if(wError)setNotice(wError.message);
  setSpace(w||null);
  if(!w){setLoading(false);return;}
  const {data:memberRows,error:mError}=await sb.from("workspace_members").select("*").eq("workspace_id",w.id);
  if(mError)setNotice(mError.message);
  const ownRole=memberRows?.find(m=>m.user_id===u.id)?.role||(w.owner_id===u.id?"owner":"member");
  setRole(ownRole);setMembers(memberRows||[]);
  const canSeeAll=["owner","admin","manager"].includes(ownRole);
  let taskQuery=sb.from("workspace_tasks").select("*").eq("workspace_id",w.id).order("created_at",{ascending:false});
  if(!canSeeAll)taskQuery=taskQuery.eq("assigned_to",u.id);
  const leaveQuery=sb.from("workspace_leave_requests").select("*").eq("workspace_id",w.id).order("created_at",{ascending:false});
  const [p,t,a,at,du,lv,mt,ms,docs]=await Promise.all([
   sb.from("workspace_projects").select("*").eq("workspace_id",w.id).order("created_at",{ascending:false}),
   taskQuery,
   sb.from("workspace_announcements").select("*").eq("workspace_id",w.id).order("created_at",{ascending:false}),
   sb.from("workspace_attendance").select("*").eq("workspace_id",w.id).order("created_at",{ascending:false}).limit(20),
   sb.from("workspace_daily_updates").select("*").eq("workspace_id",w.id).order("update_date",{ascending:false}).limit(30),
   canSeeAll?leaveQuery:leaveQuery.eq("user_id",u.id),
   sb.from("workspace_meetings").select("*").eq("workspace_id",w.id).order("starts_at",{ascending:true}).limit(20),
   sb.from("workspace_messages").select("*").eq("workspace_id",w.id).order("created_at",{ascending:false}).limit(40),
   sb.from("workspace_documents").select("*").eq("workspace_id",w.id).order("created_at",{ascending:false})
  ]);
  setProjects(p.data||[]);setTasks(t.data||[]);setAnnouncements(a.data||[]);setAttendance(at.data||[]);
  setUpdates(du.data||[]);setLeaves(lv.data||[]);setMeetings(mt.data||[]);setMessages((ms.data||[]).reverse());setDocuments(docs.data||[]);
  setLoading(false);
 }
 useEffect(()=>{load();},[]);

 async function createWorkspace(){
  const name=window.prompt("Name your workspace");
  if(!name?.trim()||!user)return;
  const {data,error}=await sb.from("workspaces").insert({name:name.trim(),owner_id:user.id}).select().single();
  if(error){setNotice(error.message);return;}
  const {error:memberError}=await sb.from("workspace_members").insert({workspace_id:data.id,user_id:user.id,role:"owner"});
  if(memberError){setNotice("Workspace created, but owner membership needs attention: "+memberError.message);return;}
  setNotice("Workspace created. You are the CEO.");load();
 }
 async function createProject(e){
  e.preventDefault();if(!canManage||!projectName.trim())return;
  const {error}=await sb.from("workspace_projects").insert({workspace_id:space.id,name:projectName.trim(),created_by:user.id});
  if(error)setNotice(error.message);else{setProjectName("");setNotice("Project created.");load();}
 }
 async function createTask(e){
  e.preventDefault();if(!canManage||!taskTitle.trim())return;
  const {error}=await sb.from("workspace_tasks").insert({workspace_id:space.id,title:taskTitle.trim(),project_id:taskProject||null,due_at:taskDue?new Date(taskDue).toISOString():null,priority:taskPriority,created_by:user.id,assigned_to:taskAssignee||user.id});
  if(error)setNotice(error.message);else{setTaskTitle("");setTaskDue("");setTaskAssignee("");setNotice("Task assigned.");load();}
 }
 async function updateTask(t){
  const status=t.status==="todo"?"in_progress":t.status==="in_progress"?"done":"todo";
  const {error}=await sb.from("workspace_tasks").update({status,updated_at:new Date().toISOString()}).eq("id",t.id);
  if(error)setNotice(error.message);else load();
 }
 async function clock(type){
  const {error}=await sb.from("workspace_attendance").insert({workspace_id:space.id,user_id:user.id,event_type:type});
  if(error)setNotice(error.message);else{setNotice(type==="clock_in"?"Clocked in.":"Clocked out.");load();}
 }
 async function announce(){
  const title=window.prompt("Announcement title");if(!title?.trim())return;
  const body=window.prompt("Announcement details");if(!body?.trim())return;
  const {error}=await sb.from("workspace_announcements").insert({workspace_id:space.id,title:title.trim(),body:body.trim(),created_by:user.id});
  if(error)setNotice(error.message);else{setNotice("Announcement posted.");load();}
 }
 async function submitDaily(e){
  e.preventDefault();if(!dailyText.trim())return;
  const today=new Date().toLocaleDateString("en-CA");
  const {error}=await sb.from("workspace_daily_updates").upsert({workspace_id:space.id,user_id:user.id,update_date:today,summary:dailyText.trim(),blockers:blockers.trim()||null,updated_at:new Date().toISOString()},{onConflict:"workspace_id,user_id,update_date"});
  if(error)setNotice(error.message);else{setDailyText("");setBlockers("");setNotice("Daily update submitted.");load();}
 }
 async function requestLeave(e){
  e.preventDefault();if(!leaveStart||!leaveEnd||!leaveReason.trim())return;
  const {error}=await sb.from("workspace_leave_requests").insert({workspace_id:space.id,user_id:user.id,start_date:leaveStart,end_date:leaveEnd,reason:leaveReason.trim()});
  if(error)setNotice(error.message);else{setLeaveStart("");setLeaveEnd("");setLeaveReason("");setNotice("Leave request submitted.");load();}
 }
 async function reviewLeave(item,status){
  const {error}=await sb.from("workspace_leave_requests").update({status,reviewed_by:user.id,reviewed_at:new Date().toISOString()}).eq("id",item.id);
  if(error)setNotice(error.message);else{setNotice("Leave request "+status+".");load();}
 }
 async function createMeeting(e){
  e.preventDefault();if(!meetingTitle.trim()||!meetingStart)return;
  const {error}=await sb.from("workspace_meetings").insert({workspace_id:space.id,title:meetingTitle.trim(),agenda:meetingAgenda.trim()||null,starts_at:new Date(meetingStart).toISOString(),meeting_url:meetingUrl.trim()||null,created_by:user.id});
  if(error)setNotice(error.message);else{setMeetingTitle("");setMeetingAgenda("");setMeetingStart("");setMeetingUrl("");setNotice("Meeting scheduled.");load();}
 }
 async function sendMessage(e){
  e.preventDefault();if(!chatText.trim())return;
  const {error}=await sb.from("workspace_messages").insert({workspace_id:space.id,user_id:user.id,message:chatText.trim()});
  if(error)setNotice(error.message);else{setChatText("");load();}
 }
 async function addMember(e){
  e.preventDefault();if(!isCEO||!newMemberId.trim())return;
  const {error}=await sb.from("workspace_members").insert({workspace_id:space.id,user_id:newMemberId.trim(),role:newMemberRole});
  if(error)setNotice(error.message);else{setNewMemberId("");setNotice("Team member added.");load();}
 }
 async function changeMemberRole(member,nextRole){
  if(!isCEO||member.role==="owner")return;
  const {error}=await sb.from("workspace_members").update({role:nextRole}).eq("id",member.id);
  if(error)setNotice(error.message);else{setNotice("Team role updated.");load();}
 }
 async function removeMember(member){
  if(!isCEO||member.role==="owner"||!window.confirm("Remove this member from the workspace?"))return;
  const {error}=await sb.from("workspace_members").delete().eq("id",member.id);
  if(error)setNotice(error.message);else{setNotice("Member removed.");load();}
 }
 async function uploadDocument(e){
  e.preventDefault();if(!docFile||!canManage)return;
  const safeName=docFile.name.replace(/[^a-zA-Z0-9._-]/g,"_");
  const path=space.id+"/"+crypto.randomUUID()+"-"+safeName;
  const {error:uploadError}=await sb.storage.from("workspace-documents").upload(path,docFile,{upsert:false});
  if(uploadError){setNotice(uploadError.message);return;}
  const {error}=await sb.from("workspace_documents").insert({workspace_id:space.id,name:docFile.name,storage_path:path,mime_type:docFile.type||null,size_bytes:docFile.size,uploaded_by:user.id});
  if(error){await sb.storage.from("workspace-documents").remove([path]);setNotice(error.message);return;}
  setDocFile(null);setNotice("Document uploaded.");load();
 }
 async function downloadDocument(doc){
  const {data,error}=await sb.storage.from("workspace-documents").createSignedUrl(doc.storage_path,60);
  if(error){setNotice(error.message);return;}window.open(data.signedUrl,"_blank","noopener,noreferrer");
 }
 async function deleteDocument(doc){
  if(!canManage||!window.confirm("Delete this shared document?"))return;
  const {error:storageError}=await sb.storage.from("workspace-documents").remove([doc.storage_path]);
  if(storageError){setNotice(storageError.message);return;}
  const {error}=await sb.from("workspace_documents").delete().eq("id",doc.id);
  if(error)setNotice(error.message);else{setNotice("Document deleted.");load();}
 }

 if(loading)return <div className="page-content"><div className="skeleton hero-skeleton"/></div>;
 return <div className="page-content">
  <div className="content-heading"><div><div className="eyebrow">ONE SPACE FOR TEAMS</div><h2>Work Space</h2><p>Company operations, team delivery and daily work in one place.</p></div>{space&&<span className="tag tag-active">{roleName(role).toUpperCase()}</span>}</div>
  {notice&&<div className="toast-note">{notice}<button onClick={()=>setNotice("")}>×</button></div>}
  {!space?<section className="panel-card create-workspace"><div className="empty-symbol">▦</div><h2>Your company workspace starts here.</h2><p>Create your organisation workspace. Your account becomes its CEO.</p><button className="btn btn-primary" onClick={createWorkspace}>＋ Create Work Space</button></section>:<>
   <section className="work-hero"><div><div className="eyebrow light">YOUR ORGANISATION · {roleName(role).toUpperCase()}</div><h1>{space.name}</h1><p>Plan projects, assign responsibilities and keep the whole team aligned.</p></div><div className="work-hero-actions"><button className="btn btn-light" onClick={()=>clock("clock_in")}>Clock in</button><button className="btn btn-glass" onClick={()=>clock("clock_out")}>Clock out</button></div></section>
   <div className="stats-row">{[["▦","PROJECTS",projects.length,"Company workstreams","purple"],["✓","OPEN TASKS",tasks.filter(t=>t.status!=="done").length,"Assigned or in progress","blue"],["◉","COMPLETED",tasks.filter(t=>t.status==="done").length,"Tasks finished","green"],["♙","TEAM MEMBERS",members.length,"People in this workspace","orange"]].map(([i,l,n,s,c])=><div className="metric-card" key={l}><span className={"metric-icon "+c}>{i}</span><div><small>{l}</small><strong>{n}</strong><em>{s}</em></div></div>)}</div>

   {isCEO&&<section className="panel-card"><div className="panel-head"><div><h3>Company team & roles</h3><p>CEO controls membership and role assignments. Managers lead work; employees work on assigned tasks.</p></div></div>
    <form className="inline-form" onSubmit={addMember}><input aria-label="Existing user account ID" placeholder="Existing user's account UUID" value={newMemberId} onChange={e=>setNewMemberId(e.target.value)} required/><select value={newMemberRole} onChange={e=>setNewMemberRole(e.target.value)}><option value="manager">Manager</option><option value="member">Employee</option></select><button className="btn btn-primary">＋ Add member</button></form>
    <div className="empty-state">For now, adding an existing account requires its Supabase user UUID. Email invitations will be added in the next Work Space update.</div>
    {members.map(m=><div className="entry-row" key={m.id}><div className="entry-text"><b>{m.user_id===user.id?"You":m.user_id.slice(0,8)+"…"+m.user_id.slice(-4)}</b><small>Member ID · joined {fmt(m.joined_at)}</small></div><div className="heading-actions">{m.role==="owner"?<span className="tag tag-active">CEO</span>:<><select aria-label="Member role" value={m.role} onChange={e=>changeMemberRole(m,e.target.value)}><option value="manager">Manager</option><option value="member">Employee</option></select><button className="btn btn-secondary" onClick={()=>removeMember(m)}>Remove</button></>}</div></div>)}
   </section>}

   <div className="content-heading"><div><div className="eyebrow">PROJECT MANAGEMENT</div><h2>Projects & tasks</h2><p>{canManage?"Create projects and assign work to your team.":"Your assigned tasks and current progress."}</p></div>{canManage&&<button className="btn btn-secondary" onClick={()=>document.getElementById("work-project-form")?.scrollIntoView({behavior:"smooth"})}>＋ New project</button>}</div>
   {canManage&&<form id="work-project-form" className="inline-form" onSubmit={createProject}><input placeholder="New project name" value={projectName} onChange={e=>setProjectName(e.target.value)} required/><button className="btn btn-primary">Create project</button></form>}
   {canManage&&<form className="inline-form" onSubmit={createTask}><input placeholder="Task title" value={taskTitle} onChange={e=>setTaskTitle(e.target.value)} required/><select value={taskProject} onChange={e=>setTaskProject(e.target.value)}><option value="">No project</option>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><select value={taskAssignee} onChange={e=>setTaskAssignee(e.target.value)}><option value="">Assign to me</option>{members.filter(m=>m.role!=="owner").map(m=><option key={m.user_id} value={m.user_id}>{m.user_id.slice(0,8)} · {roleName(m.role)}</option>)}</select><select value={taskPriority} onChange={e=>setTaskPriority(e.target.value)}><option value="normal">Normal priority</option><option value="high">High priority</option><option value="low">Low priority</option></select><input type="datetime-local" value={taskDue} onChange={e=>setTaskDue(e.target.value)}/><button className="btn btn-primary">Assign task</button></form>}
   <div className="work-columns"><section className="panel-card"><div className="panel-head"><div><h3>Projects</h3><p>Active company workstreams.</p></div></div>{projects.length===0?<div className="empty-state">No projects yet.</div>:projects.map(p=><div className="project-row" key={p.id}><span className="project-dot"/><div><b>{p.name}</b><small>{(p.status||"active").replace("_"," ")}</small></div><span className="tag tag-active">{tasks.filter(t=>t.project_id===p.id).length} tasks</span></div>)}</section>
    <section className="panel-card"><div className="panel-head"><div><h3>{canManage?"Team tasks":"My assigned tasks"}</h3><p>Update progress using the status control.</p></div></div>{tasks.length===0?<div className="empty-state">No tasks to display.</div>:tasks.map(t=><div className="entry-row" key={t.id}><div className="entry-text"><b>{t.title}</b><small>{projects.find(p=>p.id===t.project_id)?.name||"General"} · {t.priority||"normal"} priority · Due {t.due_at?new Date(t.due_at).toLocaleDateString():"not set"}</small></div><button className="tag tag-active" onClick={()=>updateTask(t)}>{(t.status||"todo").replace("_"," ")}</button></div>)}</section></div>

   <div className="work-columns"><section className="panel-card"><div className="panel-head"><div><h3>Daily work updates</h3><p>Employees submit progress and blockers; managers review the team.</p></div></div><form className="inline-form" onSubmit={submitDaily}><textarea placeholder="What did you complete today?" value={dailyText} onChange={e=>setDailyText(e.target.value)} required/><textarea placeholder="Any blockers or support needed? (optional)" value={blockers} onChange={e=>setBlockers(e.target.value)}/><button className="btn btn-primary">Submit daily update</button></form>{updates.length===0?<div className="empty-state">No daily updates submitted yet.</div>:updates.map(u=><article className="announcement" key={u.id}><b>{u.user_id===user.id?"Your update":u.user_id.slice(0,8)+"…"} · {new Date(u.update_date+"T00:00:00").toLocaleDateString()}</b><p>{u.summary}</p>{u.blockers&&<small>Blockers: {u.blockers}</small>}</article>)}</section>
    <section className="panel-card"><div className="panel-head"><div><h3>Leave & time off</h3><p>Submit requests and track approval.</p></div></div><form className="inline-form" onSubmit={requestLeave}><input type="date" value={leaveStart} onChange={e=>setLeaveStart(e.target.value)} required/><input type="date" value={leaveEnd} min={leaveStart||undefined} onChange={e=>setLeaveEnd(e.target.value)} required/><input placeholder="Reason for leave" value={leaveReason} onChange={e=>setLeaveReason(e.target.value)} required/><button className="btn btn-primary">Request leave</button></form>{leaves.length===0?<div className="empty-state">No leave requests.</div>:leaves.map(l=><div className="entry-row" key={l.id}><div className="entry-text"><b>{l.start_date} to {l.end_date}</b><small>{l.reason}</small></div><div className="heading-actions"><span className="tag tag-active">{l.status}</span>{canManage&&l.status==="pending"&&<><button className="btn btn-secondary" onClick={()=>reviewLeave(l,"approved")}>Approve</button><button className="btn btn-secondary" onClick={()=>reviewLeave(l,"rejected")}>Reject</button></>}</div></div>)}</section></div>

   <div className="work-columns"><section className="panel-card"><div className="panel-head"><div><h3>Meetings</h3><p>Shared team schedule.</p></div></div>{canManage&&<form className="inline-form" onSubmit={createMeeting}><input placeholder="Meeting title" value={meetingTitle} onChange={e=>setMeetingTitle(e.target.value)} required/><input type="datetime-local" value={meetingStart} onChange={e=>setMeetingStart(e.target.value)} required/><input placeholder="Agenda (optional)" value={meetingAgenda} onChange={e=>setMeetingAgenda(e.target.value)}/><input placeholder="Meeting link (optional)" value={meetingUrl} onChange={e=>setMeetingUrl(e.target.value)}/><button className="btn btn-primary">Schedule</button></form>}{meetings.length===0?<div className="empty-state">No meetings scheduled.</div>:meetings.map(m=><article className="announcement" key={m.id}><b>{m.title}</b><p>{fmt(m.starts_at)}{m.agenda?" · "+m.agenda:""}</p>{m.meeting_url&&<a href={m.meeting_url} target="_blank" rel="noreferrer">Open meeting link ↗</a>}</article>)}</section>
    <section className="panel-card"><div className="panel-head"><div><h3>Shared company documents</h3><p>Private team files visible only to workspace members.</p></div></div>{canManage&&<form className="inline-form" onSubmit={uploadDocument}><input type="file" onChange={e=>setDocFile(e.target.files?.[0]||null)} required/><button className="btn btn-primary" disabled={!docFile}>Upload document</button></form>}{documents.length===0?<div className="empty-state">No shared documents yet.</div>:documents.map(d=><div className="entry-row" key={d.id}><div className="entry-text"><b>{d.name}</b><small>{(d.size_bytes/1024/1024).toFixed(2)} MB · {fmt(d.created_at)}</small></div><div className="heading-actions"><button className="btn btn-secondary" onClick={()=>downloadDocument(d)}>Open</button>{canManage&&<button className="btn btn-secondary" onClick={()=>deleteDocument(d)}>Delete</button>}</div></div>)}</section></div>

   <div className="work-columns"><section className="panel-card"><div className="panel-head"><div><h3>Team announcements</h3><p>Important company updates.</p></div>{canManage&&<button className="text-action" onClick={announce}>＋ Post</button>}</div>{announcements.length===0?<div className="empty-state">No announcements posted.</div>:announcements.map(a=><article className="announcement" key={a.id}><b>{a.title}</b><p>{a.body}</p><small>{fmt(a.created_at)}</small></article>)}</section>
    <section className="panel-card"><div className="panel-head"><div><h3>Team chat</h3><p>Basic workspace-wide text channel.</p></div><button className="text-action" onClick={load}>Refresh</button></div><div className="work-chat-list">{messages.map(m=><article className="announcement" key={m.id}><b>{m.user_id===user.id?"You":m.user_id.slice(0,8)+"…"}</b><p>{m.message}</p><small>{fmt(m.created_at)}</small></article>)}</div><form className="inline-form" onSubmit={sendMessage}><input placeholder="Write a team message…" value={chatText} onChange={e=>setChatText(e.target.value)} required/><button className="btn btn-primary">Send</button></form></section></div>

   <section className="panel-card"><div className="panel-head"><div><h3>Attendance</h3><p>Recent check-in and check-out activity.</p></div></div>{attendance.length===0?<div className="empty-state">No attendance records yet.</div>:attendance.map(a=><div className="entry-row" key={a.id}><div className="entry-text"><b>{a.user_id===user.id?"You":a.user_id.slice(0,8)+"…"} · {a.event_type.replace("_"," ")}</b><small>{fmt(a.created_at)}</small></div><span className="tag tag-active">{a.event_type==="clock_in"?"Start":a.event_type==="clock_out"?"End":"Leave"}</span></div>)}</section>
  </>}
 </div>;
}
