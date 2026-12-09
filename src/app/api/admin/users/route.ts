import { NextResponse } from "next/server";
import { api, readJson } from "@/lib/api";
import { createUsers, listUsers } from "@/lib/service";

export const GET = api({ admin: true }, async (_req, { db }) => {
  return NextResponse.json({ users: await listUsers(db) });
});

/** Body: { names: ["João da Silva", ...] } ou { text: "um nome por linha" } */
export const POST = api({ admin: true }, async (req, { db }) => {
  const body = await readJson<{ names?: string[]; text?: string }>(req);
  const names = Array.isArray(body.names) ? body.names : String(body.text ?? "").split(/\r?\n/);
  const created = await createUsers(db, names);
  return NextResponse.json({ created }, { status: 201 });
});
