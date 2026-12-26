'use strict';

const { test, describe } = require('node:test');
const assert = require('node:assert');
const {
  PRESETS,
  GUIDED_DEMO,
  getPreset,
  getPresetIds,
  getAllPresets,
  getGuidedDemo,
} = require('../src/presets.js');

// ---- Presets structure ----
describe('Presets - Structure', () => {
  test('has exactly 4 presets', () => {
    assert.strictEqual(Object.keys(PRESETS).length, 4);
  });

  test('preset IDs are correct', () => {
    const ids = getPresetIds();
    assert.ok(ids.includes('sickleCell'));
    assert.ok(ids.includes('g6pd'));
    assert.ok(ids.includes('lysozyme'));
    assert.ok(ids.includes('carbonicAnhydrase'));
  });

  test('each preset has required fields', () => {
    for (const preset of Object.values(PRESETS)) {
      assert.ok(preset.id, 'missing id');
      assert.ok(preset.name, 'missing name');
      assert.ok(preset.description, 'missing description');
      assert.ok(preset.category, 'missing category');
      assert.ok(preset.reference, 'missing reference');
      assert.ok(preset.uniprotId, 'missing uniprotId');
      assert.ok(preset.wildType, 'missing wildType');
      assert.ok(preset.mutant, 'missing mutant');
      assert.ok(preset.mutation, 'missing mutation');
      assert.ok(preset.kinetics, 'missing kinetics');
      assert.ok(preset.activeSiteContext, 'missing activeSiteContext');
      assert.ok(Array.isArray(preset.learningPoints), 'missing learningPoints');
    }
  });

  test('each preset has wildType with name, sequence, info', () => {
    for (const preset of Object.values(PRESETS)) {
      assert.ok(preset.wildType.name);
      assert.ok(preset.wildType.sequence);
      assert.ok(preset.wildType.info);
    }
  });

  test('each preset has mutant with name, sequence, info', () => {
    for (const preset of Object.values(PRESETS)) {
      assert.ok(preset.mutant.name);
      assert.ok(preset.mutant.sequence);
      assert.ok(preset.mutant.info);
    }
  });

  test('each preset has valid kinetics parameters matching its model mode', () => {
    for (const preset of Object.values(PRESETS)) {
      assert.ok(preset.kinetics.wildType);
      assert.ok(preset.kinetics.mutant);
      assert.ok(typeof preset.kinetics.wildType.Vmax === 'number');
      assert.ok(typeof preset.kinetics.mutant.Vmax === 'number');
      if (preset.kinetics.mode === 'hill') {
        assert.ok(typeof preset.kinetics.wildType.K05 === 'number');
        assert.ok(typeof preset.kinetics.wildType.nH === 'number');
        assert.ok(typeof preset.kinetics.mutant.K05 === 'number');
        assert.ok(typeof preset.kinetics.mutant.nH === 'number');
      } else {
        assert.ok(typeof preset.kinetics.wildType.Km === 'number');
        assert.ok(typeof preset.kinetics.mutant.Km === 'number');
      }
    }
  });

  test('each preset has at least 3 learning points', () => {
    for (const preset of Object.values(PRESETS)) {
      assert.ok(preset.learningPoints.length >= 3);
    }
  });
});

