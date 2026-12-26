'use strict';

/**
 * EnzymeFold - Curated Biological Presets & Guided Demo
 * Pure deterministic JS, zero external dependencies.
 *
 * All protein sequences are verified against canonical UniProt entries:
 * - HBB_HUMAN (P68871, mature beta-globin chain, 146 aa)
 * - G6PD_HUMAN (P11413, N-terminal fragment residues 1-229, 229 aa)
 * - LYSC_CHICK (P00698, mature Gallus gallus HEWL residues 19-147, 129 aa)
 * - CAH2_HUMAN (P00918, canonical Human Carbonic Anhydrase II, 260 aa)
 */

// ---------------------------------------------------------------------------
// Helper: construct a mutant sequence from WT by replacing one residue
// ---------------------------------------------------------------------------
function makeMutant(wtSeq, position, mutAA) {
  const idx = position - 1; // Convert to 0-indexed
  if (idx < 0 || idx >= wtSeq.length) {
    throw new Error(`Position ${position} out of range for sequence of length ${wtSeq.length}`);
  }
  return wtSeq.substring(0, idx) + mutAA + wtSeq.substring(idx + 1);
}

// ---------------------------------------------------------------------------
// 4 Classic Curated Biological Presets
// ---------------------------------------------------------------------------

// UniProt P68871 (mature beta-globin chain, residues 2-147, 146 aa; Glu6 at pos 6)
const HBB_WT = 'VHLTPEEKSAVTALWGKVNVDEVGGEALGRLLVVYPWTQRFFESFGDLSTPDAVMGNPKVKAHGKKVLGAFSDGLAHLDNLKGTFATLSELHCDKLHVDPENFRLLGNVLVCVLAHHFGKEFTPPVQAAYQKVVAGVANALAHKYH';

// UniProt P11413 (N-terminal fragment residues 1-229, 229 aa; Ser188 at pos 188)
const G6PD_WT = 'MAEQVALSRTQVCGILREELFQGDAFHQSDTHIFIIMGASGDLAKKKIYPTIWWLFRDGLLPENTFIVGYARSRLTVADIRKQSEPFFKATPEEKLKLEDFFARNSYVAGQYDDAASYQRLNSHMNALHLGSQANRLFYLALPPTVYEAVTKNIHESCMSQIGWNRIIVEKPFGRDLQSSDRLSNHISSLFREDQIYRIDHYLGKEMVQNLMVLRFANRIFGPIWNRDN';

// UniProt P00698 (Hen Egg White Lysozyme, Gallus gallus, mature residues 19-147, 129 aa; Glu35, Asp52)
const HEWL_WT = 'KVFGRCELAAAMKRHGLDNYRGYSLGNWVCAAKFESNFNTQATNRNTDGSTDYGILQINSRWWCNDGRTPGSRNLCNIPCSALLSSDITASVNCAKKIVSDGNGMNAWVAWRNRCKGTDVQAWIRGCRL';

// UniProt P00918 (Human Carbonic Anhydrase II, canonical 260 aa; Zn-ligand His94, His96, His119; proton shuttle His64)
const CAH2_WT = 'MSHHWGYGKHNGPEHWHKDFPIAKGERQSPVDIDTHTAKYDPSLKPLSVSYDQATSLRILNNGHAFNVEFDDSQDKAVLKGGPLDGTYRLIQFHFHWGSLDGQGSEHTVDKKKYAAELHLVHWNTKYGDFGKAVQQPDGLAVLGIFLKVGSAKPGLQKVVDVLDSIKTKGKSADFTNFDPRGLLPESLDYWTYPGSLTTPPLLECVTWIVLKEPISVSSEQVLKFRKLNFNGEGEPEELMVDNWRPAQPLKNRQIKASFK';

