/**
 * Testes das regras de negócio com um MongoDB em memória (mongodb-memory-server).
 * Na primeira execução o pacote baixa o binário do MongoDB.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { MongoMemoryServer } from "mongodb-memory-server";
import { MongoClient, type Db } from "mongodb";
import { seededRng, validateDraw } from "@/lib/draw";
import {
  cancelOfficialDraw,
  changePassword,
  createRound,
  createUsers,
  deleteUser,
  getRound,
  listUsers,
  login,
  markRevealed,
  myAssignments,
  officialDraw,
  resetPassword,
  setAdmin,
  setRoundParticipants,
  testDraw,
  ServiceError,
  type CreatedCredential,
} from "@/lib/service";

let server: MongoMemoryServer;
let client: MongoClient;
let db: Db;

beforeAll(async () => {
  server = await MongoMemoryServer.create();
  client = await new MongoClient(server.getUri()).connect();
});

afterAll(async () => {
  await client?.close();
  await server?.stop();
});

let dbCounter = 0;
beforeEach(() => {
  db = client.db(`test${++dbCounter}`);
});

const env = { ADMIN_USERNAME: "admin.chefe", ADMIN_PASSWORD: "inicial123", ADMIN_NAME: "Admin Chefe" };

async function familyRound(spec: { A: string[]; B: string[]; N: string[] }) {
  const all = [...spec.A, ...spec.B, ...spec.N];
  const created = await createUsers(db, all);
  const byName = new Map(created.map((c) => [c.displayName, c]));
  const round = await createRound(db, "Natal");
  const participants = (["A", "B", "N"] as const).flatMap((g) =>
    spec[g].map((name) => ({ userId: byName.get(name)!.id, group: g })),
  );
  await setRoundParticipants(db, round.id, participants);
  return { round, created, byName, participants };
}

describe("login e primeiro admin", () => {
  it("cria o primeiro admin com as variáveis de ambiente quando o banco está vazio", async () => {
    const user = await login(db, "Admin.Chefe", "inicial123", env);
    expect(user).toMatchObject({ username: "admin.chefe", isAdmin: true, mustChangePassword: true, displayName: "Admin Chefe" });
    // Segundo login usa a senha do banco normalmente.
    expect(await login(db, "admin.chefe", "inicial123", env)).not.toBeNull();
  });

  it("não cria admin se a senha não bate ou se já existem usuários", async () => {
    expect(await login(db, "admin.chefe", "errada", env)).toBeNull();
    await createUsers(db, ["João Silva"]);
    expect(await login(db, "admin.chefe", "inicial123", env)).toBeNull();
  });

  it("rejeita senha errada e usuário inexistente", async () => {
    const [joao] = await createUsers(db, ["João Silva"]);
    expect(await login(db, "joao.silva", "errada", {})).toBeNull();
    expect(await login(db, "ninguem", joao.password, {})).toBeNull();
    expect(await login(db, "João.Silva", joao.password, {})).toMatchObject({ username: "joao.silva" });
  });
});

describe("troca de senha obrigatória", () => {
  it("novo usuário precisa trocar a senha; depois do troca o login usa a nova", async () => {
    const [joao] = await createUsers(db, ["João Silva"]);
    const user = (await login(db, "joao.silva", joao.password, {}))!;
    expect(user.mustChangePassword).toBe(true);

    await expect(changePassword(db, user.id, "errada", "novaSenha1")).rejects.toThrow(ServiceError);
    await expect(changePassword(db, user.id, joao.password, "123")).rejects.toThrow(/6 caracteres/);
    await expect(changePassword(db, user.id, joao.password, joao.password)).rejects.toThrow(/diferente/);

    const updated = await changePassword(db, user.id, joao.password, "novaSenha1");
    expect(updated.mustChangePassword).toBe(false);
    expect(await login(db, "joao.silva", joao.password, {})).toBeNull();
    expect(await login(db, "joao.silva", "novaSenha1", {})).toMatchObject({ mustChangePassword: false });
  });

  it("reset de senha gera nova senha e volta a exigir troca", async () => {
    const [joao] = await createUsers(db, ["João Silva"]);
    await changePassword(db, joao.id, joao.password, "novaSenha1");
    const cred = await resetPassword(db, joao.id);
    expect(cred.username).toBe("joao.silva");
    expect(await login(db, "joao.silva", "novaSenha1", {})).toBeNull();
    expect(await login(db, "joao.silva", cred.password, {})).toMatchObject({ mustChangePassword: true });
  });
});

describe("cadastro de usuários", () => {
  it("gera usuários únicos e credenciais para copiar", async () => {
    const created: CreatedCredential[] = await createUsers(db, ["João Silva", "João da Silva", "", "Maria Souza"]);
    expect(created.map((c) => c.username)).toEqual(["joao.silva", "joao.silva2", "maria.souza"]);
    for (const c of created) expect(c.password).toMatch(/^[a-z]+-\d{4}$/);
    const again = await createUsers(db, ["João Silva"]);
    expect(again[0].username).toBe("joao.silva3");
    expect(await listUsers(db)).toHaveLength(4);
  });

  it("admin não pode se excluir nem tirar o próprio admin", async () => {
    const admin = (await login(db, "admin.chefe", "inicial123", env))!;
    await expect(deleteUser(db, admin.id, admin.id)).rejects.toThrow(ServiceError);
    await expect(setAdmin(db, admin.id, admin.id, false)).rejects.toThrow(ServiceError);
  });
});

describe("rodadas e sorteio", () => {
  const family = {
    A: ["Ana Alves", "Andre Alves", "Alice Alves"],
    B: ["Bruno Brito", "Beatriz Brito", "Bianca Brito"],
    N: ["Nina Neves", "Nuno Neves"],
  };

  it("sorteio de teste respeita as regras e não salva nada", async () => {
    const { round } = await familyRound(family);
    for (let seed = 1; seed <= 20; seed++) {
      const result = await testDraw(db, round.id, seededRng(seed));
      expect(result.violations).toEqual([]);
      expect(result.pairs).toHaveLength(8);
      for (const p of result.pairs) expect(`${p.giverGroup}${p.receiverGroup}`).not.toMatch(/^(AB|BA)$/);
    }
    const after = await getRound(db, round.id);
    expect(after.status).toBe("draft");
    // Participantes não veem sorteios de teste.
    const users = await listUsers(db);
    for (const u of users) expect(await myAssignments(db, u.id)).toEqual([]);
  });

  it("sorteio oficial: cada um vê quem tirou, regras respeitadas e só pode ser feito uma vez", async () => {
    const { round, participants } = await familyRound(family);
    const view = await officialDraw(db, round.id, seededRng(5));
    expect(view.status).toBe("drawn");
    expect(JSON.stringify(view)).not.toContain("officialPairs");

    await expect(officialDraw(db, round.id)).rejects.toThrow(/já foi feito/);
    await expect(setRoundParticipants(db, round.id, [])).rejects.toThrow(ServiceError);

    const users = await listUsers(db);
    const nameToId = new Map(users.map((u) => [u.displayName, u.id]));
    const pairs = [];
    for (const u of users) {
      const list = await myAssignments(db, u.id);
      expect(list).toHaveLength(1);
      pairs.push({ giverId: u.id, receiverId: nameToId.get(list[0].receiverName)! });
    }
    const people = participants.map((p) => ({ id: p.userId, group: p.group }));
    expect(validateDraw(people, pairs)).toEqual([]);
  });

  it("registra quem já revelou e permite cancelar o oficial", async () => {
    const { round, byName } = await familyRound(family);
    await officialDraw(db, round.id);
    const ana = byName.get("Ana Alves")!.id;
    await markRevealed(db, ana, round.id);
    const v = await getRound(db, round.id);
    expect(v.participants.find((p) => p.userId === ana)?.revealed).toBe(true);
    expect(v.participants.filter((p) => p.revealed)).toHaveLength(1);

    // Não pode excluir quem está num sorteio oficial.
    const admin = (await createUsers(db, ["Chefe Admin"]))[0];
    await expect(deleteUser(db, admin.id, ana)).rejects.toThrow(/sorteio oficial/);

    const cancelled = await cancelOfficialDraw(db, round.id);
    expect(cancelled.status).toBe("draft");
    expect(cancelled.participants.every((p) => !p.revealed)).toBe(true);
    expect(await myAssignments(db, ana)).toEqual([]);
    await expect(cancelOfficialDraw(db, round.id)).rejects.toThrow(ServiceError);
  });

  it("recusa divisão impossível com mensagem clara", async () => {
    const { round } = await familyRound({ A: ["Ana Alves", "Andre Alves"], B: ["Bruno Brito", "Bia Brito"], N: [] });
    const view = await getRound(db, round.id);
    expect(view.problems.length).toBeGreaterThan(0);
    await expect(testDraw(db, round.id)).rejects.toThrow(/neutros/i);
    await expect(officialDraw(db, round.id)).rejects.toThrow(ServiceError);
    expect((await getRound(db, round.id)).status).toBe("draft");
  });

  it("valida participantes e grupos", async () => {
    const round = await createRound(db, "Teste");
    const [u] = await createUsers(db, ["João Silva"]);
    await expect(
      setRoundParticipants(db, round.id, [{ userId: u.id, group: "X" as never }]),
    ).rejects.toThrow(ServiceError);
    await expect(
      setRoundParticipants(db, round.id, [{ userId: "000000000000000000000000", group: "A" }]),
    ).rejects.toThrow(ServiceError);
    await expect(createRound(db, "  ")).rejects.toThrow(ServiceError);
  });

  it("excluir usuário remove ele das rodadas em preparação", async () => {
    const { round, byName } = await familyRound(family);
    const admin = (await createUsers(db, ["Chefe Admin"]))[0];
    await deleteUser(db, admin.id, byName.get("Nina Neves")!.id);
    expect((await getRound(db, round.id)).participants).toHaveLength(7);
  });
});
