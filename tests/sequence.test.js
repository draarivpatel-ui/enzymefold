'use strict';

const { test, describe } = require('node:test');
const assert = require('node:assert');
const {
  cleanSequence,
  netChargeAtPH,
  computePI,
  hydropathyProfile,
  gravyScore,
  chouFasman,
  molecularWeight,
  mutationDDG,
  activeSiteDisruption,
  analyzeSequence,
  compareSequences,
} = require('../src/sequence.js');

// ---- cleanSequence ----
describe('cleanSequence', () => {
  test('removes whitespace and newlines', () => {
    assert.strictEqual(cleanSequence('ACDE\nFGHI'), 'ACDEFGHI');
    assert.strictEqual(cleanSequence('ACDE FGHI'), 'ACDEFGHI');
    assert.strictEqual(cleanSequence('  ACDE  '), 'ACDE');
  });

  test('uppercases lowercase input', () => {
    assert.strictEqual(cleanSequence('acdefghi'), 'ACDEFGHI');
  });

  test('strips FASTA header lines', () => {
    const fasta = '>sp|P69905|HBB_HUMAN\nMVHLTPEEKS\n>another header\nAVTALWGKV';
    assert.strictEqual(cleanSequence(fasta), 'MVHLTPEEKSAVTALWGKV');
  });

  test('removes digits', () => {
    assert.strictEqual(cleanSequence('ACD123EFG'), 'ACDEFG');
  });

  test('removes invalid characters', () => {
    assert.strictEqual(cleanSequence('ACD-E_F+G'), 'ACDEFG');
  });

  test('handles empty string', () => {
    assert.strictEqual(cleanSequence(''), '');
  });

  test('handles non-string input', () => {
    assert.strictEqual(cleanSequence(null), '');
    assert.strictEqual(cleanSequence(undefined), '');
    assert.strictEqual(cleanSequence(123), '');
  });

  test('preserves all 20 valid amino acids', () => {
    const all = 'ARNDCQEGHILKMFPSTWYV';
    assert.strictEqual(cleanSequence(all), all);
  });
});

// ---- netChargeAtPH ----
describe('netChargeAtPH', () => {
  test('poly-lysine is positively charged at pH 7', () => {
    const charge = netChargeAtPH('KKKKK', 7);
    assert.ok(charge > 4);
  });

  test('poly-glutamate is negatively charged at pH 7', () => {
    const charge = netChargeAtPH('EEEEE', 7);
    assert.ok(charge < -4);
  });

  test('at very low pH, net charge is positive', () => {
    const charge = netChargeAtPH('ACDEFGHIKLMNPQRSTVWY', 1);
    assert.ok(charge > 0);
  });

  test('at very high pH, net charge is negative', () => {
    const charge = netChargeAtPH('ACDEFGHIKLMNPQRSTVWY', 14);
    assert.ok(charge < 0);
  });

  test('neutral amino acids have near-zero side chain contribution at pH 7', () => {
    // A single alanine: N-term ~+0.998, C-term ~-0.999, side chain 0
    const charge = netChargeAtPH('A', 7);
    assert.ok(Math.abs(charge) < 0.1);
  });

  test('charge decreases monotonically with increasing pH', () => {
    const seq = 'ACDEFGHIKLMNPQRSTVWY';
    let prev = netChargeAtPH(seq, 1);
    for (let pH = 2; pH <= 14; pH++) {
      const curr = netChargeAtPH(seq, pH);
      assert.ok(curr <= prev, `Charge increased from pH ${pH - 1} to ${pH}`);
      prev = curr;
    }
  });

  test('throws on pH out of range', () => {
    assert.throws(() => netChargeAtPH('ACDE', -1));
    assert.throws(() => netChargeAtPH('ACDE', 15));
  });

  test('histidine contributes positive charge at pH 5', () => {
    const withH = netChargeAtPH('H', 5);
    const withoutH = netChargeAtPH('A', 5);
    assert.ok(withH > withoutH);
  });

  test('arginine remains positive even at pH 11', () => {
    const charge = netChargeAtPH('R', 11);
    // R pKa is 12.48, so at pH 11 it is still mostly protonated
    assert.ok(charge > 0);
  });
});

