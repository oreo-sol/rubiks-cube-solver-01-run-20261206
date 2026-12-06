// Whole-cube rotations and the inverse cube, used to give the two-phase search many
// independent starting orientations: a solution's length varies a lot with the cube's
// orientation relative to the solver's U/D axis, so the best of 24 rotations x (cube,
// inverse) is usually 1-2 moves shorter than any single orientation. Pure geometry,
// no clock, no randomness.
//
// A rotation is a 3x3 signed permutation matrix with determinant +1, applied to each
// facelet's 3D position and normal. The facelet string of the rotated cube is relabelled
// by the same rotation's face map so its centres stay home (the facelet string format
// requires that); a move of the rotated cube maps back to the original cube through the
// inverse face map, and a solution of the inverse cube maps back by inverting each move
// and reversing the order.
import { Cube, FACES } from './cube.mjs';

// Facelet index = face*9 + row*3 + col; faces U, R, F, D, L, B.
function posOf(face, r, c) {
  switch (face) {
    case 0: return [c - 1, 1, r - 1];
    case 1: return [1, 1 - r, 1 - c];
    case 2: return [c - 1, 1 - r, 1];
    case 3: return [c - 1, -1, 1 - r];
    case 4: return [-1, 1 - r, c - 1];
    default: return [1 - c, 1 - r, -1];
  }
}
function normalOf(face) {
  return [[0, 1, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [-1, 0, 0], [0, 0, -1]][face];
}
const NORMALS = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [-1, 0, 0], [0, 0, -1]];

const keyOf = (p, n) => p.join(',') + '|' + n.join(',');
const idxByKey = new Map();
for (let f = 0; f < 6; f++) {
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      idxByKey.set(keyOf(posOf(f, r, c), normalOf(f)), f * 9 + r * 3 + c);
    }
  }
}

const applyM = (M, v) => [0, 1, 2].map((i) => M[i][0] * v[0] + M[i][1] * v[1] + M[i][2] * v[2]);

function* rotationMatrices() {
  const perms = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  for (const p of perms) {
    const parity = ((p[0] > p[1]) + (p[0] > p[2]) + (p[1] > p[2])) % 2 === 0 ? 1 : -1;
    for (const s0 of [1, -1]) {
      for (const s1 of [1, -1]) {
        for (const s2 of [1, -1]) {
          if (s0 * s1 * s2 * parity !== 1) continue;
          const M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
          for (let i = 0; i < 3; i++) M[i][p[i]] = [s0, s1, s2][i];
          yield M;
        }
      }
    }
  }
}

function rotInfo(M) {
  const perm = new Array(54);
  for (let f = 0; f < 6; f++) {
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const i = f * 9 + r * 3 + c;
        perm[i] = idxByKey.get(keyOf(applyM(M, posOf(f, r, c)), applyM(M, normalOf(f))));
      }
    }
  }
  const fmap = new Array(6);
  for (let f = 0; f < 6; f++) {
    const n = applyM(M, normalOf(f));
    fmap[f] = NORMALS.findIndex((x) => x.join() === n.join());
  }
  const invFmap = new Array(6);
  for (let f = 0; f < 6; f++) invFmap[fmap[f]] = f;
  return { perm, fmap, invFmap };
}

/** The 24 whole-cube rotations, each {perm, fmap, invFmap}; index 0 is the identity. */
export const ROTATIONS = [...rotationMatrices()].map(rotInfo);

/** The facelet string of `s` rotated by `rot`, with face letters relabelled so centres stay home. */
export function rotFacelets(s, rot) {
  const out = new Array(54);
  for (let i = 0; i < 54; i++) out[rot.perm[i]] = FACES[rot.fmap[FACES.indexOf(s[i])]];
  return out.join('');
}

/** The inverse of a cube: solving it and inverting the solution solves the original. */
export function invertCube(c) {
  const cp = new Array(8);
  const co = new Array(8);
  const ep = new Array(12);
  const eo = new Array(12);
  for (let i = 0; i < 8; i++) {
    cp[c.cp[i]] = i;
    co[c.cp[i]] = (3 - c.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    ep[c.ep[i]] = i;
    eo[c.ep[i]] = c.eo[i];
  }
  return new Cube({ cp, co, ep, eo });
}

/** The inverse of move number m (U <-> U', U2 stays U2). */
export const invMove = (m) => ((m / 3) | 0) * 3 + [2, 1, 0][m % 3];

/**
 * Maps a solution of a rotated (and optionally inverted) cube back to a solution of the
 * original cube: each move's face goes through the rotation's inverse face map, and when
 * the cube was inverted the moves are inverted and reversed.
 */
export function mapBack(moves, rot, inverted) {
  let t = moves.map((m) => rot.invFmap[(m / 3) | 0] * 3 + (m % 3));
  if (inverted) t = t.map(invMove).reverse();
  return t;
}
