/**
 * Regras de negócio. Todas as funções recebem o `Db` para poderem ser testadas
 * com um MongoDB em memória.
 */
import { ObjectId, type Db } from "mongodb";
import bcrypt from "bcryptjs";
import {
  checkFeasibility,
  drawSecretSanta,
  isGroup,
  validateDraw,
  type Group,
  type Pair,
  type Participant,
  type Rng,
} from "./draw";
import {
  generateInitialPassword,
  normalizeUsername,
  parseFullName,
  uniqueUsername,
  validateNewPassword,
  type CredentialInfo,
} from "./credentials";
import { randomInt } from "node:crypto";

export class ServiceError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

// ---------- Tipos ----------

export interface UserDoc {
  _id: ObjectId;
  username: string;
  displayName: string;
  passwordHash: string;
  mustChangePassword: boolean;
  isAdmin: boolean;
  createdAt: Date;
}

export interface RoundParticipant {
  userId: string;
  group: Group;
}

export interface RoundDoc {
  _id: ObjectId;
  name: string;
  status: "draft" | "drawn";
  participants: RoundParticipant[];
  officialPairs?: Pair[];
  drawnAt?: Date;
  revealedBy: string[];
  createdAt: Date;
}

export interface PublicUser {
  id: string;
  username: string;
  displayName: string;
  isAdmin: boolean;
  mustChangePassword: boolean;
}

export interface CreatedCredential extends CredentialInfo {
  id: string;
}

const BCRYPT_ROUNDS = 10;

const users = (db: Db) => db.collection<UserDoc>("users");
const rounds = (db: Db) => db.collection<RoundDoc>("rounds");

const indexesReady = new WeakMap<Db, Promise<unknown>>();
export function ensureIndexes(db: Db): Promise<unknown> {
  let p = indexesReady.get(db);
  if (!p) {
    p = users(db).createIndex({ username: 1 }, { unique: true });
    indexesReady.set(db, p);
  }
  return p;
}

export function toPublicUser(u: UserDoc): PublicUser {
  return {
    id: u._id.toHexString(),
    username: u.username,
    displayName: u.displayName,
    isAdmin: u.isAdmin,
    mustChangePassword: u.mustChangePassword,
  };
}

function parseId(id: string, what = "registro"): ObjectId {
  if (typeof id !== "string" || !ObjectId.isValid(id)) throw new ServiceError(`${what} inválido.`, 404);
  return new ObjectId(id);
}

/** RNG criptográfico para os sorteios de verdade. */
export const cryptoRng: Rng = () => randomInt(0, 2 ** 32) / 2 ** 32;

// ---------- Autenticação ----------

export interface BootstrapEnv {
  ADMIN_USERNAME?: string;
  ADMIN_PASSWORD?: string;
  ADMIN_NAME?: string;
}

/**
 * Login com nome.sobrenome e senha. Se o banco não tem nenhum usuário e as
 * credenciais batem com ADMIN_USERNAME/ADMIN_PASSWORD, cria o primeiro admin.
 */
export async function login(
  db: Db,
  usernameInput: string,
  password: string,
  env: BootstrapEnv = process.env as BootstrapEnv,
): Promise<PublicUser | null> {
  await ensureIndexes(db);
  if (typeof usernameInput !== "string" || typeof password !== "string") return null;
  const username = normalizeUsername(usernameInput);
  const user = await users(db).findOne({ username });

  if (!user) {
    const bootUser = env.ADMIN_USERNAME ? normalizeUsername(env.ADMIN_USERNAME) : "";
    if (bootUser && env.ADMIN_PASSWORD && username === bootUser && password === env.ADMIN_PASSWORD) {
      if ((await users(db).countDocuments({}, { limit: 1 })) === 0) {
        const doc: UserDoc = {
          _id: new ObjectId(),
          username,
          displayName: env.ADMIN_NAME?.trim() || username,
          passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS),
          mustChangePassword: true,
          isAdmin: true,
          createdAt: new Date(),
        };
        try {
          await users(db).insertOne(doc);
          return toPublicUser(doc);
        } catch {
          return null; // corrida com outro login simultâneo
        }
      }
    }
    return null;
  }

  const ok = await bcrypt.compare(password, user.passwordHash);
  return ok ? toPublicUser(user) : null;
}