const PRESETS = {
  sickleCell: {
    id: 'sickleCell',
    name: 'Hemoglobin Beta E6V (Sickle Cell)',
    description:
      'The classic sickle cell mutation. A single glutamic acid to valine substitution at position 6 of the beta-globin chain (E6V) creates a surface hydrophobic patch that causes deoxyhemoglobin polymerization. Modeled as a cooperative oxygen-binding protein (Hill model, no kcat), not a Michaelis-Menten enzyme.',
    category: 'Cooperative Binding',
    reference: 'Pauling et al. (1949) Science 110:543-548',
    uniprotId: 'P68871',
    wildType: {
      name: 'Hemoglobin Beta (Wild Type, HbA)',
      sequence: HBB_WT,
      info: 'Human adult hemoglobin beta chain (146 aa, UniProt P68871, mature chain)',
    },
    mutant: {
      name: 'Hemoglobin Beta E6V (Sickle, HbS)',
      sequence: makeMutant(HBB_WT, 6, 'V'),
      info: 'E6V surface mutation drives deoxy-HbS fiber polymerization',
    },
    mutation: { position: 6, wt: 'E', mut: 'V' },
    kinetics: {
      isEnzyme: false,
      mode: 'hill',
      bindingLabel: 'Cooperative Oxygen-Binding Protein (Non-Enzymatic)',
      substrateLabel: 'pO2 (mmHg)',
      velocityLabel: 'O2 Saturation (%)',
      wildType: { Vmax: 100, K05: 26.0, nH: 2.8, kcat: null },
      mutant: { Vmax: 100, K05: 32.0, nH: 2.4, kcat: null },
      note: 'Hemoglobin is a cooperative oxygen-binding protein (Hill nH ~ 2.8, P50/K0.5 ~ 26 mmHg), not a Michaelis-Menten enzyme (no kcat).',
    },
    activeSiteContext: { isActiveSite: false, isCatalytic: false },
    learningPoints: [
      'Single nucleotide change (GAG->GTG) causes E6V substitution on the beta-globin surface',
      'Hydrophobic valine creates a sticky patch that binds a hydrophobic pocket on adjacent deoxy-HbS',
      'Hemoglobin binds O2 cooperatively (Hill nH ~ 2.8, P50 ~ 26 mmHg) rather than catalyzing a reaction',
      'Heterozygous carriers have sickle cell trait, conferring partial resistance to severe malaria',
    ],
  },

  g6pd: {
    id: 'g6pd',
    name: 'G6PD Deficiency Variant (G6PD Mediterranean S188F)',
    description:
      'Glucose-6-phosphate dehydrogenase deficiency is the most common enzyme disorder worldwide. The Mediterranean variant (S188F) reduces enzyme stability and catalytic capacity, causing hemolytic anemia triggered by fava beans, infections, or oxidative drugs.',
    category: 'Enzyme Kinetics',
    reference: 'Beutler & Vulliamy (2002) Blood Cells, Molecules, and Diseases 28(2):93-103',
    uniprotId: 'P11413',
    wildType: {
      name: 'G6PD (Wild Type, N-terminal fragment)',
      sequence: G6PD_WT,
      info: 'Human glucose-6-phosphate dehydrogenase residues 1-229 (229 aa, UniProt P11413)',
    },
    mutant: {
      name: 'G6PD Mediterranean (S188F, fragment)',
      sequence: makeMutant(G6PD_WT, 188, 'F'),
      info: 'S188F variant with reduced thermal stability (~90% activity loss in RBCs)',
    },
    mutation: { position: 188, wt: 'S', mut: 'F' },
    kinetics: {
      isEnzyme: true,
      mode: 'michaelis-menten',
      wildType: { Vmax: 120, Km: 0.05, kcat: 240, enzymeConc: 0.5 },
      mutant: { Vmax: 15, Km: 0.08, kcat: 30, enzymeConc: 0.5 },
      note: 'Mediterranean variant shows severe activity reduction (Km = 0.05 mM WT vs 0.08 mM mutant)',
    },
    activeSiteContext: { isActiveSite: true, isCatalytic: false },
    learningPoints: [
      'X-linked enzymopathy affecting ~400 million people worldwide',
      'G6PD produces NADPH to protect red blood cells from oxidative damage',
      'S188F destabilizes the folded enzyme and reduces active G6PD levels in RBCs',
      'Favism: fava bean consumption triggers hemolysis in deficient individuals',
    ],
  },

  lysozyme: {
    id: 'lysozyme',
    name: 'Hen Egg White Lysozyme (Gallus gallus, HEWL) D52E',
    description:
      'Hen egg white lysozyme (HEWL) cleaves bacterial cell wall peptidoglycan using the classic catalytic dyad Glu35 and Asp52. Even the conservative D52E substitution shifts the catalytic carboxylate by one methylene group and markedly lowers catalytic efficiency.',
    category: 'Active Site',
    reference: 'Blake et al. (1965) Nature 206:757-761; Malcolm et al. (1989) PNAS 86:133-137',
    uniprotId: 'P00698',
    wildType: {
      name: 'Hen Egg White Lysozyme (HEWL, Wild Type)',
      sequence: HEWL_WT,
      info: 'Gallus gallus lysozyme C mature chain (129 aa, UniProt P00698; catalytic Glu35, Asp52)',
    },
    mutant: {
      name: 'Hen Egg White Lysozyme (HEWL) D52E',
      sequence: makeMutant(HEWL_WT, 52, 'E'),
      info: 'D52E mutation shifts catalytic Asp52 carboxylate positioning',
    },
    mutation: { position: 52, wt: 'D', mut: 'E' },
    kinetics: {
      isEnzyme: true,
      mode: 'michaelis-menten',
      wildType: { Vmax: 200, Km: 0.3, kcat: 400, enzymeConc: 0.5 },
      mutant: { Vmax: 80, Km: 0.5, kcat: 160, enzymeConc: 0.5 },
      note: 'D52E alters active-site carboxylate geometry and reduces catalytic efficiency',
    },
    activeSiteContext: { isActiveSite: true, isCatalytic: true },
    learningPoints: [
      'HEWL (129 aa, UniProt P00698) was the first enzyme structure solved by X-ray crystallography (Blake et al. 1965)',
      'Glu35 acts as general acid/base and Asp52 stabilizes the glycosyl-enzyme intermediate',
      'D52E is a conservative Asp->Glu substitution yet sharply lowers catalytic activity (Malcolm et al. 1989)',
      'Demonstrates sub-angstrom geometric precision required in enzyme active sites',
    ],
  },

  carbonicAnhydrase: {
    id: 'carbonicAnhydrase',
    name: 'Human Carbonic Anhydrase II (CA II) H94A',
    description:
      'Human carbonic anhydrase II (CA II) is a zinc metalloenzyme catalyzing rapid reversible CO2 hydration to bicarbonate. Three histidines (His94, His96, His119) coordinate the catalytic Zn(II) ion. The H94A active-site mutation removes a direct zinc ligand and collapses catalytic activity.',
    category: 'Enzyme Kinetics',
    reference: 'Lindskog (1997) Pharmacol. Ther. 74:1-20; Christianson & Fierke (1996) Acc. Chem. Res. 29:331-339',
    uniprotId: 'P00918',
    wildType: {
      name: 'Human Carbonic Anhydrase II (Wild Type)',
      sequence: CAH2_WT,
      info: 'Human carbonic anhydrase 2 canonical sequence (260 aa, UniProt P00918; Zn triad His94/His96/His119)',
    },
    mutant: {
      name: 'Human Carbonic Anhydrase II H94A',
      sequence: makeMutant(CAH2_WT, 94, 'A'),
      info: 'H94A eliminates a direct Zn(II)-coordinating ligand in the active site',
    },
    mutation: { position: 94, wt: 'H', mut: 'A' },
    kinetics: {
      isEnzyme: true,
      mode: 'michaelis-menten',
      wildType: { Vmax: 250, Km: 9.0, kcat: 500, enzymeConc: 0.5 },
      mutant: { Vmax: 15, Km: 18.0, kcat: 30, enzymeConc: 0.5 },
      note: 'H94A disrupts Zn(II) coordination in the His94-His96-His119 triad (illustrative scaled rates; Km ~ 9 mM for CO2)',
    },
    activeSiteContext: { isActiveSite: true, isCatalytic: true },
    learningPoints: [
      'CA II (260 aa, UniProt P00918) is among the fastest known enzymes in biology',
      'His94, His96, and His119 form the tetrahedral Zn(II)-binding triad at the active-site base',
      'His64 serves as an intramolecular proton shuttle regenerating zinc-bound hydroxide',
      'H94A destroys a direct metal-ligand bond, drastically lowering Zn(II) affinity and turnover',
    ],
  },
};

