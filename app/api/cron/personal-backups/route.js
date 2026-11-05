import { createClient } from "@supabase/supabase-js";
import { createHash, randomUUID } from "node:crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const TABLES = [
  "personal_entries","personal_contacts","personal_transactions","personal_subscriptions",
  "personal_memories","personal_password_vault","vault_settings","personal_notification_settings",
  "vault_folders","user_files","vault_files"
];
const BUCKETS = { user_files:"personal-files", vault_files:"personal-vault" };
const MAX_FILE = 50 * 1024 * 1024;
const MAX_TOTAL = 30 * 1024 * 1024;

function nextRun(frequency, from = new Date()) {
  const d = new Date(from);
  if (frequency === "daily") d.setUTCDate(d.getUTCDate() + 1);
  else if (frequency === "weekly") d.setUTCDate(d.getUTCDate() + 7);
  else d.setUTCMonth(d.getUTCMonth() + 1);
  d.setUTCHours(3, 0, 0, 0);
  return d.toISOString();
}
function sha256(buffer) { return createHash("sha256").update(buffer).digest("hex"); }

export async function GET(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  if (!url || !serviceKey) return Response.json({ error: "Server backup credentials are not configured." }, { status: 503 });
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const now = new Date().toISOString();
  const { data: schedules, error: scheduleError } = await admin.from("personal_scheduled_backups")
    .select("*").eq("enabled", true).lte("next_run_at", now).limit(25);
  if (scheduleError) return Response.json({ error: scheduleError.message }, { status: 500 });
  const results = [];
  for (const schedule of schedules || []) {
    const userId = schedule.user_id;
    let runId = null;
    try {
      const { data: run, error: runError } = await admin.from("personal_backup_runs")
        .insert({ user_id: userId, status: "started" }).select("id").single();
      if (runError) throw runError;
      runId = run.id;
      const fetched = await Promise.all(TABLES.map(async table => {
        const { data, error } = await admin.from(table).select("*").eq("user_id", userId);
        if (error) throw new Error(table + ": " + error.message);
        return [table, data || []];
      }));
      const records = Object.fromEntries(fetched);
      const files = [];
      let totalBytes = 0;
      if (schedule.include_files) {
        const source = [
          ...(records.user_files || []).map(row => ({ table:"user_files", row, bucket:BUCKETS.user_files })),
          ...(records.vault_files || []).map(row => ({ table:"vault_files", row, bucket:BUCKETS.vault_files }))
        ];
        for (const item of source) {
          if (Number(item.row.size_bytes || 0) > MAX_FILE) throw new Error(item.row.name + " exceeds the 50 MB per-file backup limit.");
          const { data, error } = await admin.storage.from(item.bucket).download(item.row.storage_path);
          if (error || !data) throw new Error("Could not read " + item.row.name + ": " + (error?.message || "file unavailable"));
          if (data.size > MAX_FILE) throw new Error(item.row.name + " exceeds the 50 MB per-file backup limit.");
          totalBytes += data.size;
          if (totalBytes > MAX_TOTAL) throw new Error("This account exceeds the 150 MB combined file-content backup limit.");
          const bytes = Buffer.from(await data.arrayBuffer());
          files.push({
            table:item.table, record_id:item.row.id, name:item.row.name,
            mime_type:item.row.original_mime_type || item.row.mime_type || "application/octet-stream",
            size_bytes:bytes.byteLength, sha256:sha256(bytes), content_base64:bytes.toString("base64")
          });
        }
      }
      const recordCount = fetched.reduce((n, [, rows]) => n + rows.length, 0);
      const payload = {
        product:"ONE SPACE", backup_version:4, created_at:new Date().toISOString(),
        records, files,
        backup_notice:"Scheduled private cloud backup. Password Vault and Private Vault data remain encrypted in their stored form."
      };
      const object = Buffer.from(JSON.stringify(payload), "utf8");
      if (object.byteLength > 240 * 1024 * 1024) throw new Error("Backup JSON exceeds the storage upload safety limit.");
      const path = userId + "/" + new Date().toISOString().replace(/[:.]/g, "-") + "-" + randomUUID() + ".json";
      const { error: uploadError } = await admin.storage.from("personal-backups").upload(path, object, {
        contentType:"application/json", upsert:false
      });
      if (uploadError) throw uploadError;
      const completedAt = new Date().toISOString();
      const { error: updateRunError } = await admin.from("personal_backup_runs").update({
        status:"completed", storage_path:path, record_count:recordCount,
        file_count:files.length, completed_at:completedAt
      }).eq("id", runId);
      if (updateRunError) throw updateRunError;
      const { error: updateScheduleError } = await admin.from("personal_scheduled_backups").update({
        last_run_at:completedAt, next_run_at:nextRun(schedule.frequency, new Date(completedAt)),
        updated_at:completedAt
      }).eq("user_id", userId);
      if (updateScheduleError) throw updateScheduleError;
      results.push({ user_id:userId, status:"completed", records:recordCount, files:files.length });
    } catch (error) {
      const failedAt = new Date().toISOString();
      if (runId) await admin.from("personal_backup_runs").update({
        status:"failed", error_message:String(error?.message || error).slice(0,1000), completed_at:failedAt
      }).eq("id", runId);
      await admin.from("personal_scheduled_backups").update({
        last_run_at:failedAt, next_run_at:nextRun(schedule.frequency, new Date(failedAt)), updated_at:failedAt
      }).eq("user_id", userId);
      results.push({ user_id:userId, status:"failed", error:String(error?.message || error) });
    }
  }
  return Response.json({ checked:(schedules || []).length, results });
}
