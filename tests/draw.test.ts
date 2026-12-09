import { describe, expect, it } from "vitest";
import {
  canGive,
  checkFeasibility,
  drawSecretSanta,
  DrawError,
  seededRng,
  validateDraw,
  type Group,
  type Participant,
} from "@/lib/draw";

function make(a: number, b: number, n: number): Participant[] {
  const list: Participant[] = [];
  const add = (g: Group, count: number) => {
    for (let i = 0; i < count; i++) list.push({ id: `${g}${i + 1}`, group: g });
  };
  add("A", a);
  add("B", b);
  add("N", n);
  return list;
}

describe("canGive", () => {
  it("bloqueia A -> B e B -> A", () => {
    expect(canGive("A", "B")).toBe(false);
    expect(canGive("B", "A")).toBe(false);
  });
  it("permite todo o resto", () => {
    const ok: [Group, Group][] = [
      ["A", "A"], ["A", "N"], ["B", "B"], ["B", "N"], ["N", "A"], ["N", "B"], ["N", "N"],
    ];
    for (const [g, r] of ok) expect(canGive(g, r)).toBe(true);
  });
});

describe("checkFeasibility", () => {
  it("exige pelo menos 3 pessoas", () => {
    expect(checkFeasibility(make(0, 0, 2))).not.toEqual([]);
    expect(checkFeasibility(make(0, 0, 0))).not.toEqual([]);
    expect(checkFeasibility(make(0, 0, 3))).toEqual([]);
  });
  it("sem neutros, cada grupo precisa de 0 ou 3+ pessoas", () => {
    expect(checkFeasibility(make(2, 3, 0))).not.toEqual([]);
    expect(checkFeasibility(make(1, 5, 0))).not.toEqual([]);
    expect(checkFeasibility(make(3, 3, 0))).toEqual([]);
    expect(checkFeasibility(make(4, 0, 0))).toEqual([]);
  });
  it("grupos pequenos precisam de neutros suficientes", () => {
    expect(checkFeasibility(make(1, 1, 1))).not.toEqual([]);
    expect(checkFeasibility(make(1, 1, 2))).toEqual([]);
    expect(checkFeasibility(make(2, 2, 2))).toEqual([]);
  });
  it("pessoa sozinha em A ou B precisa de 2 neutros", () => {
    expect(checkFeasibility(make(1, 10, 1))).not.toEqual([]);
    expect(checkFeasibility(make(10, 1, 1))).not.toEqual([]);
    expect(checkFeasibility(make(1, 10, 2))).toEqual([]);
  });
  it("detecta ids repetidos e grupos inválidos", () => {
    expect(checkFeasibility([{ id: "x", group: "A" }, { id: "x", group: "A" }, { id: "y", group: "N" }])).not.toEqual([]);
    expect(checkFeasibility([{ id: "x", group: "Z" as Group }])).not.toEqual([]);
  });
});

describe("drawSecretSanta", () => {
  const scenarios: [number, number, number][] = [
    [0, 0, 3], [3, 0, 0], [3, 3, 0], [5, 4, 3], [1, 0, 2], [2, 0, 1], [1, 1, 2],
    [2, 2, 2], [1, 2, 2], [6, 6, 1], [10, 8, 4], [1, 10, 2], [15, 15, 0], [20, 20, 10],
  ];

  for (const [a, b, n] of scenarios) {
    it(`respeita todas as regras com A=${a}, B=${b}, Neutros=${n} (200 sorteios)`, () => {
      const people = make(a, b, n);
      for (let seed = 1; seed <= 200; seed++) {
        const pairs = drawSecretSanta(people, { rng: seededRng(seed) });
        expect(validateDraw(people, pairs)).toEqual([]);
        expect(pairs).toHaveLength(people.length);
      }
    });
  }

  it("nunca há par recíproco, ninguém tira a si e A/B nunca se cruzam (verificação explícita)", () => {
    const people = make(4, 4, 2);
    const group = new Map(people.map((p) => [p.id, p.group]));
    for (let seed = 1; seed <= 1000; seed++) {
      const pairs = drawSecretSanta(people, { rng: seededRng(seed) });
      const gives = new Map(pairs.map((p) => [p.giverId, p.receiverId]));
      for (const { giverId, receiverId } of pairs) {
        expect(receiverId).not.toBe(giverId);
        expect(gives.get(receiverId)).not.toBe(giverId);
        const pair = `${group.get(giverId)}${group.get(receiverId)}`;
        expect(pair).not.toBe("AB");
        expect(pair).not.toBe("BA");
      }
      expect(new Set(pairs.map((p) => p.receiverId)).size).toBe(people.length);
    }
  });

  it("é reproduzível com a mesma semente e varia entre sementes", () => {
    const people = make(4, 4, 3);
    const p1 = drawSecretSanta(people, { rng: seededRng(42) });
    const p2 = drawSecretSanta(people, { rng: seededRng(42) });
    expect(p1).toEqual(p2);
    const distinct = new Set<string>();
    for (let seed = 1; seed <= 50; seed++) {
      distinct.add(JSON.stringify(drawSecretSanta(people, { rng: seededRng(seed) })));
    }
    expect(distinct.size).toBeGreaterThan(20);
  });

  it("distribui os resultados de forma variada (todo destino permitido aparece)", () => {
    const people = make(3, 3, 2);
    const seen = new Set<string>();
    for (let seed = 1; seed <= 3000; seed++) {
      for (const p of drawSecretSanta(people, { rng: seededRng(seed) })) seen.add(`${p.giverId}>${p.receiverId}`);
    }
    // Cada pessoa de A pode tirar 2 de A + 2 neutros = 4; idem B; cada neutro pode tirar 7.
    expect(seen.size).toBe(3 * 4 + 3 * 4 + 2 * 7);
  });

  it("lança DrawError em cenários impossíveis", () => {
    expect(() => drawSecretSanta(make(0, 0, 2))).toThrow(DrawError);
    expect(() => drawSecretSanta(make(1, 1, 1))).toThrow(DrawError);
    expect(() => drawSecretSanta(make(2, 2, 0))).toThrow(DrawError);
  });

  it("lança DrawError quando a busca prova que é impossível (sem cair nas verificações rápidas)", () => {
    // A=1, B=1, N=2: verificação rápida passa; busca também deve achar solução.
    expect(() => drawSecretSanta(make(1, 1, 2), { rng: seededRng(1) })).not.toThrow();
    // A=2, B=2, N=1: precisa de 2 neutros -> impossível.
    expect(() => drawSecretSanta(make(2, 2, 1))).toThrow(DrawError);
  });

  it("aguenta uma família grande rapidamente", () => {
    const people = make(40, 40, 20);
    const start = Date.now();
    const pairs = drawSecretSanta(people, { rng: seededRng(7) });
    expect(validateDraw(people, pairs)).toEqual([]);
    expect(Date.now() - start).toBeLessThan(2000);
  });
});