// ---- computePI ----
describe('computePI', () => {
  test('pI of poly-lysine is high (basic)', () => {
    const pI = computePI('KKKKK');
    assert.ok(pI > 9);
  });

  test('pI of poly-glutamate is low (acidic)', () => {
    const pI = computePI('EEEEE');
    assert.ok(pI < 4);
  });

  test('pI of neutral peptide is near 6-7', () => {
    const pI = computePI('AAAAA');
    assert.ok(pI > 5 && pI < 8);
  });

  test('pI is within 0-14 range', () => {
    const pI = computePI('ACDEFGHIKLMNPQRSTVWY');
    assert.ok(pI >= 0 && pI <= 14);
  });

  test('net charge at pI is approximately zero', () => {
    const seq = 'ACDEFGHIKLMNPQRSTVWY';
    const pI = computePI(seq);
    const charge = netChargeAtPH(seq, pI);
    assert.ok(Math.abs(charge) < 0.01);
  });

  test('adding lysine increases pI', () => {
    const pI1 = computePI('AAAAA');
    const pI2 = computePI('AAAAK');
    assert.ok(pI2 > pI1);
  });

  test('adding glutamate decreases pI', () => {
    const pI1 = computePI('AAAAA');
    const pI2 = computePI('AAAAE');
    assert.ok(pI2 < pI1);
  });

  test('bisection converges within tolerance', () => {
    const seq = 'MKTAYIAKQRQISFVKSHFSRQDILDLWQYHTLLDG';
    const pI = computePI(seq, { tolerance: 1e-8 });
    const charge = netChargeAtPH(seq, pI);
    assert.ok(Math.abs(charge) < 1e-4);
  });

  test('pI of histidine-rich peptide is near physiological pH', () => {
    const pI = computePI('HHHHH');
    assert.ok(pI > 6 && pI < 9);
  });
});

// ---- hydropathyProfile ----
describe('hydropathyProfile', () => {
  test('returns correct array lengths', () => {
    const seq = 'ACDEFGHIKLMNPQRSTVWY';
    const result = hydropathyProfile(seq, 9);
    assert.strictEqual(result.positions.length, seq.length);
    assert.strictEqual(result.scores.length, seq.length);
  });

  test('window size is recorded', () => {
    const result = hydropathyProfile('ACDEFG', 5);
    assert.strictEqual(result.window, 5);
  });

  test('poly-isoleucine has high positive scores', () => {
    const result = hydropathyProfile('IIIIIIIIII', 5);
    for (const s of result.scores) {
      assert.ok(s > 4);
    }
  });

  test('poly-arginine has high negative scores', () => {
    const result = hydropathyProfile('RRRRRRRRRR', 5);
    for (const s of result.scores) {
      assert.ok(s < -4);
    }
  });

  test('single residue window returns raw KD values', () => {
    const result = hydropathyProfile('AIL', 1);
    assert.strictEqual(result.scores[0], 1.8); // A
    assert.strictEqual(result.scores[1], 4.5); // I
    assert.strictEqual(result.scores[2], 3.8); // L
  });

  test('window average is correct for center residues', () => {
    // For "AAAIAAA" with window 3, center I should avg (1.8+4.5+1.8)/3
    const result = hydropathyProfile('AAAIAAA', 3);
    const expected = (1.8 + 4.5 + 1.8) / 3;
    assert.ok(Math.abs(result.scores[3] - expected) < 1e-10);
  });

  test('edge residues use truncated window', () => {
    // First residue of "AI" with window 3: avg of A and I = (1.8+4.5)/2
    const result = hydropathyProfile('AI', 3);
    const expected = (1.8 + 4.5) / 2;
    assert.ok(Math.abs(result.scores[0] - expected) < 1e-10);
  });

  test('throws on window < 1', () => {
    assert.throws(() => hydropathyProfile('ACDE', 0));
  });

  test('positions are 0-indexed sequential', () => {
    const result = hydropathyProfile('ACDE', 3);
    assert.deepStrictEqual(result.positions, [0, 1, 2, 3]);
  });

  test('empty sequence returns empty arrays', () => {
    const result = hydropathyProfile('', 9);
    assert.strictEqual(result.positions.length, 0);
    assert.strictEqual(result.scores.length, 0);
  });
});

