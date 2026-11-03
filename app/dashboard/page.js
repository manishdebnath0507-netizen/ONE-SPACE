"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { getSupabase } from "@/lib/supabase";

const BUCKET = "personal-files";
const tabs = [
  { id: "files", label: "My Files", icon: "▤" },
  { id: "gallery", label: "Gallery", icon: "▧" },
  { id: "task", label: "Tasks", icon: "✓" },
  { id: "note", label: "Notes", icon: "▣" },
  { id: "reminder", label: "Reminders", icon: "◷" }
];
function prettySize(n = 0) {
  if (n < 1024) return `${n} B`;
  if (n < 1048576) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1048576).toFixed(1)} MB`;
}
function isImage(f) { return (f.mime_type || "").startsWith("image/"); }
function dateLabel(value) {
  if (!value) return "No due date";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "No due date" : date.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
}
function localDateTime(value) {
  if (!value) return "";
  const d = new Date(value);
  const offset = d.getTimezoneOffset();
  return new Date(d.getTime() - offset * 60000).toISOString().slice(0, 16);
}

export default function Dashboard() {
  const [user, setUser] = useState(null);
  const [items, setItems] = useState([]);
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [tab, setTab] = useState("files");
  const [showEditor, setShowEditor] = useState(false);
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState({ title: "", body: "", due_at: "", priority: "normal" });
  const supabase = getSupabase();

  async function load() {
    const { data: { user: currentUser } } = await supabase.auth.getUser();
    if (!currentUser) { window.location.href = "/login"; return; }
    setUser(currentUser);
    const [filesResult, entriesResult] = await Promise.all([
      supabase.from("user_files").select("*").order("created_at", { ascending: false }),
      supabase.from("personal_entries").select("*").order("created_at", { ascending: false })
    ]);
    if (filesResult.error) setMessage(filesResult.error.message);
    else setItems(filesResult.data || []);
    if (entriesResult.error) setMessage(entriesResult.error.message);
    else setEntries(entriesResult.data || []);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  const visibleFiles = useMemo(() => items.filter(f => {
    const matches = (f.name || "").toLowerCase().includes(query.toLowerCase());
    const kind = filter === "all" || (filter === "images" && isImage(f)) || (filter === "documents" && !isImage(f));
    return matches && kind && (tab !== "gallery" || isImage(f));
  }), [items, query, filter, tab]);
  const currentEntries = useMemo(() => entries.filter(e => e.kind === tab).filter(e =>
    (e.title + " " + (e.body || "")).toLowerCase().includes(query.toLowerCase())
  ), [entries, tab, query]);
  const images = items.filter(isImage).length;
  const used = items.reduce((sum, file) => sum + (file.size_bytes || 0), 0);
  const openTasks = entries.filter(e => e.kind === "task" && !e.completed).length;
  const upcoming = entries.filter(e => e.kind === "reminder" && !e.completed).length;

  function openNew(kind = tab) {
    setEditing(null);
    setDraft({ title: "", body: "", due_at: "", priority: "normal" });
    setTab(kind);
    setShowEditor(true);
  }
  function openEdit(entry) {
    setEditing(entry);
    setDraft({ title: entry.title, body: entry.body || "", due_at: localDateTime(entry.due_at), priority: entry.priority || "normal" });
    setShowEditor(true);
  }
  async function saveEntry(e) {
    e.preventDefault();
    if (!draft.title.trim()) return;
    setMessage("");
    const payload = {
      kind: tab,
      title: draft.title.trim(),
      body: draft.body.trim(),
      due_at: draft.due_at ? new Date(draft.due_at).toISOString() : null,
      priority: draft.priority,
      updated_at: new Date().toISOString()
    };
    const result = editing
      ? await supabase.from("personal_entries").update(payload).eq("id", editing.id).select().single()
      : await supabase.from("personal_entries").insert({ ...payload, user_id: user.id }).select().single();
    if (result.error) { setMessage(result.error.message); return; }
    setEntries(old => editing ? old.map(x => x.id === editing.id ? result.data : x) : [result.data, ...old]);
    setShowEditor(false);
    setMessage(editing ? "Updated successfully." : "Added to your space.");
  }
  async function toggleComplete(entry) {
    const { data, error } = await supabase.from("personal_entries").update({ completed: !entry.completed, updated_at: new Date().toISOString() }).eq("id", entry.id).select().single();
    if (error) { setMessage(error.message); return; }
    setEntries(old => old.map(x => x.id === entry.id ? data : x));
  }
  async function deleteEntry(entry) {
    if (!window.confirm(`Delete "${entry.title}"?`)) return;
    const { error } = await supabase.from("personal_entries").delete().eq("id", entry.id);
    if (error) { setMessage(error.message); return; }
    setEntries(old => old.filter(x => x.id !== entry.id));
    setMessage("Item deleted.");
  }
  async function upload(e) {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;
    setUploading(true); setMessage("");
    try {
      for (const file of files) {
        const safe = file.name.replace(/[^a-zA-Z0-9._ -]/g, "_");
        const path = `${user.id}/${crypto.randomUUID()}-${safe}`;
        const { error: uploadError } = await supabase.storage.from(BUCKET).upload(path, file, { upsert: false, contentType: file.type || "application/octet-stream" });
        if (uploadError) throw uploadError;
        const { error: dbError } = await supabase.from("user_files").insert({
          user_id: user.id, name: file.name, storage_path: path,
          mime_type: file.type || "application/octet-stream", size_bytes: file.size
        });
        if (dbError) { await supabase.storage.from(BUCKET).remove([path]); throw dbError; }
      }
      setMessage(`${files.length} file(s) uploaded to your private space.`);
      await load();
    } catch (err) { setMessage(err.message || "Upload failed."); }
    finally { setUploading(false); }
  }
  async function download(file) {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(file.storage_path, 60);
    if (error) { setMessage(error.message); return; }
    const a = document.createElement("a"); a.href = data.signedUrl; a.download = file.name; a.target = "_blank"; a.rel = "noreferrer"; a.click();
  }
  async function removeFile(file) {
    if (!window.confirm(`Delete "${file.name}" permanently?`)) return;
    const { error: storageError } = await supabase.storage.from(BUCKET).remove([file.storage_path]);
    if (storageError) { setMessage(storageError.message); return; }
    const { error } = await supabase.from("user_files").delete().eq("id", file.id);
    if (error) { setMessage(error.message); return; }
    setItems(old => old.filter(x => x.id !== file.id)); setMessage("File deleted.");
  }
  async function signOut() { await supabase.auth.signOut(); window.location.href = "/login"; }

  const isEntryTab = ["task", "note", "reminder"].includes(tab);
  const heading = tabs.find(t => t.id === tab)?.label || "My Files";
  const intro = {
    files: "Your documents and files, stored privately.",
    gallery: "A home for your photos and visual memories.",
    task: "Keep your priorities clear and move work forward.",
    note: "Capture ideas, plans and important thoughts.",
    reminder: "Make time for the things you do not want to forget."
  }[tab];

  return <div className="app-shell">
    <aside className="sidebar">
      <Link className="brand" href="/">◈ ONE SPACE</Link>
      <div className="space-switch"><span className="active">Personal</span><span title="Work Space is being developed">Work · Soon</span></div>
      <div className="nav-label">YOUR SPACE</div>
      {tabs.map(item => <button key={item.id} className={`nav-item ${tab === item.id ? "selected" : ""}`} onClick={() => { setTab(item.id); setQuery(""); setShowEditor(false); }}>
        {item.icon} <span>{item.label}</span>{item.id === "files" && <b>{items.length}</b>}{item.id === "gallery" && <b>{images}</b>}{item.id === "task" && <b>{openTasks}</b>}
      </button>)}
      <div className="nav-label">PLATFORM</div>
      <Link className="nav-item" href="/dashboard/connections">◈ <span>ONE CONNECT</span></Link><Link className="nav-item" href="/dashboard/inbox">✉ <span>Unified Inbox</span></Link><div className="nav-disabled">✧ ONE AI <small>Planned</small></div>
      <div className="nav-disabled">⬡ ONE GUARD <small>Planned</small></div>
      <div className="sidebar-bottom"><div className="avatar">{(user?.user_metadata?.full_name || user?.email || "U").slice(0, 1).toUpperCase()}</div>
        <div className="user-meta"><b>{user?.user_metadata?.full_name || "Your account"}</b><small>{user?.email}</small></div><button className="icon-button" onClick={signOut} title="Sign out">↗</button>
      </div>
    </aside>
    <main className="main-panel">
      <header className="topbar"><div><span className="crumb">PERSONAL SPACE</span><span className="dot"> / </span><span>{heading}</span></div>
        <div className="top-right"><span className="secure">● Private account</span><button className="outline small-btn" onClick={signOut}>Sign out</button></div>
      </header>
      <section className="content">
        <div className="welcome-row"><div><div className="eyebrow">YOUR DIGITAL HOME</div><h1>{tab === "files" ? "Everything in its place." : tab === "gallery" ? "Your memories, together." : tab === "task" ? "Make progress, every day." : tab === "note" ? "A space for your thoughts." : "Never miss what matters."}</h1><p className="muted">{intro}</p></div>
          {isEntryTab ? <button className="primary upload-btn" onClick={() => openNew(tab)}>＋ New {tab === "task" ? "task" : tab === "note" ? "note" : "reminder"}</button> :
            <label className={`primary upload-btn ${uploading ? "disabled" : ""}`}>{uploading ? "Uploading…" : "＋ Upload files"}<input type="file" multiple onChange={upload} disabled={uploading} /></label>}
        </div>
        {message && <div className="notice">{message}<button onClick={() => setMessage("")}>×</button></div>}
        <div className="stat-grid">
          <div className="stat-card"><span>YOUR FILES</span><strong>{items.length}</strong><small>Stored in your private space</small></div>
          <div className="stat-card"><span>OPEN TASKS</span><strong>{openTasks}</strong><small>Tasks still in progress</small></div>
          <div className="stat-card"><span>REMINDERS</span><strong>{upcoming}</strong><small>Items to keep in mind</small></div>
        </div>
        <div className="section-head"><div><h2>{isEntryTab ? `Your ${heading.toLowerCase()}` : tab === "gallery" ? "Your gallery" : "Your library"}</h2><p className="muted">{intro}</p></div>
          <div className="controls"><input className="search" placeholder={isEntryTab ? `Search ${heading.toLowerCase()}…` : "Search files…"} value={query} onChange={e => setQuery(e.target.value)} />
            {!isEntryTab && <select value={filter} onChange={e => setFilter(e.target.value)}><option value="all">All files</option><option value="images">Images</option><option value="documents">Documents</option></select>}
          </div>
        </div>
        {showEditor && isEntryTab && <form className="entry-editor" onSubmit={saveEntry}>
          <div className="editor-title">{editing ? "Edit" : "Create"} {tab === "task" ? "task" : tab === "note" ? "note" : "reminder"}</div>
          <label>Title<input autoFocus value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} placeholder="Give it a clear title" required maxLength={140} /></label>
          <label>{tab === "note" ? "Your note" : "Details"}<textarea value={draft.body} onChange={e => setDraft({ ...draft, body: e.target.value })} placeholder="Add more details…" rows={3} /></label>
          {tab !== "note" && <div className="editor-row"><label>Due date<input type="datetime-local" value={draft.due_at} onChange={e => setDraft({ ...draft, due_at: e.target.value })} /></label>
            {tab === "task" && <label>Priority<select value={draft.priority} onChange={e => setDraft({ ...draft, priority: e.target.value })}><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option></select></label>}</div>}
          <div className="row-actions"><button className="primary" type="submit">Save {tab}</button><button className="outline" type="button" onClick={() => setShowEditor(false)}>Cancel</button></div>
        </form>}
        {loading ? <div className="empty">Loading your private space…</div> :
          isEntryTab ? currentEntries.length === 0 ? <div className="empty"><div className="empty-icon">＋</div><h3>Your {heading.toLowerCase()} start here.</h3><p>Create your first {tab} and keep everything organised.</p><button className="outline" onClick={() => openNew(tab)}>Create {tab}</button></div> :
            <div className="entry-list">{currentEntries.map(entry => <article className={`entry-card ${entry.completed ? "is-complete" : ""}`} key={entry.id}>
              {tab === "task" && <button className="check-entry" onClick={() => toggleComplete(entry)} aria-label={entry.completed ? "Mark incomplete" : "Mark complete"}>{entry.completed ? "✓" : ""}</button>}
              <div className="entry-main"><div className="entry-heading"><b>{entry.title}</b>{tab === "task" && <span className={`priority ${entry.priority}`}>{entry.priority}</span>}</div>
                {entry.body && <p>{entry.body}</p>}{entry.due_at && <small>◷ {dateLabel(entry.due_at)}</small>}{entry.completed && <small className="done-label">Completed</small>}</div>
              <div className="entry-actions"><button className="outline" onClick={() => openEdit(entry)}>Edit</button><button className="danger-ghost" onClick={() => deleteEntry(entry)}>Delete</button></div>
            </article>)}</div> :
            visibleFiles.length === 0 ? <div className="empty"><div className="empty-icon">＋</div><h3>{tab === "gallery" ? "Your gallery is ready." : "Your space starts here."}</h3><p>Upload a document, photo or other file to see it in your library.</p><label className="outline upload-empty">Choose files<input type="file" multiple onChange={upload} /></label></div> :
            <div className="file-grid">{visibleFiles.map(file => <article className="file-card" key={file.id}><div className="file-preview">{isImage(file) ? <div className="image-placeholder">▧</div> : <div className="doc-icon">{(file.name.split(".").pop() || "FILE").slice(0, 4).toUpperCase()}</div>}</div>
              <div className="file-info"><b title={file.name}>{file.name}</b><span>{prettySize(file.size_bytes)} · {new Date(file.created_at).toLocaleDateString()}</span></div>
              <div className="file-actions"><button className="outline" onClick={() => download(file)}>Download</button><button className="danger-ghost" onClick={() => removeFile(file)}>Delete</button></div>
            </article>)}</div>}
        <footer className="page-footer">ONE SPACE · Private Personal Space beta <span>{prettySize(used)} stored · {images} images · {openTasks} open tasks</span></footer>
      </section>
    </main>
  </div>;
}