// ---- Sickle Cell preset ----
describe('Presets - Sickle Cell', () => {
  const preset = PRESETS.sickleCell;

  test('name mentions Hemoglobin and Sickle', () => {
    assert.ok(preset.name.includes('Hemoglobin'));
    assert.ok(preset.name.toLowerCase().includes('sickle'));
  });

  test('mutation is E6V', () => {
    assert.strictEqual(preset.mutation.wt, 'E');
    assert.strictEqual(preset.mutation.mut, 'V');
    assert.strictEqual(preset.mutation.position, 6);
  });

  test('wild-type sequence has E at position 6', () => {
    assert.strictEqual(preset.wildType.sequence[5], 'E'); // 0-indexed
  });

  test('mutant sequence has V at position 6', () => {
    assert.strictEqual(preset.mutant.sequence[5], 'V'); // 0-indexed
  });

  test('wild-type and mutant sequences have same length', () => {
    assert.strictEqual(preset.wildType.sequence.length, preset.mutant.sequence.length);
  });

  test('sequences differ at exactly one position', () => {
    const wt = preset.wildType.sequence;
    const mut = preset.mutant.sequence;
    let diffs = 0;
    for (let i = 0; i < wt.length; i++) {
      if (wt[i] !== mut[i]) diffs++;
    }
    assert.strictEqual(diffs, 1);
  });

  test('hemoglobin beta sequence is 146 amino acids (UniProt P68871)', () => {
    assert.strictEqual(preset.wildType.sequence.length, 146);
    assert.strictEqual(preset.uniprotId, 'P68871');
  });

  test('modeled as cooperative oxygen-binding protein in Hill mode (no kcat)', () => {
    assert.strictEqual(preset.kinetics.isEnzyme, false);
    assert.strictEqual(preset.kinetics.mode, 'hill');
    assert.strictEqual(preset.kinetics.wildType.kcat, null);
    assert.strictEqual(preset.kinetics.mutant.kcat, null);
    assert.ok(preset.kinetics.wildType.nH > 2.0 && preset.kinetics.wildType.nH < 3.5);
    assert.ok(preset.kinetics.mutant.K05 > preset.kinetics.wildType.K05);
  });

  test('reference cites Pauling 1949', () => {
    assert.ok(preset.reference.includes('Pauling'));
    assert.ok(preset.reference.includes('1949'));
  });
});

// ---- G6PD preset ----
describe('Presets - G6PD', () => {
  const preset = PRESETS.g6pd;

  test('name mentions G6PD', () => {
    assert.ok(preset.name.includes('G6PD'));
  });

  test('mutation is S188F', () => {
    assert.strictEqual(preset.mutation.wt, 'S');
    assert.strictEqual(preset.mutation.mut, 'F');
    assert.strictEqual(preset.mutation.position, 188);
  });

  test('wild-type and mutant sequences have same length', () => {
    assert.strictEqual(preset.wildType.sequence.length, preset.mutant.sequence.length);
  });

  test('mutant has significantly lower Vmax', () => {
    const ratio = preset.kinetics.mutant.Vmax / preset.kinetics.wildType.Vmax;
    assert.ok(ratio < 0.5);
  });

  test('active site context is set', () => {
    assert.strictEqual(preset.activeSiteContext.isActiveSite, true);
  });

  test('reference cites Beutler & Vulliamy (2002) Blood Cells, Molecules, and Diseases 28(2):93-103', () => {
    assert.ok(preset.reference.includes('Beutler & Vulliamy'));
    assert.ok(preset.reference.includes('Blood Cells, Molecules, and Diseases'));
    assert.ok(preset.reference.includes('28(2):93-103'));
  });

  test('learning points mention NADPH or oxidative', () => {
    const text = preset.learningPoints.join(' ').toLowerCase();
    assert.ok(text.includes('nadph') || text.includes('oxidative'));
  });
});

