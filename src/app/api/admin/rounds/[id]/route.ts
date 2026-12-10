import { NextResponse } from "next/server";
import { api, readJson } from "@/lib/api";
import {
  deleteRound,
  getRound,
  setRoundNotes,
  setRoundParticipants,
  type RoundParticipant,
} from "@/lib/service";

type P = { id: string };

export const GET = api<P>({ admin: true }, async (_req, { db }, { id }) => {
  return NextResponse.json({ round: await getRound(db, id) });
});

/**
 * Body: { participants: [{ userId, group: "A" | "B" | "N" }] } e/ou { notes: "..." }.
 * Participantes só mudam antes do sorteio oficial; anotações, a qualquer momento.
 */
export const PATCH = api<P>({ admin: true }, async (req, { db }, { id }) => {
  const body = await readJson<{ participants?: RoundParticipant[]; notes?: string }>(req);
  let round = body.participants !== undefined ? await setRoundParticipants(db, id, body.participants) : null;
  if (body.notes !== undefined) round = await setRoundNotes(db, id, body.notes);
  return NextResponse.json({ round: round ?? (await getRound(db, id)) });
});

export const DELETE = api<P>({ admin: true }, async (_req, { db }, { id }) => {
  await deleteRound(db, id);
  return NextResponse.json({ ok: true });
});