export async function getUser(db: Db, userId: string): Promise<PublicUser | null> {
  if (!ObjectId.isValid(userId)) return null;
  const u = await users(db).findOne({ _id: new ObjectId(userId) });
  return u ? toPublicUser(u) : null;
}

export async function changePassword(
  db: Db,
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<PublicUser> {
  const _id = parseId(userId, "Usuário");
  const user = await users(db).findOne({ _id });
  if (!user) throw new ServiceError("Usuário não encontrado.", 404);
  if (typeof currentPassword !== "string" || !(await bcrypt.compare(currentPassword, user.passwordHash)))
    throw new ServiceError("Senha atual incorreta.");
  const problem = validateNewPassword(newPassword, currentPassword);
  if (problem) throw new ServiceError(problem);
  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await users(db).updateOne({ _id }, { $set: { passwordHash, mustChangePassword: false } });
  return toPublicUser({ ...user, passwordHash, mustChangePassword: false });
}

// ---------- Usuários (admin) ----------

export async function listUsers(db: Db): Promise<PublicUser[]> {
  const all = await users(db).find().sort({ displayName: 1 }).toArray();
  return all.map(toPublicUser);
}

/** Cadastra várias pessoas (um nome completo por item) e devolve as credenciais. */
export async function createUsers(db: Db, fullNames: string[]): Promise<CreatedCredential[]> {
  await ensureIndexes(db);
  const names = fullNames.map((n) => (typeof n === "string" ? n.trim() : "")).filter(Boolean);
  if (names.length === 0) throw new ServiceError("Informe pelo menos um nome.");
  if (names.length > 200) throw new ServiceError("Máximo de 200 nomes por vez.");

  const existing = (await users(db).find({}, { projection: { username: 1 } }).toArray()).map(
    (u) => u.username,
  );
  const docs: UserDoc[] = [];
  const created: CreatedCredential[] = [];
  for (const name of names) {
    let parsed;
    try {
      parsed = parseFullName(name);
    } catch {
      throw new ServiceError(`Nome inválido: "${name}".`);
    }
    const username = uniqueUsername(parsed.username, existing);
    existing.push(username);
    const password = generateInitialPassword();
    const doc: UserDoc = {
      _id: new ObjectId(),
      username,
      displayName: parsed.displayName,
      passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS),
      mustChangePassword: true,
      isAdmin: false,
      createdAt: new Date(),
    };
    docs.push(doc);
    created.push({ id: doc._id.toHexString(), displayName: doc.displayName, username, password });
  }
  await users(db).insertMany(docs);
  return created;
}

export async function resetPassword(db: Db, userId: string): Promise<CreatedCredential> {
  const _id = parseId(userId, "Usuário");
  const user = await users(db).findOne({ _id });
  if (!user) throw new ServiceError("Usuário não encontrado.", 404);
  const password = generateInitialPassword();
  await users(db).updateOne(
    { _id },
    { $set: { passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS), mustChangePassword: true } },
  );
  return { id: userId, displayName: user.displayName, username: user.username, password };
}

export async function setAdmin(db: Db, actorId: string, userId: string, isAdmin: boolean) {
  if (actorId === userId && !isAdmin) throw new ServiceError("Você não pode remover seu próprio acesso de admin.");
  const res = await users(db).updateOne({ _id: parseId(userId, "Usuário") }, { $set: { isAdmin: !!isAdmin } });
  if (res.matchedCount === 0) throw new ServiceError("Usuário não encontrado.", 404);
}

export async function deleteUser(db: Db, actorId: string, userId: string): Promise<void> {
  if (actorId === userId) throw new ServiceError("Você não pode excluir a si mesmo.");
  const _id = parseId(userId, "Usuário");
  const inDrawn = await rounds(db).findOne({ status: "drawn", "participants.userId": userId });
  if (inDrawn)
    throw new ServiceError(`Essa pessoa está no sorteio oficial da rodada "${inDrawn.name}". Cancele o sorteio antes.`);
  const res = await users(db).deleteOne({ _id });
  if (res.deletedCount === 0) throw new ServiceError("Usuário não encontrado.", 404);
  await rounds(db).updateMany({ status: "draft" }, { $pull: { participants: { userId } } });
}

