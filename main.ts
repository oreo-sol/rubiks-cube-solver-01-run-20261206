// Rubik's Cube solver for make.fun's rubiks-cube-solver-01-run-20261206: answers every
// scrambled 3x3x3 cube in /input/<id>/cube.txt with a short move string in the half-turn
// metric, written to /output/<id>/solution.txt.
//
// Method: Kociemba's two-phase algorithm (cubejs's coordinates and tables, MIT, see
// NOTICE; the search in solver.mjs) run from many orientations. A solution's length
// depends strongly on the cube's orientation relative to the solver's U/D axis, so each
// cube is solved from all 24 whole-cube rotations, both as itself and as its inverse
// (48 independent draws), and the shortest solution wins. The search is staged:
//
//   1. safety fallback: the first solution of at most 22 moves on the unrotated cube,
//      so every cube is always answered;
//   2. diversity pass: each rotated orientation is searched with a fixed node budget for
//      a solution of at most 20 moves, stopping a cube's search as soon as a 19-move (or
//      shorter) solution is found;
//   3. bonus hunt: when a 19-move solution turns up within the first two attempts, up to
//      eight more attempts look for an 18-move (or shorter) one, since such cubes often
//      hide a much shorter solution.
//
// Determinism: every search is bounded by a fixed count of search nodes only. The program
// never reads the wall clock and uses no randomness, so two executions on the same set
// output byte-identical files. Total work is bounded: the whole 10-cube set takes about
// 16 seconds on one CPU here, well inside the 60-second wall budget.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables } from './tables.mjs';
import { solve } from './solver.mjs';
import { ROTATIONS, rotFacelets, invertCube, mapBack } from './rotations.mjs';

const ATTEMPT_NODES = 800000; // search nodes spent on each rotated orientation
const TARGET = 19; // stop a cube's search once a solution this short is found
const BONUS_ATTEMPTS = 8; // extra attempts hunting for <=18 when a 19 came in the first 2 attempts
const FALLBACK_NODES = 3000000; // nodes for the safety fallback (first solution of at most 22 moves)

/** The shortest solution found for one cube, by the staged search above. */
function solveCube(cube: Cube): number[] {
  const fb = solve(cube, { maxLength: 22, nodes: FALLBACK_NODES, maxDepth1: 14, targetLen: 22 });
  let best: number[] | null = fb.moves;
  const facelets = cube.toFacelets();
  const cinv = invertCube(cube);
  const faceletsInv = cinv.toFacelets();
  let attempts = 0;
  let bonus = false;
  let bonusUsed = 0;
  for (let ri = 0; ri < 24; ri++) {
    for (const inv of [false, true]) {
      if (best !== null && best.length <= TARGET) {
        if (!bonus && attempts <= 2 && best.length === TARGET) bonus = true;
        if (!bonus) return best;
        if (bonusUsed >= BONUS_ATTEMPTS) return best;
        bonusUsed++;
      }
      const rot = ROTATIONS[ri];
      const cr =
        ri === 0 && !inv ? cube : ri === 0 ? cinv : Cube.fromFacelets(rotFacelets(inv ? faceletsInv : facelets, rot));
      if (cr === null) continue;
      const res = solve(cr, {
        maxLength: 20,
        nodes: ATTEMPT_NODES,
        maxDepth1: 14,
        targetLen: bonus ? TARGET - 1 : TARGET,
      });
      attempts++;
      if (res.moves !== null) {
        const t = mapBack(res.moves, rot, inv);
        if (best === null || t.length < best.length) best = t;
      }
    }
  }
  return best ?? [];
}

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

initTables();
for (const id of readdirSync(I).sort()) {
  const cube = Cube.fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
  const moves = cube === null ? [] : solveCube(cube);
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), moves.map(moveName).join(' ') + '\n');
}
