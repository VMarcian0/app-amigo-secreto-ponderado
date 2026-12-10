import { NextResponse } from "next/server";
import { api } from "@/lib/api";
import { myRound, myRounds } from "@/lib/service";

/** Uma rodada da pessoa logada (404 se ela não participa). */
export const GET = api<{ id: string }>({}, async (_req, { db, user }, { id }) => {
  const [round, all] = await Promise.all([myRound(db, user!.id, id), myRounds(db, user!.id)]);
  return NextResponse.json({ user, round, roundCount: all.length });
});
