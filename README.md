# EnzymeFold

Protein Point-Mutation Stability, Hydropathy & Michaelis-Menten Enzyme Kinetics Lab

A zero-backend, offline-first static web application for interactive protein sequence analysis and enzyme kinetics simulation. Built for the BioDiscovery Hackathon 2026.

Live: https://aariv.xyz/enzymefold/
Repository: https://github.com/draarivpatel-ui/enzymefold

## Features

### Sequence Analysis
- Full 20-amino-acid biophysical table (Kyte-Doolittle hydropathy, molecular weight, side-chain pKa, Chou-Fasman propensities, side-chain volume, Grantham polarity)
- Sliding-window Kyte-Doolittle hydropathy profile with interactive SVG chart
- Chou-Fasman secondary structure prediction (helix, sheet, turn, coil)
- Isoelectric point (pI) computation via bisection method
- Net charge calculation at configurable pH (1-14) using Henderson-Hasselbalch
- Amino acid composition analysis
- GRAVY (grand average of hydropathy) score
- Molecular weight calculation with peptide bond water loss

### Point Mutation Analyzer
- Wild-type vs mutant sequence comparison
- ddG (change in folding free energy) estimation with 5-component breakdown:
  - Hydropathy change
  - Side-chain volume change (steric effects)
  - Charge introduction/removal/reversal
  - Secondary structure propensity change
  - Special cases (proline kinks, disulfide bonds, glycine flexibility)
- Active-site disruption score with severity classification
- Interactive hydropathy comparison chart (WT vs mutant)

