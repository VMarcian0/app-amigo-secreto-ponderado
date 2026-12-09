import { describe, expect, it } from "vitest";
import {
  credentialsText,
  generateInitialPassword,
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

describe("generateInitialPassword", () => {
  it("gera palavra-4dígitos e varia", () => {
    const set = new Set<string>();
    for (let i = 0; i < 50; i++) {
      const p = generateInitialPassword();
      expect(p).toMatch(/^[a-z]+-\d{4}$/);
      set.add(p);
    }
    expect(set.size).toBeGreaterThan(40);
  });
});

describe("validateNewPassword", () => {
  it("exige tamanho mínimo e senha diferente da atual", () => {
    expect(validateNewPassword("123")).not.toBeNull();
    expect(validateNewPassword("abacaxi-1234", "abacaxi-1234")).not.toBeNull();
    expect(validateNewPassword("minhasenha", "abacaxi-1234")).toBeNull();
  });
});

describe("credentialsText", () => {
  it("monta texto fácil de copiar", () => {
    const text = credentialsText(
      { displayName: "João da Silva", username: "joao.silva", password: "tigre-1234" },
      "https://amigo.example.com",
    );
    expect(text).toContain("Usuário: joao.silva");
    expect(text).toContain("Senha inicial: tigre-1234");
    expect(text).toContain("Site: https://amigo.example.com");
    expect(text.split("\n")[0]).toContain("João da Silva");
  });
  it("omite o site quando não informado", () => {
    expect(credentialsText({ displayName: "A", username: "a", password: "x" })).not.toContain("Site:");
  });
});
