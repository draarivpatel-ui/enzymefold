'use strict';

/**
 * EnzymeFold - Sequence & Point-Mutation Analyzer
 * Pure deterministic JS, zero external dependencies.
 */

const {
  KD_HYDROPATHY,
  MOLECULAR_WEIGHT,
  SIDE_CHAIN_PKA,
  SIDE_CHAIN_TYPE,
  CHOU_FASMAN,
  SIDE_CHAIN_VOLUME,
  POLARITY,
  N_TERM_PKA,
  C_TERM_PKA,
  isValidAA,
  getAA,
} = require('./aa-table.js');

/**
 * Clean and validate a raw amino acid sequence string.
 * Removes whitespace, digits, and non-AA characters. Uppercases.
 * @param {string} raw - Raw input (FASTA header lines starting with > are stripped)
 * @returns {string} Cleaned uppercase sequence
 */
function cleanSequence(raw) {
  if (typeof raw !== 'string') return '';
  // Remove FASTA header lines
  const lines = raw.split('\n');
  const seqLines = lines.filter((l) => !l.trim().startsWith('>'));
  const joined = seqLines.join('');
  // Keep only valid AA characters
  let cleaned = '';
  for (const ch of joined.toUpperCase()) {
    if (isValidAA(ch)) cleaned += ch;
  }
  return cleaned;
}

/**
 * Compute net charge of a peptide at a given pH using Henderson-Hasselbalch.
 * @param {string} seq - Amino acid sequence (uppercase single-letter)
 * @param {number} pH - pH value (1-14)
 * @returns {number} Net charge
 */
function netChargeAtPH(seq, pH) {
  if (pH < 0 || pH > 14) throw new Error('pH must be between 0 and 14');
  let charge = 0;

  // N-terminus (basic: protonated = +1)
  charge += 1 / (1 + Math.pow(10, pH - N_TERM_PKA));
  // C-terminus (acidic: deprotonated = -1)
  charge -= 1 / (1 + Math.pow(10, C_TERM_PKA - pH));

  for (const aa of seq) {
    const type = SIDE_CHAIN_TYPE[aa];
    const pka = SIDE_CHAIN_PKA[aa];
    if (type === 'basic') {
      // Protonated form is positive
      charge += 1 / (1 + Math.pow(10, pH - pka));
    } else if (type === 'acidic') {
      // Deprotonated form is negative
      charge -= 1 / (1 + Math.pow(10, pka - pH));
    }
  }
  return charge;
}

/**
 * Compute isoelectric point (pI) via bisection method.
 * @param {string} seq - Amino acid sequence
 * @param {object} opts - { minPH=0, maxPH=14, tolerance=1e-6, maxIter=100 }
 * @returns {number} pI value
 */
function computePI(seq, opts = {}) {
  const minPH = opts.minPH ?? 0;
  const maxPH = opts.maxPH ?? 14;
  const tolerance = opts.tolerance ?? 1e-6;
  const maxIter = opts.maxIter ?? 100;

  let lo = minPH;
  let hi = maxPH;

  // Net charge at low pH should be positive, at high pH negative
  const chargeLo = netChargeAtPH(seq, lo);
  const chargeHi = netChargeAtPH(seq, hi);

  if (chargeLo * chargeHi > 0) {
    // No sign change - return midpoint as fallback
    return (lo + hi) / 2;
  }

  for (let i = 0; i < maxIter; i++) {
    const mid = (lo + hi) / 2;
    const chargeMid = netChargeAtPH(seq, mid);
    if (Math.abs(chargeMid) < tolerance) return mid;
    if (chargeMid * chargeLo > 0) {
      lo = mid;
    } else {
      hi = mid;
    }
    if (hi - lo < tolerance) return (lo + hi) / 2;
  }
  return (lo + hi) / 2;
}

/**
 * Compute sliding-window Kyte-Doolittle hydropathy profile.
 * @param {string} seq - Amino acid sequence
 * @param {number} window - Window size (default 9, must be odd for centering)
 * @returns {object} { positions: number[], scores: number[], window }
 */
