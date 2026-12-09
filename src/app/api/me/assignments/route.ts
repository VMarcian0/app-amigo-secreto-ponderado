import { NextResponse } from "next/server";
import { api } from "@/lib/api";
import { myAssignments } from "@/lib/service";

export const GET = api({}, async (_req, { db, user }) => {
  return NextResponse.json({ user, assignments: await myAssignments(db, user!.id) });
});
