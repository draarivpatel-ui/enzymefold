# EnzymeFold - Devpost Submission Pack

BioDiscovery Hackathon 2026

## Project Information

- Project Name: EnzymeFold
- Tagline: Protein Point-Mutation Stability, Hydropathy & Michaelis-Menten Enzyme Kinetics Lab
- Live URL: https://aariv.xyz/enzymefold/
- Repository: https://github.com/draarivpatel-ui/enzymefold
- Demo Video: https://youtu.be/lxKFuqYc0-w
- Hackathon: BioDiscovery (https://biodiscovery.devpost.com/)
- Deadline: December 26, 2026

## Elevator Pitch

EnzymeFold is a zero-backend, offline-first web lab for exploring protein biophysics and enzyme kinetics. Paste any protein sequence to visualize its hydropathy profile, predict secondary structure, compute isoelectric point, and analyze how point mutations affect stability. Simulate Michaelis-Menten kinetics with four inhibition models and Hill cooperativity. Everything runs locally in your browser with zero external dependencies.

## The Problem

Understanding protein stability and enzyme kinetics requires specialized software that is often expensive, complex, or requires uploading sensitive data to remote servers. Students and researchers need an accessible, private, and interactive tool for exploring these fundamental biophysical concepts.

## Our Solution

EnzymeFold runs entirely in the browser with no backend, no data collection, and no external dependencies. It provides:

1. Sequence Analysis: Hydropathy profiles, secondary structure prediction, isoelectric point, and compositional analysis for any protein sequence.

2. Mutation Impact: Compare wild-type and mutant sequences to compute a Heuristic Stability Index (illustrative, non-experimental) with a 5-component breakdown and active-site disruption scoring. Context-aware: buried core vs surface-exposed environments.

3. Enzyme Kinetics: Interactive simulator with a 3-way segmented mode selector (Michaelis-Menten, Inhibition, Hill Cooperativity), four inhibition models, cooperative oxygen-binding Hill mode for hemoglobin (no kcat), dashed uninhibited/WT reference overlays, fine Km precision down to 0.01 mM, and dynamically scaled Lineweaver-Burk visualization. Catalytic efficiency displayed in M^-1 s^-1 units.

4. Curated Presets: Four verified UniProt biological examples (Hemoglobin Beta E6V P68871, G6PD Mediterranean S188F P11413, Hen Egg White Lysozyme D52E P00698, Human Carbonic Anhydrase II H94A P00918) with learning points and peer-reviewed references.

## Technical Highlights

- Zero external runtime dependencies: No CDNs, no frameworks, no tracking
- Offline-first: Service worker (`enzymefold-v3`) caches all assets for full offline functionality
- Modern vanilla JavaScript (ES2020, zero build transpilation or dependencies): Every computation is deterministic and reproducible
- 398 unit tests across 57 suites: Comprehensive coverage of all scientific calculations
- Responsive design: Works on mobile (390px) and desktop (1280px)
- Light and dark themes: Clean editorial lab interface with inline SVG branding
- CSV/JSON export: Download results for further analysis (`heuristic_stability_index` / `hsi_*` columns)
- Progressive Web App: Installable on any device

## Scientific Rigor

All algorithms are based on published, peer-reviewed methods:

- Kyte-Doolittle hydropathy scale (1982)
- Chou-Fasman secondary structure prediction (1978)
- Michaelis-Menten kinetics (1913) with Briggs-Haldane steady-state assumption (1925)
- Lineweaver-Burk linear transformation (1934)
- Hill equation for cooperativity (1910)
- Henderson-Hasselbalch equation for pH-dependent charge
- Bisection method for isoelectric point determination

## AI-Assisted Development Disclosure

This project was developed with AI assistance as permitted by the hackathon rules. The AI agent was used for code generation, test writing, and documentation under human direction. All scientific algorithms and reference data were specified and verified by the human developer against published literature. The Heuristic Stability Index is a simplified empirical approximation for educational purposes only; it is NOT an experimental folding free energy measurement.

## Test Results

- Total tests: 398 (57 suites)
- Passing: 398
- Failing: 0
- Test runner: Node.js built-in test runner (node --test)
- All tests deterministic: no randomness, network, or time dependencies

## Check Results

- JavaScript syntax: All 15 JS files pass node --check
- External runtime URLs: Zero detected across all 6 runtime files
- .nojekyll: Present and 0 bytes
- Required files: All 16 required files present (including MIT LICENSE)

## Target Audience

- Biochemistry and molecular biology students
- Researchers needing quick sequence analysis
- Educators teaching enzyme kinetics
- Citizen scientists exploring protein biology
- Hackathon judges evaluating technical depth

## Future Development

- Expanded stability prediction model with machine learning
- More curated presets covering additional diseases
- 3D protein structure visualization
- Collaborative features for classroom use
- Additional organism-specific presets

## Team

Developer: Aariv Patel (draarivpatel-ui)
Role: Design, implementation, testing, documentation

## License

MIT License
