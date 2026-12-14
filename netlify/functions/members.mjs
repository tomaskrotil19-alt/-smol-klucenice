import { getUser, admin, verifyRequestOrigin } from "@netlify/identity";

const ADMIN_EMAIL = "tomk19@seznam.cz";

const json = (data, status = 200) =>
  Response.json(data, { status, headers: { "cache-control": "no-store" } });

function canManage(user) {
  if (!user) return false;
  const roles = user.roles || user.appMetadata?.roles || user.app_metadata?.roles || [];
  const email = String(user.email || "").toLowerCase();
  return email === ADMIN_EMAIL || roles.includes("admin") || roles.includes("administrátor");
}

function normalize(user) {
  return {
    id: user.id,
    email: user.email || "",
    name: user.name || user.userMetadata?.full_name || user.user_metadata?.full_name || "",
    roles: user.roles || user.appMetadata?.roles || user.app_metadata?.roles || [],
    createdAt: user.createdAt || user.created_at || null,
    lastSignInAt: user.lastSignInAt || user.last_sign_in_at || null
  };
}

export default async (req) => {
  try {
    const current = await getUser();
    if (!canManage(current)) return json({ error: "Nemáš oprávnění spravovat členy." }, 403);

    if (req.method === "GET") {
      const users = await admin.listUsers({ page: 1, perPage: 100 });
      return json(users.map(normalize).sort((a, b) => a.email.localeCompare(b.email, "cs")));
    }

    if (req.method !== "PUT") return json({ error: "Nepodporovaná metoda." }, 405);

    verifyRequestOrigin(req);
    const body = await req.json().catch(() => ({}));
    const id = String(body.id || "");
    const role = body.role === "admin" ? "admin" : "member";

    if (!id) return json({ error: "Chybí uživatel." }, 400);

    const target = await admin.getUser(id);
    if (!target) return json({ error: "Uživatel nebyl nalezen." }, 404);

    const targetEmail = String(target.email || "").toLowerCase();
    const currentEmail = String(current.email || "").toLowerCase();

    if (targetEmail === currentEmail && role !== "admin") {
      return json({ error: "Nemůžeš odebrat administrátorskou roli sám sobě." }, 400);
    }

    const existingMetadata = target.appMetadata || target.app_metadata || {};
    const updated = await admin.updateUser(id, {
      role,
      app_metadata: { ...existingMetadata, roles: [role] }
    });

    return json(normalize(updated));
  } catch (error) {
    console.error(error);
    return json({ error: "Správa členů se nepodařila." }, 500);
  }
};
