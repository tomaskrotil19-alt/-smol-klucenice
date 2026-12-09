import { getStore } from "@netlify/blobs";
import { getUser, verifyRequestOrigin } from "@netlify/identity";

const STORE_NAME = "smol-content";
const KEY = "news";
const ADMIN_EMAIL = "tomk19@seznam.cz";

const json = (data, status = 200) =>
Response.json(data, {
status,
headers: {
"cache-control": "no-store",
},
});

async function readNews(store) {
const value = await store.get(KEY, {
type: "json",
consistency: "strong",
});

if (!Array.isArray(value)) return [];

return value.sort(
(a, b) => new Date(b.createdAt) - new Date(a.createdAt)
);
}

function canManage(user) {
if (!user) return false;

const roles = user.roles || [];
const email = String(user.email || "").toLowerCase();

return (
email === ADMIN_EMAIL ||
roles.includes("admin") ||
roles.includes("administrátor")
);
}

function clean(body) {
return {
title: String(body?.title || "").trim().slice(0, 120),
text: String(body?.text || "").trim().slice(0, 3000),
};
}

export default async (req) => {
try {
const store = getStore(STORE_NAME, {
region: "eu-central-1",
});

if (req.method === "GET") {
return json(await readNews(store));
}

verifyRequestOrigin(req);

const user = await getUser();

if (!canManage(user)) {
return json(
{ error: "Nemáš oprávnění upravovat obsah." },
403
);
}

const body = await req.json().catch(() => ({}));
let items = await readNews(store);

if (req.method === "POST") {
const { title, text } = clean(body);

if (!title || !text) {
return json(
{ error: "Vyplň nadpis i text aktuality." },
400
);
}

items.unshift({
id: crypto.randomUUID(),
title,
text,
createdAt: new Date().toISOString(),
updatedAt: new Date().toISOString(),
author: user.email || ADMIN_EMAIL,
});

await store.setJSON(KEY, items);

return json(items, 201);
}

if (req.method === "PUT") {
const id = String(body?.id || "");
const { title, text } = clean(body);

if (!id || !title || !text) {
return json(
{ error: "Chybí údaje pro úpravu aktuality." },
400
);
}

const index = items.findIndex((item) => item.id === id);

if (index < 0) {
return json(
{ error: "Aktualita nebyla nalezena." },
404
);
}

items[index] = {
...items[index],
title,
text,
updatedAt: new Date().toISOString(),
};

await store.setJSON(KEY, items);

return json(items);
}

if (req.method === "DELETE") {
const id = String(body?.id || "");

if (!id) {
return json(
{ error: "Chybí ID aktuality." },
400
);
}

const next = items.filter((item) => item.id !== id);

if (next.length === items.length) {
return json(
{ error: "Aktualita nebyla nalezena." },
404
);
}

await store.setJSON(KEY, next);

return json(next);
}

return json(
{ error: "Nepodporovaná metoda." },
405
);
} catch (error) {
console.error(error);

return json(
{ error: "Serverová chyba při práci s aktualitami." },
500
);
}
};