// ---- gravyScore ----
describe('gravyScore', () => {
  test('GRAVY of poly-I is 4.5', () => {
    assert.strictEqual(gravyScore('IIIII'), 4.5);
  });

  test('GRAVY of poly-R is -4.5', () => {
    assert.strictEqual(gravyScore('RRRRR'), -4.5);
  });

  test('GRAVY of mixed sequence is the mean', () => {
    // A=1.8, I=4.5 -> mean = 3.15
    assert.ok(Math.abs(gravyScore('AI') - 3.15) < 1e-10);
  });

  test('GRAVY of empty sequence is 0', () => {
    assert.strictEqual(gravyScore(''), 0);
  });

  test('GRAVY of all 20 AA equals mean of KD values', () => {
    const all = 'ARNDCQEGHILKMFPSTWYV';
    const kdValues = [1.8, -4.5, -3.5, -3.5, 2.5, -3.5, -3.5, -0.4, -3.2, 4.5, 3.8, -3.9, 1.9, 2.8, -1.6, -0.8, -0.7, -0.9, -1.3, 4.2];
    const expected = kdValues.reduce((a, b) => a + b, 0) / 20;
    assert.ok(Math.abs(gravyScore(all) - expected) < 1e-10);
  });
});

// ---- chouFasman ----
describe('chouFasman', () => {
  test('returns regions and fractions', () => {
    const result = chouFasman('ACDEFGHIKLMNPQRSTVWY');
    assert.ok(Array.isArray(result.regions));
    assert.ok(typeof result.fractions === 'object');
    assert.ok('helix' in result.fractions);
    assert.ok('sheet' in result.fractions);
    assert.ok('turn' in result.fractions);
    assert.ok('coil' in result.fractions);
  });

  test('fractions sum to approximately 1', () => {
    const seq = 'MKTAYIAKQRQISFVKSHFSRQDILDLWQYHTLLDG';
    const result = chouFasman(seq);
    const sum = result.fractions.helix + result.fractions.sheet +
      result.fractions.turn + result.fractions.coil;
    assert.ok(Math.abs(sum - 1) < 0.01);
  });

  test('poly-alanine predicts helix regions', () => {
    // Alanine has Pa=1.42, high helix propensity
    const result = chouFasman('AAAAAAAAAAAAAAAAAAAA');
    assert.ok(result.fractions.helix > 0);
  });

  test('poly-tyrosine predicts sheet regions', () => {
    // Tyrosine has Pa=0.69 (low helix) and Pb=1.47 (high sheet)
    const result = chouFasman('YYYYYYYYYYYYYYYYYYYY');
    assert.ok(result.fractions.sheet > 0);
  });

  test('empty sequence returns zero fractions', () => {
    const result = chouFasman('');
    assert.strictEqual(result.fractions.helix, 0);
    assert.strictEqual(result.fractions.sheet, 0);
    assert.strictEqual(result.fractions.turn, 0);
    assert.strictEqual(result.fractions.coil, 0);
  });

  test('all fractions are between 0 and 1', () => {
    const result = chouFasman('MKTAYIAKQRQISFVKSHFSRQDILDLWQYHTLLDG');
    for (const v of Object.values(result.fractions)) {
      assert.ok(v >= 0 && v <= 1);
    }
  });

  test('regions have start, end, type properties', () => {
    const result = chouFasman('AAAAAAAAAAAAAAAAAAAAAAAAAA');
    for (const r of result.regions) {
      assert.ok(typeof r.start === 'number');
      assert.ok(typeof r.end === 'number');
      assert.ok(['helix', 'sheet', 'turn'].includes(r.type));
      assert.ok(r.end > r.start);
    }
  });

  test('poly-proline does not predict helix', () => {
    // Proline has Pa=0.57, helix breaker
    const result = chouFasman('PPPPPPPPPPPPPPPPPPPP');
    assert.strictEqual(result.fractions.helix, 0);
  });
});

// ---- molecularWeight ----
describe('molecularWeight', () => {
  test('single alanine equals its free MW (no peptide bonds)', () => {
    assert.strictEqual(molecularWeight('A'), 89.09);
  });

  test('dipeptide subtracts one water', () => {
    const expected = 89.09 + 89.09 - 18.015;
    assert.ok(Math.abs(molecularWeight('AA') - expected) < 0.01);
  });

  test('tripeptide subtracts two waters', () => {
    const expected = 89.09 * 3 - 18.015 * 2;
    assert.ok(Math.abs(molecularWeight('AAA') - expected) < 0.01);
  });

  test('MW increases with sequence length', () => {
    assert.ok(molecularWeight('AAAAA') > molecularWeight('AAAA'));
    assert.ok(molecularWeight('AAAA') > molecularWeight('AAA'));
  });

  test('tryptophan peptide is heavier than glycine peptide of same length', () => {
    assert.ok(molecularWeight('WWWWW') > molecularWeight('GGGGG'));
  });

  test('empty sequence returns 0', () => {
    assert.strictEqual(molecularWeight(''), 0);
  });
});