// ---------- Rodadas (admin) ----------

export interface RoundView {
  id: string;
  name: string;
  status: "draft" | "drawn";
  createdAt: string;
  drawnAt?: string;
  participants: { userId: string; displayName: string; username: string; group: Group; revealed: boolean }[];
  problems: string[];
}

async function nameMap(db: Db): Promise<Map<string, UserDoc>> {
  const all = await users(db).find().toArray();
  return new Map(all.map((u) => [u._id.toHexString(), u]));
}

function toRoundView(r: RoundDoc, names: Map<string, UserDoc>): RoundView {
  const revealed = new Set(r.revealedBy ?? []);
  return {
    id: r._id.toHexString(),
    name: r.name,
    status: r.status,
    createdAt: r.createdAt.toISOString(),
    drawnAt: r.drawnAt?.toISOString(),
    participants: r.participants.map((p) => ({
      userId: p.userId,
      displayName: names.get(p.userId)?.displayName ?? "(removido)",
      username: names.get(p.userId)?.username ?? "",
      group: p.group,
      revealed: revealed.has(p.userId),
    })),
    // Nunca inclui os pares oficiais: o admin também participa.
    problems: r.status === "draft" ? checkFeasibility(toParticipants(r)) : [],
  };
}

function toParticipants(r: RoundDoc): Participant[] {
  return r.participants.map((p) => ({ id: p.userId, group: p.group }));
}

export async function createRound(db: Db, name: string): Promise<RoundView> {
  const clean = typeof name === "string" ? name.trim() : "";
  if (!clean) throw new ServiceError("Informe o nome da rodada.");
  const doc: RoundDoc = {
    _id: new ObjectId(),
    name: clean.slice(0, 100),
    status: "draft",
    participants: [],
    revealedBy: [],
    createdAt: new Date(),
  };
  await rounds(db).insertOne(doc);
  return toRoundView(doc, new Map());
}

export async function listRounds(db: Db): Promise<RoundView[]> {
  const [all, names] = await Promise.all([rounds(db).find().sort({ createdAt: -1 }).toArray(), nameMap(db)]);
  return all.map((r) => toRoundView(r, names));
}

async function getRoundDoc(db: Db, roundId: string): Promise<RoundDoc> {
  const r = await rounds(db).findOne({ _id: parseId(roundId, "Rodada") });
  if (!r) throw new ServiceError("Rodada não encontrada.", 404);
  return r;
}

export async function getRound(db: Db, roundId: string): Promise<RoundView> {
  const [r, names] = await Promise.all([getRoundDoc(db, roundId), nameMap(db)]);
  return toRoundView(r, names);
}

export async function deleteRound(db: Db, roundId: string): Promise<void> {
  const res = await rounds(db).deleteOne({ _id: parseId(roundId, "Rodada") });
  if (res.deletedCount === 0) throw new ServiceError("Rodada não encontrada.", 404);
}

/** Define quem participa e em qual grupo (só enquanto a rodada não foi sorteada). */
export async function setRoundParticipants(
  db: Db,
  roundId: string,
  participants: RoundParticipant[],
): Promise<RoundView> {
  if (!Array.isArray(participants)) throw new ServiceError("Lista de participantes inválida.");
  const seen = new Set<string>();
  const clean: RoundParticipant[] = [];
  for (const p of participants) {
    if (!p || typeof p.userId !== "string" || !isGroup(p.group)) throw new ServiceError("Participante inválido.");
    if (seen.has(p.userId)) continue;
    seen.add(p.userId);
    clean.push({ userId: p.userId, group: p.group });
  }
  const names = await nameMap(db);
  for (const p of clean) if (!names.has(p.userId)) throw new ServiceError("Participante não encontrado.");

  const updated = await rounds(db).findOneAndUpdate(
    { _id: parseId(roundId, "Rodada"), status: "draft" },
    { $set: { participants: clean } },
    { returnDocument: "after" },
  );
  if (!updated) {
    await getRoundDoc(db, roundId); // 404 se não existir
    throw new ServiceError("O sorteio oficial já foi feito; cancele-o para alterar os participantes.", 409);
  }
  return toRoundView(updated, names);
}

