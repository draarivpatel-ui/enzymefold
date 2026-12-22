'use strict';

/**
 * EnzymeFold - Amino Acid Biophysical Table
 * Pure deterministic JS, zero external dependencies.
 *
 * References:
 * - Kyte & Doolittle (1982) J. Mol. Biol. 157:105-132 (hydropathy)
 * - Chou & Fasman (1978) Annu. Rev. Biochem. 47:251-276 (secondary structure)
 * - Standard biochemistry textbooks for MW, pKa, volume, polarity
 */

// Kyte-Doolittle hydropathy index (1982)
// Positive = hydrophobic, Negative = hydrophilic
const KD_HYDROPATHY = {
  A: 1.8,  // Ala
  R: -4.5, // Arg
  N: -3.5, // Asn
  D: -3.5, // Asp
  C: 2.5,  // Cys
  Q: -3.5, // Gln
  E: -3.5, // Glu
  G: -0.4, // Gly
  H: -3.2, // His
  I: 4.5,  // Ile
  L: 3.8,  // Leu
  K: -3.9, // Lys
  M: 1.9,  // Met
  F: 2.8,  // Phe
  P: -1.6, // Pro
  S: -0.8, // Ser
  T: -0.7, // Thr
  W: -0.9, // Trp
  Y: -1.3, // Tyr
  V: 4.2,  // Val
};

// Molecular weight (average, Da) - free amino acid
const MOLECULAR_WEIGHT = {
  A: 89.09, R: 174.20, N: 132.12, D: 133.10, C: 121.16,
  Q: 146.15, E: 147.13, G: 75.07, H: 155.16, I: 131.18,
  L: 131.18, K: 146.19, M: 149.21, F: 165.19, P: 115.13,
  S: 105.09, T: 119.12, W: 204.23, Y: 181.19, V: 117.15,
};

// Side-chain pKa values (for net charge calculation at given pH)
// N-term ~9.69, C-term ~2.34 are handled separately
const SIDE_CHAIN_PKA = {
  A: null, R: 12.48, N: null, D: 3.65, C: 8.18,
  Q: null, E: 4.25, G: null, H: 6.00, I: null,
  L: null, K: 10.53, M: null, F: null, P: null,
  S: null, T: null, W: null, Y: 10.07, V: null,
};

// Charge type: 'acidic' (loses H+, negative when deprotonated),
// 'basic' (gains H+, positive when protonated), null (no ionizable side chain)
const SIDE_CHAIN_TYPE = {
  A: null, R: 'basic', N: null, D: 'acidic', C: 'acidic',
  Q: null, E: 'acidic', G: null, H: 'basic', I: null,
  L: null, K: 'basic', M: null, F: null, P: null,
  S: null, T: null, W: null, Y: 'acidic', V: null,
};

// Chou-Fasman propensities (1978)
// P_alpha: helix propensity, P_beta: sheet propensity, P_turn: turn propensity
const CHOU_FASMAN = {
  A: { pa: 1.42, pb: 0.83, pt: 0.66 },
  R: { pa: 0.98, pb: 0.93, pt: 0.95 },
  N: { pa: 0.67, pb: 0.89, pt: 1.56 },
  D: { pa: 1.01, pb: 0.54, pt: 1.46 },
  C: { pa: 0.70, pb: 1.19, pt: 1.19 },
  Q: { pa: 1.11, pb: 1.10, pt: 0.98 },
  E: { pa: 1.51, pb: 0.37, pt: 0.74 },
  G: { pa: 0.57, pb: 0.75, pt: 1.56 },
  H: { pa: 1.00, pb: 0.87, pt: 0.95 },
  I: { pa: 1.08, pb: 1.60, pt: 0.47 },
  L: { pa: 1.21, pb: 1.30, pt: 0.59 },
  K: { pa: 1.16, pb: 0.74, pt: 1.01 },
  M: { pa: 1.45, pb: 1.05, pt: 0.60 },
  F: { pa: 1.13, pb: 1.38, pt: 0.60 },
  P: { pa: 0.57, pb: 0.55, pt: 1.52 },
  S: { pa: 0.77, pb: 0.75, pt: 1.43 },
  T: { pa: 0.83, pb: 1.19, pt: 0.96 },
  W: { pa: 1.08, pb: 1.37, pt: 0.96 },
  Y: { pa: 0.69, pb: 1.47, pt: 1.14 },
  V: { pa: 1.06, pb: 1.70, pt: 0.50 },
};

