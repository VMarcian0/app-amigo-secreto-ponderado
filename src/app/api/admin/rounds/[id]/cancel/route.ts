import { NextResponse } from "next/server";
import { api } from "@/lib/api";
import { cancelOfficialDraw } from "@/lib/service";

export const POST = api<{ id: string }>({ admin: true }, async (_req, { db }, { id }) => {
  return NextResponse.json({ round: await cancelOfficialDraw(db, id) });
});
