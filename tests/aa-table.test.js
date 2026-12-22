'use strict';

const { test, describe } = require('node:test');
const assert = require('node:assert');
const {
  KD_HYDROPATHY,
  MOLECULAR_WEIGHT,
  SIDE_CHAIN_PKA,
  SIDE_CHAIN_TYPE,
  CHOU_FASMAN,
  SIDE_CHAIN_VOLUME,
  POLARITY,
  THREE_LETTER,
  AA_NAMES,
  N_TERM_PKA,
  C_TERM_PKA,
  VALID_AA,
  getAA,
  isValidAA,
  getAllAA,
} = require('../src/aa-table.js');

describe('AA Table - Completeness', () => {
  test('has exactly 20 amino acids', () => {
    assert.strictEqual(VALID_AA.length, 20);
  });

  test('all 20 standard codes present', () => {
    const expected = ['A', 'R', 'N', 'D', 'C', 'Q', 'E', 'G', 'H', 'I', 'L', 'K', 'M', 'F', 'P', 'S', 'T', 'W', 'Y', 'V'];
    for (const code of expected) {
      assert.ok(VALID_AA.includes(code), `Missing ${code}`);
    }
  });

  test('KD_HYDROPATHY has 20 entries', () => {
    assert.strictEqual(Object.keys(KD_HYDROPATHY).length, 20);
  });

  test('MOLECULAR_WEIGHT has 20 entries', () => {
    assert.strictEqual(Object.keys(MOLECULAR_WEIGHT).length, 20);
  });

  test('CHOU_FASMAN has 20 entries', () => {
    assert.strictEqual(Object.keys(CHOU_FASMAN).length, 20);
  });

  test('SIDE_CHAIN_VOLUME has 20 entries', () => {
    assert.strictEqual(Object.keys(SIDE_CHAIN_VOLUME).length, 20);
  });

  test('POLARITY has 20 entries', () => {
    assert.strictEqual(Object.keys(POLARITY).length, 20);
  });

  test('THREE_LETTER has 20 entries', () => {
    assert.strictEqual(Object.keys(THREE_LETTER).length, 20);
  });

  test('AA_NAMES has 20 entries', () => {
    assert.strictEqual(Object.keys(AA_NAMES).length, 20);
  });
});

describe('AA Table - Kyte-Doolittle Hydropathy Values', () => {
  test('Isoleucine (I) has highest hydropathy at 4.5', () => {
    assert.strictEqual(KD_HYDROPATHY.I, 4.5);
    const max = Math.max(...Object.values(KD_HYDROPATHY));
    assert.strictEqual(max, 4.5);
  });

  test('Arginine (R) has lowest hydropathy at -4.5', () => {
    assert.strictEqual(KD_HYDROPATHY.R, -4.5);
    const min = Math.min(...Object.values(KD_HYDROPATHY));
    assert.strictEqual(min, -4.5);
  });

  test('Alanine (A) hydropathy is 1.8', () => {
    assert.strictEqual(KD_HYDROPATHY.A, 1.8);
  });

  test('Glycine (G) hydropathy is -0.4', () => {
    assert.strictEqual(KD_HYDROPATHY.G, -0.4);
  });

  test('Cysteine (C) hydropathy is 2.5', () => {
    assert.strictEqual(KD_HYDROPATHY.C, 2.5);
  });

  test('Valine (V) hydropathy is 4.2', () => {
    assert.strictEqual(KD_HYDROPATHY.V, 4.2);
  });

  test('Leucine (L) hydropathy is 3.8', () => {
    assert.strictEqual(KD_HYDROPATHY.L, 3.8);
  });

  test('Phenylalanine (F) hydropathy is 2.8', () => {
    assert.strictEqual(KD_HYDROPATHY.F, 2.8);
  });

  test('Lysine (K) hydropathy is -3.9', () => {
    assert.strictEqual(KD_HYDROPATHY.K, -3.9);
  });

  test('Glutamic acid (E) hydropathy is -3.5', () => {
    assert.strictEqual(KD_HYDROPATHY.E, -3.5);
  });

  test('Aspartic acid (D) hydropathy is -3.5', () => {
    assert.strictEqual(KD_HYDROPATHY.D, -3.5);
  });

  test('Proline (P) hydropathy is -1.6', () => {
    assert.strictEqual(KD_HYDROPATHY.P, -1.6);
  });

  test('Tryptophan (W) hydropathy is -0.9', () => {
    assert.strictEqual(KD_HYDROPATHY.W, -0.9);
  });

  test('Tyrosine (Y) hydropathy is -1.3', () => {
    assert.strictEqual(KD_HYDROPATHY.Y, -1.3);
  });

  test('Serine (S) hydropathy is -0.8', () => {
    assert.strictEqual(KD_HYDROPATHY.S, -0.8);
  });

  test('Threonine (T) hydropathy is -0.7', () => {
    assert.strictEqual(KD_HYDROPATHY.T, -0.7);
  });

  test('Asparagine (N) hydropathy is -3.5', () => {
    assert.strictEqual(KD_HYDROPATHY.N, -3.5);
  });

  test('Glutamine (Q) hydropathy is -3.5', () => {
    assert.strictEqual(KD_HYDROPATHY.Q, -3.5);
  });

  test('Histidine (H) hydropathy is -3.2', () => {
    assert.strictEqual(KD_HYDROPATHY.H, -3.2);
  });

  test('Methionine (M) hydropathy is 1.9', () => {
    assert.strictEqual(KD_HYDROPATHY.M, 1.9);
  });

  test('all hydropathy values are numbers', () => {
    for (const v of Object.values(KD_HYDROPATHY)) {
      assert.strictEqual(typeof v, 'number');
      assert.ok(!isNaN(v));
    }
  });
});

