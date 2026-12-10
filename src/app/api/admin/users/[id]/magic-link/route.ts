import { NextResponse } from "next/server";
import { api } from "@/lib/api";
import { createMagicLink } from "@/lib/service";

/** Gera um novo link de acesso de uso único (invalida o anterior). */
export const POST = api<{ id: string }>({ admin: true }, async (_req, { db }, { id }) => {
  return NextResponse.json({ credential: await createMagicLink(db, id) });
});