function hydropathyProfile(seq, window = 9) {
  if (window < 1) throw new Error('Window must be >= 1');
  const n = seq.length;
  const positions = [];
  const scores = [];
  const half = Math.floor(window / 2);

  for (let i = 0; i < n; i++) {
    const start = Math.max(0, i - half);
    const end = Math.min(n, i + half + 1);
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j++) {
      sum += KD_HYDROPATHY[seq[j]];
      count++;
    }
    positions.push(i);
    scores.push(sum / count);
  }
  return { positions, scores, window };
}

/**
 * Compute average hydropathy over the full sequence.
 * @param {string} seq - Amino acid sequence
 * @returns {number} GRAVY score (grand average of hydropathy)
 */
function gravyScore(seq) {
  if (seq.length === 0) return 0;
  let sum = 0;
  for (const aa of seq) sum += KD_HYDROPATHY[aa];
  return sum / seq.length;
}

/**
 * Predict secondary structure regions using Chou-Fasman algorithm.
 * Returns regions with helix/sheet/turn assignments.
 * @param {string} seq - Amino acid sequence
 * @returns {object} { regions: Array<{start, end, type}>, fractions: {helix, sheet, turn, coil} }
 */
function chouFasman(seq) {
  const n = seq.length;
  if (n === 0) return { regions: [], fractions: { helix: 0, sheet: 0, turn: 0, coil: 0 } };

  // Step 1: Identify nucleation sites
  // Helix: 4 of 6 consecutive residues with P_alpha > 1.00
  // Sheet: 3 of 5 consecutive residues with P_beta > 1.00
  const helixNuc = new Array(n).fill(false);
  const sheetNuc = new Array(n).fill(false);

  for (let i = 0; i < n; i++) {
    // Check helix nucleation (window of 6, need 4 with Pa > 1.0)
    if (i + 6 <= n) {
      let count = 0;
      for (let j = i; j < i + 6; j++) {
        if (CHOU_FASMAN[seq[j]].pa > 1.0) count++;
      }
      if (count >= 4) {
        for (let j = i; j < i + 6; j++) helixNuc[j] = true;
      }
    }
    // Check sheet nucleation (window of 5, need 3 with Pb > 1.0)
    if (i + 5 <= n) {
      let count = 0;
      for (let j = i; j < i + 5; j++) {
        if (CHOU_FASMAN[seq[j]].pb > 1.0) count++;
      }
      if (count >= 3) {
        for (let j = i; j < i + 5; j++) sheetNuc[j] = true;
      }
    }
  }

  // Step 2: Extend regions
  // Helix: extend until tetrapeptide with avg P_alpha < 1.00
  // Sheet: extend until tetrapeptide with avg P_beta < 1.00
  const helixRegions = [];
  const sheetRegions = [];

  // Find helix regions
  let i = 0;
  while (i < n) {
    if (helixNuc[i]) {
      let start = i;
      let end = i;
      // Extend forward
      while (end + 4 <= n) {
        let sum = 0;
        for (let j = end; j < end + 4; j++) sum += CHOU_FASMAN[seq[j]].pa;
        if (sum / 4 >= 1.0) {
          end += 4;
        } else {
          break;
        }
      }
      // Extend backward
      while (start - 4 >= 0) {
        let sum = 0;
        for (let j = start - 4; j < start; j++) sum += CHOU_FASMAN[seq[j]].pa;
        if (sum / 4 >= 1.0) {
          start -= 4;
        } else {
          break;
        }
      }
      if (end - start >= 4) {
        helixRegions.push({ start, end: Math.min(end, n), type: 'helix' });
      }
      i = Math.max(end, i + 1);
    } else {
      i++;
    }
  }

  // Find sheet regions
  i = 0;
  while (i < n) {
    if (sheetNuc[i]) {
      let start = i;
      let end = i;
      while (end + 4 <= n) {
        let sum = 0;
        for (let j = end; j < end + 4; j++) sum += CHOU_FASMAN[seq[j]].pb;
        if (sum / 4 >= 1.0) {
          end += 4;
        } else {
          break;
        }
      }
      while (start - 4 >= 0) {
        let sum = 0;
        for (let j = start - 4; j < start; j++) sum += CHOU_FASMAN[seq[j]].pb;
        if (sum / 4 >= 1.0) {
          start -= 4;
        } else {
          break;
        }
      }
      if (end - start >= 3) {
        sheetRegions.push({ start, end: Math.min(end, n), type: 'sheet' });
      }
      i = Math.max(end, i + 1);
    } else {
      i++;
    }
  }

  // Step 3: Identify turns (4 residues with P_turn > threshold)
  const turnRegions = [];
  for (let j = 0; j + 4 <= n; j++) {
    const p1 = CHOU_FASMAN[seq[j]].pt;
    const p2 = CHOU_FASMAN[seq[j + 1]].pt;
    const p3 = CHOU_FASMAN[seq[j + 2]].pt;
    const p4 = CHOU_FASMAN[seq[j + 3]].pt;
    // Chou-Fasman turn rule: product of 4 P_turn values > threshold
    const product = p1 * p2 * p3 * p4;
    if (product > 0.5 && p2 > 0.8 && p3 > 0.8) {
      // Check it doesn't overlap with helix/sheet
      let overlaps = false;
      for (const r of [...helixRegions, ...sheetRegions]) {
        if (j < r.end && j + 4 > r.start) { overlaps = true; break; }
      }
      if (!overlaps) {
        turnRegions.push({ start: j, end: j + 4, type: 'turn' });
      }
    }
  }

  // Merge all regions, resolve overlaps (helix > sheet > turn priority)
  const allRegions = [...helixRegions, ...sheetRegions, ...turnRegions];
  allRegions.sort((a, b) => a.start - b.start);

  // Simple overlap resolution: earlier region wins for overlaps
  const resolved = [];
  for (const r of allRegions) {
    const last = resolved[resolved.length - 1];
    if (last && r.start < last.end) {
      // Overlap - trim or skip based on priority
      const priority = { helix: 3, sheet: 2, turn: 1 };
      if (priority[r.type] > priority[last.type]) {
        last.end = r.start;
        if (last.end - last.start < 3) resolved.pop();
        resolved.push(r);
      } else {
        r.start = last.end;
        if (r.end - r.start >= 3) resolved.push(r);
      }
    } else {
      resolved.push(r);
    }
  }

  // Compute fractions per-residue (each residue assigned to highest-priority region)
  // Priority: helix > sheet > turn > coil
  const residueAssignment = new Array(n).fill('coil');
  // Sort by priority (lowest first so highest overwrites)
  const priority = { turn: 1, sheet: 2, helix: 3 };
  const sortedRegions = [...resolved].sort((a, b) => priority[a.type] - priority[b.type]);
  for (const r of sortedRegions) {
    for (let pos = r.start; pos < r.end && pos < n; pos++) {
      residueAssignment[pos] = r.type;
    }
  }

  let helixCount = 0, sheetCount = 0, turnCount = 0, coilCount = 0;
  for (const a of residueAssignment) {
    if (a === 'helix') helixCount++;
    else if (a === 'sheet') sheetCount++;
    else if (a === 'turn') turnCount++;
    else coilCount++;
  }

  return {
    regions: resolved,
    fractions: {
      helix: n > 0 ? helixCount / n : 0,
      sheet: n > 0 ? sheetCount / n : 0,
      turn: n > 0 ? turnCount / n : 0,
      coil: n > 0 ? coilCount / n : 0,
    },
  };
}

