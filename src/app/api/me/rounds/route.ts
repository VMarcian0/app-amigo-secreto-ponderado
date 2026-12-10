import { NextResponse } from "next/server";
import { api } from "@/lib/api";
import { myRounds } from "@/lib/service";

export const GET = api({}, async (_req, { db, user }) => {
  return NextResponse.json({ user, rounds: await myRounds(db, user!.id) });
});
