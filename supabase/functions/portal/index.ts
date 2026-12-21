import {
  corsHeaders,
  db,
  env,
  fail,
  hash,
  json,
  logEvent,
  portalSession,
  randomToken,
  requestToken,
  storageObject,
  supabaseUrl,
} from "../_shared/common.ts";

const keyPattern = /^REZZX-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;
const sessionLifetimeMs = 7 * 24 * 60 * 60 * 1000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

async function checkTurnstile(token: string, ip: string) {
  const form = new URLSearchParams({
    secret: env("TURNSTILE_SECRET_KEY"),
    response: token,
  });
  if (ip !== "unknown") form.set("remoteip", ip);
  const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form,
    signal: AbortSignal.timeout(8000),
  });
  const result = await response.json();
  return response.ok && result.success === true;
}

async function login(request: Request) {
  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!isRecord(parsed)) return fail("Enter a valid access key.", 400);
    body = parsed;
  } catch {
    return fail("Enter a valid access key.", 400);
  }

  const keyText = typeof body.key === "string" ? body.key.trim().toUpperCase() : "";
  const deviceId = typeof body.deviceId === "string" ? body.deviceId : "";
  const deviceLabel = typeof body.deviceLabel === "string" ? body.deviceLabel : "Browser device";
  const captchaToken = typeof body.turnstileToken === "string" ? body.turnstileToken : "";
  if (
    !keyPattern.test(keyText) || !/^[a-zA-Z0-9-]{16,80}$/.test(deviceId) ||
    !captchaToken || captchaToken.length > 4096
  ) return fail("Enter a valid access key and complete verification.", 400);

  const ip = request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const fingerprint = await hash(`${ip}:${deviceId}`);
  const rateResult = await db("rpc/consume_login_attempt", { method: "POST", body: { p_fingerprint: fingerprint } });
  if (rateResult !== true) return fail("Too many attempts. Try again in 15 minutes.", 429);

  if (!await checkTurnstile(captchaToken, ip)) return fail("Verification failed. Please try again.", 403);

  const keyHash = await hash(keyText);
  const matches = await db(
    "access_keys",
    { query: `?key_hash=eq.${keyHash}&select=id,status,expires_at,key_last4,prefix&limit=1` },
  ) as Array<{ id: string; status: string; expires_at: string; key_last4: string; prefix: string }>;
  const accessKey = matches?.[0];
  if (!accessKey || accessKey.status !== "active" || Date.parse(accessKey.expires_at) <= Date.now()) {
    return fail("That key is invalid, revoked, or expired.", 401);
  }

  const bound = await db("rpc/bind_access_key_device", {
    method: "POST",
    body: {
      p_key_id: accessKey.id,
      p_device_id: deviceId,
      p_device_label: deviceLabel.slice(0, 160),
    },
  });
  if (bound !== true) return fail("This key is bound to another device. Contact an administrator to reset it.", 403);

  const token = randomToken();
  const subscriptionToken = randomToken();
  const expiresAt = new Date(Math.min(Date.now() + sessionLifetimeMs, Date.parse(accessKey.expires_at)));
  await db("portal_sessions", {
    method: "POST",
    body: {
      key_id: accessKey.id,
      token_hash: await hash(token),
      subscription_hash: await hash(subscriptionToken),
      device_id: deviceId,
      expires_at: expiresAt.toISOString(),
    },
    headers: { Prefer: "return=minimal" },
  });
  await logEvent(accessKey.id, "login");
  return json({
    token,
    subscriptionToken,
    expiresAt: accessKey.expires_at,
    sessionExpiresAt: expiresAt.toISOString(),
    maskedKey: `REZZX-${accessKey.prefix}-••••-${accessKey.key_last4}`,
  });
}

async function getFiles(keyId: string) {
  const assignments = await db(
    "key_file_assignments",
    { query: `?key_id=eq.${encodeURIComponent(keyId)}&select=file_id` },
  ) as Array<{ file_id: string }>;
  if (!assignments.length) return [];
  const ids = assignments.map((item) => item.file_id);
  const filter = `(${ids.map((id) => `"${id}"`).join(",")})`;
  return await db(
    "config_files",
    {
      query: `?id=in.${encodeURIComponent(filter)}&published=eq.true&uploaded=eq.true&select=id,display_name,category,server_region,enabled&order=display_name`,
    },
  ) as Array<Record<string, unknown>>;
}

function regionMatches(fileRegion: unknown, requested: string) {
  return fileRegion === "all" || fileRegion === requested;
}

async function findAssignedFile(keyId: string, fileId: string, region: string) {
  const assignment = await db(
    "key_file_assignments",
    { query: `?key_id=eq.${encodeURIComponent(keyId)}&file_id=eq.${encodeURIComponent(fileId)}&select=file_id&limit=1` },
  ) as Array<{ file_id: string }>;
  if (!assignment.length) return null;
  const files = await db(
    "config_files",
    { query: `?id=eq.${encodeURIComponent(fileId)}&published=eq.true&uploaded=eq.true&enabled=eq.true&select=id,storage_path,display_name,server_region&limit=1` },
  ) as Array<Record<string, unknown>>;
  const file = files?.[0];
  return file && regionMatches(file.server_region, region) ? file : null;
}

