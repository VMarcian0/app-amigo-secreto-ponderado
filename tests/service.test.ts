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
  createMagicLink,
  getProfile,
  loginWithMagicLink,
  markRevealed,
  myRound,
  myRounds,
  officialDraw,
  setAdmin,
  setRoundNotes,
  setRoundParticipants,
  updateProfile,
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
    await loginWithMagicLink(db, joao.token);
    await changePassword(db, joao.id, "", "1234");
    expect(await login(db, "joao.silva", "errada", {})).toBeNull();
    expect(await login(db, "ninguem", "1234", {})).toBeNull();
    expect(await login(db, "João.Silva", "1234", {})).toMatchObject({ username: "joao.silva" });
  });
});

/** Data relativa em dias. */
const days = (n: number) => new Date(Date.now() + n * 24 * 60 * 60 * 1000);

describe("link mágico", () => {
  it("quem acabou de ser cadastrado não tem senha: só entra pelo link", async () => {
    const [joao] = await createUsers(db, ["João Silva"]);
    expect(await login(db, "joao.silva", "", {})).toBeNull();
    expect(await login(db, "joao.silva", joao.token, {})).toBeNull();
    const [u] = await listUsers(db);
    expect(u).toMatchObject({ hasPassword: false, linkStatus: "pending", mustChangePassword: true });
  });

  it("o link funciona uma única vez", async () => {
    const [joao] = await createUsers(db, ["João Silva"]);
    const user = await loginWithMagicLink(db, joao.token);
    expect(user).toMatchObject({ username: "joao.silva", mustChangePassword: true });
    expect(await loginWithMagicLink(db, joao.token)).toBeNull();
    expect((await listUsers(db))[0].linkStatus).toBe("none");
  });

  it("link expirado não funciona e aparece como expirado", async () => {
    const [joao] = await createUsers(db, ["João Silva"], days(-31));
    expect((await listUsers(db))[0].linkStatus).toBe("expired");
    expect(await loginWithMagicLink(db, joao.token)).toBeNull();
    // Ainda valeria no dia 29.
    const [maria] = await createUsers(db, ["Maria Souza"], days(-29));
    expect(await loginWithMagicLink(db, maria.token)).not.toBeNull();
  });

  it("gerar um novo link invalida o anterior", async () => {
    const [joao] = await createUsers(db, ["João Silva"]);
    const novo = await createMagicLink(db, joao.id);
    expect(novo.token).not.toBe(joao.token);
    expect(novo.username).toBe("joao.silva");
    expect(await loginWithMagicLink(db, joao.token)).toBeNull();
    expect(await loginWithMagicLink(db, novo.token)).not.toBeNull();
  });

  it("recusa tokens inválidos", async () => {
    await createUsers(db, ["João Silva"]);
    expect(await loginWithMagicLink(db, "")).toBeNull();
    expect(await loginWithMagicLink(db, "x".repeat(43))).toBeNull();
    expect(await loginWithMagicLink(db, undefined as never)).toBeNull();
  });

  it("o token não fica guardado em texto no banco", async () => {
    const [joao] = await createUsers(db, ["João Silva"]);
    const raw = await db.collection("users").findOne({});
    expect(JSON.stringify(raw)).not.toContain(joao.token);
  });
});

describe("senha", () => {
  it("primeiro acesso: cria senha simples sem informar senha atual, depois entra com ela", async () => {
    const [joao] = await createUsers(db, ["João Silva"]);
    const user = (await loginWithMagicLink(db, joao.token))!;
    await expect(changePassword(db, user.id, "", "123")).rejects.toThrow(/4 caracteres/);
    const updated = await changePassword(db, user.id, "", "1234");
    expect(updated.mustChangePassword).toBe(false);
    expect(await login(db, "joao.silva", "1234", {})).toMatchObject({ mustChangePassword: false });
  });

  it("troca normal exige a senha atual", async () => {
    const [joao] = await createUsers(db, ["João Silva"]);
    await loginWithMagicLink(db, joao.token);
    await changePassword(db, joao.id, "", "1234");
    await expect(changePassword(db, joao.id, "errada", "abcd")).rejects.toThrow(/atual/);
    await changePassword(db, joao.id, "1234", "abcd");
    expect(await login(db, "joao.silva", "abcd", {})).not.toBeNull();
    expect(await login(db, "joao.silva", "1234", {})).toBeNull();
  });

  it("esqueceu a senha: novo link permite criar outra senha", async () => {
    const [joao] = await createUsers(db, ["João Silva"]);
    await loginWithMagicLink(db, joao.token);
    await changePassword(db, joao.id, "", "1234");
    const novo = await createMagicLink(db, joao.id);
    expect((await listUsers(db))[0]).toMatchObject({ hasPassword: true, linkStatus: "pending" });
    const user = (await loginWithMagicLink(db, novo.token))!;
    expect(user.mustChangePassword).toBe(true);
    await changePassword(db, joao.id, "", "nova");
    expect(await login(db, "joao.silva", "nova", {})).not.toBeNull();
  });
});

