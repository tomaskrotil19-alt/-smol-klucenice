import { getStore } from "@netlify/blobs";
import { getUser, verifyRequestOrigin } from "@netlify/identity";

const STORE_NAME = "smol-content";
const KEY = "events";
const ADMIN_EMAIL = "tomk19@seznam.cz";

const json = (data, status = 200) =>
  Response.json(data, { status, headers: { "cache-control": "no-store" } });

async function readEvents(store) {
  const value = await store.get(KEY, { type: "json", consistency: "strong" });
  if (!Array.isArray(value)) return [];
  return value.sort((a, b) => new Date(a.date + "T12:00:00") - new Date(b.date + "T12:00:00"));
}

function canManage(user) {
  if (!user) return false;
  const roles = user.roles || user.app_metadata?.roles || [];
  const email = String(user.email || "").toLowerCase();
  return email === ADMIN_EMAIL || roles.includes("admin") || roles.includes("administrátor");
}

function clean(body) {
  return {
    title: String(body?.title || "").trim().slice(0, 120),
    date: String(body?.date || "").trim().slice(0, 10),
    place: String(body?.place || "").trim().slice(0, 150),
    text: String(body?.text || "").trim().slice(0, 3000),
  };
}

export default async (req) => {
  try {
    const store = getStore(STORE_NAME, { region: "eu-central-1" });

    if (req.method === "GET") return json(await readEvents(store));

    verifyRequestOrigin(req);
    const user = await getUser();

    if (!canManage(user)) return json({ error: "Nemáš oprávnění upravovat akce." }, 403);

    const body = await req.json().catch(() => ({}));
    let items = await readEvents(store);

    if (req.method === "POST") {
      const { title, date, place, text } = clean(body);
      if (!title || !date || !place || !text) return json({ error: "Vyplň název, datum, místo a popis akce." }, 400);

      items.push({
        id: crypto.randomUUID(),
        title,
        date,
        place,
        text,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        author: user.email || ADMIN_EMAIL,
      });
      items.sort((a, b) => new Date(a.date + "T12:00:00") - new Date(b.date + "T12:00:00"));
      await store.setJSON(KEY, items);
      return json(items, 201);
    }

    if (req.method === "PUT") {
      const id = String(body?.id || "");
      const { title, date, place, text } = clean(body);
      const index = items.findIndex((item) => item.id === id);
      if (index < 0) return json({ error: "Akce nebyla nalezena." }, 404);

      items[index] = { ...items[index], title, date, place, text, updatedAt: new Date().toISOString() };
      items.sort((a, b) => new Date(a.date + "T12:00:00") - new Date(b.date + "T12:00:00"));
      await store.setJSON(KEY, items);
      return json(items);
    }

    if (req.method === "DELETE") {
      const id = String(body?.id || "");
      const next = items.filter((item) => item.id !== id);
      if (next.length === items.length) return json({ error: "Akce nebyla nalezena." }, 404);
      await store.setJSON(KEY, next);
      return json(next);
    }

    return json({ error: "Nepodporovaná metoda." }, 405);
  } catch (error) {
    console.error(error);
    return json({ error: "Serverová chyba při práci s akcemi." }, 500);
  }
};
