"use client";
import {useEffect,useState} from "react";
import {getSupabase} from "@/lib/supabase";

const roleName=(role)=>role==="owner"||role==="admin"?"CEO":role==="manager"?"Manager":"Employee";
const fmt=(value)=>value?new Date(value).toLocaleString():"—";
const shortId=(value)=>value?value.slice(0,8)+"…":"—";

export default function WorkSpace(){
 const sb=getSupabase();
 const [user,setUser]=useState(null),[space,setSpace]=useState(null),[spaces,setSpaces]=useState([]),[role,setRole]=useState("member"),[section,setSection]=useState("ceo");
 const [members,setMembers]=useState([]),[projects,setProjects]=useState([]),[tasks,setTasks]=useState([]),[announcements,setAnnouncements]=useState([]),[attendance,setAttendance]=useState([]),[updates,setUpdates]=useState([]),[leaves,setLeaves]=useState([]),[meetings,setMeetings]=useState([]),[messages,setMessages]=useState([]),[documents,setDocuments]=useState([]);
 const [loading,setLoading]=useState(true),[notice,setNotice]=useState("");
 const [projectName,setProjectName]=useState(""),[projectDescription,setProjectDescription]=useState(""),[projectDue,setProjectDue]=useState(""),[reviewEmployee,setReviewEmployee]=useState(""),[reviewRating,setReviewRating]=useState("5"),[reviewPeriod,setReviewPeriod]=useState("Monthly"),[reviewStrengths,setReviewStrengths]=useState(""),[reviewImprovements,setReviewImprovements]=useState(""),[reviewGoals,setReviewGoals]=useState(""),[reviews,setReviews]=useState([]),[taskTitle,setTaskTitle]=useState(""),[taskProject,setTaskProject]=useState(""),[taskDue,setTaskDue]=useState(""),[taskAssignee,setTaskAssignee]=useState(""),[taskPriority,setTaskPriority]=useState("normal");
 const [dailyText,setDailyText]=useState(""),[blockers,setBlockers]=useState(""),[leaveStart,setLeaveStart]=useState(""),[leaveEnd,setLeaveEnd]=useState(""),[leaveReason,setLeaveReason]=useState("");
 const [meetingTitle,setMeetingTitle]=useState(""),[meetingAgenda,setMeetingAgenda]=useState(""),[meetingStart,setMeetingStart]=useState(""),[meetingUrl,setMeetingUrl]=useState("");
 const [chatText,setChatText]=useState(""),[newMemberId,setNewMemberId]=useState(""),[newMemberRole,setNewMemberRole]=useState("member"),[inviteEmail,setInviteEmail]=useState(""),[inviteName,setInviteName]=useState(""),[inviteRole,setInviteRole]=useState("member"),[inviting,setInviting]=useState(false),[docFile,setDocFile]=useState(null),[workSearch,setWorkSearch]=useState("");

 const isCEO=role==="owner"||role==="admin";
 const isManager=role==="manager";
 const canManage=isCEO||isManager;
 const canViewEmployeeMonitor=isCEO||isManager;
 const employeeMembers=members.filter(m=>m.role==="member");
 const managerMembers=members.filter(m=>m.role==="manager");
 const myEmployees=employeeMembers.filter(m=>m.manager_id===user?.id);
 const visibleEmployees=isCEO?employeeMembers:myEmployees;
 const openTasks=tasks.filter(t=>t.status!=="done");
 const completedTasks=tasks.filter(t=>t.status==="done");
 const myName=user?.user_metadata?.full_name||user?.email||"Your account";
 const nameOf=(m)=>m.display_name||(m.user_id===user?.id?myName:"Team member "+shortId(m.user_id));

 async function load(preferredId){
  setLoading(true);
  const {data:{user:u},error:userError}=await sb.auth.getUser();
  if(userError)setNotice(userError.message);
  setUser(u||null);
  if(!u){setLoading(false);return;}
  const {data:availableSpaces,error:spaceError}=await sb.from("workspaces").select("*").order("created_at",{ascending:true}).limit(100);
  if(spaceError){setNotice(spaceError.message);setLoading(false);return;}
  const allSpaces=availableSpaces||[];
  setSpaces(allSpaces);
  const selected=allSpaces.find(w=>w.id===preferredId)||allSpaces[0]||null;
  setSpace(selected);
  if(!selected){setRole("member");setMembers([]);setTasks([]);setProjects([]);setLoading(false);return;}
  const {data:memberRows,error:memberError}=await sb.from("workspace_members").select("*").eq("workspace_id",selected.id).order("joined_at",{ascending:true});
  if(memberError)setNotice(memberError.message);
  const ownMembership=(memberRows||[]).find(m=>m.user_id===u.id);
  const ownRole=ownMembership?.role||(selected.owner_id===u.id?"owner":"member");
  setRole(ownRole);
  setMembers(memberRows||[]);
  setSection(current=>{
   if(ownRole==="owner"||ownRole==="admin")return ["ceo","manager","employee"].includes(current)?current:"ceo";
   if(ownRole==="manager")return current==="employee"?"employee":"manager";
   return "employee";
  });
  const [p,t,a,at,du,lv,mt,ms,docs,pr]=await Promise.all([
   sb.from("workspace_projects").select("*").eq("workspace_id",selected.id).order("created_at",{ascending:false}),
   sb.from("workspace_tasks").select("*").eq("workspace_id",selected.id).order("created_at",{ascending:false}),
   sb.from("workspace_announcements").select("*").eq("workspace_id",selected.id).order("created_at",{ascending:false}),
   sb.from("workspace_attendance").select("*").eq("workspace_id",selected.id).order("created_at",{ascending:false}).limit(80),
   sb.from("workspace_daily_updates").select("*").eq("workspace_id",selected.id).order("update_date",{ascending:false}).limit(80),
   sb.from("workspace_leave_requests").select("*").eq("workspace_id",selected.id).order("created_at",{ascending:false}).limit(80),
   sb.from("workspace_meetings").select("*").eq("workspace_id",selected.id).order("starts_at",{ascending:true}).limit(30),
   sb.from("workspace_messages").select("*").eq("workspace_id",selected.id).order("created_at",{ascending:false}).limit(50),
   sb.from("workspace_documents").select("*").eq("workspace_id",selected.id).order("created_at",{ascending:false}),
   sb.from("workspace_performance_reviews").select("*").eq("workspace_id",selected.id).order("created_at",{ascending:false}).limit(100)
  ]);
  for(const result of [p,t,a,at,du,lv,mt,ms,docs,pr])if(result.error)setNotice(result.error.message);
  setProjects(p.data||[]);setTasks(t.data||[]);setAnnouncements(a.data||[]);setAttendance(at.data||[]);
  setUpdates(du.data||[]);setLeaves(lv.data||[]);setMeetings(mt.data||[]);setMessages((ms.data||[]).reverse());setDocuments(docs.data||[]);setReviews(pr.data||[]);
  setLoading(false);
 }
 useEffect(()=>{load();},[]);

 async function createWorkspace(){
  const name=window.prompt("Name your workspace");
  if(!name?.trim()||!user)return;
  const {data,error}=await sb.from("workspaces").insert({name:name.trim(),owner_id:user.id}).select().single();
  if(error){setNotice(error.message);return;}
  const {error:memberError}=await sb.from("workspace_members").insert({workspace_id:data.id,user_id:user.id,role:"owner"});
  if(memberError){setNotice("Workspace created, but CEO membership needs attention: "+memberError.message);return;}
  setNotice("Company workspace created.");
  await load(data.id);
 }
 async function createProject(e){
  e.preventDefault();if(!canManage||!projectName.trim())return;
  const {error}=await sb.from("workspace_projects").insert({workspace_id:space.id,name:projectName.trim(),description:projectDescription.trim()||null,due_at:projectDue?new Date(projectDue).toISOString():null,created_by:user.id});
  if(error)setNotice(error.message);else{setProjectName("");setProjectDescription("");setProjectDue("");setNotice("Project created.");load(space.id);}
 }
 async function createTask(e){
  e.preventDefault();if(!canManage||!taskTitle.trim())return;
  const {error}=await sb.from("workspace_tasks").insert({workspace_id:space.id,title:taskTitle.trim(),project_id:taskProject||null,due_at:taskDue?new Date(taskDue).toISOString():null,priority:taskPriority,created_by:user.id,assigned_to:taskAssignee||user.id});
  if(error)setNotice(error.message);else{setTaskTitle("");setTaskDue("");setTaskAssignee("");setNotice("Task assigned.");load(space.id);}
 }
 async function updateProject(project,nextStatus){
  if(!canManage)return;
  const {error}=await sb.from("workspace_projects").update({status:nextStatus,updated_at:new Date().toISOString()}).eq("id",project.id);
  if(error)setNotice(error.message);else{setNotice("Project status updated.");load(space.id);}
 }
 async function submitReview(e){
  e.preventDefault();if(!canManage||!reviewEmployee||!reviewStrengths.trim())return;
  const {error}=await sb.from("workspace_performance_reviews").insert({workspace_id:space.id,employee_id:reviewEmployee,reviewer_id:user.id,review_period:reviewPeriod,rating:Number(reviewRating),strengths:reviewStrengths.trim(),improvement_areas:reviewImprovements.trim(),next_goals:reviewGoals.trim()});
  if(error)setNotice(error.message);else{setReviewStrengths("");setReviewImprovements("");setReviewGoals("");setNotice("Performance review saved.");load(space.id);}
 }
 async function updateTask(t){
  const status=t.status==="todo"?"in_progress":t.status==="in_progress"?"done":"todo";
  const {error}=await sb.from("workspace_tasks").update({status,updated_at:new Date().toISOString()}).eq("id",t.id);
  if(error)setNotice(error.message);else{setNotice("Task status updated.");load(space.id);}
 }
 async function clock(type){
  const {error}=await sb.from("workspace_attendance").insert({workspace_id:space.id,user_id:user.id,event_type:type});
  if(error)setNotice(error.message);else{setNotice(type==="clock_in"?"Clocked in.":"Clocked out.");load(space.id);}
 }
 async function announce(){
  const title=window.prompt("Announcement title");if(!title?.trim())return;
  const body=window.prompt("Announcement details");if(!body?.trim())return;
  const {error}=await sb.from("workspace_announcements").insert({workspace_id:space.id,title:title.trim(),body:body.trim(),created_by:user.id});
  if(error)setNotice(error.message);else{setNotice("Announcement posted.");load(space.id);}
 }
 async function submitDaily(e){
  e.preventDefault();if(!dailyText.trim())return;
  const today=new Date().toLocaleDateString("en-CA");
  const {error}=await sb.from("workspace_daily_updates").upsert({workspace_id:space.id,user_id:user.id,update_date:today,summary:dailyText.trim(),blockers:blockers.trim()||null,updated_at:new Date().toISOString()},{onConflict:"workspace_id,user_id,update_date"});
  if(error)setNotice(error.message);else{setDailyText("");setBlockers("");setNotice("Daily update submitted.");load(space.id);}
 }
 async function requestLeave(e){
  e.preventDefault();if(!leaveStart||!leaveEnd||!leaveReason.trim())return;
  const {error}=await sb.from("workspace_leave_requests").insert({workspace_id:space.id,user_id:user.id,start_date:leaveStart,end_date:leaveEnd,reason:leaveReason.trim()});
  if(error)setNotice(error.message);else{setLeaveStart("");setLeaveEnd("");setLeaveReason("");setNotice("Leave request submitted.");load(space.id);}
 }
 async function reviewLeave(item,status){
  const {error}=await sb.from("workspace_leave_requests").update({status,reviewed_by:user.id,reviewed_at:new Date().toISOString()}).eq("id",item.id);
  if(error)setNotice(error.message);else{setNotice("Leave request "+status+".");load(space.id);}
 }
 async function createMeeting(e){
  e.preventDefault();if(!meetingTitle.trim()||!meetingStart)return;
  const {error}=await sb.from("workspace_meetings").insert({workspace_id:space.id,title:meetingTitle.trim(),agenda:meetingAgenda.trim()||null,starts_at:new Date(meetingStart).toISOString(),meeting_url:meetingUrl.trim()||null,created_by:user.id});
  if(error)setNotice(error.message);else{setMeetingTitle("");setMeetingAgenda("");setMeetingStart("");setMeetingUrl("");setNotice("Meeting scheduled.");load(space.id);}
 }
 async function sendMessage(e){
  e.preventDefault();if(!chatText.trim())return;
  const {error}=await sb.from("workspace_messages").insert({workspace_id:space.id,user_id:user.id,message:chatText.trim()});
  if(error)setNotice(error.message);else{setChatText("");load(space.id);}
 }
 async function inviteMember(e){
  e.preventDefault();
  if(!isCEO||!space||!inviteEmail.trim())return;
  setInviting(true);setNotice("");
  const {data,error}=await sb.functions.invoke("invite-workspace-member",{body:{
   workspaceId:space.id,
   email:inviteEmail.trim().toLowerCase(),
   role:inviteRole,
   displayName:inviteName.trim()
  }});
  setInviting(false);
  if(error){setNotice(error.message||"Invitation failed. Please check Supabase Auth email settings.");return;}
  if(data?.error){setNotice(data.error);return;}
  setInviteEmail("");setInviteName("");
  setNotice(data?.message||"Invitation sent.");
  await load(space.id);
 }
 async function addMember(e){
  e.preventDefault();if(!isCEO||!newMemberId.trim())return;
  const {error}=await sb.from("workspace_members").insert({workspace_id:space.id,user_id:newMemberId.trim(),role:newMemberRole});
  if(error)setNotice(error.message);else{setNewMemberId("");setNotice("Member added. Assign the employee to a manager below.");load(space.id);}
 }
 async function changeMemberRole(member,nextRole){
  if(!isCEO||member.role==="owner")return;
  const {error}=await sb.from("workspace_members").update({role:nextRole,manager_id:null}).eq("id",member.id);
  if(error)setNotice(error.message);else{setNotice("Member role updated.");load(space.id);}
 }
 async function assignManager(member,managerId){
  if(!isCEO||member.role!=="member")return;
  const {error}=await sb.from("workspace_members").update({manager_id:managerId||null}).eq("id",member.id);
  if(error)setNotice(error.message);else{setNotice("Employee reporting manager updated.");load(space.id);}
 }
 async function editMemberProfile(member){
  if(!isCEO||member.role==="owner")return;
  const displayName=window.prompt("Member display name",member.display_name||"");
  if(displayName===null)return;
  const department=window.prompt("Department",member.department||"");
  if(department===null)return;
  const jobTitle=window.prompt("Job title",member.job_title||"");
  if(jobTitle===null)return;
  const {error}=await sb.from("workspace_members").update({
   display_name:displayName.trim()||null,
   department:department.trim()||null,
   job_title:jobTitle.trim()||null
  }).eq("id",member.id);
  if(error)setNotice(error.message);else{setNotice("Member profile updated.");load(space.id);}
 }
 async function removeMember(member){
  if(!isCEO||member.role==="owner"||!window.confirm("Remove this member from the workspace?"))return;
  const {error}=await sb.from("workspace_members").delete().eq("id",member.id);
  if(error)setNotice(error.message);else{setNotice("Member removed.");load(space.id);}
 }
 async function uploadDocument(e){
  e.preventDefault();if(!docFile||!canManage)return;
  const safeName=docFile.name.replace(/[^a-zA-Z0-9._-]/g,"_");
  const path=space.id+"/"+crypto.randomUUID()+"-"+safeName;
  const {error:uploadError}=await sb.storage.from("workspace-documents").upload(path,docFile,{upsert:false});
  if(uploadError){setNotice(uploadError.message);return;}
  const {error}=await sb.from("workspace_documents").insert({workspace_id:space.id,name:docFile.name,storage_path:path,mime_type:docFile.type||null,size_bytes:docFile.size,uploaded_by:user.id});
  if(error){await sb.storage.from("workspace-documents").remove([path]);setNotice(error.message);return;}
  setDocFile(null);setNotice("Document uploaded.");load(space.id);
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
  if(error)setNotice(error.message);else{setNotice("Document deleted.");load(space.id);}
 }

 const taskPanel=(editable)=> <section className="panel-card" id="work-tasks"><div className="panel-head"><div><h3>{editable?"Project tasks":"My assigned tasks"}</h3><p>{editable?"Track team delivery and update task progress.":"Your responsibilities and deadlines."}</p></div><span className="tag tag-active">{tasks.length} total</span></div>{editable&&<form className="inline-form" onSubmit={createTask}><input placeholder="Task title" value={taskTitle} onChange={e=>setTaskTitle(e.target.value)} required/><select value={taskProject} onChange={e=>setTaskProject(e.target.value)}><option value="">No project</option>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><select value={taskAssignee} onChange={e=>setTaskAssignee(e.target.value)}><option value="">Assign to me</option>{members.filter(m=>m.role==="member"||m.role==="manager").map(m=><option key={m.user_id} value={m.user_id}>{nameOf(m)} · {roleName(m.role)}</option>)}</select><select value={taskPriority} onChange={e=>setTaskPriority(e.target.value)}><option value="normal">Normal</option><option value="high">High</option><option value="low">Low</option></select><input type="datetime-local" value={taskDue} onChange={e=>setTaskDue(e.target.value)}/><button className="btn btn-primary">Assign task</button></form>}{tasks.length===0?<div className="empty-state">No tasks are available in this section yet.</div>:tasks.map(t=><div className="entry-row" key={t.id}><div className="entry-text"><b>{t.title}</b><small>{projects.find(p=>p.id===t.project_id)?.name||"General"} · {t.priority||"normal"} priority · Due {t.due_at?new Date(t.due_at).toLocaleDateString():"not set"} · {shortId(t.assigned_to)}</small></div><button className="tag tag-active" onClick={()=>updateTask(t)}>{(t.status||"todo").replace("_"," ")}</button></div>)}</section>;

 const projectPanel=(editable)=> <section className="panel-card" id="work-projects"><div className="panel-head"><div><h3>Projects & delivery</h3><p>Track company projects, descriptions, deadlines and status.</p></div><span className="tag tag-active">{projects.length} projects</span></div>{editable&&<form className="inline-form" onSubmit={createProject}><input placeholder="Project name" value={projectName} onChange={e=>setProjectName(e.target.value)} required/><input placeholder="Project description" value={projectDescription} onChange={e=>setProjectDescription(e.target.value)}/><input type="date" value={projectDue} onChange={e=>setProjectDue(e.target.value)}/><button className="btn btn-primary">Create project</button></form>}{projects.length===0?<div className="empty-state">No projects created yet.</div>:projects.map(project=><div className="entry-row" key={project.id}><div className="entry-text"><b>{project.name}</b><small>{project.description||"No description"} · Due {project.due_at?new Date(project.due_at).toLocaleDateString():"not set"}</small></div>{editable?<select aria-label="Project status" value={project.status||"active"} onChange={e=>updateProject(project,e.target.value)}><option value="active">Active</option><option value="on_hold">On hold</option><option value="completed">Completed</option></select>:<span className="tag tag-active">{(project.status||"active").replace("_"," ")}</span>}</div>)}</section>;
 const reviewPanel=(editable)=> <section className="panel-card" id="work-performance"><div className="panel-head"><div><h3>{editable?"Employee performance reviews":"My performance reviews"}</h3><p>{editable?"Give structured feedback, ratings and goals.":"Feedback shared by your manager or company leadership."}</p></div><span className="tag tag-active">{reviews.length} reviews</span></div>{editable&&<form className="inline-form" onSubmit={submitReview}><select value={reviewEmployee} onChange={e=>setReviewEmployee(e.target.value)} required><option value="">Select employee</option>{visibleEmployees.map(m=><option key={m.user_id} value={m.user_id}>{nameOf(m)}</option>)}</select><select value={reviewPeriod} onChange={e=>setReviewPeriod(e.target.value)}><option>Weekly</option><option>Monthly</option><option>Quarterly</option></select><select value={reviewRating} onChange={e=>setReviewRating(e.target.value)}><option value="5">5 · Excellent</option><option value="4">4 · Very good</option><option value="3">3 · Meets expectations</option><option value="2">2 · Needs improvement</option><option value="1">1 · Unsatisfactory</option></select><textarea placeholder="Strengths and achievements" value={reviewStrengths} onChange={e=>setReviewStrengths(e.target.value)} required/><textarea placeholder="Areas to improve" value={reviewImprovements} onChange={e=>setReviewImprovements(e.target.value)}/><textarea placeholder="Goals for next review" value={reviewGoals} onChange={e=>setReviewGoals(e.target.value)}/><button className="btn btn-primary">Save performance review</button></form>}{reviews.length===0?<div className="empty-state">No performance reviews yet.</div>:reviews.map(r=><article className="announcement" key={r.id}><b>{nameOf(members.find(m=>m.user_id===r.employee_id)||{user_id:r.employee_id})} · {r.review_period} · {r.rating}/5</b><p>{r.strengths}</p>{r.improvement_areas&&<small>Improve: {r.improvement_areas}</small>}{r.next_goals&&<small>Next goals: {r.next_goals}</small>}<small>{fmt(r.created_at)}</small></article>)}</section>;
 const updatePanel=(canSubmit)=> <section className="panel-card" id="work-updates"><div className="panel-head"><div><h3>{canSubmit?"My daily update":"Employee progress reports"}</h3><p>{canSubmit?"Share completed work and any blockers.":"Review the latest reports from your team."}</p></div></div>{canSubmit&&<form className="inline-form" onSubmit={submitDaily}><textarea placeholder="What did you complete today?" value={dailyText} onChange={e=>setDailyText(e.target.value)} required/><textarea placeholder="Any blockers or support needed?" value={blockers} onChange={e=>setBlockers(e.target.value)}/><button className="btn btn-primary">Submit daily update</button></form>}{updates.length===0?<div className="empty-state">No daily updates submitted yet.</div>:updates.map(u=><article className="announcement" key={u.id}><b>{u.user_id===user.id?"Your update":nameOf(members.find(m=>m.user_id===u.user_id)||{user_id:u.user_id})} · {new Date(u.update_date+"T00:00:00").toLocaleDateString()}</b><p>{u.summary}</p>{u.blockers&&<small>Blockers: {u.blockers}</small>}</article>)}</section>;

 const leavePanel=(canRequest,canReview)=> <section className="panel-card" id="work-leave"><div className="panel-head"><div><h3>{canRequest?"My leave requests":"Team leave approvals"}</h3><p>{canRequest?"Request time off and track its status.":"Review leave requests from your team."}</p></div></div>{canRequest&&<form className="inline-form" onSubmit={requestLeave}><input type="date" value={leaveStart} onChange={e=>setLeaveStart(e.target.value)} required/><input type="date" value={leaveEnd} min={leaveStart||undefined} onChange={e=>setLeaveEnd(e.target.value)} required/><input placeholder="Reason for leave" value={leaveReason} onChange={e=>setLeaveReason(e.target.value)} required/><button className="btn btn-primary">Request leave</button></form>}{leaves.length===0?<div className="empty-state">No leave requests.</div>:leaves.map(l=><div className="entry-row" key={l.id}><div className="entry-text"><b>{nameOf(members.find(m=>m.user_id===l.user_id)||{user_id:l.user_id})} · {l.start_date} to {l.end_date}</b><small>{l.reason}</small></div><div className="heading-actions"><span className="tag tag-active">{l.status}</span>{canReview&&l.status==="pending"&&<><button className="btn btn-secondary" onClick={()=>reviewLeave(l,"approved")}>Approve</button><button className="btn btn-secondary" onClick={()=>reviewLeave(l,"rejected")}>Reject</button></>}</div></div>)}</section>;

 const teamProgress=<section className="panel-card" id="work-team"><div className="panel-head"><div><h3>Employee progress</h3><p>Monitor work status for employees assigned to this management team.</p></div><span className="tag tag-active">{visibleEmployees.length} employees</span></div>{visibleEmployees.length===0?<div className="empty-state">No employees assigned to this manager yet. The CEO can assign employees from the CEO Portal.</div>:visibleEmployees.map(m=>{const personTasks=tasks.filter(t=>t.assigned_to===m.user_id);const personUpdates=updates.filter(u=>u.user_id===m.user_id);const personAttendance=attendance.filter(a=>a.user_id===m.user_id);return <article className="employee-progress-card" key={m.id}><div className="employee-avatar">{(m.display_name||m.user_id).slice(0,1).toUpperCase()}</div><div className="employee-progress-main"><b>{nameOf(m)}</b><small>{m.job_title||"Employee"} · {m.department||"Unassigned department"}</small><div className="employee-progress-stats"><span>{personTasks.filter(t=>t.status==="done").length}/{personTasks.length} tasks done</span><span>{personUpdates.length} reports</span><span>{personAttendance.length} attendance events</span></div>{personUpdates[0]&&<p>{personUpdates[0].summary}</p>}{personUpdates[0]?.blockers&&<small className="employee-blocker">Blocker: {personUpdates[0].blockers}</small>}</div></article>;})}</section>;

 const sharedPanels=<><div className="work-columns"><section className="panel-card" id="work-calendar"><div className="panel-head"><div><h3>Meetings</h3><p>Company and team schedule.</p></div></div>{canManage&&<form className="inline-form" onSubmit={createMeeting}><input placeholder="Meeting title" value={meetingTitle} onChange={e=>setMeetingTitle(e.target.value)} required/><input type="datetime-local" value={meetingStart} onChange={e=>setMeetingStart(e.target.value)} required/><input placeholder="Agenda (optional)" value={meetingAgenda} onChange={e=>setMeetingAgenda(e.target.value)}/><input placeholder="Meeting link (optional)" value={meetingUrl} onChange={e=>setMeetingUrl(e.target.value)}/><button className="btn btn-primary">Schedule</button></form>}{meetings.length===0?<div className="empty-state">No meetings scheduled.</div>:meetings.map(m=><article className="announcement" key={m.id}><b>{m.title}</b><p>{fmt(m.starts_at)}{m.agenda?" · "+m.agenda:""}</p>{m.meeting_url&&<a href={m.meeting_url} target="_blank" rel="noreferrer">Open meeting link ↗</a>}</article>)}</section>
 <section className="panel-card" id="work-drive"><div className="panel-head"><div><h3>Shared company documents</h3><p>Files available to workspace members.</p></div></div>{canManage&&<form className="inline-form" onSubmit={uploadDocument}><input type="file" onChange={e=>setDocFile(e.target.files?.[0]||null)} required/><button className="btn btn-primary" disabled={!docFile}>Upload document</button></form>}{documents.length===0?<div className="empty-state">No shared documents yet.</div>:documents.map(d=><div className="entry-row" key={d.id}><div className="entry-text"><b>{d.name}</b><small>{(d.size_bytes/1024/1024).toFixed(2)} MB · {fmt(d.created_at)}</small></div><div className="heading-actions"><button className="btn btn-secondary" onClick={()=>downloadDocument(d)}>Open</button>{canManage&&<button className="btn btn-secondary" onClick={()=>deleteDocument(d)}>Delete</button>}</div></div>)}</section></div>
 <div className="work-columns"><section className="panel-card" id="work-announcements"><div className="panel-head"><div><h3>Company announcements</h3><p>Important updates from leadership.</p></div>{canManage&&<button className="text-action" onClick={announce}>＋ Post</button>}</div>{announcements.length===0?<div className="empty-state">No announcements posted.</div>:announcements.map(a=><article className="announcement" key={a.id}><b>{a.title}</b><p>{a.body}</p><small>{fmt(a.created_at)}</small></article>)}</section>
 <section className="panel-card" id="work-chat"><div className="panel-head"><div><h3>Team chat</h3><p>Workspace-wide team conversation.</p></div><button className="text-action" onClick={()=>load(space.id)}>Refresh</button></div><div className="work-chat-list">{messages.map(m=><article className="announcement" key={m.id}><b>{m.user_id===user.id?"You":nameOf(members.find(x=>x.user_id===m.user_id)||{user_id:m.user_id})}</b><p>{m.message}</p><small>{fmt(m.created_at)}</small></article>)}</div><form className="inline-form" onSubmit={sendMessage}><input placeholder="Write a team message…" value={chatText} onChange={e=>setChatText(e.target.value)} required/><button className="btn btn-primary">Send</button></form></section></div></>;

 if(loading)return <div className="page-content"><div className="skeleton hero-skeleton"/></div>;
 if(!user)return <div className="page-content"><section className="panel-card"><h2>Sign in to Work Space</h2><p>Your company portal requires an authenticated ONE SPACE account.</p><a className="btn btn-primary" href="/login">Go to login</a></section></div>;
 if(!space)return <div className="page-content"><section className="panel-card create-workspace"><div className="empty-symbol">▦</div><h2>Create your company workspace</h2><p>Your account will become the CEO of this company workspace.</p><button className="btn btn-primary" onClick={createWorkspace}>＋ Create Work Space</button></section></div>;

 const jumpToPanel=(id)=>document.getElementById(id)?.scrollIntoView({behavior:"smooth",block:"start"});
 const sectionOptions=isCEO?[["ceo","CEO Portal","▦"],["manager","Manager Portal","◈"],["employee","Employee Portal","♙"]]:isManager?[["manager","Manager Portal","◈"],["employee","Employee Portal","♙"]]:[["employee","Employee Portal","♙"]];
 const workApps=[
  ...(canManage?[{name:"Projects",detail:"Plans, deadlines and delivery",icon:"▦",target:"work-projects"}]:[]),
  {name:"Tasks",detail:"Assignments and progress",icon:"✓",target:"work-tasks"},
  {name:"ONE Drive",detail:"Company files and office work",icon:"▤",href:"/dashboard/office?scope=work&workspace_id="+space.id+"&type=doc"},
  {name:"ONE Docs",detail:"Create and edit documents",icon:"D",href:"/dashboard/office?scope=work&workspace_id="+space.id+"&type=doc"},
  {name:"ONE Sheets",detail:"Spreadsheets and calculations",icon:"S",href:"/dashboard/office?scope=work&workspace_id="+space.id+"&type=sheet"},
  {name:"ONE Slides",detail:"Presentations and slides",icon:"P",href:"/dashboard/office?scope=work&workspace_id="+space.id+"&type=slides"},
  {name:"Calendar & Meet",detail:"Meetings and schedules",icon:"◷",target:"work-calendar"},
  {name:"Chat",detail:"Talk with your team",icon:"✉",target:"work-chat"},
  {name:"Performance",detail:"Reviews and goals",icon:"↗",target:"work-performance"},
  {name:"Announcements",detail:"Company updates",icon:"◉",target:"work-announcements"},
  {name:isCEO?"People & access":isManager?"My team":"My updates",detail:isCEO?"Roles and company access":isManager?"Employee progress":"Daily work reports",icon:"♙",target:isCEO?"work-people":isManager?"work-team":"work-updates"},
  {name:"Time off",detail:"Leave requests and approvals",icon:"⌁",target:"work-leave"}
 ];
 const searchItems=[
  ...projects.map(x=>({title:x.name,detail:"Project",target:"work-projects"})),
  ...tasks.map(x=>({title:x.title,detail:"Task",target:"work-tasks"})),
  ...documents.map(x=>({title:x.name,detail:"Drive file",target:"work-drive"})),
  ...meetings.map(x=>({title:x.title,detail:"Meeting",target:"work-calendar"})),
  ...announcements.map(x=>({title:x.title,detail:"Announcement",target:"work-announcements"}))
 ];
 const matchingSearch=workSearch.trim().length>1?searchItems.filter(x=>(x.title+" "+x.detail).toLowerCase().includes(workSearch.trim().toLowerCase())).slice(0,8):[];
 const activeTitle=section==="ceo"?"CEO COMMAND CENTRE":section==="manager"?"MANAGER WORKSPACE":"EMPLOYEE WORKSPACE";
 return <div className="page-content work-portal-page">
  <div className="work-portal-top"><div><div className="eyebrow">ONE SPACE · COMPANY OPERATIONS</div><h1>{space.name}</h1><p>Three connected work environments. One secure company workspace.</p></div>{spaces.length>1&&<label className="workspace-switcher">Company<select value={space.id} onChange={e=>load(e.target.value)}>{spaces.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label>}</div>
  <div className="work-portal-access"><div><small>YOUR SIGNED-IN ROLE</small><b>{roleName(role)}</b><span>{myName}</span></div><div className="work-portal-access-note">Your access is verified from your company membership.</div></div>
  <nav className="work-section-switcher" aria-label="Work Space sections">{sectionOptions.map(([id,label,icon])=><button key={id} className={section===id?"active":""} onClick={()=>setSection(id)}><span>{icon}</span>{label}</button>)}</nav>
  {notice&&<div className="toast-note" role="status">{notice}<button onClick={()=>setNotice("")}>×</button></div>}
  <section className="work-suite-launcher">
   <div className="work-suite-heading"><div><div className="eyebrow">YOUR COMPANY TOOLKIT</div><h2>Work apps</h2><p>One workspace for communication, files and getting work done.</p></div><label className="work-suite-search"><span>⌕</span><input value={workSearch} onChange={e=>setWorkSearch(e.target.value)} placeholder="Search projects, tasks, files, meetings…"/></label></div>
   {matchingSearch.length>0&&<div className="work-search-results">{matchingSearch.map((item,i)=><button key={item.detail+item.title+i} onClick={()=>{setWorkSearch("");jumpToPanel(item.target);}}><span>{item.title}</span><small>{item.detail}</small></button>)}</div>}
   {workSearch.trim().length>1&&matchingSearch.length===0&&<div className="work-search-empty">No matching items found in this workspace.</div>}
   <div className="work-app-grid">{workApps.map(app=><button className="work-app-tile" key={app.name} onClick={()=>app.href?window.location.assign(app.href):jumpToPanel(app.target)}><span className="work-app-icon">{app.icon}</span><b>{app.name}</b><small>{app.detail}</small></button>)}</div>
  </section>

  {section==="ceo"&&isCEO&&<div className="work-portal-section ceo-portal">
   <section className="work-portal-hero ceo-hero"><div><span>CEO · EXECUTIVE VIEW</span><h2>Company command centre</h2><p>One view of people, projects, delivery and company operations.</p></div><div className="work-hero-mark">CEO</div></section>
   <div className="stats-row">{[["TEAM MEMBERS",members.length,"People in this company","purple"],["ACTIVE PROJECTS",projects.filter(p=>p.status!=="completed").length,"Company workstreams","blue"],["OPEN TASKS",openTasks.length,"Still in progress","orange"],["COMPLETED TASKS",completedTasks.length,"Delivery completed","green"]].map(([label,value,sub,color])=><div className="metric-card" key={label}><span className={"metric-icon "+color}>◈</span><div><small>{label}</small><strong>{value}</strong><em>{sub}</em></div></div>)}</div>
   <div className="work-columns"><section className="panel-card"><div className="panel-head"><div><h3>Company structure</h3><p>CEO, managers and employees in this workspace.</p></div></div><div className="role-summary-grid"><div><b>{members.filter(m=>m.role==="owner"||m.role==="admin").length}</b><small>CEO / Admin</small></div><div><b>{managerMembers.length}</b><small>Managers</small></div><div><b>{employeeMembers.length}</b><small>Employees</small></div></div></section>
    <section className="panel-card"><div className="panel-head"><div><h3>Delivery overview</h3><p>Company task completion snapshot.</p></div></div><div className="delivery-bar"><span style={{width:(tasks.length?Math.round(completedTasks.length/tasks.length*100):0)+"%"}}/></div><div className="delivery-caption"><b>{tasks.length?Math.round(completedTasks.length/tasks.length*100):0}% completed</b><span>{completedTasks.length} of {tasks.length} tasks</span></div><p className="muted">Use the Manager and Employee portals above to inspect the operational detail.</p></section></div>
   <section className="panel-card" id="work-people"><div className="panel-head"><div><h3>Company people & access</h3><p>Add existing accounts, assign roles and connect employees to their reporting manager.</p></div></div>
    <form className="inline-form" onSubmit={inviteMember}>
     <input type="text" aria-label="Invitee name" placeholder="Full name (optional)" value={inviteName} onChange={e=>setInviteName(e.target.value)}/>
     <input type="email" aria-label="Work email address" placeholder="Work email address" value={inviteEmail} onChange={e=>setInviteEmail(e.target.value)} required/>
     <select aria-label="Invitation role" value={inviteRole} onChange={e=>setInviteRole(e.target.value)}><option value="manager">Manager</option><option value="member">Employee</option></select>
     <button className="btn btn-primary" disabled={inviting}>{inviting?"Sending invitation…":"＋ Invite by email"}</button>
    </form>
    <p className="muted">New members receive a secure Supabase invitation link. They appear in your team after the invitation is created. Email delivery depends on your Supabase Auth SMTP settings.</p>
    <details className="work-existing-member">
     <summary>Add an existing ONE SPACE account by ID</summary>
     <form className="inline-form" onSubmit={addMember}><input aria-label="Existing user account ID" placeholder="Existing user's Supabase account UUID" value={newMemberId} onChange={e=>setNewMemberId(e.target.value)} required/><select value={newMemberRole} onChange={e=>setNewMemberRole(e.target.value)}><option value="manager">Manager</option><option value="member">Employee</option></select><button className="btn btn-secondary">Add existing account</button></form>
    </details>
    {members.map(m=><div className="entry-row member-admin-row" key={m.id}><div className="entry-text"><b>{nameOf(m)}</b><small>{roleName(m.role)} · {m.department||"No department"} · Joined {fmt(m.joined_at)}</small><small>Account ID: {m.user_id}</small></div><div className="member-admin-actions">{m.role==="owner"?<span className="tag tag-active">Company CEO</span>:<><button className="btn btn-secondary" onClick={()=>editMemberProfile(m)}>Edit profile</button><select aria-label="Member role" value={m.role} onChange={e=>changeMemberRole(m,e.target.value)}><option value="manager">Manager</option><option value="member">Employee</option></select>{m.role==="member"&&<select aria-label="Reporting manager" value={m.manager_id||""} onChange={e=>assignManager(m,e.target.value)}><option value="">No manager assigned</option>{managerMembers.map(manager=><option key={manager.user_id} value={manager.user_id}>{nameOf(manager)}</option>)}</select>}<button className="btn btn-secondary" onClick={()=>removeMember(m)}>Remove</button></>}</div></div>)}
   </section>
   <div className="work-columns">{projectPanel(true)}{taskPanel(true)}</div>
   <div className="work-columns">{updatePanel(false)}{reviewPanel(true)}</div>
   {leavePanel(false,true)}
   {sharedPanels}
  </div>}

  {section==="manager"&&canManage&&<div className="work-portal-section manager-portal">
   <section className="work-portal-hero manager-hero"><div><span>MANAGER · TEAM OPERATIONS</span><h2>Lead your team. Deliver the work.</h2><p>Manage assigned employees, projects, deadlines and daily progress.</p></div><div className="work-hero-mark">MGR</div></section>
   <div className="stats-row">{[["MY EMPLOYEES",visibleEmployees.length,"People reporting to you","purple"],["OPEN TASKS",openTasks.length,"Tasks still in progress","blue"],["COMPLETED",completedTasks.length,"Tasks delivered","green"],["PENDING LEAVE",leaves.filter(l=>l.status==="pending").length,"Requests to review","orange"]].map(([label,value,sub,color])=><div className="metric-card" key={label}><span className={"metric-icon "+color}>◈</span><div><small>{label}</small><strong>{value}</strong><em>{sub}</em></div></div>)}</div>
   <div className="work-columns">{projectPanel(true)}{taskPanel(true)}</div>
   {teamProgress}
   <div className="work-columns">{updatePanel(false)}{reviewPanel(true)}</div>
   {leavePanel(false,true)}
   {sharedPanels}
  </div>}

  {section==="employee"&&canViewEmployeeMonitor&&<div className="work-portal-section employee-monitor-portal">
   <section className="work-portal-hero employee-monitor-hero"><div><span>{isCEO?"CEO · EMPLOYEE OVERSIGHT":"MANAGER · EMPLOYEE OVERSIGHT"}</span><h2>Employee workspace monitor</h2><p>Review each employee's assigned tasks, reports, blockers and attendance.</p></div><div className="work-hero-mark">TEAM</div></section>
   <div className="stats-row">{[["EMPLOYEES",visibleEmployees.length,"In your reporting scope","purple"],["OPEN TASKS",openTasks.length,"Assigned work not finished","blue"],["DAILY REPORTS",updates.length,"Submitted progress reports","green"],["ATTENDANCE EVENTS",attendance.length,"Recent clock activity","orange"]].map(([label,value,sub,color])=><div className="metric-card" key={label}><span className={"metric-icon "+color}>◈</span><div><small>{label}</small><strong>{value}</strong><em>{sub}</em></div></div>)}</div>
   {teamProgress}
   <div className="work-columns">{taskPanel(false)}{updatePanel(false)}</div>
   {leavePanel(false,true)}
   <section className="panel-card"><div className="panel-head"><div><h3>Attendance monitor</h3><p>Recent employee clock-in and clock-out activity.</p></div></div>{attendance.length===0?<div className="empty-state">No attendance activity yet.</div>:attendance.map(a=><div className="entry-row" key={a.id}><div className="entry-text"><b>{nameOf(members.find(m=>m.user_id===a.user_id)||{user_id:a.user_id})} · {a.event_type.replace("_"," ")}</b><small>{fmt(a.created_at)}</small></div><span className="tag tag-active">{a.event_type==="clock_in"?"Clock in":"Clock out"}</span></div>)}</section>
   {sharedPanels}
  </div>}

  {section==="employee"&&!canViewEmployeeMonitor&&<div className="work-portal-section employee-portal">
   <section className="work-portal-hero employee-hero"><div><span>EMPLOYEE · MY WORKSPACE</span><h2>Good work starts with clarity.</h2><p>Your tasks, working hours, daily updates and team information.</p></div><div className="work-hero-mark">ME</div></section>
   <div className="stats-row">{[["MY TASKS",tasks.length,"Assigned to your account","purple"],["TO DO",tasks.filter(t=>t.status==="todo").length,"Waiting to start","blue"],["IN PROGRESS",tasks.filter(t=>t.status==="in_progress").length,"Currently working on","orange"],["COMPLETED",completedTasks.length,"Successfully finished","green"]].map(([label,value,sub,color])=><div className="metric-card" key={label}><span className={"metric-icon "+color}>◈</span><div><small>{label}</small><strong>{value}</strong><em>{sub}</em></div></div>)}</div>
   <section className="panel-card" id="work-attendance"><div className="panel-head"><div><h3>Attendance & working hours</h3><p>Record your daily start and finish time.</p></div><div className="heading-actions"><button className="btn btn-primary" onClick={()=>clock("clock_in")}>Clock in</button><button className="btn btn-secondary" onClick={()=>clock("clock_out")}>Clock out</button></div></div>{attendance.filter(a=>a.user_id===user.id).slice(0,8).map(a=><div className="entry-row" key={a.id}><div className="entry-text"><b>{a.event_type.replace("_"," ")}</b><small>{fmt(a.created_at)}</small></div></div>)}</section>
   {taskPanel(false)}
   <div className="work-columns">{updatePanel(true)}{reviewPanel(false)}</div>
   {leavePanel(true,false)}
   {sharedPanels}
  </div>}
 </div>;
}
