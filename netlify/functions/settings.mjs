import { getStore } from "@netlify/blobs";
import { getUser, verifyRequestOrigin } from "@netlify/identity";

const STORE_NAME = "smol-content";
const REGION = "eu-central-1";
const KEY = "site-settings";
const ADMIN_EMAIL = "tomk19@seznam.cz";

const DEFAULTS = {
  siteTitle: "SMOL Klučenice",
  kicker: "Komunita u vody",
  tagline: "Parta, společné akce a vzpomínky na jednom místě.",
  contactName: "",
  contactEmail: "",
  contactPhone: "",
  contactNote: ""
};

const json = (data, status = 200) =>
  Response.json(data, { status, headers: { "cache-control": "no-store" } });

function canManage(user) {
  if (!user) return false;
  const roles = user.roles || user.appMetadata?.roles || user.app_metadata?.roles || [];
  const email = String(user.email || "").toLowerCase();
  return email === ADMIN_EMAIL || roles.includes("admin") || roles.includes("administrátor");
}

function clean(input = {}) {
  const text = (value, max) => String(value ?? "").trim().slice(0, max);
  return {
    siteTitle: text(input.siteTitle || DEFAULTS.siteTitle, 80),
    kicker: text(input.kicker || DEFAULTS.kicker, 80),
    tagline: text(input.tagline || DEFAULTS.tagline, 240),
    contactName: text(input.contactName, 120),
    contactEmail: text(input.contactEmail, 160),
    contactPhone: text(input.contactPhone, 80),
    contactNote: text(input.contactNote, 500)
  };
}

export default async (req) => {
  try {
    const store = getStore(STORE_NAME, { region: REGION });

    if (req.method === "GET") {
      const saved = await store.get(KEY, { type: "json", consistency: "strong" });
      return json({ ...DEFAULTS, ...(saved || {}) });
    }

    if (req.method !== "PUT") return json({ error: "Nepodporovaná metoda." }, 405);

    verifyRequestOrigin(req);
    const user = await getUser();
    if (!canManage(user)) return json({ error: "Nemáš oprávnění upravovat nastavení." }, 403);

    const data = clean(await req.json().catch(() => ({})));
    await store.setJSON(KEY, data);
    return json(data);
  } catch (error) {
    console.error(error);
    return json({ error: "Nastavení se nepodařilo uložit." }, 500);
  }
};
