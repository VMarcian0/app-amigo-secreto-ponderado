import { NextResponse } from "next/server";
import { api, readJson, setSessionCookie } from "@/lib/api";
import { login } from "@/lib/service";

export const POST = api({ public: true }, async (req, { db }) => {
  const body = await readJson<{ username?: string; password?: string }>(req);
  const user = await login(db, body.username ?? "", body.password ?? "");
  if (!user) return NextResponse.json({ error: "Usuário ou senha incorretos." }, { status: 401 });
  const res = NextResponse.json({ user });
  await setSessionCookie(res, user);
  return res;
});
