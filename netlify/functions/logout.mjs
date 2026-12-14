import { logout, verifyRequestOrigin } from "@netlify/identity";

export default async (req) => {
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  try {
    verifyRequestOrigin(req);
    await logout();
    return Response.json(
      { ok: true },
      {
        status: 200,
        headers: {
          "cache-control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Logout failed:", error);
    return Response.json(
      { ok: false, error: "Odhlášení se nepodařilo." },
      { status: 500 }
    );
  }
};