export interface TestDrawResult {
  pairs: { giver: string; giverGroup: Group; receiver: string; receiverGroup: Group }[];
  violations: string[];
}

/** Sorteio de teste: não salva nada e mostra os pares ao admin. */
export async function testDraw(db: Db, roundId: string, rng: Rng = cryptoRng): Promise<TestDrawResult> {
  const [r, names] = await Promise.all([getRoundDoc(db, roundId), nameMap(db)]);
  const participants = toParticipants(r);
  const pairs = runDraw(participants, rng);
  const group = new Map(participants.map((p) => [p.id, p.group]));
  return {
    pairs: pairs.map((p) => ({
      giver: names.get(p.giverId)?.displayName ?? p.giverId,
      giverGroup: group.get(p.giverId)!,
      receiver: names.get(p.receiverId)?.displayName ?? p.receiverId,
      receiverGroup: group.get(p.receiverId)!,
    })),
    violations: validateDraw(participants, pairs),
  };
}

function runDraw(participants: Participant[], rng: Rng): Pair[] {
  try {
    return drawSecretSanta(participants, { rng });
  } catch (e) {
    throw new ServiceError((e as Error).message);
  }
}

/** Sorteio oficial: salva os pares e trava a rodada. Não devolve os pares. */
export async function officialDraw(db: Db, roundId: string, rng: Rng = cryptoRng): Promise<RoundView> {
  const r = await getRoundDoc(db, roundId);
  if (r.status !== "draft") throw new ServiceError("O sorteio oficial desta rodada já foi feito.", 409);
  const pairs = runDraw(toParticipants(r), rng);
  // Atualização atômica: só grava se a rodada continua em rascunho e com os mesmos participantes.
  const updated = await rounds(db).findOneAndUpdate(
    { _id: r._id, status: "draft", participants: r.participants },
    { $set: { status: "drawn", officialPairs: pairs, drawnAt: new Date(), revealedBy: [] } },
    { returnDocument: "after" },
  );
  if (!updated) throw new ServiceError("A rodada mudou enquanto o sorteio era feito. Tente novamente.", 409);
  return toRoundView(updated, await nameMap(db));
}

/** Desfaz o sorteio oficial (por exemplo, se alguém foi esquecido). */
export async function cancelOfficialDraw(db: Db, roundId: string): Promise<RoundView> {
  const updated = await rounds(db).findOneAndUpdate(
    { _id: parseId(roundId, "Rodada"), status: "drawn" },
    { $set: { status: "draft", revealedBy: [] }, $unset: { officialPairs: "", drawnAt: "" } },
    { returnDocument: "after" },
  );
  if (!updated) throw new ServiceError("Esta rodada não tem sorteio oficial.", 409);
  return toRoundView(updated, await nameMap(db));
}

// ---------- Participante ----------

export interface Assignment {
  roundId: string;
  roundName: string;
  drawnAt?: string;
  receiverName: string;
}

/** Quem a pessoa tirou em cada rodada oficial. Sorteios de teste nunca aparecem aqui. */
export async function myAssignments(db: Db, userId: string): Promise<Assignment[]> {
  const list = await rounds(db)
    .find({ status: "drawn", "participants.userId": userId })
    .sort({ drawnAt: -1 })
    .toArray();
  const names = await nameMap(db);
  return list.flatMap((r) => {
    const pair = r.officialPairs?.find((p) => p.giverId === userId);
    if (!pair) return [];
    return [
      {
        roundId: r._id.toHexString(),
        roundName: r.name,
        drawnAt: r.drawnAt?.toISOString(),
        receiverName: names.get(pair.receiverId)?.displayName ?? "(removido)",
      },
    ];
  });
}

export async function markRevealed(db: Db, userId: string, roundId: string): Promise<void> {
  await rounds(db).updateOne(
    { _id: parseId(roundId, "Rodada"), status: "drawn", "participants.userId": userId },
    { $addToSet: { revealedBy: userId } },
  );
}

