import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { Db } from "mongodb";
import { getDb } from "./db";
import { SESSION_COOKIE, SESSION_MAX_AGE, signSession, verifySession, type Session } from "./session";
import { getUser, ServiceError, type PublicUser } from "./service";

export async function readSession(): Promise<Session | null> {
  const store = await cookies();
  return verifySession(store.get(SESSION_COOKIE)?.value);
}

export async function setSessionCookie(res: NextResponse, user: PublicUser) {
  const token = await signSession({
    userId: user.id,
    username: user.username,
    displayName: user.displayName,
    isAdmin: user.isAdmin,
    mustChangePassword: user.mustChangePassword,
  });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

interface Options {
  /** Rota pública (login). */
  public?: boolean;
  /** Só administradores. */
  admin?: boolean;
  /** Permite acesso mesmo antes de trocar a senha inicial. */
  allowMustChange?: boolean;
}

interface Ctx {
  db: Db;
  user: PublicUser | null;
}

/** Envolve um route handler: carrega sessão, confere permissões e trata erros. */
export function api<P = Record<string, string>>(
  options: Options,
  handler: (req: Request, ctx: Ctx, params: P) => Promise<Response>,
) {
  return async (req: Request, route: { params: Promise<P> }) => {
    try {
      const db = await getDb();
      let user: PublicUser | null = null;
      if (!options.public) {
        const session = await readSession();
        // Confere no banco: usuário pode ter sido removido ou ter mudado de permissão.
        user = session ? await getUser(db, session.userId) : null;
        if (!user) return NextResponse.json({ error: "Faça login novamente." }, { status: 401 });
        if (user.mustChangePassword && !options.allowMustChange)
          return NextResponse.json({ error: "Troque sua senha primeiro." }, { status: 403 });
        if (options.admin && !user.isAdmin)
          return NextResponse.json({ error: "Acesso restrito ao administrador." }, { status: 403 });
      }
      return await handler(req, { db, user }, await route.params);
    } catch (e) {
      if (e instanceof ServiceError) return NextResponse.json({ error: e.message }, { status: e.status });
      console.error(e);
      return NextResponse.json({ error: "Erro inesperado no servidor." }, { status: 500 });
    }
  };
}

export async function readJson<T = Record<string, unknown>>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new ServiceError("Requisição inválida.");
  }
}
