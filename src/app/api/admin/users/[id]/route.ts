import { NextResponse } from "next/server";
import { api, readJson } from "@/lib/api";
import { deleteUser, setAdmin } from "@/lib/service";

type P = { id: string };

export const DELETE = api<P>({ admin: true }, async (_req, { db, user }, { id }) => {
  await deleteUser(db, user!.id, id);
  return NextResponse.json({ ok: true });
});

export const PATCH = api<P>({ admin: true }, async (req, { db, user }, { id }) => {
  const body = await readJson<{ isAdmin?: boolean }>(req);
  await setAdmin(db, user!.id, id, body.isAdmin === true);
  return NextResponse.json({ ok: true });
});
