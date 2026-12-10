import { describe, expect, it } from "vitest";
import { EMPTY_PROFILE, NOTES_MAX, normalizeProfile, withDefaults } from "@/lib/profile";

describe("normalizeProfile", () => {
  it("limpa espaços e aceita tamanhos da lista (maiúsculas ou minúsculas)", () => {
    expect(
      normalizeProfile({ shirtSize: " gg ", flipFlopSize: " 37/38 ", shoeSize: "38", notes: "  Gosto de café  " }),
    ).toEqual({ shirtSize: "GG", flipFlopSize: "37/38", shoeSize: "38", notes: "Gosto de café" });
    expect(normalizeProfile({ shirtSize: "10" }).shirtSize).toBe("10");
  });

  it("recusa tamanho de camiseta fora da lista", () => {
    expect(() => normalizeProfile({ shirtSize: "XXXXL" })).toThrow(/camiseta/);
    expect(() => normalizeProfile({ shirtSize: "3" })).toThrow();
  });

  it("corta textos longos e ignora tipos errados", () => {
    const p = normalizeProfile({ flipFlopSize: "12345678901234", notes: "a".repeat(NOTES_MAX + 50), shoeSize: 38 });
    expect(p.flipFlopSize).toHaveLength(10);
    expect(p.notes).toHaveLength(NOTES_MAX);
    expect(p.shoeSize).toBe("");
  });

  it("aceita perfil vazio", () => {
    expect(normalizeProfile({})).toEqual(EMPTY_PROFILE);
    expect(normalizeProfile(null)).toEqual(EMPTY_PROFILE);
  });
});

describe("withDefaults", () => {
  it("completa campos ausentes", () => {
    expect(withDefaults(undefined)).toEqual(EMPTY_PROFILE);
    expect(withDefaults({ shoeSize: "40" })).toEqual({ ...EMPTY_PROFILE, shoeSize: "40" });
  });
});