/**
 * Compute molecular weight of a peptide sequence.
 * @param {string} seq - Amino acid sequence
 * @returns {number} Molecular weight in Da (includes water loss for peptide bonds)
 */
function molecularWeight(seq) {
  if (!seq || seq.length === 0) return 0;
  let mw = 0;
  for (const aa of seq) mw += MOLECULAR_WEIGHT[aa];
  // Subtract water for each peptide bond
  const waterLoss = (seq.length - 1) * 18.015;
  return mw - waterLoss;
}

/**
 * Physiological charge classification at pH ~7.0 for heuristic mutation scoring.
 * Acidic (-): D (pKa 3.65), E (pKa 4.25).
 * Basic (+): K (pKa 10.53), R (pKa 12.48), H (pKa 6.00, titratable basic).
 * Note: C (pKa 8.18) and Y (pKa 10.07) are ionizable at alkaline pH for
 * Henderson-Hasselbalch pI/charge titration, but are predominantly neutral
 * at physiological pH 7.0 and must NOT be scored as charged residues.
 * @param {string} code - Single-letter amino acid code
 * @returns {'acidic'|'basic'|null}
 */
function physiologicalChargeType(code) {
  if (code === 'D' || code === 'E') return 'acidic';
  if (code === 'K' || code === 'R' || code === 'H') return 'basic';
  return null;
}

