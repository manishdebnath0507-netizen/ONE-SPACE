import Link from "next/link";
export const metadata={title:"Offline · ONE SPACE",description:"ONE SPACE offline connection page."};
export default function OfflinePage(){
 return <main style={{minHeight:"100vh",display:"grid",placeItems:"center",padding:24,background:"var(--bg,#f5f7fb)"}}>
  <section style={{width:"min(100%,520px)",padding:32,borderRadius:24,background:"white",boxShadow:"0 12px 40px rgba(20,30,60,.08)",textAlign:"center"}}>
   <div style={{fontSize:38,marginBottom:12}}>◉</div>
   <p style={{fontSize:12,fontWeight:800,letterSpacing:2,color:"#64748b"}}>ONE SPACE · OFFLINE</p>
   <h1 style={{fontSize:30,margin:"10px 0"}}>You’re temporarily offline</h1>
   <p style={{lineHeight:1.7,color:"#64748b"}}>The app shell is available, but your private records need a secure connection. Reconnect to the internet to open your files, vaults, calendar and saved information.</p>
   <button onClick={()=>location.reload()} style={{marginTop:20,border:0,borderRadius:12,padding:"12px 20px",background:"#18213b",color:"white",fontWeight:700,cursor:"pointer"}}>Try again</button>
   <div style={{marginTop:18}}><Link href="/" style={{color:"#475569"}}>Return to ONE SPACE home</Link></div>
  </section>
 </main>;
}
