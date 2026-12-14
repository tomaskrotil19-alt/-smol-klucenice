import { getStore } from "@netlify/blobs";
import { getUser, verifyRequestOrigin } from "@netlify/identity";

const STORE_NAME = "smol-content";
const REGION = "eu-central-1";
const INDEX_KEY = "gallery-index";
const ADMIN_EMAIL = "tomk19@seznam.cz";
const MAX_FILE_SIZE = 6 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

const json = (data, status = 200) =>
  Response.json(data, { status, headers: { "cache-control": "no-store" } });

function canManage(user) {
  if (!user) return false;
  const roles = user.roles || user.appMetadata?.roles || user.app_metadata?.roles || [];
  const email = String(user.email || "").toLowerCase();
  return email === ADMIN_EMAIL || roles.includes("admin") || roles.includes("administrátor");
}

async function readIndex(store) {
  const value = await store.get(INDEX_KEY, { type: "json", consistency: "strong" });
  if (!Array.isArray(value)) return [];
  return value.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export default async (req) => {
  try {
    const store = getStore(STORE_NAME, { region: REGION });
    const url = new URL(req.url);

    if (req.method === "GET") {
      const id = url.searchParams.get("id");

      if (!id) return json(await readIndex(store));

      const items = await readIndex(store);
      const item = items.find((entry) => entry.id === id);
      if (!item) return new Response("Not found", { status: 404 });

      const data = await store.get(item.key, { type: "arrayBuffer", consistency: "strong" });
      if (!data) return new Response("Not found", { status: 404 });

      return new Response(data, {
        status: 200,
        headers: {
          "content-type": item.contentType || "application/octet-stream",
          "cache-control": "public, max-age=3600"
        }
      });
    }

    verifyRequestOrigin(req);
    const user = await getUser();
    if (!canManage(user)) return json({ error: "Nemáš oprávnění spravovat fotogalerii." }, 403);

    if (req.method === "POST") {
      const form = await req.formData();
      const file = form.get("file");
      const title = String(form.get("title") || "").trim().slice(0, 120);
      const caption = String(form.get("caption") || "").trim().slice(0, 500);

      if (!file || typeof file.arrayBuffer !== "function") {
        return json({ error: "Vyber fotografii." }, 400);
      }
      if (!ALLOWED_TYPES.has(file.type)) {
        return json({ error: "Podporované jsou JPG, PNG a WebP." }, 400);
      }
      if (file.size > MAX_FILE_SIZE) {
        return json({ error: "Fotografie může mít maximálně 6 MB." }, 400);
      }

      const id = crypto.randomUUID();
      const key = "gallery/" + id;

      await store.set(key, await file.arrayBuffer(), {
        metadata: { contentType: file.type, fileName: file.name }
      });

      const items = await readIndex(store);
      items.unshift({
        id,
        key,
        title: title || "Fotografie",
        caption,
        contentType: file.type,
        fileName: String(file.name || "foto").slice(0, 180),
        createdAt: new Date().toISOString(),
        author: user.email || ADMIN_EMAIL
      });

      await store.setJSON(INDEX_KEY, items);
      return json(items, 201);
    }

    if (req.method === "DELETE") {
      const body = await req.json().catch(() => ({}));
      const id = String(body.id || "");
      const items = await readIndex(store);
      const item = items.find((entry) => entry.id === id);

      if (!item) return json({ error: "Fotografie nebyla nalezena." }, 404);

      await store.delete(item.key);
      const next = items.filter((entry) => entry.id !== id);
      await store.setJSON(INDEX_KEY, next);
      return json(next);
    }

    return json({ error: "Nepodporovaná metoda." }, 405);
  } catch (error) {
    console.error(error);
    return json({ error: "Serverová chyba fotogalerie." }, 500);
  }
};
