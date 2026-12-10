import { NextResponse } from "next/server";
import { api, readJson } from "@/lib/api";
import { getProfile, updateProfile } from "@/lib/service";

export const GET = api({}, async (_req, { db, user }) => {
  return NextResponse.json({ profile: await getProfile(db, user!.id) });
});

export const PUT = api({}, async (req, { db, user }) => {
  return NextResponse.json({ profile: await updateProfile(db, user!.id, await readJson(req)) });
});