/**
 * Compute the Heuristic Stability Index for a point mutation.
 *
 * IMPORTANT: This is an educational physicochemical heuristic score, NOT an
 * experimental folding free energy (ddG) measurement. The output is an
 * illustrative index for learning purposes only.
 *
 * Uses a simplified empirical model based on:
 * - Hydropathy change (Kyte-Doolittle), direction depends on context
 * - Volume change (steric effects, always a penalty for large |dV|)
 * - Charge change (electrostatic)
 * - Secondary structure propensity change
 *
 * @param {string} wtAA - Wild-type amino acid (single letter)
 * @param {string} mutAA - Mutant amino acid (single letter)
 * @param {object} context - { position, buried, environment, localSeq } optional context.
 *   buried: true if the residue is in the hydrophobic core, false if surface-exposed.
 *   environment: 'buried' or 'surface' (alternative to buried boolean).
 * @returns {object} { heuristicStabilityIndex, ddG (alias), components, interpretation, ... }
 */
function mutationDDG(wtAA, mutAA, context = {}) {
  const wt = getAA(wtAA);
  const mut = getAA(mutAA);

  // Determine structural context: buried (hydrophobic core) vs surface-exposed
  const buried = context.buried ?? (context.environment === 'buried' ? true : context.environment === 'surface' ? false : false);
  const environment = buried ? 'buried' : 'surface';

  // Component 1: Hydropathy change (weight: 0.5 kcal/mol per KD unit)
  // CONTEXT-DEPENDENT DIRECTION:
  // - Buried core: increasing hydrophobicity is STABILIZING (negative index)
  // - Surface: increasing hydrophobicity is DESTABILIZING (positive index,
  //   aggregation risk, e.g. HbS E6V creates a surface hydrophobic patch)
  const dHydropathy = mut.hydropathy - wt.hydropathy;
  const ddG_hydro = buried
    ? -dHydropathy * 0.5  // buried: more hydrophobic = stabilizing
    : dHydropathy * 0.5;  // surface: more hydrophobic = destabilizing (aggregation risk)

  // Component 2: Volume change (steric clash/packing, weight: 0.02 per A^3)
  // BOTH volume increases (steric clash) AND volume decreases (cavity creation,
  // loss of packing) are DESTABILIZING. Always a positive penalty.
  const dVolume = mut.volume - wt.volume;
  const ddG_volume = Math.abs(dVolume) * 0.02; // always positive (destabilizing)

  // Component 3: Charge introduction/removal (physiological pH ~7.0)
  // Excludes C (pKa 8.18) and Y (pKa 10.07), which are neutral at pH 7.0.
  let ddG_charge = 0;
  const wtChargeType = physiologicalChargeType(wt.code);
  const mutChargeType = physiologicalChargeType(mut.code);
  const wtCharged = wtChargeType !== null;
  const mutCharged = mutChargeType !== null;
  if (!wtCharged && mutCharged) {
    ddG_charge = buried ? 2.0 : 1.0; // Introducing charge in hydrophobic core is more destabilizing
  } else if (wtCharged && !mutCharged) {
    ddG_charge = buried ? 1.5 : 0.5; // Removing charge from buried core is destabilizing
  } else if (wtCharged && mutCharged && wtChargeType !== mutChargeType) {
    ddG_charge = 2.0; // Charge reversal is highly destabilizing
  }

  // Component 4: Secondary structure propensity change
  // Losing helix/sheet propensity (negative dPa + dPb) is destabilizing (positive index);
  // gaining propensity is stabilizing (negative index).
  const dPa = mut.chouFasman.pa - wt.chouFasman.pa;
  const dPb = mut.chouFasman.pb - wt.chouFasman.pb;
  const rawSS = -(dPa + dPb) * 0.3;
  const ddG_ss = rawSS === 0 ? 0 : rawSS;

  // Component 5: Proline/Glycine special cases
  let ddG_special = 0;
  if (mutAA === 'P' && wtAA !== 'P') ddG_special += 1.5; // Pro introduces kink
  if (wtAA === 'P' && mutAA !== 'P') ddG_special -= 0.5; // Removing Pro can stabilize
  if (mutAA === 'G' && wtAA !== 'G') ddG_special += 0.8; // Gly loses rigidity
  if (wtAA === 'C' && mutAA !== 'C') ddG_special += 1.2; // Losing disulfide potential
  if (wtAA !== 'C' && mutAA === 'C') ddG_special -= 0.3; // Gaining disulfide potential

  const hsi = ddG_hydro + ddG_volume + ddG_charge + ddG_ss + ddG_special;

  // Interpretation (of the Heuristic Stability Index, not experimental ddG)
  let interpretation;
  if (hsi < -1.0) interpretation = 'strongly_stabilizing';
  else if (hsi < -0.3) interpretation = 'stabilizing';
  else if (hsi <= 0.3) interpretation = 'neutral';
  else if (hsi <= 1.5) interpretation = 'destabilizing';
  else interpretation = 'strongly_destabilizing';

  // Surface hydrophobicity shift flag (aggregation risk, e.g. HbS E6V)
  const surfaceHydrophobicShift = !buried && dHydropathy > 2.0;

  const roundedHSI = Math.round(hsi * 1000) / 1000;

  return {
    wt: wtAA,
    mut: mutAA,
    // Primary field: Heuristic Stability Index (illustrative, non-experimental)
    heuristicStabilityIndex: roundedHSI,
    // Backward-compatible alias (same value, but NOT an experimental ddG)
    ddG: roundedHSI,
    isExperimental: false,
    disclaimer: 'Heuristic Stability Index (illustrative, non-experimental). Educational physicochemical score, NOT an experimental folding free energy measurement.',
    components: {
      hydropathy: Math.round(ddG_hydro * 1000) / 1000,
      volume: Math.round(ddG_volume * 1000) / 1000,
      charge: Math.round(ddG_charge * 1000) / 1000,
      secondaryStructure: Math.round(ddG_ss * 1000) / 1000,
      special: Math.round(ddG_special * 1000) / 1000,
    },
    interpretation,
    environment,
    buried,
    surfaceHydrophobicShift,
    dHydropathy: Math.round(dHydropathy * 1000) / 1000,
    dVolume: Math.round(dVolume * 1000) / 1000,
  };
}

