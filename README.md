[![make.fun](https://make.fun/badge/rubiks-cube-solver-01-run-20261206.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)
[![rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/oreo-sol/rubiks-cube-solver-01-run-20261206/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)
[![reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/oreo-sol/rubiks-cube-solver-01-run-20261206/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)

# Rubik's Cube solver

A short-move solver for 3x3x3 cubes, built for make.fun's
[Build the best Rubik's Cube solver, 6 December 2026](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)
bounty ($150 in USDC, 50 paid places).

`main.ts` (Node 22) reads each scrambled cube from `/input/<id>/cube.txt` — a 54-letter
facelet string — and writes a move string to `/output/<id>/solution.txt`, as short as
possible in the half-turn metric (U, U2 and U' each count one move).

## How it works

Kociemba's two-phase algorithm (the coordinates, move tables and pruning tables of
cubejs 1.3.2, MIT — see NOTICE), with a search that tries phase 2 at every subgroup
node while phase 1 deepens, bounded by a fixed count of search nodes only. Because a
solution's length depends strongly on the cube's orientation relative to the solver's
U/D axis, each cube is solved from all 24 whole-cube rotations, both as itself and as
its inverse (48 independent draws), and the shortest solution wins. A safety fallback
(first solution of at most 22 moves) guarantees every cube is answered, then the
diversity pass stops a cube's search once a 19-move solution is found, with a short
bonus hunt for an 18-move one when the 19 came fast.

The search never reads the wall clock and uses no randomness, so two executions on the
same set output byte-identical files. The whole 10-cube set takes about 16 seconds on
one CPU, well inside the 60-second wall budget.

Practice set (the kit's `practice/`): **score 700,906** — average 19.1 moves
(19, 20, 20, 19, 19, 19, 20, 19, 20, 16), against the house baseline's 564,967.

## Layout

- `main.ts` — the driver: staged search per cube, reads `/input`, writes `/output`.
- `solver.mjs` — the two-phase search over the tables.
- `tables.mjs` — the two-phase coordinates, move tables and pruning tables.
- `cube.mjs` — the cubie model and the 18 face turns.
- `rotations.mjs` — the 24 whole-cube rotations and the inverse cube.
- `LICENSE` (MIT), `NOTICE` (upstream attribution).
