import { NextResponse } from "next/server";
import { api, readJson } from "@/lib/api";
import { deleteRound, getRound, setRoundParticipants, type RoundParticipant } from "@/lib/service";

type P = { id: string };

export const GET = api<P>({ admin: true }, async (_req, { db }, { id }) => {
  return NextResponse.json({ round: await getRound(db, id) });
});

/** Body: { participants: [{ userId, group: "A" | "B" | "N" }] } */
export const PATCH = api<P>({ admin: true }, async (req, { db }, { id }) => {
  const body = await readJson<{ participants?: RoundParticipant[] }>(req);
  return NextResponse.json({ round: await setRoundParticipants(db, id, body.participants ?? []) });
});

export const DELETE = api<P>({ admin: true }, async (_req, { db }, { id }) => {
  await deleteRound(db, id);
  return NextResponse.json({ ok: true });
});
