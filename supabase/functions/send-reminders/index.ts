import * as webpush from "jsr:@negrel/webpush@0.5.0";
import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const VAPID_JSON = Deno.env.get("VAPID_KEYS_JSON") ?? "";
const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT") ?? "mailto:admin@example.com";

function inQuietHours(settings: any, now: Date) {
  if (!settings?.quiet_hours_enabled) return false;
  let timezone = settings.timezone || "Asia/Kolkata";
  let parts: Record<string,string> = {};
  try {
    for (const part of new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone, hour:"2-digit", minute:"2-digit", hourCycle:"h23"
    }).formatToParts(now)) parts[part.type] = part.value;
  } catch { timezone = "UTC"; for (const part of new Intl.DateTimeFormat("en-GB",{timeZone:timezone,hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(now)) parts[part.type]=part.value; }
  const minutes = Number(parts.hour || 0) * 60 + Number(parts.minute || 0);
  const parse = (v: string) => { const [h,m] = (v || "00:00").split(":").map(Number); return h*60+(m||0); };
  const start = parse(settings.quiet_start), end = parse(settings.quiet_end);
  if (start === end) return true;
  return start < end ? minutes >= start && minutes < end : minutes >= start || minutes < end;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return Response.json({error:"POST required"}, {status:405});
  if (!SERVICE_KEY || req.headers.get("authorization") !== "Bearer " + SERVICE_KEY) {
    return Response.json({error:"Unauthorized"}, {status:401});
  }
  if (!SUPABASE_URL || !VAPID_JSON) {
    return Response.json({error:"VAPID_KEYS_JSON or Supabase function environment is missing."}, {status:503});
  }
  let vapidKeys: CryptoKeyPair;
  let appServer: webpush.ApplicationServer;
  try {
    vapidKeys = await webpush.importVapidKeys(JSON.parse(VAPID_JSON), {extractable:false});
    appServer = await webpush.ApplicationServer.new({contactInformation:VAPID_SUBJECT,vapidKeys});
  } catch (error) {
    return Response.json({error:"VAPID key configuration is invalid: "+String(error)}, {status:503});
  }
  const admin = createClient(SUPABASE_URL, SERVICE_KEY, {auth:{persistSession:false,autoRefreshToken:false}});
  const now = new Date();
  const from = new Date(now.getTime() - 7*24*60*60*1000).toISOString();
  const until = new Date(now.getTime() + 60*60*1000).toISOString();
  const {data:entries,error:entriesError} = await admin.from("personal_entries")
    .select("id,user_id,title,due_at,completed")
    .eq("completed",false).not("due_at","is",null)
    .gte("due_at",from).lte("due_at",until).order("due_at",{ascending:true}).limit(500);
  if (entriesError) return Response.json({error:entriesError.message},{status:500});
  const settingsCache = new Map<string,any>();
  const subscriptionsCache = new Map<string,any[]>();
  let sent = 0, skipped = 0, failed = 0;
  for (const entry of entries || []) {
    const due = new Date(entry.due_at);
    const alertType = due.getTime() <= now.getTime() ? "overdue" : "upcoming";
    let settings = settingsCache.get(entry.user_id);
    if (settings === undefined) {
      const {data} = await admin.from("personal_notification_settings").select("*").eq("user_id",entry.user_id).maybeSingle();
      settings = data || {};
      settingsCache.set(entry.user_id,settings);
    }
    if (alertType === "upcoming" && settings.upcoming_alerts_enabled === false) { skipped++; continue; }
    if (alertType === "overdue" && settings.overdue_alerts_enabled === false) { skipped++; continue; }
    if (inQuietHours(settings,now)) { skipped++; continue; }
    const {data:existing} = await admin.from("personal_push_deliveries").select("id")
      .eq("user_id",entry.user_id).eq("entry_id",entry.id).eq("due_at",entry.due_at).eq("alert_type",alertType).maybeSingle();
    if (existing) { skipped++; continue; }
    let subscriptions = subscriptionsCache.get(entry.user_id);
    if (subscriptions === undefined) {
      const {data} = await admin.from("personal_push_subscriptions").select("*").eq("user_id",entry.user_id);
      subscriptions = data || [];
      subscriptionsCache.set(entry.user_id,subscriptions);
    }
    if (!subscriptions.length) { skipped++; continue; }
    let delivered = 0;
    for (const sub of subscriptions) {
      try {
        const subscriber = appServer.subscribe({endpoint:sub.endpoint,keys:{p256dh:sub.p256dh,auth:sub.auth_key}});
        await subscriber.pushTextMessage(JSON.stringify({
          title:alertType === "overdue" ? "ONE SPACE · Overdue reminder" : "ONE SPACE · Upcoming reminder",
          body:entry.title || "You have a reminder due.",
          url:"/dashboard/calendar",
          tag:"one-space-"+entry.id+"-"+alertType
        }), {});
        delivered++;
        await admin.from("personal_push_subscriptions").update({last_used_at:now.toISOString()}).eq("id",sub.id);
      } catch (error) {
        const status = Number((error as any)?.status ?? (error as any)?.statusCode ?? 0);
        if (status === 404 || status === 410) {
          await admin.from("personal_push_subscriptions").delete().eq("id",sub.id);
        } else {
          failed++;
        }
      }
    }
    if (delivered > 0) {
      await admin.from("personal_push_deliveries").insert({user_id:entry.user_id,entry_id:entry.id,due_at:entry.due_at,alert_type:alertType});
      sent += delivered;
    }
  }
  return Response.json({checked:(entries||[]).length,sent,skipped,failed,at:now.toISOString()});
});
