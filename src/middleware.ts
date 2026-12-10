import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/session";

// Protege as páginas. As rotas /api fazem suas próprias verificações.
export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  const go = (path: string) => NextResponse.redirect(new URL(path, req.url));

  if (pathname === "/login") return session ? go("/") : NextResponse.next();
  // Link mágico: sempre acessível (pode ser outra pessoa no mesmo aparelho).
  if (pathname === "/entrar") return NextResponse.next();
  if (!session) return go("/login");
  if (session.mustChangePassword && pathname !== "/trocar-senha") return go("/trocar-senha");
  if (pathname.startsWith("/admin") && !session.isAdmin) return go("/");
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