// Side-chain volume (Zamyatnin 1972, in A^3)
const SIDE_CHAIN_VOLUME = {
  A: 88.6, R: 173.4, N: 114.1, D: 111.1, C: 108.5,
  Q: 143.8, E: 138.4, G: 60.1, H: 153.2, I: 166.7,
  L: 166.7, K: 168.6, M: 162.9, F: 189.9, P: 112.7,
  S: 89.0, T: 116.1, W: 227.8, Y: 193.6, V: 140.0,
};

// Grantham polarity (1974)
const POLARITY = {
  A: 8.1, R: 10.5, N: 11.6, D: 13.0, C: 5.5,
  Q: 10.5, E: 12.3, G: 9.0, H: 10.4, I: 5.2,
  L: 4.9, K: 11.3, M: 5.7, F: 5.2, P: 8.0,
  S: 9.2, T: 8.6, W: 5.4, Y: 6.2, V: 5.9,
};

// Three-letter codes
const THREE_LETTER = {
  A: 'Ala', R: 'Arg', N: 'Asn', D: 'Asp', C: 'Cys',
  Q: 'Gln', E: 'Glu', G: 'Gly', H: 'His', I: 'Ile',
  L: 'Leu', K: 'Lys', M: 'Met', F: 'Phe', P: 'Pro',
  S: 'Ser', T: 'Thr', W: 'Trp', Y: 'Tyr', V: 'Val',
};

// Amino acid names
const AA_NAMES = {
  A: 'Alanine', R: 'Arginine', N: 'Asparagine', D: 'Aspartic acid', C: 'Cysteine',
  Q: 'Glutamine', E: 'Glutamic acid', G: 'Glycine', H: 'Histidine', I: 'Isoleucine',
  L: 'Leucine', K: 'Lysine', M: 'Methionine', F: 'Phenylalanine', P: 'Proline',
  S: 'Serine', T: 'Threonine', W: 'Tryptophan', Y: 'Tyrosine', V: 'Valine',
};

// N-terminal and C-terminal pKa (typical values)
const N_TERM_PKA = 9.69;
const C_TERM_PKA = 2.34;

const VALID_AA = Object.keys(KD_HYDROPATHY);

/**
 * Get the full biophysical profile for a single amino acid.
 * @param {string} code - Single letter amino acid code (uppercase)
 * @returns {object} Full biophysical data
 */
function getAA(code) {
  const c = String(code).toUpperCase();
  if (!VALID_AA.includes(c)) {
    throw new Error(`Unknown amino acid code: ${code}`);
  }
  return {
    code: c,
    threeLetter: THREE_LETTER[c],
    name: AA_NAMES[c],
    hydropathy: KD_HYDROPATHY[c],
    molecularWeight: MOLECULAR_WEIGHT[c],
    sideChainPka: SIDE_CHAIN_PKA[c],
    sideChainType: SIDE_CHAIN_TYPE[c],
    chouFasman: { ...CHOU_FASMAN[c] },
    volume: SIDE_CHAIN_VOLUME[c],
    polarity: POLARITY[c],
  };
}

/**
 * Check if a character is a valid amino acid code.
 * @param {string} ch - Single character
 * @returns {boolean}
 */
function isValidAA(ch) {
  return VALID_AA.includes(String(ch).toUpperCase());
}

/**
 * Get list of all 20 valid amino acid codes.
 * @returns {string[]}
 */
function getAllAA() {
  return [...VALID_AA];
}

module.exports = {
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
};
