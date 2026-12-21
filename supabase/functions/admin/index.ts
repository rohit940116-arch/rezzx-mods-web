import {
  adminIdentity,
  corsHeaders,
  db,
  fail,
  hash,
  json,
  randomToken,
  serviceHeaders,
  storagePath,
  supabaseUrl,
} from "../_shared/common.ts";

const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const allowedCategories = ["VISUAL", "CONTROLS", "UTILITIES", "APPEARANCE"];
const allowedRegions = ["all", "india", "frankfurt", "singapore"];

function randomBlock() {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  return [...bytes].map((byte) => alphabet[byte % alphabet.length]).join("");
}

function newAccessKey(prefix: string) {
  return `REZZX-${prefix}-${randomBlock()}-${randomBlock()}`;
}

function queryValue(value: unknown, values: string[], fallback: string) {
  return typeof value === "string" && values.includes(value) ? value : fallback;
}

async function count(table: string, query = "") {
  const response = await fetch(`${supabaseUrl()}/rest/v1/${table}?select=id${query}`, {
    method: "HEAD",
    headers: serviceHeaders({ Prefer: "count=exact" }),
  });
  if (!response.ok) throw new Error("Could not load statistics.");
  return Number(response.headers.get("Content-Range")?.split("/")[1] ?? 0);
}