### Enzyme Kinetics Simulator
- Michaelis-Menten equation: v = (Vmax * [S]) / (Km + [S])
- Competitive inhibition (apparent Km increases, Vmax unchanged)
- Uncompetitive inhibition (both apparent Km and Vmax decrease)
- Non-competitive inhibition (Vmax decreases, Km unchanged)
- Mixed inhibition (independent Ki and Ki' parameters)
- Hill cooperativity (nH > 1 positive, nH < 1 negative)
- Catalytic efficiency (kcat/Km) calculation
- Interactive SVG Michaelis-Menten velocity plot
- Interactive SVG Lineweaver-Burk double-reciprocal plot
- Real-time parameter adjustment with sliders

### Curated Biological Presets
1. Hemoglobin Beta E6V (Sickle Cell) - Pauling et al. 1949
2. G6PD Mediterranean S188F (G6PD Deficiency) - Beutler & Vulliamy 2002
3. Human Lysozyme D52E (Active-Site Mutant) - Canfield & McMacken 1967
4. Lactase-Phlorizin Hydrolase Active-Site Mutant - Naim et al. 1987

### Other
- 6-step guided judge demo with interactive walkthrough
- CSV and JSON export for all analysis results
- Light and dark theme support
- Responsive design (390px mobile and 1280px desktop)
- Offline-first Progressive Web App with service worker
- Zero external runtime dependencies, zero CDNs, zero tracking

## Tech Stack

- Pure deterministic JavaScript (ES5-compatible, no transpilation)
- Zero runtime dependencies
- Zero external URLs or CDNs
- Node.js built-in test runner (`node --test`)
- Service worker for offline caching
- SVG for all charts (no charting library)

## Project Structure

```
enzymefold/
  index.html              Main application page
  styles.css              Editorial lab UI (light + dark theme)
  app.js                  Browser application logic
  bundle.js               Auto-generated browser bundle (from src/)
  sw.js                   Service worker for offline support
  manifest.json           PWA manifest
  .nojekyll               GitHub Pages configuration
  package.json            Node.js project configuration
  src/
    aa-table.js           20-amino-acid biophysical table
    sequence.js           Sequence analysis and mutation engine
    kinetics.js           Michaelis-Menten and inhibition kinetics
    presets.js            Curated biological presets and guided demo
    export.js             CSV/JSON export utilities
  scripts/
    build-browser.js      CommonJS to browser bundle builder
    check.js              Syntax and zero-external-URL checker
  tests/
    aa-table.test.js      Amino acid table tests
    sequence.test.js      Sequence analysis tests
    kinetics.test.js      Enzyme kinetics tests
    export.test.js        Export format tests
    presets.test.js       Preset data integrity tests
  README.md               This file
  DEVPOST_SUBMISSION_PACK.md  Hackathon submission details
```

## Installation and Usage

### As a Web App

No installation needed. Open `index.html` in any modern browser, or visit the live URL.

### For Development

Requirements: Node.js >= 18.0.0

```bash
# Clone the repository
# git clone https://github.com/draarivpatel-ui/enzymefold.git

# Run tests (361 tests)
npm test

# Run syntax and dependency checks
npm run check

# Rebuild browser bundle after editing src/
npm run build
```

## Testing

The project includes 361 deterministic unit tests covering:

- Amino acid table completeness and exact values (80+ tests)
- Kyte-Doolittle hydropathy values for all 20 amino acids
- Molecular weight and side-chain pKa values
- Chou-Fasman propensity values
- Sequence cleaning and validation
- Net charge calculation at various pH values
- Isoelectric point bisection convergence
- Sliding-window hydropathy profile computation
- GRAVY score calculation
- Chou-Fasman secondary structure prediction
- Molecular weight with peptide bond correction
- Point mutation ddG component breakdown
- Active-site disruption scoring
- Full sequence analysis pipeline
- Wild-type vs mutant comparison
- Michaelis-Menten exact values
- Competitive, uncompetitive, non-competitive, and mixed inhibition
- Hill equation with various coefficients
- Lineweaver-Burk transformation and linear regression
- Catalytic efficiency calculation
- Velocity curve generation
- Kinetics comparison and interpretation
- CSV escaping and formatting
- JSON serialization
- Preset data integrity
- Guided demo structure

All tests are deterministic with no randomness, network calls, or time dependencies.

## Scientific References

- Kyte J, Doolittle RF (1982). A simple method for displaying the hydropathic character of a protein. J. Mol. Biol. 157:105-132.
- Chou PY, Fasman GD (1978). Prediction of the secondary structure of proteins from their amino acid sequence. Annu. Rev. Biochem. 47:251-276.
- Michaelis L, Menten ML (1913). Die Kinetik der Invertinwirkung. Biochem. Z. 49:333-369.
- Briggs GE, Haldane JBS (1925). A note on the kinetics of enzyme action. Biochem. J. 19:338-395.
- Lineweaver H, Burk D (1934). The determination of enzyme dissociation constants. J. Am. Chem. Soc. 56:658-666.
- Hill AV (1910). The possible effects of the aggregation of the molecules of haemoglobin on its dissociation curves. J. Physiol. 40:iv-vii.
- Grantham R (1974). Amino acid difference formula to help explain protein evolution. Science 185:862-864.
- Zamyatnin AA (1972). Protein volume in solution. Prog. Biophys. Mol. Biol. 24:107-123.
- Pauling L, et al. (1949). Sickle cell anemia, a molecular disease. Science 110:543-548.

## AI-Assisted Development Disclosure

This project was developed with AI assistance. The AI agent (Mistral Vibe, powered by Mistral AI) was used for:

- Initial project scaffolding and architecture design
- Implementation of the biophysical calculation engine
- Implementation of the enzyme kinetics simulator
- Generation of the user interface (HTML, CSS, JavaScript)
- Writing of unit tests and documentation
- Debugging and test fix iterations

All scientific algorithms, formulas, and reference data were specified by the human developer and verified against published literature. The AI agent acted as a coding assistant under human direction. All code was reviewed and tested by the human developer.

The ddG (change in folding free energy) model is a simplified empirical approximation for educational purposes. It is not a substitute for experimental measurement or computational tools like FoldX or Rosetta. The kinetic parameters in the presets are illustrative values for demonstration, not experimentally measured constants.

## License

MIT License. See LICENSE file for details.

## Acknowledgments

Built for the BioDiscovery Hackathon 2026. Special thanks to the open science community for maintaining the biophysical databases and published methods that make projects like this possible.