// ---- Lysozyme (HEWL) preset ----
describe('Presets - Hen Egg White Lysozyme (HEWL)', () => {
  const preset = PRESETS.lysozyme;

  test('name accurately identifies Hen Egg White Lysozyme (Gallus gallus, HEWL)', () => {
    assert.ok(preset.name.includes('Hen Egg White Lysozyme'));
    assert.ok(preset.name.includes('Gallus gallus'));
    assert.ok(preset.name.includes('HEWL'));
  });

  test('sequence is exact 129 aa mature HEWL (UniProt P00698) with Glu35 and Asp52', () => {
    assert.strictEqual(preset.uniprotId, 'P00698');
    assert.strictEqual(preset.wildType.sequence.length, 129);
    assert.strictEqual(preset.wildType.sequence[34], 'E'); // Glu35
    assert.strictEqual(preset.wildType.sequence[51], 'D'); // Asp52
  });

  test('mutation is D52E', () => {
    assert.strictEqual(preset.mutation.wt, 'D');
    assert.strictEqual(preset.mutation.mut, 'E');
    assert.strictEqual(preset.mutation.position, 52);
  });

  test('is marked as catalytic', () => {
    assert.strictEqual(preset.activeSiteContext.isCatalytic, true);
    assert.strictEqual(preset.activeSiteContext.isActiveSite, true);
  });

  test('wild-type and mutant sequences have same length', () => {
    assert.strictEqual(preset.wildType.sequence.length, preset.mutant.sequence.length);
  });

  test('mutant has lower catalytic efficiency', () => {
    const wtEff = preset.kinetics.wildType.kcat / preset.kinetics.wildType.Km;
    const mutEff = preset.kinetics.mutant.kcat / preset.kinetics.mutant.Km;
    assert.ok(mutEff < wtEff);
  });

  test('reference cites Blake et al. (1965) and Malcolm et al. (1989)', () => {
    assert.ok(preset.reference.includes('Blake et al. (1965)'));
    assert.ok(preset.reference.includes('Malcolm et al. (1989)'));
    assert.ok(!preset.reference.includes('Canfield'));
  });

  test('learning points mention catalytic residues', () => {
    const text = preset.learningPoints.join(' ').toLowerCase();
    assert.ok(text.includes('catalytic') || text.includes('asp52') || text.includes('glu35'));
  });
});

// ---- Human Carbonic Anhydrase II preset ----
describe('Presets - Human Carbonic Anhydrase II (CA II)', () => {
  const preset = PRESETS.carbonicAnhydrase;

  test('name identifies Human Carbonic Anhydrase II H94A', () => {
    assert.ok(preset.name.includes('Carbonic Anhydrase II'));
    assert.ok(preset.name.includes('H94A'));
  });

  test('sequence is exact 260 aa canonical UniProt P00918 with Zn triad His94/His96/His119 and His64', () => {
    assert.strictEqual(preset.uniprotId, 'P00918');
    assert.strictEqual(preset.wildType.sequence.length, 260);
    assert.strictEqual(preset.wildType.sequence[63], 'H'); // His64 proton shuttle
    assert.strictEqual(preset.wildType.sequence[93], 'H'); // His94 Zn ligand
    assert.strictEqual(preset.wildType.sequence[95], 'H'); // His96 Zn ligand
    assert.strictEqual(preset.wildType.sequence[118], 'H'); // His119 Zn ligand
  });

  test('mutation is H94A', () => {
    assert.strictEqual(preset.mutation.wt, 'H');
    assert.strictEqual(preset.mutation.mut, 'A');
    assert.strictEqual(preset.mutation.position, 94);
  });

  test('is marked as catalytic', () => {
    assert.strictEqual(preset.activeSiteContext.isCatalytic, true);
    assert.strictEqual(preset.activeSiteContext.isActiveSite, true);
  });

  test('mutant has higher Km and much lower Vmax', () => {
    assert.ok(preset.kinetics.mutant.Km >= preset.kinetics.wildType.Km * 2);
    assert.ok(preset.kinetics.mutant.Vmax < preset.kinetics.wildType.Vmax * 0.5);
  });

  test('reference cites Lindskog (1997) and Christianson & Fierke (1996)', () => {
    assert.ok(preset.reference.includes('Lindskog (1997)'));
    assert.ok(preset.reference.includes('Christianson & Fierke (1996)'));
  });

  test('learning points mention zinc triad', () => {
    const text = preset.learningPoints.join(' ').toLowerCase();
    assert.ok(text.includes('zn(ii)') || text.includes('zinc'));
  });
});

// ---- getPreset ----
describe('getPreset', () => {
  test('returns correct preset by id', () => {
    const preset = getPreset('sickleCell');
    assert.ok(preset);
    assert.strictEqual(preset.id, 'sickleCell');
  });

  test('returns undefined for unknown id', () => {
    assert.strictEqual(getPreset('nonexistent'), undefined);
  });

  test('returns all 4 presets by their ids', () => {
    for (const id of ['sickleCell', 'g6pd', 'lysozyme', 'carbonicAnhydrase']) {
      assert.ok(getPreset(id), `Failed for ${id}`);
    }
  });
});

