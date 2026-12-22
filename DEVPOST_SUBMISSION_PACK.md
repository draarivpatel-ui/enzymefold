# EnzymeFold - Devpost Submission Pack

BioDiscovery Hackathon 2026

## Project Information

- Project Name: EnzymeFold
- Tagline: Protein Point-Mutation Stability, Hydropathy & Michaelis-Menten Enzyme Kinetics Lab
- Live URL: https://aariv.xyz/enzymefold/
- Repository: https://github.com/draarivpatel-ui/enzymefold
- Hackathon: BioDiscovery (https://biodiscovery.devpost.com/)
- Deadline: December 26, 2026

## Elevator Pitch

EnzymeFold is a zero-backend, offline-first web lab for exploring protein biophysics and enzyme kinetics. Paste any protein sequence to visualize its hydropathy profile, predict secondary structure, compute isoelectric point, and analyze how point mutations affect stability. Simulate Michaelis-Menten kinetics with four inhibition models and Hill cooperativity. Everything runs locally in your browser with zero external dependencies.

## The Problem

Understanding protein stability and enzyme kinetics requires specialized software that is often expensive, complex, or requires uploading sensitive data to remote servers. Students and researchers need an accessible, private, and interactive tool for exploring these fundamental biophysical concepts.

## Our Solution

EnzymeFold runs entirely in the browser with no backend, no data collection, and no external dependencies. It provides:

1. Sequence Analysis: Hydropathy profiles, secondary structure prediction, isoelectric point, and compositional analysis for any protein sequence.

2. Mutation Impact: Compare wild-type and mutant sequences to estimate ddG (stability change) with a 5-component breakdown and active-site disruption scoring.

3. Enzyme Kinetics: Interactive Michaelis-Menten simulator with competitive, uncompetitive, non-competitive, and mixed inhibition, plus Hill cooperativity and Lineweaver-Burk visualization.

4. Curated Presets: Four classic biological examples (sickle cell hemoglobin, G6PD deficiency, lysozyme active site, lactase) with learning points and references.

## Technical Highlights

- Zero external runtime dependencies: No CDNs, no frameworks, no tracking
- Offline-first: Service worker caches all assets for full offline functionality
- Pure deterministic JavaScript: Every computation is reproducible
- 361 unit tests: Comprehensive coverage of all scientific calculations
- Responsive design: Works on mobile (390px) and desktop (1280px)
- Light and dark themes: Clean editorial lab interface
- CSV/JSON export: Download results for further analysis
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

This project was developed with AI assistance as permitted by the hackathon rules. The AI agent was used for code generation, test writing, and documentation under human direction. All scientific algorithms and reference data were specified and verified by the human developer against published literature. The ddG model is a simplified empirical approximation for educational purposes.

## Test Results

- Total tests: 361
- Passing: 361
- Failing: 0
- Test runner: Node.js built-in test runner (node --test)
- All tests deterministic: no randomness, network, or time dependencies

## Check Results

- JavaScript syntax: All files pass node --check
- External runtime URLs: Zero detected
- .nojekyll: Present and 0 bytes
- Required files: All present

## Target Audience

- Biochemistry and molecular biology students
- Researchers needing quick sequence analysis
- Educators teaching enzyme kinetics
- Citizen scientists exploring protein biology
- Hackathon judges evaluating technical depth

## Future Development

- Expanded ddG model with machine learning predictions
- More curated presets covering additional diseases
- 3D protein structure visualization
- Collaborative features for classroom use
- Additional organism-specific presets

## Team

Developer: Aariv Patel (draarivpatel-ui)
Role: Design, implementation, testing, documentation

## License

MIT License