// ---- mutationDDG ----
describe('mutationDDG', () => {
  test('returns ddG and components', () => {
    const result = mutationDDG('E', 'V');
    assert.ok(typeof result.ddG === 'number');
    assert.ok(result.components);
    assert.ok(typeof result.components.hydropathy === 'number');
    assert.ok(typeof result.components.volume === 'number');
    assert.ok(typeof result.components.charge === 'number');
    assert.ok(typeof result.components.secondaryStructure === 'number');
    assert.ok(typeof result.components.special === 'number');
  });

  test('E6V sickle mutation is destabilizing (hydropathy increase)', () => {
    const result = mutationDDG('E', 'V');
    // E is hydrophilic (-3.5), V is hydrophobic (4.2)
    // Large hydropathy increase drives positive ddG
    assert.ok(result.dHydropathy > 7);
    assert.ok(result.components.hydropathy > 0);
  });

  test('identical amino acids have zero ddG', () => {
    const result = mutationDDG('A', 'A');
    assert.strictEqual(result.ddG, 0);
  });

  test('hydrophobic to hydrophilic is stabilizing (negative ddG hydro)', () => {
    const result = mutationDDG('I', 'R');
    assert.ok(result.components.hydropathy < 0);
  });

  test('introducing proline adds special penalty', () => {
    const result = mutationDDG('A', 'P');
    assert.ok(result.components.special > 0);
  });

  test('removing cysteine adds special penalty (disulfide loss)', () => {
    const result = mutationDDG('C', 'A');
    assert.ok(result.components.special > 0);
  });

  test('charge reversal is highly destabilizing', () => {
    const result = mutationDDG('K', 'E');
    assert.ok(result.components.charge > 0);
  });

  test('interpretation categories are valid', () => {
    const valid = ['strongly_stabilizing', 'stabilizing', 'neutral', 'destabilizing', 'strongly_destabilizing'];
    const result = mutationDDG('E', 'V');
    assert.ok(valid.includes(result.interpretation));
  });

  test('large volume increase adds steric penalty', () => {
    // G (60.1) -> W (227.8) is a huge volume increase
    const result = mutationDDG('G', 'W');
    assert.ok(result.components.volume > 0);
    assert.ok(result.dVolume > 150);
  });

  test('conservative substitution has lower |ddG| than radical one', () => {
    const conservative = mutationDDG('L', 'I'); // Both hydrophobic, similar size
    const radical = mutationDDG('L', 'E'); // Hydrophobic to acidic
    assert.ok(Math.abs(conservative.ddG) < Math.abs(radical.ddG));
  });

  test('result includes wt and mut fields', () => {
    const result = mutationDDG('E', 'V');
    assert.strictEqual(result.wt, 'E');
    assert.strictEqual(result.mut, 'V');
  });

  test('ddG is rounded to 3 decimal places', () => {
    const result = mutationDDG('E', 'V');
    const decimals = (result.ddG.toString().split('.')[1] || '').length;
    assert.ok(decimals <= 3);
  });
});