async function serveSubscription(request: Request, url: URL) {
  const subscriptionToken = url.searchParams.get("token") ?? "";
  const fileId = url.searchParams.get("file_id") ?? "";
  const region = url.searchParams.get("server") ?? "india";
  if (
    !subscriptionToken || subscriptionToken.length > 256 || !fileId ||
    !["india", "frankfurt", "singapore"].includes(region)
  ) {
    return fail("Invalid subscription URL.", 400);
  }

  const tokenHash = await hash(subscriptionToken);
  const sessions = await db(
    "portal_sessions",
    { query: `?subscription_hash=eq.${tokenHash}&select=id,key_id,device_id,expires_at&limit=1` },
  ) as Array<{ id: string; key_id: string; device_id: string; expires_at: string }>;
  const session = sessions?.[0];
  if (!session || Date.parse(session.expires_at) <= Date.now()) return fail("Subscription expired. Sign in again.", 401);
  const validated = await portalSessionForId(session);
  if (!validated) return fail("Subscription expired or access was revoked.", 401);
  const file = await findAssignedFile(session.key_id, fileId, region);
  if (!file) return fail("This configuration is no longer available.", 404);
  const fileResponse = await storageObject(String(file.storage_path));
  if (!fileResponse.ok) return fail("The configuration file could not be loaded.", 502);
  await logEvent(session.key_id, "subscription_fetch");
  return new Response(fileResponse.body, {
    status: 200,
    headers: {
      ...corsHeaders,
      "Content-Type": fileResponse.headers.get("Content-Type") ?? "application/octet-stream",
      "Content-Disposition": `inline; filename="${String(file.display_name).replace(/[^a-zA-Z0-9_-]/g, "_")}.conf"`,
      "Cache-Control": "no-store, private",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

async function portalSessionForId(session: { id: string; key_id: string; device_id: string; expires_at: string }) {
  if (Date.parse(session.expires_at) <= Date.now()) return null;
  const keys = await db(
    "access_keys",
    { query: `?id=eq.${encodeURIComponent(session.key_id)}&select=id,status,expires_at,bound_device_id&limit=1` },
  ) as Array<{ id: string; status: string; expires_at: string; bound_device_id: string }>;
  const key = keys?.[0];
  return key && key.status === "active" && Date.parse(key.expires_at) > Date.now() &&
      key.bound_device_id === session.device_id ? key : null;
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const url = new URL(request.url);
    if (request.method === "GET" && url.searchParams.get("action") === "subscription") {
      return await serveSubscription(request, url);
    }

    const action = url.searchParams.get("action") ?? "";
    if (request.method === "POST" && action === "login") return await login(request);

    const token = requestToken(request);
    const validated = await portalSession(token);
    if (!validated) return fail("Your session expired or access was revoked. Sign in again.", 401);

    if (request.method === "GET" && action === "me") {
      return json({
        expiresAt: validated.key.expires_at,
        sessionExpiresAt: validated.session.expires_at,
        maskedKey: `REZZX-${validated.key.prefix}-••••-${validated.key.key_last4}`,
        files: await getFiles(validated.key.id),
      });
    }

    if (request.method === "POST" && action === "download") {
      const body: unknown = await request.json();
      if (!isRecord(body) || typeof body.fileId !== "string") return fail("Choose a configuration.", 400);
      const server = String(body.server ?? "india");
      if (!["india", "frankfurt", "singapore"].includes(server)) return fail("Choose a valid server.", 400);
      const file = await findAssignedFile(validated.key.id, body.fileId, server);
      if (!file) return fail("This configuration is not available for your key.", 404);
      const signed = await fetch(`${supabaseUrl()}/storage/v1/object/sign/private-configs/${file.storage_path}`, {
        method: "POST",
        headers: {
          apikey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
          Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ expiresIn: 60 }),
      });
      if (!signed.ok) return fail("The configuration download could not be prepared.", 502);
      const result = await signed.json();
      await logEvent(validated.key.id, "config_download");
      const path = String(result.signedURL ?? result.signedUrl ?? "");
      return json({ url: path.startsWith("http") ? path : `${supabaseUrl()}/storage/v1${path}` });
    }

    if (request.method === "POST" && action === "logout") {
      await db("portal_sessions", {
        method: "DELETE",
        query: `?id=eq.${encodeURIComponent(validated.session.id)}`,
      });
      return json({ ok: true });
    }

    return fail("Unknown action.", 404);
  } catch (error) {
    console.error("Portal request failed", error);
    const message = error instanceof Error && error.message.startsWith("Missing server configuration:")
      ? error.message
      : "The service is temporarily unavailable.";
    return fail(message, 500);
  }
});
