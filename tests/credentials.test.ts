import { describe, expect, it } from "vitest";
import {
  credentialsText,
  generateMagicToken,
  hashMagicToken,
  normalizeUsername,
  parseFullName,
  uniqueUsername,
  validateNewPassword,
} from "@/lib/credentials";

describe("parseFullName", () => {
  it("usa primeiro nome e último sobrenome, sem acentos", () => {
    expect(parseFullName("João da Silva")).toEqual({ displayName: "João da Silva", username: "joao.silva" });
    expect(parseFullName("  Ana   Paula  Conceição  ").username).toBe("ana.conceicao");
    expect(parseFullName("José Antônio dos Santos").username).toBe("jose.santos");
  });
  it("ignora conectores no fim e caracteres especiais", () => {
    expect(parseFullName("Maria D'Ávila").username).toBe("maria.davila");
    expect(parseFullName("Pedro de").username).toBe("pedro");
  });
  it("aceita nome único", () => {
    expect(parseFullName("Vovó").username).toBe("vovo");
  });
  it("rejeita nome vazio", () => {
    expect(() => parseFullName("   ")).toThrow();
    expect(() => parseFullName("!!!")).toThrow();
  });
});

describe("uniqueUsername", () => {
  it("acrescenta número quando já existe", () => {
    expect(uniqueUsername("joao.silva", [])).toBe("joao.silva");
    expect(uniqueUsername("joao.silva", ["joao.silva"])).toBe("joao.silva2");
    expect(uniqueUsername("joao.silva", ["joao.silva", "joao.silva2"])).toBe("joao.silva3");
  });
});

describe("normalizeUsername", () => {
  it("ignora maiúsculas, espaços e acentos digitados no login", () => {
    expect(normalizeUsername("  João.Silva ")).toBe("joao.silva");
  });
});

describe("link mágico", () => {
  it("gera tokens longos, diferentes, e guarda só o hash", () => {
    const tokens = new Set<string>();
    for (let i = 0; i < 50; i++) {
      const { token, tokenHash } = generateMagicToken();
      expect(token).toMatch(/^[A-Za-z0-9_-]{40,}$/);
      expect(tokenHash).toMatch(/^[0-9a-f]{64}$/);
      expect(tokenHash).not.toContain(token);
      expect(hashMagicToken(token)).toBe(tokenHash);
      tokens.add(token);
    }
    expect(tokens.size).toBe(50);
  });
});

describe("validateNewPassword", () => {
  it("aceita senha simples com 4+ caracteres", () => {
    expect(validateNewPassword("1234")).toBeNull();
    expect(validateNewPassword("abcd")).toBeNull();
  });
  it("recusa senha curta ou inválida", () => {
    expect(validateNewPassword("123")).not.toBeNull();
    expect(validateNewPassword("")).not.toBeNull();
    expect(validateNewPassword(undefined)).not.toBeNull();
    expect(validateNewPassword("x".repeat(201))).not.toBeNull();
  });
});

describe("credentialsText", () => {
  it("monta texto com o link de acesso e o usuário", () => {
    const text = credentialsText(
      { displayName: "João da Silva", username: "joao.silva", token: "abc_DEF-123" },
      "https://amigo-secreto.vmarciano.com.br/",
    );
    expect(text).toContain("Seu acesso: https://amigo-secreto.vmarciano.com.br/entrar?t=abc_DEF-123");
    expect(text).toContain("Usuário: joao.silva");
    expect(text).not.toMatch(/senha inicial/i);
    expect(text.split("\n")[0]).toContain("João da Silva");
  });
});
