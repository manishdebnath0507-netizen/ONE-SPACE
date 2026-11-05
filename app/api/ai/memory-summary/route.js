import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return Response.json({ error:"Sign in to create a memory summary." }, { status:401 });
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return Response.json({ error:"AI summaries are not activated yet. Add OPENAI_API_KEY to Vercel server environment variables." }, { status:503 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publishable) return Response.json({ error:"Supabase server configuration is incomplete." }, { status:503 });
  const sb = createClient(url, publishable, { global:{ headers:{ Authorization:"Bearer "+token } }, auth:{ persistSession:false, autoRefreshToken:false } });
  const { data:{user}, error:userError } = await sb.auth.getUser(token);
  if (userError || !user) return Response.json({ error:"Your session is invalid. Sign in again." }, { status:401 });
  let body;
  try { body = await request.json(); } catch { return Response.json({ error:"Invalid request body." }, { status:400 }); }
  const start = body.start, end = body.end;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start || "") || !/^\d{4}-\d{2}-\d{2}$/.test(end || "") || start > end) {
    return Response.json({ error:"Choose a valid start and end date." }, { status:400 });
  }
  const [memories, entries] = await Promise.all([
    sb.from("personal_memories").select("title,content,category,memory_date,tags").eq("user_id",user.id).gte("memory_date",start).lte("memory_date",end).order("memory_date",{ascending:true}).limit(100),
    sb.from("personal_entries").select("kind,title,body,created_at,due_at,completed").eq("user_id",user.id).gte("created_at",start+"T00:00:00.000Z").lte("created_at",end+"T23:59:59.999Z").order("created_at",{ascending:true}).limit(100)
  ]);
  if (memories.error || entries.error) return Response.json({ error:(memories.error || entries.error).message }, { status:500 });
  const sources = { memories:memories.data || [], entries:entries.data || [] };
  const sourceCount = sources.memories.length + sources.entries.length;
  if (!sourceCount) return Response.json({ error:"No saved memories, tasks, notes or reminders were found in this date range." }, { status:400 });
  const sourceText = JSON.stringify(sources).slice(0,24000);
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method:"POST",
    headers:{ "Authorization":"Bearer "+apiKey, "Content-Type":"application/json" },
    body:JSON.stringify({
      model:process.env.OPENAI_MODEL || "gpt-4.1-mini",
      temperature:0.2,
      messages:[
        { role:"system", content:"You are ONE SPACE Memory Assistant. Summarize only the user-provided records. Do not infer facts that are not present. Write a clear, useful summary with short headings: Key memories, Current priorities, Important dates, and Open items. If a heading has no evidence, say none recorded. Do not reveal passwords or invent personal facts." },
        { role:"user", content:"Create a factual personal memory summary for "+start+" through "+end+". Here are the user's saved memories and entries in JSON:\n"+sourceText }
      ]
    })
  });
  const result = await response.json().catch(()=>({}));
  if (!response.ok) return Response.json({ error:result.error?.message || "The AI provider could not create the summary." }, { status:502 });
  const summary = result.choices?.[0]?.message?.content?.trim();
  if (!summary) return Response.json({ error:"The AI provider returned an empty summary." }, { status:502 });
  const { data:saved, error:saveError } = await sb.from("personal_memory_summaries").insert({
    user_id:user.id, period_start:start, period_end:end, summary,
    source_count:sourceCount, model_label:process.env.OPENAI_MODEL || "gpt-4.1-mini"
  }).select().single();
  if (saveError) return Response.json({ error:"Summary generated but could not be saved: "+saveError.message }, { status:500 });
  return Response.json({ summary:saved });
}
