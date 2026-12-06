// Two-phase search over the coordinates in tables.mjs (cubejs's tables, MIT, see NOTICE).
// Phase 1 is an iterative-deepening DFS: for each phase-1 depth limit D it explores the tree to D,
// and at EVERY node already in the subgroup G1 (orientation and slice solved) it attempts phase 2
// with the remaining length budget, keeping the shortest solution found. Moves are tried in the
// tables' fixed order. Deterministic: the search is bounded by a fixed node budget only, never by
// the wall clock, so two runs produce byte-identical output.
//   solve(cube, {maxLength, nodes, maxDepth1, targetLen, order})
//     {moves, nodes}: the shortest solution found within maxLength moves and `nodes` search nodes;
//     the search stops early once a solution of `targetLen` moves or fewer is found.
import { T, COORD, cornerParity, N_SLICE1, N_SLICE2, PARITY_MOVE, MOVES2, IN_MOVES2, NEXT1, NEXT2, initTables } from './tables.mjs';

const dist1f = (flip, twist, slice) => Math.max(T.sliceFlip[N_SLICE1 * flip + slice], T.sliceTwist[N_SLICE1 * twist + slice]);
const dist2f = (urtodf, urftodlf, frtobr, parity) =>
  Math.max(T.sliceURtoDFParity[(N_SLICE2 * urtodf + frtobr) * 2 + parity], T.sliceURFtoDLFParity[(N_SLICE2 * urftodlf + frtobr) * 2 + parity]);

export function solve(cube, { maxLength = 20, nodes = Infinity, maxDepth1 = 14, targetLen = 0, order = 'lex' } = {}) {
  initTables();
  const flip0 = COORD.flip.get(cube);
  const twist0 = COORD.twist.get(cube);
  const frtobr0 = COORD.FRtoBR.get(cube);
  const slice0 = (frtobr0 / 24) | 0;
  const parity0 = cornerParity(cube);
  const urftodlf0 = COORD.URFtoDLF.get(cube);
  const urtoul0 = COORD.URtoUL.get(cube);
  const ubtodf0 = COORD.UBtoDF.get(cube);

  const path = new Int8Array(64);
  let best = null;
  let bestLen = maxLength + 1;
  let spent = 0;
  let stop = false;

  function phase2(depth, togo, urtodf, urftodlf, frtobr, parity, last) {
    if (++spent > nodes) { stop = true; return false; }
    if (togo === 0) return dist2f(urtodf, urftodlf, frtobr, parity) === 0;
    if (dist2f(urtodf, urftodlf, frtobr, parity) > togo) return false;
    const cands = NEXT2[last];
    // order candidate moves by resulting dist2, ascending, ties by move index
    const ord = order === 'greedy' ? (() => {
      const o = new Array(cands.length);
      for (let i = 0; i < cands.length; i++) {
        const m = cands[i];
        o[i] = [dist2f(T.URtoDF[urtodf * 18 + m], T.URFtoDLF[urftodlf * 18 + m], T.FRtoBR[frtobr * 18 + m], PARITY_MOVE[parity][m]), m];
      }
      o.sort((a, b) => (a[0] - b[0]) || (a[1] - b[1]));
      return o.map((x) => x[1]);
    })() : cands;
    for (let k = 0; k < ord.length; k++) {
      const m = ord[k];
      path[depth] = m;
      if (phase2(depth + 1, togo - 1, T.URtoDF[urtodf * 18 + m], T.URFtoDLF[urftodlf * 18 + m], T.FRtoBR[frtobr * 18 + m], PARITY_MOVE[parity][m], (m / 3) | 0)) return true;
      if (stop) return false;
    }
    return false;
  }

  function tryPhase2(d1) {
    let urftodlf = urftodlf0;
    let frtobr = frtobr0;
    let parity = parity0;
    let urtoul = urtoul0;
    let ubtodf = ubtodf0;
    for (let i = 0; i < d1; i++) {
      const m = path[i];
      urftodlf = T.URFtoDLF[urftodlf * 18 + m];
      frtobr = T.FRtoBR[frtobr * 18 + m];
      parity = PARITY_MOVE[parity][m];
      urtoul = T.URtoUL[urtoul * 18 + m];
      ubtodf = T.UBtoDF[ubtodf * 18 + m];
    }
    const urtodf = T.merge[urtoul * 336 + ubtodf];
    const last = d1 === 0 ? 6 : (path[d1 - 1] / 3) | 0;
    const d2min = dist2f(urtodf, urftodlf, frtobr, parity);
    for (let d2 = d2min; d1 + d2 < bestLen; d2++) {
      if (phase2(d1, d2, urtodf, urftodlf, frtobr, parity, last)) {
        best = Array.from(path.subarray(0, d1 + d2));
        bestLen = d1 + d2;
        if (bestLen <= targetLen) stop = true;
        return;
      }
      if (stop) return;
    }
  }

  function phase1(depth, flip, twist, slice, last, maxDepth1) {
    if (++spent > nodes) { stop = true; return; }
    const d = dist1f(flip, twist, slice);
    if (d === 0 && depth > 0 && !IN_MOVES2[path[depth - 1]]) {
      tryPhase2(depth);
      if (stop) return;
    }
    if (depth >= maxDepth1) return;
    if (depth + d > maxDepth1) return;
    const cands = NEXT1[last];
    const ord = order === 'greedy' ? (() => {
      const o = new Array(cands.length);
      for (let i = 0; i < cands.length; i++) {
        const m = cands[i];
        o[i] = [dist1f(T.flip[flip * 18 + m], T.twist[twist * 18 + m], (T.FRtoBR[slice * 24 * 18 + m] / 24) | 0), m];
      }
      o.sort((a, b) => (a[0] - b[0]) || (a[1] - b[1]));
      return o.map((x) => x[1]);
    })() : cands;
    for (let k = 0; k < ord.length; k++) {
      const m = ord[k];
      path[depth] = m;
      phase1(depth + 1, T.flip[flip * 18 + m], T.twist[twist * 18 + m], (T.FRtoBR[slice * 24 * 18 + m] / 24) | 0, (m / 3) | 0, maxDepth1);
      if (stop) return;
    }
  }

  const dMin = 8;
  for (let D = dMin; D <= Math.min(maxDepth1, maxLength - 7) && !stop; D++) {
    phase1(0, flip0, twist0, slice0, 6, D);
    if (bestLen <= targetLen) break;
  }
  return { moves: best, nodes: Math.min(spent, nodes) };
}