async function adminAction(request: Request, url: URL) {
  const action = url.searchParams.get("action") ?? "";
  if (action === "upload_file") {
    if (request.method !== "POST") return fail("Method not allowed.", 405);
    const fileId = url.searchParams.get("file_id") ?? "";
    const files = await db(
      "config_files",
      { query: `?id=eq.${encodeURIComponent(fileId)}&select=id,storage_path&limit=1` },
    ) as Array<{ id: string; storage_path: string }>;
    const file = files?.[0];
    if (!file) return fail("File entry not found.", 404);
    const bytes = await request.arrayBuffer();
    if (!bytes.byteLength || bytes.byteLength > 10 * 1024 * 1024) return fail("Choose a file up to 10 MB.", 413);
    const response = await fetch(storagePath(file.storage_path), {
      method: "POST",
      headers: serviceHeaders({
        "Content-Type": request.headers.get("Content-Type") ?? "application/octet-stream",
        "x-upsert": "true",
      }),
      body: bytes,
    });
    if (!response.ok) {
      console.error("Private file upload failed", response.status, await response.text());
      return fail("The private file could not be uploaded.", 502);
    }
    await db("config_files", {
      method: "PATCH",
      query: `?id=eq.${encodeURIComponent(fileId)}`,
      body: { uploaded: true },
      headers: { Prefer: "return=minimal" },
    });
    return json({ ok: true });
  }

  let body: Record<string, unknown> = {};
  if (["create_keys", "renew_key", "revoke_key", "reset_device", "replace_key", "create_file", "update_file", "assign_file", "delete_file"].includes(action)) {
    try {
      const parsed: unknown = await request.json();
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return fail("Invalid request.", 400);
      body = parsed as Record<string, unknown>;
    } catch {
      return fail("Invalid request.", 400);
    }
  }

  switch (action) {
    case "overview": {
      const [activeKeys, publishedFiles, downloads] = await Promise.all([
        count("access_keys", `&status=eq.active&expires_at=gt.${encodeURIComponent(new Date().toISOString())}`),
        count("config_files", "&published=eq.true&uploaded=eq.true"),
        count("analytics_events", `&event_type=eq.config_download&created_at=gte.${encodeURIComponent(new Date(Date.now() - 30 * 86400000).toISOString())}`),
      ]);
      return json({
        totalKeys: await count("access_keys"),
        activeKeys,
        publishedFiles,
        downloads30d: downloads,
      });
    }
    case "keys": {
      const [keys, assignments] = await Promise.all([
        db("access_keys", {
          query: "?select=id,key_last4,prefix,status,expires_at,bound_device_id,device_label,created_at&order=created_at.desc&limit=1000",
        }) as Promise<Array<Record<string, unknown>>>,
        db("portal_sessions", { query: "?select=key_id,device_id,expires_at&limit=5000" }) as Promise<Array<{ key_id: string; device_id: string; expires_at: string }>>,
      ]);
      const sessionCounts = new Map<string, number>();
      for (const session of assignments) {
        if (Date.parse(session.expires_at) > Date.now()) {
          sessionCounts.set(`${session.key_id}:${session.device_id}`, (sessionCounts.get(`${session.key_id}:${session.device_id}`) ?? 0) + 1);
        }
      }
      return json({
        keys: keys.map((key) => ({
          ...key,
          deviceCount: key.bound_device_id ? 1 : 0,
          activeSessions: key.status === "active" && Date.parse(String(key.expires_at)) > Date.now()
            ? sessionCounts.get(`${key.id}:${key.bound_device_id}`) ?? 0
            : 0,
        })),
      });
    }
    case "create_keys": {
      const count = Number(body.count ?? 1);
      const prefix = typeof body.prefix === "string" ? body.prefix.toUpperCase() : "KEY1";
      const days = Number(body.expiryDays ?? 30);
      if (!Number.isInteger(count) || count < 1 || count > 50) return fail("Generate between 1 and 50 keys.", 400);
      if (!/^[A-Z0-9]{4}$/.test(prefix)) return fail("Prefix must be exactly four letters or numbers.", 400);
      if (!Number.isInteger(days) || days < 1 || days > 3650) return fail("Expiry must be from 1 to 3650 days.", 400);
      const expiry = new Date(Date.now() + days * 86400000).toISOString();
      const values = await Promise.all(Array.from({ length: count }, async () => {
        const key = newAccessKey(prefix);
        return { key, key_hash: await hash(key), key_last4: key.slice(-4), prefix, expires_at: expiry };
      }));
      const rows = await db("access_keys", {
        method: "POST",
        query: "?select=id,expires_at,key_hash",
        body: values.map(({ key_hash, key_last4, prefix: keyPrefix, expires_at }) => ({
          key_hash, key_last4, prefix: keyPrefix, expires_at,
        })),
        headers: { Prefer: "return=representation" },
      }) as Array<{ id: string; expires_at: string; key_hash: string }>;
      if (rows?.length !== values.length) throw new Error("The keys could not be created.");
      const byHash = new Map(rows.map((row) => [row.key_hash, row]));
      const created = values.map(({ key, key_hash }) => {
        const row = byHash.get(key_hash);
        if (!row) throw new Error("The generated keys could not be matched to their records.");
        return { key, id: row.id, expires_at: row.expires_at };
      });
      return json({ keys: created });
    }
    case "renew_key": {
      const days = Number(body.days);
      if (typeof body.id !== "string" || !Number.isInteger(days) || days < 1 || days > 3650) {
        return fail("Choose a key and a renewal period from 1 to 3650 days.", 400);
      }
      const existing = await db("access_keys", { query: `?id=eq.${encodeURIComponent(body.id)}&select=expires_at&limit=1` }) as Array<{ expires_at: string }>;
      if (!existing.length) return fail("Key not found.", 404);
      const start = Math.max(Date.now(), Date.parse(existing[0].expires_at));
      await db("access_keys", {
        method: "PATCH",
        query: `?id=eq.${encodeURIComponent(body.id)}`,
        body: { expires_at: new Date(start + days * 86400000).toISOString(), status: "active" },
        headers: { Prefer: "return=minimal" },
      });
      return json({ ok: true });
    }
    case "revoke_key":
    case "reset_device": {
      if (typeof body.id !== "string") return fail("Choose a key.", 400);
      if (action === "revoke_key") {
        await db("access_keys", {
          method: "PATCH",
          query: `?id=eq.${encodeURIComponent(body.id)}`,
          body: { status: "revoked", updated_at: new Date().toISOString() },
          headers: { Prefer: "return=minimal" },
        });
      } else {
        await db("access_keys", {
          method: "PATCH",
          query: `?id=eq.${encodeURIComponent(body.id)}`,
          body: { bound_device_id: null, device_label: null, updated_at: new Date().toISOString() },
          headers: { Prefer: "return=minimal" },
        });
      }
      return json({ ok: true });
    }
    case "replace_key": {
      if (typeof body.id !== "string") return fail("Choose a key.", 400);
      const oldKeys = await db(
        "access_keys",
        { query: `?id=eq.${encodeURIComponent(body.id)}&select=prefix&limit=1` },
      ) as Array<{ prefix: string }>;
      if (!oldKeys.length) return fail("Key not found.", 404);
      const key = newAccessKey(oldKeys[0].prefix);
      const rows = await db("rpc/replace_access_key", {
        method: "POST",
        body: {
          p_key_id: body.id,
          p_key_hash: await hash(key),
          p_key_last4: key.slice(-4),
          p_prefix: oldKeys[0].prefix,
        },
      }) as Array<{ id: string; expires_at: string }>;
      if (!rows?.[0]) throw new Error("The access key could not be replaced.");
      return json({ keys: [{ key, ...rows[0] }] });
    }
    case "files": {
      const [files, links] = await Promise.all([
        db("config_files", { query: "?select=id,display_name,category,server_region,uploaded,published,enabled,created_at&order=created_at.desc&limit=1000" }),
        db("key_file_assignments", { query: "?select=key_id,file_id&limit=5000" }),
      ]);
      return json({ files, assignments: links });
    }
    case "create_file": {
      const displayName = typeof body.displayName === "string" ? body.displayName.trim() : "";
      const category = queryValue(body.category, allowedCategories, "");
      const serverRegion = queryValue(body.serverRegion, allowedRegions, "");
      if (!displayName || displayName.length > 80 || !category || !serverRegion) return fail("Enter a name and valid category and server.", 400);
      const path = `${crypto.randomUUID()}/${randomToken(8)}.config`;
      const rows = await db("config_files", {
        method: "POST",
        query: "?select=id",
        body: [{ display_name: displayName, storage_path: path, category, server_region: serverRegion }],
        headers: { Prefer: "return=representation" },
      }) as Array<{ id: string }>;
      return json({ id: rows[0].id });
    }
    case "update_file": {
      if (typeof body.id !== "string" || typeof body.published !== "boolean" || typeof body.enabled !== "boolean") {
        return fail("Choose a file and valid ON/OFF settings.", 400);
      }
      const uploaded = await db(
        "config_files",
        { query: `?id=eq.${encodeURIComponent(body.id)}&select=uploaded&limit=1` },
      ) as Array<{ uploaded: boolean }>;
      if (!uploaded.length) return fail("File not found.", 404);
      if ((body.published || body.enabled) && !uploaded[0].uploaded) {
        return fail("Upload the private file before publishing or enabling it.", 400);
      }
      await db("config_files", {
        method: "PATCH",
        query: `?id=eq.${encodeURIComponent(body.id)}`,
        body: { published: body.published, enabled: body.enabled },
        headers: { Prefer: "return=minimal" },
      });
      return json({ ok: true });
    }
    case "assign_file": {
      if (typeof body.id !== "string" || !Array.isArray(body.keyIds) || body.keyIds.some((id) => typeof id !== "string")) {
        return fail("Choose a file and valid key assignments.", 400);
      }
      if (body.keyIds.length > 1000) return fail("Too many key assignments.", 400);
      await db("rpc/set_file_key_assignments", {
        method: "POST",
        body: { p_file_id: body.id, p_key_ids: [...new Set(body.keyIds)] },
      });
      return json({ ok: true });
    }
    case "delete_file": {
      if (typeof body.id !== "string") return fail("Choose a file.", 400);
      const files = await db("config_files", {
        query: `?id=eq.${encodeURIComponent(body.id)}&select=storage_path&limit=1`,
      }) as Array<{ storage_path: string }>;
      if (!files.length) return fail("File not found.", 404);
      const removed = await fetch(`${supabaseUrl()}/storage/v1/object/private-configs/${files[0].storage_path}`, {
        method: "DELETE",
        headers: serviceHeaders(),
      });
      if (!removed.ok && removed.status !== 404) return fail("The private file could not be deleted.", 502);
      await db("config_files", { method: "DELETE", query: `?id=eq.${encodeURIComponent(body.id)}` });
      return json({ ok: true });
    }
    case "analytics": {
      const from = encodeURIComponent(new Date(Date.now() - 30 * 86400000).toISOString());
      const events = await db(
        "analytics_events",
        { query: `?created_at=gte.${from}&select=event_type,created_at,key_id&order=created_at.desc&limit=500` },
      ) as Array<{ event_type: string; created_at: string; key_id: string | null }>;
      const counts = { login: 0, config_download: 0, subscription_fetch: 0 };
      for (const event of events) counts[event.event_type as keyof typeof counts]++;
      return json({ counts, events });
    }
    case "settings": {
      const bucket = await fetch(`${supabaseUrl()}/storage/v1/bucket/private-configs`, {
        headers: serviceHeaders(),
      });
      return json({
        turnstileConfigured: Boolean(Deno.env.get("TURNSTILE_SECRET_KEY")),
        keyHashConfigured: Boolean(Deno.env.get("KEY_HASH_SECRET")),
        privateStorageConfigured: bucket.ok,
        sessionDurationDays: 7,
      });
    }
    default:
      return fail("Unknown admin action.", 404);
  }
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    if (request.method !== "GET" && request.method !== "POST" && request.method !== "PATCH" && request.method !== "DELETE") {
      return fail("Method not allowed.", 405);
    }
    if (!await adminIdentity(request)) return fail("Admin authentication required.", 401);
    return await adminAction(request, new URL(request.url));
  } catch (error) {
    console.error("Admin request failed", error);
    const message = error instanceof Error && error.message.startsWith("Missing server configuration:")
      ? error.message
      : "The request could not be completed.";
    return fail(message, 500);
  }
});