// ---------------------------------------------------------------------------
// 6-Step Guided Judge Demo
// Each step has a `demoAction` that app.js executes to show live results.
// ---------------------------------------------------------------------------

const GUIDED_DEMO = [
  {
    step: 1,
    title: 'Welcome to EnzymeFold',
    description:
      'EnzymeFold is a zero-backend, offline-first protein analysis lab. Everything runs in your browser using pure deterministic JavaScript. No data leaves this page. Let us walk through the key features in 6 steps.',
    highlight: null,
    demoAction: { type: 'tab', tab: 'sequence' },
  },
  {
    step: 2,
    title: 'Load a Biological Preset',
    description:
      'We have curated 4 verified UniProt biological examples. Loading the Sickle Cell preset fills in the 146-aa human hemoglobin beta chain (UniProt P68871) and runs sequence analysis live.',
    highlight: 'seq-input',
    demoAction: { type: 'preset', presetId: 'sickleCell', loadInto: 'sequence' },
  },
  {
    step: 3,
    title: 'Explore the Hydropathy Profile',
    description:
      'The Kyte-Doolittle hydropathy plot colors hydrophobic (>0) peaks in red and hydrophilic (<0) valleys in blue across residues 1 to 146. Drag the window or pH sliders to update live.',
    highlight: 'hydropathy-chart',
    demoAction: { type: 'tab', tab: 'sequence' },
  },
  {
    step: 4,
    title: 'Analyze the Mutation Impact',
    description:
      'Switching to the Mutation tab loads the E6V mutant and runs the comparison live. The Heuristic Stability Index (illustrative, non-experimental) shows how E6V increases surface hydropathy, creating a hydrophobic patch that drives hemoglobin polymerization.',
    highlight: 'mutation-panel',
    demoAction: { type: 'preset', presetId: 'sickleCell', loadInto: 'mutation' },
  },
  {
    step: 5,
    title: 'Simulate Enzyme Kinetics',
    description:
      'Switching to the Kinetics tab loads G6PD (a true Michaelis-Menten enzyme, Km = 0.05 mM) and simulates its velocity and Lineweaver-Burk plots live. Use the 3-way mode selector to explore Michaelis-Menten, Inhibition, or Hill Cooperativity (for cooperative binders like hemoglobin).',
    highlight: 'tab-kinetics',
    demoAction: { type: 'preset', presetId: 'g6pd', loadInto: 'kinetics' },
  },
  {
    step: 6,
    title: 'Export Your Results',
    description:
      'Export your analysis as CSV or JSON for further study. EnzymeFold runs entirely offline as a Progressive Web App. Thank you for exploring EnzymeFold!',
    highlight: 'export-panel',
    demoAction: { type: 'tab', tab: 'export' },
  },
];

/**
 * Get a preset by ID.
 * @param {string} id - Preset ID
 * @returns {object|undefined}
 */
function getPreset(id) {
  return PRESETS[id];
}

/**
 * Get all preset IDs.
 * @returns {string[]}
 */
function getPresetIds() {
  return Object.keys(PRESETS);
}

/**
 * Get all presets as an array.
 * @returns {object[]}
 */
function getAllPresets() {
  return Object.values(PRESETS);
}

/**
 * Get the guided demo steps.
 * @returns {object[]}
 */
function getGuidedDemo() {
  return GUIDED_DEMO;
}

module.exports = {
  PRESETS,
  GUIDED_DEMO,
  getPreset,
  getPresetIds,
  getAllPresets,
  getGuidedDemo,
};
