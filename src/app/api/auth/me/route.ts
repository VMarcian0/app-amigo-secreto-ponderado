import { NextResponse } from "next/server";
import { api } from "@/lib/api";

export const GET = api({ allowMustChange: true }, async (_req, { user }) => {
  return NextResponse.json({ user });
});