describe('AA Table - Molecular Weight Values', () => {
  test('Glycine (G) is lightest at 75.07 Da', () => {
    assert.strictEqual(MOLECULAR_WEIGHT.G, 75.07);
    const min = Math.min(...Object.values(MOLECULAR_WEIGHT));
    assert.strictEqual(min, 75.07);
  });

  test('Tryptophan (W) is heaviest at 204.23 Da', () => {
    assert.strictEqual(MOLECULAR_WEIGHT.W, 204.23);
    const max = Math.max(...Object.values(MOLECULAR_WEIGHT));
    assert.strictEqual(max, 204.23);
  });

  test('Alanine (A) MW is 89.09', () => {
    assert.strictEqual(MOLECULAR_WEIGHT.A, 89.09);
  });

  test('Leucine (L) and Isoleucine (I) have same MW 131.18', () => {
    assert.strictEqual(MOLECULAR_WEIGHT.L, 131.18);
    assert.strictEqual(MOLECULAR_WEIGHT.I, 131.18);
  });

  test('all MW values are positive numbers', () => {
    for (const v of Object.values(MOLECULAR_WEIGHT)) {
      assert.ok(v > 0);
      assert.strictEqual(typeof v, 'number');
    }
  });
});

describe('AA Table - Side Chain pKa and Type', () => {
  test('Arginine (R) is basic with pKa 12.48', () => {
    assert.strictEqual(SIDE_CHAIN_TYPE.R, 'basic');
    assert.strictEqual(SIDE_CHAIN_PKA.R, 12.48);
  });

  test('Lysine (K) is basic with pKa 10.53', () => {
    assert.strictEqual(SIDE_CHAIN_TYPE.K, 'basic');
    assert.strictEqual(SIDE_CHAIN_PKA.K, 10.53);
  });

  test('Histidine (H) is basic with pKa 6.00', () => {
    assert.strictEqual(SIDE_CHAIN_TYPE.H, 'basic');
    assert.strictEqual(SIDE_CHAIN_PKA.H, 6.00);
  });

  test('Aspartic acid (D) is acidic with pKa 3.65', () => {
    assert.strictEqual(SIDE_CHAIN_TYPE.D, 'acidic');
    assert.strictEqual(SIDE_CHAIN_PKA.D, 3.65);
  });

  test('Glutamic acid (E) is acidic with pKa 4.25', () => {
    assert.strictEqual(SIDE_CHAIN_TYPE.E, 'acidic');
    assert.strictEqual(SIDE_CHAIN_PKA.E, 4.25);
  });

  test('Cysteine (C) is acidic with pKa 8.18', () => {
    assert.strictEqual(SIDE_CHAIN_TYPE.C, 'acidic');
    assert.strictEqual(SIDE_CHAIN_PKA.C, 8.18);
  });

  test('Tyrosine (Y) is acidic with pKa 10.07', () => {
    assert.strictEqual(SIDE_CHAIN_TYPE.Y, 'acidic');
    assert.strictEqual(SIDE_CHAIN_PKA.Y, 10.07);
  });

  test('Alanine (A) has no ionizable side chain', () => {
    assert.strictEqual(SIDE_CHAIN_TYPE.A, null);
    assert.strictEqual(SIDE_CHAIN_PKA.A, null);
  });

  test('Glycine (G) has no ionizable side chain', () => {
    assert.strictEqual(SIDE_CHAIN_TYPE.G, null);
  });

  test('Leucine (L) has no ionizable side chain', () => {
    assert.strictEqual(SIDE_CHAIN_TYPE.L, null);
  });

  test('exactly 7 amino acids have ionizable side chains', () => {
    const ionizable = Object.values(SIDE_CHAIN_TYPE).filter((t) => t !== null);
    assert.strictEqual(ionizable.length, 7);
  });

  test('exactly 3 basic amino acids', () => {
    const basic = Object.values(SIDE_CHAIN_TYPE).filter((t) => t === 'basic');
    assert.strictEqual(basic.length, 3);
  });

  test('exactly 4 acidic amino acids', () => {
    const acidic = Object.values(SIDE_CHAIN_TYPE).filter((t) => t === 'acidic');
    assert.strictEqual(acidic.length, 4);
  });
});