// ---- getAllPresets ----
describe('getAllPresets', () => {
  test('returns array of 4 presets', () => {
    const all = getAllPresets();
    assert.strictEqual(all.length, 4);
    assert.ok(Array.isArray(all));
  });

  test('each item has id and name', () => {
    for (const preset of getAllPresets()) {
      assert.ok(preset.id);
      assert.ok(preset.name);
    }
  });
});

// ---- Guided Demo ----
describe('Guided Demo', () => {
  test('has exactly 6 steps', () => {
    assert.strictEqual(GUIDED_DEMO.length, 6);
  });

  test('steps are numbered 1 through 6', () => {
    for (let i = 0; i < GUIDED_DEMO.length; i++) {
      assert.strictEqual(GUIDED_DEMO[i].step, i + 1);
    }
  });

  test('each step has required fields', () => {
    for (const step of GUIDED_DEMO) {
      assert.ok(typeof step.step === 'number');
      assert.ok(step.title);
      assert.ok(step.description);
      assert.ok(step.demoAction, 'missing demoAction');
      assert.ok(step.demoAction.type, 'missing demoAction.type');
    }
  });

  test('step 1 is a welcome message', () => {
    assert.ok(GUIDED_DEMO[0].title.toLowerCase().includes('welcome'));
  });

  test('step 2 references preset loading', () => {
    assert.ok(GUIDED_DEMO[1].description.toLowerCase().includes('preset'));
  });

  test('step 3 references hydropathy', () => {
    assert.ok(GUIDED_DEMO[2].description.toLowerCase().includes('hydropathy'));
  });

  test('step 4 references mutation analysis', () => {
    const desc = GUIDED_DEMO[3].description.toLowerCase();
    assert.ok(desc.includes('mutation') || desc.includes('stability'));
  });

  test('step 5 loads a true enzyme preset (not hemoglobin) into kinetics', () => {
    assert.ok(GUIDED_DEMO[4].description.toLowerCase().includes('kinetics'));
    assert.strictEqual(GUIDED_DEMO[4].demoAction.type, 'preset');
    assert.strictEqual(GUIDED_DEMO[4].demoAction.loadInto, 'kinetics');
    const step5Preset = getPreset(GUIDED_DEMO[4].demoAction.presetId);
    assert.ok(step5Preset, 'Step 5 preset must exist');
    assert.strictEqual(step5Preset.kinetics.isEnzyme, true);
  });

  test('step 6 references export', () => {
    assert.ok(GUIDED_DEMO[5].description.toLowerCase().includes('export'));
  });

  test('getGuidedDemo returns the demo array', () => {
    const demo = getGuidedDemo();
    assert.strictEqual(demo.length, 6);
    assert.deepStrictEqual(demo, GUIDED_DEMO);
  });

  test('demoAction types are valid', () => {
    const validTypes = ['tab', 'preset'];
    for (const step of GUIDED_DEMO) {
      assert.ok(validTypes.includes(step.demoAction.type), `Invalid demoAction type: ${step.demoAction.type}`);
    }
  });

  test('tab actions reference valid tabs', () => {
    const validTabs = ['sequence', 'mutation', 'kinetics', 'presets', 'export'];
    for (const step of GUIDED_DEMO) {
      if (step.demoAction.type === 'tab') {
        assert.ok(validTabs.includes(step.demoAction.tab), `Invalid tab: ${step.demoAction.tab}`);
      }
    }
  });

  test('preset actions reference valid presets and load targets', () => {
    const validPresets = ['sickleCell', 'g6pd', 'lysozyme', 'carbonicAnhydrase'];
    const validLoadInto = ['sequence', 'mutation', 'kinetics'];
    for (const step of GUIDED_DEMO) {
      if (step.demoAction.type === 'preset') {
        assert.ok(validPresets.includes(step.demoAction.presetId), `Invalid presetId: ${step.demoAction.presetId}`);
        assert.ok(validLoadInto.includes(step.demoAction.loadInto), `Invalid loadInto: ${step.demoAction.loadInto}`);
      }
    }
  });

  test('highlight targets reference valid element IDs', () => {
    const validTargets = [
      null, 'seq-input', 'hydropathy-chart',
      'mutation-panel', 'tab-kinetics', 'export-panel',
    ];
    for (const step of GUIDED_DEMO) {
      if (step.highlight) {
        assert.ok(validTargets.includes(step.highlight), `Invalid highlight: ${step.highlight}`);
      }
    }
  });

  test('every demo step triggers a live action (tab switch or preset load)', () => {
    for (const step of GUIDED_DEMO) {
      assert.ok(step.demoAction, `Step ${step.step} missing demoAction`);
      assert.ok(
        step.demoAction.type === 'tab' || step.demoAction.type === 'preset',
        `Step ${step.step} has invalid demoAction type`
      );
    }
  });
});

