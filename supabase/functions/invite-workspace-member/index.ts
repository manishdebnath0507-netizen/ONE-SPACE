import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const reply = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "Method not allowed." }, 405);

  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return reply({ error: "Please sign in again." }, 401);

    const { workspaceId, email, role, displayName } = await req.json();
    const normalizedEmail = String(email ?? "").trim().toLowerCase();
    const requestedRole = String(role ?? "");
    if (!workspaceId || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return reply({ error: "Enter a valid work email address." }, 400);
    }
    if (!["manager", "member"].includes(requestedRole)) {
      return reply({ error: "Only Manager or Employee invitations are allowed." }, 400);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const publishableKeys = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ??
      (publishableKeys ? JSON.parse(publishableKeys).default : undefined);
    const secretKeys = Deno.env.get("SUPABASE_SECRET_KEYS");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ??
      (secretKeys ? JSON.parse(secretKeys).default : undefined);
    if (!anonKey || !serviceKey) return reply({ error: "Workspace invitation service is not configured." }, 500);

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData, error: userError } = await userClient.auth.getUser();
    if (userError || !userData.user) return reply({ error: "Your session is invalid. Please sign in again." }, 401);
    if ((userData.user.email ?? "").toLowerCase() === normalizedEmail) {
      return reply({ error: "You cannot invite your own account." }, 400);
    }

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: workspace, error: workspaceError } = await admin
      .from("workspaces").select("id, owner_id, name").eq("id", workspaceId).maybeSingle();
    if (workspaceError || !workspace) return reply({ error: "Company workspace not found." }, 404);

    let authorized = workspace.owner_id === userData.user.id;
    if (!authorized) {
      const { data: membership } = await admin
        .from("workspace_members")
        .select("role")
        .eq("workspace_id", workspaceId)
        .eq("user_id", userData.user.id)
        .maybeSingle();
      authorized = membership?.role === "owner" || membership?.role === "admin";
    }
    if (!authorized) return reply({ error: "Only the company CEO can invite team members." }, 403);

    const origin = req.headers.get("origin") ?? "";
    const allowedOrigins = [
      "https://one-space-one-space4.vercel.app",
      "https://one-space-smoky.vercel.app",
      "http://localhost:3000",
    ];
    if (!allowedOrigins.includes(origin)) return reply({ error: "Invitation requested from an unapproved website." }, 403);

    const redirectTo = origin + "/auth/callback?next=%2Fdashboard%2Fwork";
    const cleanName = String(displayName ?? "").trim().slice(0, 100);
    const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(
      normalizedEmail,
      { redirectTo, data: { full_name: cleanName || normalizedEmail.split("@")[0] } },
    );
    if (inviteError || !invited.user) {
      return reply({ error: inviteError?.message ?? "The invitation could not be created. If this person already has an account, use the existing-account UUID option." }, 400);
    }

    const { error: memberError } = await admin.from("workspace_members").insert({
      workspace_id: workspaceId,
      user_id: invited.user.id,
      role: requestedRole,
      display_name: cleanName || null,
    });
    if (memberError) {
      return reply({ error: "The invitation email was created, but workspace membership could not be saved: " + memberError.message }, 500);
    }

    return reply({
      success: true,
      email: normalizedEmail,
      role: requestedRole,
      workspace: workspace.name,
      message: "Invitation sent. The member will appear in your team list.",
    });
  } catch (error) {
    return reply({ error: error instanceof Error ? error.message : "Unexpected invitation error." }, 500);
  }
});