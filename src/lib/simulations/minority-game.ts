import type { Rng } from "./rng";

/**
 * Minority game (Challet & Zhang 1997). N agents (N odd) each hold S fixed random
 * strategies; a strategy maps the last M winning sides (a history of 2^M possibilities)
 * to an action, +1 (buy) or −1 (sell). Each round every agent plays its currently
 * best-scoring strategy, the side chosen by fewer agents wins, and every strategy that
 * would have chosen the minority side gains a virtual point.
 */
export interface MinorityGameState {
  agents: number;
  memory: number;
  strategiesPerAgent: number;
  /** strategies[a * S + s] is a table of 2^M actions (±1). */
  strategies: Int8Array[];
  scores: Float64Array;
  /** Encoded last M outcomes (bit = 1 when +1 was the minority). */
  history: number;
  lastActions: Int8Array;
  round: number;
  /** Attendance A(t) = Σ a_i for each round played. */
  attendance: number[];
}

export function createMinorityGame(agents: number, memory: number, strategiesPerAgent: number, rng: Rng): MinorityGameState {
  const n = agents % 2 === 0 ? agents + 1 : agents;
  const P = 2 ** memory;
  const strategies: Int8Array[] = [];
  for (let k = 0; k < n * strategiesPerAgent; k++) {
    const table = new Int8Array(P);
    for (let h = 0; h < P; h++) table[h] = rng() < 0.5 ? 1 : -1;
    strategies.push(table);
  }
  return {
    agents: n,
    memory,
    strategiesPerAgent,
    strategies,
    scores: new Float64Array(n * strategiesPerAgent),
    history: Math.floor(rng() * P),
    lastActions: new Int8Array(n),
    round: 0,
    attendance: [],
  };
}

/** Plays one round (ties between equally scored strategies are broken at random). Returns the attendance. Mutates the state. */
export function playRound(state: MinorityGameState, rng: Rng): number {
  const { agents: n, strategiesPerAgent: S, strategies, scores, history } = state;
  let attendance = 0;
  for (let a = 0; a < n; a++) {
    let best = a * S;
    let ties = 1;
    for (let s = 1; s < S; s++) {
      const k = a * S + s;
      if (scores[k]! > scores[best]!) {
        best = k;
        ties = 1;
      } else if (scores[k] === scores[best] && rng() < 1 / ++ties) best = k;
    }
    const action = strategies[best]![history]!;
    state.lastActions[a] = action;
    attendance += action;
  }
  const minority = attendance > 0 ? -1 : 1;
  for (let k = 0; k < strategies.length; k++) if (strategies[k]![history] === minority) scores[k] = scores[k]! + 1;
  const mask = 2 ** state.memory - 1;
  state.history = ((history << 1) | (minority === 1 ? 1 : 0)) & mask;
  state.round++;
  state.attendance.push(attendance);
  return attendance;
}

/** σ²/N of the attendance over the given rounds (mean of A is ≈ 0, so σ² = ⟨A²⟩ − ⟨A⟩²). */
export function volatility(attendance: number[], agents: number): number {
  if (attendance.length === 0) return 0;
  const mean = attendance.reduce((s, a) => s + a, 0) / attendance.length;
  const variance = attendance.reduce((s, a) => s + (a - mean) ** 2, 0) / attendance.length;
  return variance / agents;
}

/** Control parameter α = 2^M / N. */
export function alpha(memory: number, agents: number): number {
  return 2 ** memory / agents;
}