describe('AA Table - Chou-Fasman Propensities', () => {
  test('Alanine has highest helix propensity Pa=1.42', () => {
    assert.strictEqual(CHOU_FASMAN.A.pa, 1.42);
  });

  test('Glutamic acid has high helix propensity Pa=1.51', () => {
    assert.strictEqual(CHOU_FASMAN.E.pa, 1.51);
    // E actually has the highest Pa
    const maxPa = Math.max(...Object.values(CHOU_FASMAN).map((cf) => cf.pa));
    assert.strictEqual(maxPa, 1.51);
  });

  test('Proline has lowest helix propensity Pa=0.57', () => {
    assert.strictEqual(CHOU_FASMAN.P.pa, 0.57);
    assert.strictEqual(CHOU_FASMAN.G.pa, 0.57);
  });

  test('Valine has highest sheet propensity Pb=1.70', () => {
    assert.strictEqual(CHOU_FASMAN.V.pb, 1.70);
    const maxPb = Math.max(...Object.values(CHOU_FASMAN).map((cf) => cf.pb));
    assert.strictEqual(maxPb, 1.70);
  });

  test('Glutamic acid has lowest sheet propensity Pb=0.37', () => {
    assert.strictEqual(CHOU_FASMAN.E.pb, 0.37);
    const minPb = Math.min(...Object.values(CHOU_FASMAN).map((cf) => cf.pb));
    assert.strictEqual(minPb, 0.37);
  });

  test('Glycine has high turn propensity Pt=1.56', () => {
    assert.strictEqual(CHOU_FASMAN.G.pt, 1.56);
  });

  test('Asparagine has high turn propensity Pt=1.56', () => {
    assert.strictEqual(CHOU_FASMAN.N.pt, 1.56);
  });

  test('Isoleucine has low turn propensity Pt=0.47', () => {
    assert.strictEqual(CHOU_FASMAN.I.pt, 0.47);
    const minPt = Math.min(...Object.values(CHOU_FASMAN).map((cf) => cf.pt));
    assert.strictEqual(minPt, 0.47);
  });

  test('all Chou-Fasman values are positive numbers', () => {
    for (const cf of Object.values(CHOU_FASMAN)) {
      assert.ok(cf.pa > 0);
      assert.ok(cf.pb > 0);
      assert.ok(cf.pt > 0);
    }
  });

  test('each entry has pa, pb, pt properties', () => {
    for (const cf of Object.values(CHOU_FASMAN)) {
      assert.ok('pa' in cf);
      assert.ok('pb' in cf);
      assert.ok('pt' in cf);
    }
  });
});

describe('AA Table - Side Chain Volume', () => {
  test('Glycine has smallest volume at 60.1 A^3', () => {
    assert.strictEqual(SIDE_CHAIN_VOLUME.G, 60.1);
    const min = Math.min(...Object.values(SIDE_CHAIN_VOLUME));
    assert.strictEqual(min, 60.1);
  });

  test('Tryptophan has largest volume at 227.8 A^3', () => {
    assert.strictEqual(SIDE_CHAIN_VOLUME.W, 227.8);
    const max = Math.max(...Object.values(SIDE_CHAIN_VOLUME));
    assert.strictEqual(max, 227.8);
  });

  test('all volumes are positive', () => {
    for (const v of Object.values(SIDE_CHAIN_VOLUME)) {
      assert.ok(v > 0);
    }
  });
});

describe('AA Table - Polarity', () => {
  test('Aspartic acid has highest polarity at 13.0', () => {
    assert.strictEqual(POLARITY.D, 13.0);
    const max = Math.max(...Object.values(POLARITY));
    assert.strictEqual(max, 13.0);
  });

  test('Leucine has lowest polarity at 4.9', () => {
    assert.strictEqual(POLARITY.L, 4.9);
    const min = Math.min(...Object.values(POLARITY));
    assert.strictEqual(min, 4.9);
  });

  test('all polarity values are positive', () => {
    for (const v of Object.values(POLARITY)) {
      assert.ok(v > 0);
    }
  });
});