describe("cadastro de usuários", () => {
  it("gera usuários únicos e links para copiar", async () => {
    const created: CreatedCredential[] = await createUsers(db, ["João Silva", "João da Silva", "", "Maria Souza"]);
    expect(created.map((c) => c.username)).toEqual(["joao.silva", "joao.silva2", "maria.souza"]);
    expect(new Set(created.map((c) => c.token)).size).toBe(3);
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

describe("perfil", () => {
  it("começa vazio, salva e valida", async () => {
    const [joao] = await createUsers(db, ["João Silva"]);
    expect(await getProfile(db, joao.id)).toEqual({ shirtSize: "", flipFlopSize: "", shoeSize: "", notes: "" });
    await updateProfile(db, joao.id, { shirtSize: "g", flipFlopSize: "41/42", shoeSize: "42", notes: "Café e vinho" });
    expect(await getProfile(db, joao.id)).toEqual({ shirtSize: "G", flipFlopSize: "41/42", shoeSize: "42", notes: "Café e vinho" });
    await expect(updateProfile(db, joao.id, { shirtSize: "XXXXL" })).rejects.toThrow(ServiceError);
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
    for (const u of users) {
      const list = await myRounds(db, u.id);
      expect(list).toHaveLength(1);
      expect(list[0].status).toBe("draft");
      expect(list[0].receiver).toBeUndefined();
    }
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
      const list = await myRounds(db, u.id);
      expect(list).toHaveLength(1);
      pairs.push({ giverId: u.id, receiverId: nameToId.get(list[0].receiver!.name)! });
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
    expect((await myRounds(db, ana))[0].receiver).toBeUndefined();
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

  it("quem tirou vê o perfil atualizado da pessoa sorteada", async () => {
    const { round, byName } = await familyRound(family);
    await officialDraw(db, round.id);
    const ana = byName.get("Ana Alves")!.id;
    const [mine] = await myRounds(db, ana);
    const receiverId = byName.get(mine.receiver!.name)!.id;
    expect(mine.receiver!.profile.shirtSize).toBe("");

    await updateProfile(db, receiverId, { shirtSize: "M", shoeSize: "36", notes: "Livros" });
    const [again] = await myRounds(db, ana);
    expect(again.receiver!.profile).toMatchObject({ shirtSize: "M", shoeSize: "36", notes: "Livros" });
  });

  it("anotações da rodada: editáveis antes e depois do sorteio e visíveis só para participantes", async () => {
    const { round, byName } = await familyRound(family);
    const fora = (await createUsers(db, ["Fulano Fora"]))[0];
    await setRoundNotes(db, round.id, "  Valor mínimo: R$ 50  ");
    expect((await getRound(db, round.id)).notes).toBe("Valor mínimo: R$ 50");

    await officialDraw(db, round.id);
    const v = await setRoundNotes(db, round.id, "Valor mínimo: R$ 60\nTroca: 24/12");
    expect(v.status).toBe("drawn");

    const ana = byName.get("Ana Alves")!.id;
    expect((await myRounds(db, ana))[0].notes).toBe("Valor mínimo: R$ 60\nTroca: 24/12");
    expect(await myRounds(db, fora.id)).toEqual([]);

    await setRoundNotes(db, round.id, "x".repeat(3000));
    expect((await getRound(db, round.id)).notes).toHaveLength(2000);
    await expect(setRoundNotes(db, round.id, 5 as never)).rejects.toThrow(ServiceError);
  });

  it("página da rodada: só quem participa consegue abrir", async () => {
    const { round, byName } = await familyRound(family);
    const fora = (await createUsers(db, ["Fulano Fora"]))[0];
    const ana = byName.get("Ana Alves")!.id;

    const draft = await myRound(db, ana, round.id);
    expect(draft).toMatchObject({ roundId: round.id, status: "draft" });
    expect(draft.receiver).toBeUndefined();

    await officialDraw(db, round.id);
    const drawn = await myRound(db, ana, round.id);
    expect(drawn.receiver?.name).toBeTruthy();
    expect(drawn).toEqual((await myRounds(db, ana))[0]);

    await expect(myRound(db, fora.id, round.id)).rejects.toMatchObject({ status: 404 });
    await expect(myRound(db, ana, "invalido")).rejects.toMatchObject({ status: 404 });
    await expect(myRound(db, ana, "000000000000000000000000")).rejects.toMatchObject({ status: 404 });
  });
});
