import { NextResponse } from "next/server";
import { api, readJson } from "@/lib/api";
import { createRound, listRounds } from "@/lib/service";

export const GET = api({ admin: true }, async (_req, { db }) => {
  return NextResponse.json({ rounds: await listRounds(db) });
});

export const POST = api({ admin: true }, async (req, { db }) => {
  const body = await readJson<{ name?: string }>(req);
  return NextResponse.json({ round: await createRound(db, body.name ?? "") }, { status: 201 });
});
