import { NextResponse } from "next/server";
import { api, readJson, setSessionCookie } from "@/lib/api";
import { changePassword } from "@/lib/service";

export const POST = api({ allowMustChange: true }, async (req, { db, user }) => {
  const body = await readJson<{ currentPassword?: string; newPassword?: string }>(req);
  const updated = await changePassword(db, user!.id, body.currentPassword ?? "", body.newPassword ?? "");
  const res = NextResponse.json({ user: updated });
  await setSessionCookie(res, updated);
  return res;
});
