"use client";
import Link from "next/link";
import { useState } from "react";
import { getSupabase } from "@/lib/supabase";

export default function Login() {
  const [email,setEmail]=useState(""); const [password,setPassword]=useState("");
  const [error,setError]=useState(""); const [busy,setBusy]=useState(false);
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const {error}=await getSupabase().auth.signInWithPassword({email,password});
      if(error) throw error; window.location.href="/dashboard";
    } catch(err) { setError(err.message || "Unable to sign in."); }
    finally { setBusy(false); }
  }
  return <main className="auth-shell"><Link className="brand" href="/">◈ ONE SPACE</Link><section className="auth-card">
    <div className="eyebrow">WELCOME BACK</div><h1>Your space is waiting.</h1><p className="muted">Sign in to continue to your Personal Space.</p>
    <form onSubmit={submit}><label>Email address</label><input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" required />
    <label>Password</label><input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Your password" required />
    {error && <p className="error">{error}</p>}<button className="primary full" disabled={busy}>{busy?"Signing in…":"Sign in"}</button></form>
    <p className="auth-foot">New to ONE SPACE? <Link href="/signup">Create an account</Link></p>
  </section><p className="fineprint">Your files stay private to your account.</p></main>;
}