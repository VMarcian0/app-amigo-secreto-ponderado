import { NextResponse } from "next/server";
import { api, readJson } from "@/lib/api";
import { officialDraw, testDraw } from "@/lib/service";

/** Body: { type: "test" | "official" } */
export const POST = api<{ id: string }>({ admin: true }, async (req, { db }, { id }) => {
  const body = await readJson<{ type?: string }>(req);
  if (body.type === "official") return NextResponse.json({ round: await officialDraw(db, id) });
  return NextResponse.json({ test: await testDraw(db, id) });
});