// ---- Heuristic Stability Index: Sign Error & Context Regression Tests ----
describe('mutationDDG - Heuristic Stability Index Fixes', () => {
  test('cavity-creating mutation (L->A, negative dVolume) has POSITIVE volume penalty', () => {
    // L volume=166.7, A volume=88.6, dVolume=-78.1
    // OLD BUG: dVolume * 0.02 = -1.562 (wrongly stabilizing)
    // FIX: Math.abs(dVolume) * 0.02 = +1.562 (correctly destabilizing)
    const result = mutationDDG('L', 'A');
    assert.ok(result.dVolume < 0, 'dVolume should be negative for L->A');
    assert.ok(result.components.volume > 0, 'Volume penalty must be POSITIVE (destabilizing) for cavity creation');
    assert.ok(Math.abs(result.components.volume - Math.abs(result.dVolume) * 0.02) < 0.001);
  });

  test('large volume increase (G->W) has positive volume penalty', () => {
    const result = mutationDDG('G', 'W');
    assert.ok(result.dVolume > 0);
    assert.ok(result.components.volume > 0);
  });

  test('volume penalty is always non-negative regardless of direction', () => {
    // Test both directions
    const smaller = mutationDDG('W', 'G'); // large -> small (cavity)
    const larger = mutationDDG('G', 'W');  // small -> large (clash)
    assert.ok(smaller.components.volume >= 0, 'Cavity creation must not be stabilizing');
    assert.ok(larger.components.volume >= 0, 'Steric clash must not be stabilizing');
  });

  test('output includes Heuristic Stability Index framing', () => {
    const result = mutationDDG('E', 'V');
    assert.ok(typeof result.heuristicStabilityIndex === 'number');
    assert.strictEqual(result.isExperimental, false);
    assert.ok(result.disclaimer.includes('non-experimental'));
    assert.ok(result.disclaimer.includes('NOT an experimental'));
  });

  test('ddG alias equals heuristicStabilityIndex for backward compatibility', () => {
    const result = mutationDDG('E', 'V');
    assert.strictEqual(result.ddG, result.heuristicStabilityIndex);
  });

  test('surface context: increasing hydrophobicity is destabilizing (E6V-like)', () => {
    // E (hydropathy -3.5) -> V (hydropathy 4.2), dHydropathy = +7.7
    // On surface: positive dHydropathy = destabilizing (aggregation risk)
    const result = mutationDDG('E', 'V', { environment: 'surface', buried: false });
    assert.strictEqual(result.environment, 'surface');
    assert.ok(result.components.hydropathy > 0, 'Surface hydrophobicity increase should be destabilizing');
    assert.ok(result.surfaceHydrophobicShift, 'E6V on surface should flag surface hydrophobic shift');
  });

  test('buried context: increasing hydrophobicity is stabilizing', () => {
    // Same E->V mutation but in buried core
    // In buried core: positive dHydropathy = stabilizing (negative contribution)
    const result = mutationDDG('E', 'V', { environment: 'buried', buried: true });
    assert.strictEqual(result.environment, 'buried');
    assert.ok(result.components.hydropathy < 0, 'Buried hydrophobicity increase should be stabilizing');
    assert.ok(!result.surfaceHydrophobicShift, 'Buried mutation should not flag surface shift');
  });

  test('buried vs surface gives opposite hydropathy signs for same mutation', () => {
    const surface = mutationDDG('A', 'V', { buried: false });
    const buried = mutationDDG('A', 'V', { buried: true });
    // A->V increases hydrophobicity (1.8 -> 4.2)
    assert.ok(surface.components.hydropathy > 0, 'Surface: more hydrophobic = destabilizing');
    assert.ok(buried.components.hydropathy < 0, 'Buried: more hydrophobic = stabilizing');
    assert.ok(Math.abs(surface.components.hydropathy) === Math.abs(buried.components.hydropathy));
  });

  test('hydrophobic to hydrophilic in buried core is destabilizing', () => {
    // I (4.5) -> R (-4.5) in buried core: losing hydrophobicity is bad
    const result = mutationDDG('I', 'R', { buried: true });
    assert.ok(result.components.hydropathy > 0, 'Buried: losing hydrophobicity should be destabilizing');
  });

  test('hydrophobic to hydrophilic on surface is stabilizing', () => {
    // I (4.5) -> R (-4.5) on surface: losing hydrophobicity is good
    const result = mutationDDG('I', 'R', { buried: false });
    assert.ok(result.components.hydropathy < 0, 'Surface: losing hydrophobicity should be stabilizing');
  });

  test('charge introduction in buried core is more destabilizing than on surface', () => {
    const buried = mutationDDG('A', 'K', { buried: true });
    const surface = mutationDDG('A', 'K', { buried: false });
    assert.ok(buried.components.charge > surface.components.charge);
  });

  test('environment defaults to surface when not specified', () => {
    const result = mutationDDG('E', 'V');
    assert.strictEqual(result.environment, 'surface');
    assert.strictEqual(result.buried, false);
  });

  test('environment can be set via environment string', () => {
    const result = mutationDDG('E', 'V', { environment: 'buried' });
    assert.strictEqual(result.environment, 'buried');
    assert.strictEqual(result.buried, true);
  });

  test('compareSequences passes environment context to mutationDDG', () => {
    const WT = 'VHLTPEEKSAVTALWGKV';
    const MUT = 'VHLTPVEKSAVTALWGKV'; // E6V

    const surfaceResult = compareSequences(WT, MUT, { context: { environment: 'surface' } });
    const buriedResult = compareSequences(WT, MUT, { context: { environment: 'buried' } });

    assert.strictEqual(surfaceResult.mutations[0].environment, 'surface');
    assert.strictEqual(buriedResult.mutations[0].environment, 'buried');
    // The hydropathy component signs should differ
    assert.ok(surfaceResult.mutations[0].components.hydropathy > 0);
    assert.ok(buriedResult.mutations[0].components.hydropathy < 0);
  });

  test('C and Y are NOT treated as charged residues at physiological pH 7.0', () => {
    assert.strictEqual(mutationDDG('A', 'C', { buried: true }).components.charge, 0);
    assert.strictEqual(mutationDDG('A', 'Y', { buried: true }).components.charge, 0);
    assert.strictEqual(mutationDDG('C', 'A', { buried: true }).components.charge, 0);
    assert.strictEqual(mutationDDG('Y', 'A', { buried: true }).components.charge, 0);
    // K->Y removes a positive charge (not a charge reversal to negative!)
    assert.strictEqual(mutationDDG('K', 'Y', { buried: false }).components.charge, 0.5);
    assert.strictEqual(mutationDDG('R', 'C', { buried: false }).components.charge, 0.5);
    // Active site A->Y and A->C do not flag charge change
    const activeAY = activeSiteDisruption('A', 'Y', { isActiveSite: true });
    assert.ok(!activeAY.factors.some((f) => f.includes('Charge')));
  });

  test('secondary structure propensity sign: losing propensity is destabilizing (+), gaining is stabilizing (-)', () => {
    // A (Pa=1.42, Pb=0.83, sum=2.25) -> P (Pa=0.57, Pb=0.55, sum=1.12): loses propensity -> positive (destabilizing)
    const aToP = mutationDDG('A', 'P');
    assert.ok(aToP.components.secondaryStructure > 0, 'A->P loses secondary structure propensity and must be destabilizing (+)');
    // P -> A gains propensity -> negative (stabilizing)
    const pToA = mutationDDG('P', 'A');
    assert.ok(pToA.components.secondaryStructure < 0, 'P->A gains secondary structure propensity and must be stabilizing (-)');
    // Identical amino acids have exactly 0 (not -0)
    const aToA = mutationDDG('A', 'A');
    assert.strictEqual(Object.is(aToA.components.secondaryStructure, 0), true);
  });
});

