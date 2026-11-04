"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { getSupabase } from "@/lib/supabase";

const BUCKET = "personal-vault";
const CATEGORIES = ["Identity", "Education", "Finance", "Legal", "Medical", "Personal", "Work", "Photos", "Other"];
const DEFAULT_FOLDER = "My files";
const VAULTS = [
  { id: "important", name: "Important Documents", description: "Keep identity cards, certificates, legal papers and essential records organised.", icon: "▤" },
  { id: "private", name: "Private Vault", description: "A separate encrypted space for files you do not want stored as ordinary documents.", icon: "◇" }
];
const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const unb64 = value => Uint8Array.from(atob(value), c => c.charCodeAt(0));
const fileSize = n => n < 1024 ? n + " B" : n < 1048576 ? (n / 1024).toFixed(1) + " KB" : (n / 1048576).toFixed(1) + " MB";
const safeName = name => name.replace(/[^a-zA-Z0-9._-]/g, "_");
async function deriveKey(passphrase, salt) {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 310000, hash: "SHA-256" }, material, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
function categoryFor(file) {
  const type = file.type || "";
  const name = file.name.toLowerCase();
  if (type.startsWith("image/")) return "Photos";
  if (type === "application/pdf" || name.endsWith(".pdf")) return "Legal";
  if (type.startsWith("audio/") || type.startsWith("video/")) return "Personal";
  if (/\.doc|\.xls|\.ppt|\.txt/.test(name)) return "Education";
  return "Other";
}