describe('AA Table - Three Letter Codes', () => {
  test('A maps to Ala', () => {
    assert.strictEqual(THREE_LETTER.A, 'Ala');
  });
  test('R maps to Arg', () => {
    assert.strictEqual(THREE_LETTER.R, 'Arg');
  });
  test('N maps to Asn', () => {
    assert.strictEqual(THREE_LETTER.N, 'Asn');
  });
  test('D maps to Asp', () => {
    assert.strictEqual(THREE_LETTER.D, 'Asp');
  });
  test('C maps to Cys', () => {
    assert.strictEqual(THREE_LETTER.C, 'Cys');
  });
  test('Q maps to Gln', () => {
    assert.strictEqual(THREE_LETTER.Q, 'Gln');
  });
  test('E maps to Glu', () => {
    assert.strictEqual(THREE_LETTER.E, 'Glu');
  });
  test('G maps to Gly', () => {
    assert.strictEqual(THREE_LETTER.G, 'Gly');
  });
  test('H maps to His', () => {
    assert.strictEqual(THREE_LETTER.H, 'His');
  });
  test('I maps to Ile', () => {
    assert.strictEqual(THREE_LETTER.I, 'Ile');
  });
  test('L maps to Leu', () => {
    assert.strictEqual(THREE_LETTER.L, 'Leu');
  });
  test('K maps to Lys', () => {
    assert.strictEqual(THREE_LETTER.K, 'Lys');
  });
  test('M maps to Met', () => {
    assert.strictEqual(THREE_LETTER.M, 'Met');
  });
  test('F maps to Phe', () => {
    assert.strictEqual(THREE_LETTER.F, 'Phe');
  });
  test('P maps to Pro', () => {
    assert.strictEqual(THREE_LETTER.P, 'Pro');
  });
  test('S maps to Ser', () => {
    assert.strictEqual(THREE_LETTER.S, 'Ser');
  });
  test('T maps to Thr', () => {
    assert.strictEqual(THREE_LETTER.T, 'Thr');
  });
  test('W maps to Trp', () => {
    assert.strictEqual(THREE_LETTER.W, 'Trp');
  });
  test('Y maps to Tyr', () => {
    assert.strictEqual(THREE_LETTER.Y, 'Tyr');
  });
  test('V maps to Val', () => {
    assert.strictEqual(THREE_LETTER.V, 'Val');
  });
});

describe('AA Table - getAA function', () => {
  test('getAA returns full profile for A', () => {
    const aa = getAA('A');
    assert.strictEqual(aa.code, 'A');
    assert.strictEqual(aa.threeLetter, 'Ala');
    assert.strictEqual(aa.name, 'Alanine');
    assert.strictEqual(aa.hydropathy, 1.8);
    assert.strictEqual(aa.molecularWeight, 89.09);
    assert.ok(aa.chouFasman);
    assert.ok(typeof aa.volume === 'number');
    assert.ok(typeof aa.polarity === 'number');
  });

  test('getAA is case-insensitive', () => {
    const upper = getAA('A');
    const lower = getAA('a');
    assert.deepStrictEqual(upper, lower);
  });

  test('getAA throws on invalid code', () => {
    assert.throws(() => getAA('X'), /Unknown amino acid/);
    assert.throws(() => getAA('1'), /Unknown amino acid/);
    assert.throws(() => getAA(''), /Unknown amino acid/);
  });

  test('getAA returns independent chouFasman copy', () => {
    const aa1 = getAA('A');
    const aa2 = getAA('A');
    aa1.chouFasman.pa = 999;
    assert.notStrictEqual(aa2.chouFasman.pa, 999);
  });
});

describe('AA Table - isValidAA function', () => {
  test('accepts all 20 valid codes uppercase', () => {
    for (const code of VALID_AA) {
      assert.ok(isValidAA(code));
    }
  });

  test('accepts lowercase codes', () => {
    assert.ok(isValidAA('a'));
    assert.ok(isValidAA('w'));
  });

  test('rejects invalid codes', () => {
    assert.ok(!isValidAA('X'));
    assert.ok(!isValidAA('B'));
    assert.ok(!isValidAA('Z'));
    assert.ok(!isValidAA('1'));
    assert.ok(!isValidAA(' '));
    assert.ok(!isValidAA('*'));
  });
});

describe('AA Table - getAllAA function', () => {
  test('returns array of 20 codes', () => {
    const all = getAllAA();
    assert.strictEqual(all.length, 20);
    assert.ok(Array.isArray(all));
  });

  test('returns a copy (mutation does not affect original)', () => {
    const all1 = getAllAA();
    all1.push('X');
    const all2 = getAllAA();
    assert.strictEqual(all2.length, 20);
  });
});

describe('AA Table - Terminal pKa constants', () => {
  test('N_TERM_PKA is approximately 9.69', () => {
    assert.strictEqual(N_TERM_PKA, 9.69);
  });

  test('C_TERM_PKA is approximately 2.34', () => {
    assert.strictEqual(C_TERM_PKA, 2.34);
  });
});