// ---- activeSiteDisruption ----
describe('activeSiteDisruption', () => {
  test('returns score, factors, and severity', () => {
    const result = activeSiteDisruption('S', 'A');
    assert.ok(typeof result.score === 'number');
    assert.ok(Array.isArray(result.factors));
    assert.ok(['low', 'moderate', 'high', 'critical'].includes(result.severity));
  });

  test('catalytic residue modification increases score', () => {
    const normal = activeSiteDisruption('S', 'A', { isCatalytic: false });
    const catalytic = activeSiteDisruption('S', 'A', { isCatalytic: true });
    assert.ok(catalytic.score > normal.score);
  });

  test('active site modification increases score', () => {
    const normal = activeSiteDisruption('D', 'N', { isActiveSite: false });
    const activeSite = activeSiteDisruption('D', 'N', { isActiveSite: true });
    assert.ok(activeSite.score > normal.score);
  });

  test('catalytic Ser->Ala is flagged as known disruptive', () => {
    const result = activeSiteDisruption('S', 'A', { isCatalytic: true });
    assert.ok(result.factors.some((f) => f.includes('S->A') || f.includes('Catalytic')));
  });

  test('charge change in active site adds penalty', () => {
    const result = activeSiteDisruption('D', 'K', { isActiveSite: true });
    assert.ok(result.factors.some((f) => f.includes('Charge')));
  });

  test('non-active-site conservative mutation has low severity', () => {
    const result = activeSiteDisruption('L', 'I', { isActiveSite: false, isCatalytic: false });
    assert.ok(result.severity === 'low' || result.severity === 'moderate');
  });

  test('catalytic + active site + charge change = critical', () => {
    const result = activeSiteDisruption('D', 'K', { isActiveSite: true, isCatalytic: true });
    assert.ok(result.score >= 8);
    assert.strictEqual(result.severity, 'critical');
  });
});