describe("validateDraw", () => {
  const people = make(2, 2, 2);
  const good = drawSecretSanta(people, { rng: seededRng(3) });

  it("aceita um sorteio válido", () => {
    expect(validateDraw(people, good)).toEqual([]);
  });
  it("detecta par recíproco", () => {
    const people3: Participant[] = make(0, 0, 4);
    const pairs = [
      { giverId: "N1", receiverId: "N2" },
      { giverId: "N2", receiverId: "N1" },
      { giverId: "N3", receiverId: "N4" },
      { giverId: "N4", receiverId: "N3" },
    ];
    expect(validateDraw(people3, pairs).some((e) => e.includes("recíproco"))).toBe(true);
  });
  it("detecta A tirando B", () => {
    const p: Participant[] = [
      { id: "a", group: "A" }, { id: "b", group: "B" }, { id: "n", group: "N" },
    ];
    const pairs = [
      { giverId: "a", receiverId: "b" },
      { giverId: "b", receiverId: "n" },
      { giverId: "n", receiverId: "a" },
    ];
    expect(validateDraw(p, pairs).length).toBeGreaterThan(0);
  });
  it("detecta alguém tirando a si mesmo e pessoas sem par", () => {
    const p = make(0, 0, 3);
    expect(validateDraw(p, [{ giverId: "N1", receiverId: "N1" }]).length).toBeGreaterThan(1);
  });
});

describe("comparação com força bruta (todas as combinações pequenas)", () => {
  function* permutations(n: number): Generator<number[]> {
    const a = Array.from({ length: n }, (_, i) => i);
    const c = new Array(n).fill(0);
    yield a.slice();
    let i = 0;
    while (i < n) {
      if (c[i] < i) {
        const k = i % 2 === 0 ? 0 : c[i];
        [a[k], a[i]] = [a[i], a[k]];
        yield a.slice();
        c[i]++;
        i = 0;
      } else {
        c[i] = 0;
        i++;
      }
    }
  }

  function bruteForcePossible(people: Participant[]): boolean {
    const n = people.length;
    if (n === 0) return false;
    for (const perm of permutations(n)) {
      const pairs = people.map((p, i) => ({ giverId: p.id, receiverId: people[perm[i]].id }));
      if (validateDraw(people, pairs).length === 0) return true;
    }
    return false;
  }

  it("checkFeasibility e drawSecretSanta concordam com a força bruta até 7 pessoas", () => {
    for (let a = 0; a <= 7; a++)
      for (let b = 0; a + b <= 7; b++)
        for (let n = 0; a + b + n <= 7; n++) {
          const people = make(a, b, n);
          const possible = bruteForcePossible(people);
          const label = `A=${a} B=${b} N=${n}`;
          expect(checkFeasibility(people).length === 0, label).toBe(possible);
          if (possible) expect(() => drawSecretSanta(people, { rng: seededRng(a * 100 + b * 10 + n) }), label).not.toThrow();
          else expect(() => drawSecretSanta(people), label).toThrow(DrawError);
        }
  });
});
