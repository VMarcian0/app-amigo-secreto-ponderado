import { NextResponse } from "next/server";
import { api, readJson } from "@/lib/api";
import { markRevealed } from "@/lib/service";

export const POST = api({}, async (req, { db, user }) => {
  const body = await readJson<{ roundId?: string }>(req);
  await markRevealed(db, user!.id, body.roundId ?? "");
  return NextResponse.json({ ok: true });
});
