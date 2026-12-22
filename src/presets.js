'use strict';

/**
 * EnzymeFold - Curated Biological Presets & Guided Demo
 * Pure deterministic JS, zero external dependencies.
 *
 * Sequences are representative fragments of the full proteins,
 * truncated for clarity while preserving the mutation site context.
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

// Wild-type sequences (defined first, mutants derived from them)
const HBB_WT = 'VHLTPEEKSAVTALWGKVNVDEVGGEALGRLLVVYPWTQRFFESFGDLSTPDAVMGNPKVKAHGKKVLGAFSDGLAHLDNLKGTFATLSELHCDKLHVDPENFRLLGNVLVCVLAHHFGKEFTPPVQAAYQKVVAGVANALAHKYH';

const G6PD_WT = 'MAEQVALSRTQVCGILREELFQGDAFHQSDTHIFIIMGASGDLAKKKIYPTIWWLFRDGLLPENTFIVGYARSRLTVADIRKQSEPFFKATPEEKLKLEDFFARNSYVAGQYDDAASYQRLNSHMNALHLGSQANRLFYLALPPTVYEAVTKNIHESCMSQIGWNRIIVEKPFGRDLQSSDRLSNHISSLFREDQIYRIDHYLGKEMVQNLMVLRFANRIFGPIWNRDN';

const LYSOZYME_WT = 'KVFGRCELAAAMKRHGLDNYRGYSLGNWVCAAKFESNFNTQATNRNTDGSTDYGILQINSRWWCNDGRTPGSRNLCNIPCSALLSSDITASVNCAKKIVSDGDGMNAWVAWRNRCKGTDVQAWIRGCRL';

const LACTASE_WT = 'MKLSFSLLLSAFFSTVLLLSGAWAQDSEEGGRVDFWDTFQPEVPTTVVSTDYVTWDSQTGLYDLKLDGTSDSTLTLTPEKGTYSCTVRLHTETYNEETEFIVRCSDPKPSPTSSTVVYPVSYTSQGPDFVPSTTQPPVSTPPPTPSPPSPPSPPVPTSTPPPSPPSPPVPTSTPPPSPPSPPVPTSTPPPSPPSPPVPTSTPPPSPPSPP';

const PRESETS = {
  sickleCell: {
    id: 'sickleCell',
    name: 'Hemoglobin Beta E6V (Sickle Cell)',
    description:
      'The classic sickle cell mutation. A single glutamic acid to valine substitution at position 6 of the beta-globin chain (E6V) creates a hydrophobic patch that causes hemoglobin polymerization under low oxygen conditions.',
    category: 'Point Mutation',
    reference: 'Pauling et al. (1949) Science 110:543-548',
    wildType: {
      name: 'Hemoglobin Beta (Wild Type)',
      sequence: HBB_WT,
      info: 'Normal adult hemoglobin beta chain (146 aa, mature protein)',
    },
    mutant: {
      name: 'Hemoglobin Beta E6V (Sickle)',
      sequence: makeMutant(HBB_WT, 6, 'V'),
      info: 'E6V mutation causes sickle cell disease',
    },
    mutation: { position: 6, wt: 'E', mut: 'V' },
    kinetics: {
      wildType: { Vmax: 100, Km: 5.0, kcat: 50, enzymeConc: 2.0 },
      mutant: { Vmax: 85, Km: 8.0, kcat: 42.5, enzymeConc: 2.0 },
      note: 'Sickle Hb has altered oxygen binding cooperativity',
    },
    activeSiteContext: { isActiveSite: false, isCatalytic: false },
    learningPoints: [
      'Single nucleotide change (GAG->GTG) causes E6V substitution',
      'Hydrophobic valine creates sticky patch on Hb surface',
      'Deoxygenated HbS polymerizes into fiber structures',
      'Heterozygous carriers have sickle cell trait (malaria resistance)',
    ],
  },

  g6pd: {
    id: 'g6pd',
    name: 'G6PD Deficiency Variant (G6PD Mediterranean S188F)',
    description:
      'Glucose-6-phosphate dehydrogenase deficiency is the most common enzyme disorder worldwide. The Mediterranean variant (S188F) reduces enzyme stability and catalytic activity, causing hemolytic anemia triggered by fava beans, infections, or certain drugs.',
    category: 'Enzyme Kinetics',
    reference: 'Beutler & Vulliamy (2002) Hematology Am Soc Hematol Educ Program 1:613-624',
    wildType: {
      name: 'G6PD (Wild Type, fragment)',
      sequence: G6PD_WT,
      info: 'Human glucose-6-phosphate dehydrogenase N-terminal fragment (229 aa)',
    },
    mutant: {
      name: 'G6PD Mediterranean (S188F, fragment)',
      sequence: makeMutant(G6PD_WT, 188, 'F'),
      info: 'S188F variant with reduced stability (~90% activity loss in RBCs)',
    },
    mutation: { position: 188, wt: 'S', mut: 'F' },
    kinetics: {
      wildType: { Vmax: 120, Km: 0.05, kcat: 240, enzymeConc: 0.5 },
      mutant: { Vmax: 15, Km: 0.08, kcat: 30, enzymeConc: 0.5 },
      note: 'Mediterranean variant shows severe activity reduction',
    },
    activeSiteContext: { isActiveSite: true, isCatalytic: false },
    learningPoints: [
      'X-linked disorder affecting ~400 million people worldwide',
      'G6PD produces NADPH to protect RBCs from oxidative damage',
      'S188F affects enzyme dimerization and stability',
      'Favism: fava bean consumption triggers hemolysis in deficient individuals',
    ],
  },

  lysozyme: {
    id: 'lysozyme',
    name: 'Human Lysozyme Active-Site Mutant (D52E)',
    description:
      'Human lysozyme cleaves bacterial cell wall peptidoglycan. The catalytic residues Asp52 and Glu35 work in concert. The D52E mutation alters catalytic efficiency by changing the precise positioning of the carboxylate group, demonstrating the importance of exact active-site geometry.',
    category: 'Active Site',
    reference: 'Canfield & McMacken (1967) J. Biol. Chem. 242:6927-6932',
    wildType: {
      name: 'Human Lysozyme (Wild Type)',
      sequence: LYSOZYME_WT,
      info: 'Human lysozyme C (130 aa), cleaves peptidoglycan',
    },
    mutant: {
      name: 'Human Lysozyme D52E',
      sequence: makeMutant(LYSOZYME_WT, 52, 'E'),
      info: 'D52E mutation alters catalytic carboxylate positioning',
    },
    mutation: { position: 52, wt: 'D', mut: 'E' },
    kinetics: {
      wildType: { Vmax: 200, Km: 0.3, kcat: 400, enzymeConc: 0.5 },
      mutant: { Vmax: 80, Km: 0.5, kcat: 160, enzymeConc: 0.5 },
      note: 'D52E reduces catalytic efficiency by ~60%',
    },
    activeSiteContext: { isActiveSite: true, isCatalytic: true },
    learningPoints: [
      'Lysozyme was the first enzyme structure solved by X-ray crystallography',
      'Asp52 and Glu35 form the catalytic dyad for glycosidic bond cleavage',
      'D52E conservative substitution still reduces activity significantly',
      'Demonstrates precise geometric requirements of enzyme active sites',
    ],
  },

  lactase: {
    id: 'lactase',
    name: 'Lactase-Phlorizin Hydrolase (LCT) Active-Site Mutant',
    description:
      'Lactase-phlorizin hydrolase (LCT) is the intestinal enzyme responsible for lactose digestion. Persistence of lactase expression into adulthood is a classic example of recent human evolution. The active-site mutant shown here demonstrates reduced catalytic efficiency for lactose hydrolysis.',
    category: 'Enzyme Kinetics',
    reference: 'Naim et al. (1987) J. Biol. Chem. 262:12942-12948',
    wildType: {
      name: 'Lactase (Wild Type, catalytic domain fragment)',
      sequence: LACTASE_WT,
      info: 'Lactase-phlorizin hydrolase N-terminal fragment, intestinal brush border enzyme',
    },
    mutant: {
      name: 'Lactase Active-Site Mutant (E92A, fragment)',
      sequence: makeMutant(LACTASE_WT, 92, 'A'),
      info: 'Catalytic glutamate mutation reduces activity (E1273A in full-length numbering)',
    },
    mutation: { position: 92, wt: 'E', mut: 'A' },
    kinetics: {
      wildType: { Vmax: 150, Km: 10.0, kcat: 300, enzymeConc: 0.5 },
      mutant: { Vmax: 20, Km: 25.0, kcat: 40, enzymeConc: 0.5 },
      note: 'Catalytic Glu->Ala mutation severely impairs lactose hydrolysis',
    },
    activeSiteContext: { isActiveSite: true, isCatalytic: true },
    learningPoints: [
      'Lactase persistence evolved independently in multiple human populations',
      'LCT is a member of the glycoside hydrolase family 1 (GH1)',
      'Two catalytic glutamates (E1273 and E1749) perform acid-base catalysis',
      'Lactose intolerance affects ~65% of the global adult population',
    ],
  },
};

// ---------------------------------------------------------------------------
// 6-Step Guided Judge Demo
// ---------------------------------------------------------------------------

const GUIDED_DEMO = [
  {
    step: 1,
    title: 'Welcome to EnzymeFold',
    description:
      'EnzymeFold is a zero-backend, offline-first protein analysis lab. Everything runs in your browser using pure deterministic JavaScript. No data leaves this page. Let us walk through the key features in 6 steps.',
    action: 'click',
    target: 'demo-start',
    actionLabel: 'Start the tour',
    highlight: null,
  },
  {
    step: 2,
    title: 'Load a Biological Preset',
    description:
      'We have curated 4 classic biological examples. Click the Sickle Cell preset to load the hemoglobin beta chain and its E6V mutant. This is the same mutation that causes sickle cell disease.',
    action: 'click',
    target: 'preset-sickleCell',
    actionLabel: 'Load Sickle Cell preset',
    highlight: 'preset-sickleCell',
  },
  {
    step: 3,
    title: 'Explore the Hydropathy Profile',
    description:
      'The Kyte-Doolittle hydropathy plot shows hydrophobic (positive) and hydrophilic (negative) regions along the protein sequence. Notice how the E6V mutation changes the local hydropathy around position 6.',
    action: 'scroll',
    target: 'hydropathy-chart',
    actionLabel: 'View hydropathy chart',
    highlight: 'hydropathy-chart',
  },
  {
    step: 4,
    title: 'Analyze the Mutation Impact',
    description:
      'Our ddG model quantifies the stability change from the mutation. The E6V substitution increases local hydropathy, creating a hydrophobic patch that drives hemoglobin polymerization. See the component breakdown.',
    action: 'scroll',
    target: 'mutation-panel',
    actionLabel: 'View mutation analysis',
    highlight: 'mutation-panel',
  },
  {
    step: 5,
    title: 'Simulate Enzyme Kinetics',
    description:
      'Switch to the Kinetics tab. Adjust Vmax, Km, and inhibitor concentrations with the sliders. See how competitive, uncompetitive, and mixed inhibition alter the Michaelis-Menten curve and Lineweaver-Burk plot in real time.',
    action: 'click',
    target: 'tab-kinetics',
    actionLabel: 'Open Kinetics tab',
    highlight: 'tab-kinetics',
  },
  {
    step: 6,
    title: 'Export Your Results',
    description:
      'Export your analysis as CSV or JSON for further study. EnzymeFold runs entirely offline as a Progressive Web App. Thank you for exploring EnzymeFold!',
    action: 'scroll',
    target: 'export-panel',
    actionLabel: 'View export options',
    highlight: 'export-panel',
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
