import { NextResponse } from "next/server";
import { api, readJson, setSessionCookie } from "@/lib/api";
import { loginWithMagicLink } from "@/lib/service";

// POST (e não GET) para que a prévia de links do WhatsApp não gaste o link.
export const POST = api({ public: true }, async (req, { db }) => {
  const body = await readJson<{ token?: string }>(req);
  const user = await loginWithMagicLink(db, body.token ?? "");
  if (!user)
    return NextResponse.json(
      { error: "Este link já foi usado ou expirou. Peça um novo link para o administrador." },
      { status: 401 },
    );
  const res = NextResponse.json({ user });
  await setSessionCookie(res, user);
  return res;
});
