import {NextResponse} from "next/server";
import {createServerClient} from "@supabase/ssr";
const safeNext=v=>v&&v.startsWith("/")&&!v.startsWith("//")?v:"/dashboard";
export async function GET(request){
 const url=new URL(request.url),site=(process.env.NEXT_PUBLIC_SITE_URL||url.origin).replace(/\/$/,""),next=safeNext(url.searchParams.get("next"));
 const callbackKey=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!process.env.NEXT_PUBLIC_SUPABASE_URL||!callbackKey){
  return NextResponse.redirect(new URL("/auth/error?message="+encodeURIComponent("Authentication is not configured. Please try again later."),site));
 }
 const response=NextResponse.redirect(new URL(next,site));
 const supabase=createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL,callbackKey,{cookies:{getAll(){return request.cookies.getAll();},setAll(cookies){cookies.forEach(({name,value,options})=>response.cookies.set(name,value,options));}}});
 let error=null;const code=url.searchParams.get("code"),hash=url.searchParams.get("token_hash"),type=url.searchParams.get("type");
 if(code){const r=await supabase.auth.exchangeCodeForSession(code);error=r.error;}
 else if(hash&&type){const r=await supabase.auth.verifyOtp({token_hash:hash,type});error=r.error;}
 else error=new Error(url.searchParams.get("error_description")||"The verification link is incomplete or expired.");
 if(error){const failed=NextResponse.redirect(new URL("/auth/error?message="+encodeURIComponent(error.message),site));response.cookies.getAll().forEach(c=>failed.cookies.set(c));return failed;}
 return response;
}