// ---- analyzeSequence ----
describe('analyzeSequence', () => {
  const HBB = 'VHLTPEEKSAVTALWGKVNVDEVGGEALGRLLVVYPWTQRFFESFGDLSTPDAVMGNPKVKAHGKKVLGAFSDGLAHLDNLKGTFATLSELHCDKLHVDPENFRLLGNVLVCVLAHHFGKEFTPPVQAAYQKVVAGVANALAHKYH';

  test('returns all expected fields', () => {
    const result = analyzeSequence(HBB);
    assert.ok(result.sequence);
    assert.ok(typeof result.length === 'number');
    assert.ok(typeof result.molecularWeight === 'number');
    assert.ok(typeof result.pI === 'number');
    assert.ok(typeof result.gravy === 'number');
    assert.ok(typeof result.netChargeAtPH === 'number');
    assert.ok(result.hydropathy);
    assert.ok(result.secondaryStructure);
    assert.ok(result.composition);
  });

  test('correctly counts sequence length', () => {
    const result = analyzeSequence(HBB);
    assert.strictEqual(result.length, 146);
  });

  test('composition sums to sequence length', () => {
    const result = analyzeSequence(HBB);
    const sum = Object.values(result.composition).reduce((a, b) => a + b, 0);
    assert.strictEqual(sum, result.length);
  });

  test('throws on empty sequence', () => {
    assert.throws(() => analyzeSequence(''), /Empty or invalid/);
    assert.throws(() => analyzeSequence('123!@#'), /Empty or invalid/);
  });

  test('respects pH option', () => {
    const result = analyzeSequence(HBB, { pH: 5.0 });
    assert.strictEqual(result.pH, 5.0);
  });

  test('respects window option', () => {
    const result = analyzeSequence(HBB, { window: 15 });
    assert.strictEqual(result.hydropathy.window, 15);
  });

  test('hemoglobin beta has expected MW around 15-16kDa', () => {
    const result = analyzeSequence(HBB);
    assert.ok(result.molecularWeight > 14000 && result.molecularWeight < 17000);
  });
});

// ---- compareSequences ----
describe('compareSequences', () => {
  const WT = 'VHLTPEEKSAVTALWGKV';
  const MUT = 'VHLTPVEKSAVTALWGKV'; // E6V

  test('detects single point mutation', () => {
    const result = compareSequences(WT, MUT);
    assert.strictEqual(result.mutations.length, 1);
    assert.strictEqual(result.mutations[0].position, 6);
    assert.strictEqual(result.mutations[0].wt, 'E');
    assert.strictEqual(result.mutations[0].mut, 'V');
  });

  test('detects multiple mutations', () => {
    const result = compareSequences('AAAAA', 'AACAA');
    assert.strictEqual(result.mutations.length, 1);
    const result2 = compareSequences('AAAAA', 'CCACC');
    // Positions 1, 2, 4, 5 differ (A->C at each)
    assert.strictEqual(result2.mutations.length, 4);
  });

  test('identical sequences have zero mutations', () => {
    const result = compareSequences(WT, WT);
    assert.strictEqual(result.mutations.length, 0);
    assert.strictEqual(result.summary.totalMutations, 0);
    assert.strictEqual(result.summary.netDDG, 0);
  });

  test('throws on length mismatch', () => {
    assert.throws(() => compareSequences('AAAA', 'AAA'), /same length/);
  });

  test('summary contains expected fields', () => {
    const result = compareSequences(WT, MUT);
    assert.ok('totalMutations' in result.summary);
    assert.ok('netDDG' in result.summary);
    assert.ok('maxDisruption' in result.summary);
    assert.ok('dPI' in result.summary);
    assert.ok('dGRAVY' in result.summary);
    assert.ok('dMW' in result.summary);
  });

  test('E6V increases GRAVY (more hydrophobic)', () => {
    const result = compareSequences(WT, MUT);
    assert.ok(result.summary.dGRAVY > 0);
  });

  test('wildType and mutant analyses are included', () => {
    const result = compareSequences(WT, MUT);
    assert.ok(result.wildType.sequence);
    assert.ok(result.mutant.sequence);
    assert.strictEqual(result.wildType.length, result.mutant.length);
  });

  test('mutation positions are 1-indexed', () => {
    const result = compareSequences('AAAAA', 'AAACA');
    // Difference at index 3 (0-indexed) = position 4 (1-indexed)
    assert.strictEqual(result.mutations[0].position, 4);
  });
});
