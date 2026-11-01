"use client";
import Link from "next/link";
import { useState } from "react";
import { getSupabase } from "@/lib/supabase";

export default function Signup() {
  const [name,setName]=useState(""); const [email,setEmail]=useState(""); const [password,setPassword]=useState("");
  const [error,setError]=useState(""); const [notice,setNotice]=useState(""); const [busy,setBusy]=useState(false);
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const {data,error}=await getSupabase().auth.signUp({email,password,options:{data:{full_name:name},emailRedirectTo:`${window.location.origin}/auth/callback`}});
      if(error) throw error;
      if(data.session) window.location.href="/dashboard";
      else setNotice("Account created. Check your email to confirm your address, then sign in.");
    } catch(err) { setError(err.message || "Unable to create account."); }
    finally { setBusy(false); }
  }
  return <main className="auth-shell"><Link className="brand" href="/">◈ ONE SPACE</Link><section className="auth-card">
    <div className="eyebrow">GET STARTED</div><h1>Make room for everything.</h1><p className="muted">Create your private ONE SPACE account.</p>
    <form onSubmit={submit}><label>Your name</label><input value={name} onChange={e=>setName(e.target.value)} placeholder="Your name" required />
    <label>Email address</label><input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" required />
    <label>Password <span className="hint">(at least 8 characters)</span></label><input type="password" minLength="8" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Create a password" required />
    {error && <p className="error">{error}</p>}{notice && <p className="success">{notice}</p>}<button className="primary full" disabled={busy}>{busy?"Creating account…":"Create account"}</button></form>
    <p className="auth-foot">Already have an account? <Link href="/login">Sign in</Link></p>
  </section><p className="fineprint">Your files stay private to your account.</p></main>;
}