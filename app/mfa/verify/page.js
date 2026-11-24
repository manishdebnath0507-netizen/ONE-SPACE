"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {getSupabase} from "@/lib/supabase";

function safeNext(value){return value&&value.startsWith("/")&&!value.startsWith("//")?value:"/dashboard";}
export default function MfaVerify(){
 const router=useRouter();
 const [factor,setFactor]=useState(null),[code,setCode]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[loading,setLoading]=useState(true),[next,setNext]=useState("/dashboard");
 useEffect(()=>{let active=true;const run=async()=>{const sb=getSupabase();const params=new URLSearchParams(window.location.search);const target=safeNext(params.get("next"));setNext(target);const {data:{user}}=await sb.auth.getUser();if(!user){router.replace("/login");return;}const {data,error}=await sb.auth.mfa.listFactors();if(error){if(active){setError(error.message);setLoading(false);}return;}const verified=(data?.totp||[]).find(x=>x.status==="verified");if(!verified){router.replace(target);return;}if(active){setFactor(verified);setLoading(false);}};run();return()=>{active=false;};},[router]);
 async function submit(e){e.preventDefault();if(!factor||code.length!==6)return;setBusy(true);setError("");const sb=getSupabase();const {data:challenge,error:challengeError}=await sb.auth.mfa.challenge({factorId:factor.id});if(challengeError){setBusy(false);setError(challengeError.message);return;}const {error:verifyError}=await sb.auth.mfa.verify({factorId:factor.id,challengeId:challenge.id,code});setBusy(false);if(verifyError){setError("That code could not be verified. Check your authenticator app and try again.");return;}router.replace(next);}
 return <main className="auth-simple"><div className="auth-simple-card"><Link className="back-auth" href="/login">← Sign in</Link><div className="eyebrow">ACCOUNT SECURITY</div><h1>Verify it's you</h1>{loading?<p>Checking your security settings…</p>:factor?<><p>Enter the 6-digit code from your authenticator app to continue to ONE SPACE.</p><form className="auth-form" onSubmit={submit}><label>Authenticator code<input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={e=>setCode(e.target.value.replace(/[^0-9]/g,"").slice(0,6))} placeholder="000000" required/></label>{error&&<div className="form-error">{error}</div>}<button className="btn btn-primary btn-block" disabled={busy||code.length!==6}>{busy?"Verifying…":"Verify and continue"}</button></form><p className="auth-sub">You need access to the authenticator app connected to your account.</p></>:<p>Authenticator verification is unavailable. Please sign in again or contact support.</p>}</div></main>;
}