export default function VaultPage() {
  const sb = getSupabase();
  const [user, setUser] = useState(null);
  const [files, setFiles] = useState([]);
  const [savedFolders, setSavedFolders] = useState([]);
  const [settings, setSettings] = useState(null);
  const [active, setActive] = useState("important");
  const [folder, setFolder] = useState("All files");
  const [category, setCategory] = useState("All categories");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("newest");
  const [favoriteOnly, setFavoriteOnly] = useState(false);
  const [passphrase, setPassphrase] = useState("");
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [preview, setPreview] = useState(null);

  async function load() {
    const { data: { user: currentUser } } = await sb.auth.getUser();
    if (!currentUser) { window.location.href = "/login"; return; }
    setUser(currentUser);
    const [{ data, error }, { data: vaultSettings, error: settingsError }, { data: folderRows, error: folderError }] = await Promise.all([
      sb.from("vault_files").select("*").order("created_at", { ascending: false }),
      sb.from("vault_settings").select("*").maybeSingle(),
      sb.from("vault_folders").select("*").order("name")
    ]);
    if (error) setNotice("Could not load vault files: " + error.message);
    else setFiles(data || []);
    if (!settingsError) setSettings(vaultSettings || null);
    if (!folderError) setSavedFolders(folderRows || []);
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  const activeFiles = files.filter(file => file.vault_type === active);
  const folders = useMemo(() => [DEFAULT_FOLDER, ...Array.from(new Set([...savedFolders.filter(f => f.vault_type === active).map(f => f.name), ...activeFiles.map(f => f.folder_name || DEFAULT_FOLDER)].filter(f => f !== DEFAULT_FOLDER))).sort()], [activeFiles, savedFolders, active]);
  const visibleFiles = useMemo(() => {
    let list = activeFiles.filter(file => (folder === "All files" || (file.folder_name || DEFAULT_FOLDER) === folder)
      && (category === "All categories" || (file.category || "Other") === category)
      && (!favoriteOnly || file.is_favorite)
      && (file.name || "").toLowerCase().includes(query.toLowerCase()));
    return list.sort((a, b) => sort === "oldest" ? new Date(a.created_at) - new Date(b.created_at)
      : sort === "name" ? a.name.localeCompare(b.name)
      : sort === "largest" ? (b.size_bytes || 0) - (a.size_bytes || 0)
      : new Date(b.created_at) - new Date(a.created_at));
  }, [activeFiles, folder, category, favoriteOnly, query, sort]);
  const count = type => files.filter(f => f.vault_type === type).length;

  function switchVault(id) {
    if (id !== "private" && isUnlocked) { setIsUnlocked(false); setPassphrase(""); if (preview?.url) URL.revokeObjectURL(preview.url); setPreview(null); }
    setActive(id); setFolder("All files"); setCategory("All categories"); setFavoriteOnly(false); setQuery("");
    if (id === "private" && !isUnlocked) setNotice("Private Vault is locked. Enter your passphrase to open it.");
    else setNotice("");
  }

  async function unlockVault(e) {
    e.preventDefault();
    if (!passphrase || passphrase.length < 12) { setNotice("Use a passphrase with at least 12 characters."); return; }
    setBusy(true); setNotice("");
    try {
      if (settings) {
        const key = await deriveKey(passphrase, unb64(settings.verification_salt));
        const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(settings.verification_iv) }, key, unb64(settings.verification_ciphertext));
        if (new TextDecoder().decode(plain) !== "ONE_SPACE_PRIVATE_VAULT_V1") throw new Error("Incorrect passphrase.");
      } else {
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const key = await deriveKey(passphrase, salt);
        const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode("ONE_SPACE_PRIVATE_VAULT_V1"));
        const { error } = await sb.from("vault_settings").insert({ user_id: user.id, verification_salt: b64(salt), verification_iv: b64(iv), verification_ciphertext: b64(encrypted) });
        if (error) throw error;
        await load();
        setNotice("Your Private Vault passphrase is set. Keep it safe: it cannot be reset by ONE SPACE.");
      }
      setIsUnlocked(true);
    } catch (err) { setNotice(err.message || "Could not unlock Private Vault."); }
    finally { setBusy(false); }
  }

  function lockVault() {
    if (preview?.url) URL.revokeObjectURL(preview.url);
    setIsUnlocked(false); setPassphrase(""); setPreview(null);
    setNotice("Private Vault locked. Your encrypted files remain encrypted.");
  }

  useEffect(() => {
    if (!isUnlocked || active !== "private") return;
    let timer;
    const reset = () => { window.clearTimeout(timer); timer = window.setTimeout(() => lockVault(), 5 * 60 * 1000); };
    const events = ["pointerdown", "keydown", "mousemove", "touchstart"];
    const onVisibility = () => { if (document.visibilityState === "hidden") lockVault(); };
    events.forEach(name => window.addEventListener(name, reset, { passive: true }));
    document.addEventListener("visibilitychange", onVisibility);
    reset();
    return () => { window.clearTimeout(timer); events.forEach(name => window.removeEventListener(name, reset)); document.removeEventListener("visibilitychange", onVisibility); };
  }, [isUnlocked, active]);

  async function uploadFiles(event) {
    const selected = Array.from(event.target.files || []);
    event.target.value = "";
    if (!selected.length || !user) return;
    if (active === "private" && !isUnlocked) { setNotice("Unlock Private Vault before adding files."); return; }
    setBusy(true); setNotice("");
    try {
      for (const file of selected) {
        if (file.size > 49 * 1024 * 1024) throw new Error(file.name + " is too large. Encrypted uploads must be below 49 MB.");
        let stored = file, encrypted = false, saltText = null, ivText = null;
        if (active === "private") {
          const salt = crypto.getRandomValues(new Uint8Array(16));
          const iv = crypto.getRandomValues(new Uint8Array(12));
          const key = await deriveKey(passphrase, salt);
          stored = new Blob([await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, await file.arrayBuffer())], { type: "application/octet-stream" });
          encrypted = true; saltText = b64(salt); ivText = b64(iv);
        }
        const path = user.id + "/" + active + "/" + crypto.randomUUID() + "-" + safeName(file.name);
        const uploaded = await sb.storage.from(BUCKET).upload(path, stored, { contentType: encrypted ? "application/octet-stream" : (file.type || "application/octet-stream") });
        if (uploaded.error) throw uploaded.error;
        const row = await sb.from("vault_files").insert({
          user_id: user.id, vault_type: active, name: file.name, storage_path: path,
          mime_type: encrypted ? "application/octet-stream" : (file.type || "application/octet-stream"),
          original_mime_type: file.type || "application/octet-stream", size_bytes: stored.size,
          is_encrypted: encrypted, encryption_salt: saltText, encryption_iv: ivText,
          folder_name: folder === "All files" ? DEFAULT_FOLDER : folder,
          category: categoryFor(file), is_favorite: false, updated_at: new Date().toISOString()
        });
        if (row.error) { await sb.storage.from(BUCKET).remove([path]); throw row.error; }
      }
      setNotice(selected.length + " file(s) added successfully.");
      await load();
    } catch (err) { setNotice(err.message || "Upload failed."); }
    finally { setBusy(false); }
  }

  async function getFileBlob(file) {
    const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(file.storage_path, 60);
    if (error) throw error;
    const response = await fetch(data.signedUrl);
    if (!response.ok) throw new Error("Could not retrieve this file.");
    const buffer = await response.arrayBuffer();
    if (!file.is_encrypted) return new Blob([buffer], { type: file.original_mime_type || file.mime_type || "application/octet-stream" });
    if (!isUnlocked || !passphrase) throw new Error("Unlock Private Vault first.");
    const key = await deriveKey(passphrase, unb64(file.encryption_salt));
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(file.encryption_iv) }, key, buffer);
    return new Blob([plain], { type: file.original_mime_type || "application/octet-stream" });
  }

  async function downloadFile(file) {
    setBusy(true);
    try {
      const blob = await getFileBlob(file);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a"); anchor.href = url; anchor.download = file.name;
      document.body.appendChild(anchor); anchor.click(); anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      setNotice("Download ready: " + file.name);
    } catch (err) { setNotice(err.message || "Could not download this file."); }
    finally { setBusy(false); }
  }

  async function previewFile(file) {
    setBusy(true);
    try {
      const blob = await getFileBlob(file);
      if (!(blob.type.startsWith("image/") || blob.type === "application/pdf" || blob.type.startsWith("text/"))) {
        setNotice("Preview is available for images, PDFs and text files. Download this file to open it.");
      } else {
        const url = URL.createObjectURL(blob);
        setPreview({ name: file.name, url });
      }
    } catch (err) { setNotice(err.message || "Could not preview this file."); }
    finally { setBusy(false); }
  }

  async function updateFile(file, patch) {
    const { error } = await sb.from("vault_files").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", file.id);
    if (error) setNotice(error.message);
    else { setFiles(current => current.map(item => item.id === file.id ? { ...item, ...patch } : item)); setNotice("File details updated."); }
  }

  async function createFolder() {
    const name = window.prompt("Enter a folder name (maximum 40 characters):");
    if (!name || !name.trim()) return;
    const clean = name.trim().slice(0, 40);
    if (folders.includes(clean)) { setNotice("That folder already exists."); return; }
    const { error } = await sb.from("vault_folders").insert({ user_id: user.id, vault_type: active, name: clean });
    if (error) { setNotice(error.message); return; }
    setSavedFolders(current => [...current, { user_id: user.id, vault_type: active, name: clean }]);
    setFolder(clean); setNotice("Folder created. Add files while this folder is selected.");
  }

  async function deleteFile(file) {
    if (!window.confirm("Permanently delete “" + file.name + "”? This cannot be undone.")) return;
    setBusy(true);
    const { error: storageError } = await sb.storage.from(BUCKET).remove([file.storage_path]);
    if (storageError) { setNotice(storageError.message); setBusy(false); return; }
    const { error } = await sb.from("vault_files").delete().eq("id", file.id);
    if (error) setNotice(error.message);
    else { setFiles(current => current.filter(item => item.id !== file.id)); setNotice("File permanently deleted."); }
    setBusy(false);
  }

  async function secureLegacyFile(file) {
    if (!isUnlocked) { setNotice("Unlock Private Vault first."); return; }
    if (!window.confirm("Encrypt this existing file now? The original stored copy will be replaced by an encrypted copy.")) return;
    setBusy(true);
    try {
      const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(file.storage_path, 60);
      if (error) throw error;
      const response = await fetch(data.signedUrl); if (!response.ok) throw new Error("Could not retrieve the original file.");
      const original = await response.arrayBuffer();
      const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
      const key = await deriveKey(passphrase, salt);
      const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, original);
      const replacement = new Blob([encrypted], { type: "application/octet-stream" });
      const newPath = user.id + "/private/" + crypto.randomUUID() + "-" + safeName(file.name);
      const { error: uploadError } = await sb.storage.from(BUCKET).upload(newPath, replacement, { contentType: "application/octet-stream" });
      if (uploadError) throw uploadError;
      const { error: rowError } = await sb.from("vault_files").update({ storage_path: newPath, is_encrypted: true, encryption_salt: b64(salt), encryption_iv: b64(iv), original_mime_type: file.original_mime_type || file.mime_type, mime_type: "application/octet-stream", size_bytes: replacement.size, updated_at: new Date().toISOString() }).eq("id", file.id);
      if (rowError) { await sb.storage.from(BUCKET).remove([newPath]); throw rowError; }
      await sb.storage.from(BUCKET).remove([file.storage_path]);
      setFiles(current => current.map(item => item.id === file.id ? { ...item, storage_path: newPath, is_encrypted: true, encryption_salt: b64(salt), encryption_iv: b64(iv), original_mime_type: file.original_mime_type || file.mime_type, mime_type: "application/octet-stream", size_bytes: replacement.size } : item));
      setNotice("Existing file encrypted. Download it once to verify the encrypted copy.");
    } catch (err) { setNotice(err.message || "Could not encrypt this file."); }
    finally { setBusy(false); }
  }

  const privateLocked = active === "private" && !isUnlocked;

  return <main className="page-content vault-page">
    <div className="content-heading vault-heading">
      <div><div className="eyebrow">PERSONAL SPACE · SECURE STORAGE</div><h2>Your Vaults</h2><p>A private place for important records and sensitive files.</p></div>
      <Link href="/dashboard" className="text-action">← Back to Personal Space</Link>
    </div>

    <div className="vault-security-banner">
      <div className="vault-security-icon">⌑</div>
      <div><b>Your files. Your keys. Your control.</b><p>Private Vault encrypts files in your browser with AES-GCM before upload. ONE SPACE does not store your passphrase. Losing it means losing access to encrypted files.</p></div>
      <span className="vault-security-chip">AES-256-GCM</span>
    </div>

    {notice && <div className="toast-note" role="status">{notice}<button onClick={() => setNotice("")}>×</button></div>}

    <div className="vault-cards">
      {VAULTS.map(v => <button key={v.id} onClick={() => switchVault(v.id)} className={"vault-card " + (active === v.id ? "selected" : "")}>
        <div className="vault-card-top"><span className="vault-card-icon">{v.icon}</span><span className="vault-card-count">{count(v.id)} FILES</span></div>
        <h3>{v.name}</h3><p>{v.description}</p>
        <span className="vault-card-link">{active === v.id ? "Currently selected" : "Open vault"} <span>→</span></span>
      </button>)}
    </div>

    <section className="vault-workspace">
      <div className="vault-workspace-head">
        <div><div className="eyebrow">{active === "private" ? "ENCRYPTED STORAGE" : "PERSONAL RECORDS"}</div><h3>{VAULTS.find(v => v.id === active).name}</h3><p>{active === "private" ? "Files are encrypted before leaving this device." : "Organise and find your essential documents."}</p></div>
        {active === "private" && isUnlocked && <button className="vault-lock-button" onClick={lockVault}>♧ Lock vault</button>}
      </div>

      {privateLocked ? <form className="vault-unlock-panel" onSubmit={unlockVault}>
        <div className="vault-lock-art">◇</div><div className="eyebrow">PRIVATE VAULT IS LOCKED</div><h3>{settings ? "Welcome back" : "Set your vault passphrase"}</h3>
        <p>{settings ? "Enter your passphrase to decrypt and access your private files." : "Create a strong passphrase. Use at least 12 characters and save it somewhere safe."}</p>
        <input type="password" value={passphrase} onChange={e => setPassphrase(e.target.value)} autoComplete="current-password" placeholder="Your private vault passphrase" minLength={12}/>
        <button className="btn btn-primary" disabled={busy}>{busy ? "Please wait…" : settings ? "Unlock Private Vault" : "Create passphrase & open vault"}</button>
        <small>Passphrase is checked locally. It is never sent to ONE SPACE as readable text.</small>
      </form> : <>
        <div className="vault-toolbar">
          <div className="vault-search"><span>⌕</span><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search files by name…"/></div>
          <div className="vault-toolbar-actions">
            <button className={"vault-filter-button " + (favoriteOnly ? "active" : "")} onClick={() => setFavoriteOnly(!favoriteOnly)}>☆ Favourites</button>
            <button className="vault-filter-button" onClick={createFolder}>＋ New folder</button>
            <label className="btn btn-primary vault-upload">{busy ? "Working…" : "＋ Add files"}<input type="file" multiple onChange={uploadFiles} disabled={busy} /></label>
          </div>
        </div>
        <div className="vault-filters">
          <label>Folder<select value={folder} onChange={e => setFolder(e.target.value)}><option>All files</option>{folders.map(f => <option key={f}>{f}</option>)}</select></label>
          <label>Category<select value={category} onChange={e => setCategory(e.target.value)}><option>All categories</option>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></label>
          <label>Sort by<select value={sort} onChange={e => setSort(e.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="name">Name A–Z</option><option value="largest">Largest first</option></select></label>
          <span className="vault-result-count">{visibleFiles.length} item(s)</span>
        </div>

        {loading ? <div className="empty-state">Loading your vault…</div> : visibleFiles.length === 0 ? <div className="vault-empty"><div>◇</div><b>No files found here</b><p>Upload files or change the folder and filters.</p></div> :
          <div className="vault-file-grid">{visibleFiles.map(file => <article className="vault-file-card" key={file.id}>
            <div className="vault-file-top"><div className="vault-file-type">{(file.name.split(".").pop() || "FILE").slice(0, 4).toUpperCase()}</div><button className={"vault-fav " + (file.is_favorite ? "on" : "")} title="Toggle favourite" onClick={() => updateFile(file, { is_favorite: !file.is_favorite })}>{file.is_favorite ? "★" : "☆"}</button></div>
            <b className="vault-file-name" title={file.name}>{file.name}</b>
            <div className="vault-file-meta">{file.category || "Other"} · {file.folder_name || DEFAULT_FOLDER}</div>
            <div className="vault-file-meta">{fileSize(file.size_bytes || 0)} · {new Date(file.created_at).toLocaleDateString()}</div>
            <div className="vault-file-badges"><span className={file.is_encrypted ? "encrypted" : "not-encrypted"}>{file.is_encrypted ? "● Encrypted" : "● Not encrypted"}</span></div>
            <div className="vault-file-actions">
              <button onClick={() => previewFile(file)} disabled={busy}>Preview</button><button onClick={() => downloadFile(file)} disabled={busy}>Download</button>
              <button title="Change folder" onClick={() => { const next = window.prompt("Move to folder:", file.folder_name || DEFAULT_FOLDER); if (next && next.trim()) updateFile(file, { folder_name: next.trim().slice(0, 40) }); }}>Move</button>
              <button title="Rename file" onClick={() => { const next = window.prompt("New file name:", file.name); if (next && next.trim()) updateFile(file, { name: next.trim().slice(0, 180) }); }}>Rename</button><button title="Change category" onClick={() => { const next = window.prompt("Category: " + CATEGORIES.join(", "), file.category || "Other"); if (next && CATEGORIES.includes(next)) updateFile(file, { category: next }); }}>Tag</button>
              {!file.is_encrypted && active === "private" && <button className="vault-secure-action" onClick={() => secureLegacyFile(file)} disabled={busy}>Encrypt</button>}
              <button className="vault-delete" onClick={() => deleteFile(file)} disabled={busy}>Delete</button>
            </div>
          </article>)}</div>
        }
        {active === "private" && files.some(f => f.vault_type === "private" && !f.is_encrypted) && <div className="vault-warning"><b>Some older files are not encrypted yet.</b><p>Use the Encrypt action on each old file. Confirm it downloads correctly after encryption before relying on it as your only copy.</p></div>}
      </>}
    </section>

    {preview && <div className="vault-preview-backdrop" onClick={() => { URL.revokeObjectURL(preview.url); setPreview(null); }}>
      <section className="vault-preview-modal" onClick={e => e.stopPropagation()}><div><b>{preview.name}</b><button onClick={() => { URL.revokeObjectURL(preview.url); setPreview(null); }}>×</button></div>
        {preview.name.toLowerCase().endsWith(".pdf") ? <iframe src={preview.url} title={preview.name}/> : preview.url && (preview.name.match(/\.(png|jpe?g|gif|webp|bmp)$/i) ? <img src={preview.url} alt={preview.name}/> : <iframe src={preview.url} title={preview.name}/>)}
      </section>
    </div>}
  </main>;
}