// ---- Preset sequences are valid ----
describe('Presets - Sequence Validity', () => {
  const VALID_AA = new Set('ARNDCQEGHILKMFPSTWYV'.split(''));

  test('all preset sequences contain only valid amino acids', () => {
    for (const preset of Object.values(PRESETS)) {
      for (const seq of [preset.wildType.sequence, preset.mutant.sequence]) {
        const cleaned = seq.replace(/\s/g, '');
        for (const ch of cleaned) {
          assert.ok(VALID_AA.has(ch), `Invalid AA '${ch}' in ${preset.id}`);
        }
      }
    }
  });

  test('all preset sequences are non-empty', () => {
    for (const preset of Object.values(PRESETS)) {
      assert.ok(preset.wildType.sequence.length > 0);
      assert.ok(preset.mutant.sequence.length > 0);
    }
  });

  test('wild-type and mutant differ at the stated mutation position', () => {
    for (const preset of Object.values(PRESETS)) {
      const wt = preset.wildType.sequence.replace(/\s/g, '');
      const mut = preset.mutant.sequence.replace(/\s/g, '');
      const pos = preset.mutation.position - 1; // Convert to 0-indexed
      if (pos < wt.length) {
        assert.strictEqual(wt[pos], preset.mutation.wt, `${preset.id} WT mismatch at ${pos}`);
        assert.strictEqual(mut[pos], preset.mutation.mut, `${preset.id} MUT mismatch at ${pos}`);
      }
    }
  });
});

// ---- Kinetics params are valid ----
describe('Presets - Kinetics Validity', () => {
  test('all Vmax values are positive', () => {
    for (const preset of Object.values(PRESETS)) {
      assert.ok(preset.kinetics.wildType.Vmax > 0);
      assert.ok(preset.kinetics.mutant.Vmax > 0);
    }
  });

  test('all enzyme Km and kcat values are positive and match Vmax = kcat * [E]', () => {
    for (const preset of Object.values(PRESETS)) {
      if (preset.kinetics.isEnzyme === false) continue;
      const wt = preset.kinetics.wildType;
      const mut = preset.kinetics.mutant;
      assert.ok(wt.Km > 0, `${preset.id} WT Km must be positive`);
      assert.ok(mut.Km > 0, `${preset.id} MUT Km must be positive`);
      assert.ok(wt.kcat > 0, `${preset.id} WT kcat must be positive`);
      assert.ok(mut.kcat > 0, `${preset.id} MUT kcat must be positive`);
      assert.ok(Math.abs(wt.Vmax - wt.kcat * wt.enzymeConc) < 0.01, `${preset.id} WT Vmax mismatch`);
      assert.ok(Math.abs(mut.Vmax - mut.kcat * mut.enzymeConc) < 0.01, `${preset.id} MUT Vmax mismatch`);
    }
  });

  test('all cooperative binding presets have valid K05, nH, and null kcat', () => {
    for (const preset of Object.values(PRESETS)) {
      if (preset.kinetics.isEnzyme !== false) continue;
      assert.strictEqual(preset.kinetics.mode, 'hill');
      assert.ok(preset.kinetics.wildType.K05 > 0);
      assert.ok(preset.kinetics.wildType.nH > 0);
      assert.strictEqual(preset.kinetics.wildType.kcat, null);
      assert.ok(preset.kinetics.mutant.K05 > 0);
      assert.ok(preset.kinetics.mutant.nH > 0);
      assert.strictEqual(preset.kinetics.mutant.kcat, null);
    }
  });
});