/**
 * Compute active-site disruption score for a mutation.
 * Higher score = more likely to disrupt enzyme active site.
 * @param {string} wtAA - Wild-type amino acid
 * @param {string} mutAA - Mutant amino acid
 * @param {object} context - { isActiveSite: boolean, isCatalytic: boolean }
 * @returns {object} { score, factors: [...] }
 */
function activeSiteDisruption(wtAA, mutAA, context = {}) {
  const wt = getAA(wtAA);
  const mut = getAA(mutAA);
  const factors = [];
  let score = 0;

  const isActiveSite = context.isActiveSite ?? false;
  const isCatalytic = context.isCatalytic ?? false;

  // Base score from ddG
  const ddgResult = mutationDDG(wtAA, mutAA, context);
  score += Math.max(0, ddgResult.ddG) * 2;

  // Catalytic residue changes are critical
  if (isCatalytic) {
    score += 5;
    factors.push('Catalytic residue modified');
  }

  // Active site residue changes
  if (isActiveSite) {
    score += 3;
    factors.push('Active site residue modified');
  }

  // Charge change in active site (at physiological pH ~7.0; C and Y are neutral)
  if (isActiveSite && physiologicalChargeType(wt.code) !== physiologicalChargeType(mut.code)) {
    score += 3;
    factors.push('Charge state changed in active site');
  }

  // Size change in active site (steric)
  if (isActiveSite) {
    const dVol = Math.abs(mut.volume - wt.volume);
    if (dVol > 50) {
      score += 2;
      factors.push('Large steric change in active site');
    }
  }

  // Specific critical substitutions
  const criticalPairs = [
    ['S', 'A'], ['S', 'G'], // Ser->Ala/Gly at catalytic sites
    ['H', 'A'], ['H', 'L'], // His catalytic
    ['C', 'S'], ['C', 'A'], // Cys catalytic
    ['D', 'N'], ['E', 'Q'], // Acidic->amide
    ['K', 'A'], ['K', 'R'], // Lys modifications
    ['R', 'A'], ['R', 'H'], // Arg modifications
  ];
  for (const [w, m] of criticalPairs) {
    if (wtAA === w && mutAA === m) {
      score += 2;
      factors.push(`Known disruptive substitution: ${w}->${m}`);
      break;
    }
  }

  return {
    score: Math.round(score * 100) / 100,
    factors,
    severity: score >= 8 ? 'critical' : score >= 5 ? 'high' : score >= 2 ? 'moderate' : 'low',
  };
}

