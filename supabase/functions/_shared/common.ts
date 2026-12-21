export const corsHeaders = {
  "Access-Control-Allow-Origin": Deno.env.get("ALLOWED_ORIGIN") || "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
};

export function json(data: unknown, status = 200, extraHeaders: HeadersInit = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", ...extraHeaders },
  });
}

export function fail(message: string, status = 400) {
  return json({ error: message }, status);
}

export function env(name: string) {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing server configuration: ${name}`);
  return value;
}

export function supabaseUrl() {
  return env("SUPABASE_URL").replace(/\/$/, "");
}

export function serviceHeaders(extra: Record<string, string> = {}) {
  const serviceKey = env("SUPABASE_SERVICE_ROLE_KEY");
  return {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    ...extra,
  };
}

export async function db(
  tableOrRpc: string,
  options: {
    method?: string;
    query?: string;
    body?: unknown;
    headers?: Record<string, string>;
  } = {},
) {
  const isRpc = tableOrRpc.startsWith("rpc/");
  const path = isRpc ? `rest/v1/${tableOrRpc}` : `rest/v1/${tableOrRpc}`;
  const response = await fetch(`${supabaseUrl()}/${path}${options.query ?? ""}`, {
    method: options.method ?? "GET",
    headers: serviceHeaders({
      ...(options.body === undefined ? {} : { "Content-Type": "application/json" }),
      ...options.headers,
    }),
    ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
  });
  if (!response.ok) {
    const detail = await response.text();
    console.error("Supabase database request failed", response.status, detail);
    throw new Error("The database request could not be completed.");
  }
  if (response.status === 204) return null;
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

export async function hash(value: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(env("KEY_HASH_SECRET")),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return [...new Uint8Array(signature)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function randomToken(size = 32) {
  const bytes = crypto.getRandomValues(new Uint8Array(size));
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function portalSession(token: string) {
  if (!token || token.length < 32 || token.length > 256) return null;
  const tokenHash = await hash(token);
  const sessions = await db(
    "portal_sessions",
    { query: `?token_hash=eq.${encodeURIComponent(tokenHash)}&select=id,key_id,device_id,expires_at,subscription_hash&limit=1` },
  ) as Array<Record<string, string>>;
  const session = sessions?.[0];
  if (!session || Date.parse(session.expires_at) <= Date.now()) return null;
  const keys = await db(
    "access_keys",
    { query: `?id=eq.${encodeURIComponent(session.key_id)}&select=id,status,expires_at,bound_device_id,key_last4,prefix&limit=1` },
  ) as Array<Record<string, string>>;
  const key = keys?.[0];
  if (
    !key || key.status !== "active" || Date.parse(key.expires_at) <= Date.now() ||
    key.bound_device_id !== session.device_id
  ) return null;
  return { session, key };
}

export async function adminIdentity(request: Request) {
  const bearer = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!bearer) return null;
  const authResponse = await fetch(`${supabaseUrl()}/auth/v1/user`, {
    headers: {
      apikey: env("SUPABASE_ANON_KEY"),
      Authorization: `Bearer ${bearer}`,
    },
  });
  if (!authResponse.ok) return null;
  const user = await authResponse.json();
  const admins = await db(
    "admin_users",
    { query: `?user_id=eq.${encodeURIComponent(user.id)}&select=user_id&limit=1` },
  ) as Array<{ user_id: string }>;
  return admins?.length ? user : null;
}

export function requestToken(request: Request) {
  const auth = request.headers.get("Authorization") ?? "";
  return auth.replace(/^Bearer\s+/i, "");
}

export async function storageObject(path: string) {
  return fetch(`${supabaseUrl()}/storage/v1/object/private-configs/${path}`, {
    headers: serviceHeaders(),
  });
}

export function storagePath(path: string) {
  return `${supabaseUrl()}/storage/v1/object/private-configs/${path}`;
}

export async function logEvent(keyId: string, eventType: string) {
  await db("analytics_events", {
    method: "POST",
    body: { key_id: keyId, event_type: eventType },
    headers: { Prefer: "return=minimal" },
  });
}
