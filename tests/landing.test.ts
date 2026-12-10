import { describe, expect, it } from "vitest";
import { pickLandingPath, type LandingRound } from "@/lib/landing";

describe("pickLandingPath", () => {
  it("vai para a rodada com sorteio oficial mais recente", () => {
    const rounds: LandingRound[] = [
      { roundId: "nova-rascunho", status: "draft" },
      { roundId: "antiga", status: "drawn", drawnAt: "2025-12-01T00:00:00.000Z" },
      { roundId: "recente", status: "drawn", drawnAt: "2026-12-05T00:00:00.000Z" },
    ];
    expect(pickLandingPath(rounds)).toBe("/rodada/recente");
  });

  it("sem sorteio oficial, vai para a rodada em preparação mais recente (primeira da lista)", () => {
    expect(
      pickLandingPath([
        { roundId: "natal", status: "draft" },
        { roundId: "pascoa", status: "draft" },
      ]),
    ).toBe("/rodada/natal");
  });

  it("sem nenhuma rodada, vai para a página inicial", () => {
    expect(pickLandingPath([])).toBe("/");
  });
});