/**
 * Full sequence analysis report.
 * @param {string} rawSeq - Raw sequence input
 * @param {object} opts - { window=9, pH=7.0 }
 * @returns {object} Complete analysis
 */
function analyzeSequence(rawSeq, opts = {}) {
  const seq = cleanSequence(rawSeq);
  if (seq.length === 0) throw new Error('Empty or invalid sequence');

  const window = opts.window ?? 9;
  const pH = opts.pH ?? 7.0;

  const hydro = hydropathyProfile(seq, window);
  const cf = chouFasman(seq);
  const pI = computePI(seq);
  const mw = molecularWeight(seq);
  const gravy = gravyScore(seq);
  const netCharge = netChargeAtPH(seq, pH);

  // Amino acid composition
  const composition = {};
  for (const aa of seq) {
    composition[aa] = (composition[aa] || 0) + 1;
  }

  return {
    sequence: seq,
    length: seq.length,
    molecularWeight: Math.round(mw * 100) / 100,
    pI: Math.round(pI * 10000) / 10000,
    gravy: Math.round(gravy * 1000) / 1000,
    netChargeAtPH: Math.round(netCharge * 1000) / 1000,
    pH,
    hydropathy: hydro,
    secondaryStructure: cf,
    composition,
  };
}

/**
 * Compare wild-type vs mutant sequence.
 * @param {string} wtSeq - Wild-type sequence
 * @param {string} mutSeq - Mutant sequence
 * @param {object} opts - Analysis options. opts.context may include
 *   { isActiveSite, isCatalytic, buried, environment } for mutation scoring.
 * @returns {object} Comparison report
 */
function compareSequences(wtSeq, mutSeq, opts = {}) {
  const wt = cleanSequence(wtSeq);
  const mut = cleanSequence(mutSeq);

  if (wt.length !== mut.length) {
    throw new Error('Wild-type and mutant sequences must have the same length for point mutation comparison');
  }

  const context = opts.context || {};
  const mutations = [];
  for (let i = 0; i < wt.length; i++) {
    if (wt[i] !== mut[i]) {
      const ddg = mutationDDG(wt[i], mut[i], { position: i, ...context });
      const disruption = activeSiteDisruption(wt[i], mut[i], context);
      mutations.push({
        position: i + 1, // 1-indexed for display
        wt: wt[i],
        mut: mut[i],
        ...ddg,
        disruption,
      });
    }
  }

  const wtAnalysis = analyzeSequence(wt, opts);
  const mutAnalysis = analyzeSequence(mut, opts);

  return {
    wildType: wtAnalysis,
    mutant: mutAnalysis,
    mutations,
    summary: {
      totalMutations: mutations.length,
      netDDG: Math.round(mutations.reduce((s, m) => s + m.ddG, 0) * 1000) / 1000,
      maxDisruption: mutations.length > 0
        ? Math.max(...mutations.map((m) => m.disruption.score))
        : 0,
      dPI: Math.round((mutAnalysis.pI - wtAnalysis.pI) * 10000) / 10000,
      dGRAVY: Math.round((mutAnalysis.gravy - wtAnalysis.gravy) * 1000) / 1000,
      dMW: Math.round((mutAnalysis.molecularWeight - wtAnalysis.molecularWeight) * 100) / 100,
    },
  };
}

module.exports = {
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
};
