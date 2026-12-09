// Sessão em cookie assinado (JWT). Sem dependências de Node: roda no middleware.
import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "amigo_secreto_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 dias

export interface Session {
  userId: string;
  username: string;
  displayName: string;
  isAdmin: boolean;
  mustChangePassword: boolean;
}

function secretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16)
    throw new Error("Defina a variável de ambiente AUTH_SECRET (mínimo 16 caracteres).");
  return new TextEncoder().encode(secret);
}

export async function signSession(session: Session): Promise<string> {
  return new SignJWT({ ...session })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(secretKey());
}

export async function verifySession(token: string | undefined): Promise<Session | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    if (typeof payload.userId !== "string") return null;
    return {
      userId: payload.userId,
      username: String(payload.username),
      displayName: String(payload.displayName),
      isAdmin: payload.isAdmin === true,
      mustChangePassword: payload.mustChangePassword === true,
    };
  } catch {
    return null;
  }
}
