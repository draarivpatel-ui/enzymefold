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
    assert.ok(ids.includes('lactase'));
  });

  test('each preset has required fields', () => {
    for (const preset of Object.values(PRESETS)) {
      assert.ok(preset.id, 'missing id');
      assert.ok(preset.name, 'missing name');
      assert.ok(preset.description, 'missing description');
      assert.ok(preset.category, 'missing category');
      assert.ok(preset.reference, 'missing reference');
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

  test('each preset has kinetics with wildType and mutant params', () => {
    for (const preset of Object.values(PRESETS)) {
      assert.ok(preset.kinetics.wildType);
      assert.ok(preset.kinetics.mutant);
      assert.ok(typeof preset.kinetics.wildType.Vmax === 'number');
      assert.ok(typeof preset.kinetics.wildType.Km === 'number');
      assert.ok(typeof preset.kinetics.mutant.Vmax === 'number');
      assert.ok(typeof preset.kinetics.mutant.Km === 'number');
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

  test('hemoglobin beta sequence is 146 amino acids', () => {
    assert.strictEqual(preset.wildType.sequence.length, 146);
  });

  test('mutant has lower Vmax than wild-type', () => {
    assert.ok(preset.kinetics.mutant.Vmax < preset.kinetics.wildType.Vmax);
  });

  test('mutant has higher Km than wild-type', () => {
    assert.ok(preset.kinetics.mutant.Km > preset.kinetics.wildType.Km);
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
    assert.ok(ratio < 0.5); // At least 50% reduction
  });

  test('active site context is set', () => {
    assert.strictEqual(preset.activeSiteContext.isActiveSite, true);
  });

  test('learning points mention NADPH or oxidative', () => {
    const text = preset.learningPoints.join(' ').toLowerCase();
    assert.ok(text.includes('nadph') || text.includes('oxidative'));
  });
});

// ---- Lysozyme preset ----
describe('Presets - Lysozyme', () => {
  const preset = PRESETS.lysozyme;

  test('name mentions Lysozyme', () => {
    assert.ok(preset.name.includes('Lysozyme'));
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

  test('learning points mention catalytic residues', () => {
    const text = preset.learningPoints.join(' ').toLowerCase();
    assert.ok(text.includes('catalytic') || text.includes('asp') || text.includes('glu'));
  });
});

// ---- Lactase preset ----
describe('Presets - Lactase', () => {
  const preset = PRESETS.lactase;

  test('name mentions Lactase', () => {
    assert.ok(preset.name.includes('Lactase'));
  });

  test('mutation is E92A (fragment numbering)', () => {
    assert.strictEqual(preset.mutation.wt, 'E');
    assert.strictEqual(preset.mutation.mut, 'A');
    assert.strictEqual(preset.mutation.position, 92);
  });

  test('is marked as catalytic', () => {
    assert.strictEqual(preset.activeSiteContext.isCatalytic, true);
  });

  test('mutant has much higher Km (reduced affinity)', () => {
    assert.ok(preset.kinetics.mutant.Km > preset.kinetics.wildType.Km * 2);
  });

  test('mutant has much lower Vmax', () => {
    assert.ok(preset.kinetics.mutant.Vmax < preset.kinetics.wildType.Vmax * 0.5);
  });

  test('learning points mention lactose', () => {
    const text = preset.learningPoints.join(' ').toLowerCase();
    assert.ok(text.includes('lactose'));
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
    for (const id of ['sickleCell', 'g6pd', 'lysozyme', 'lactase']) {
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

  test('step 5 references kinetics', () => {
    assert.ok(GUIDED_DEMO[4].description.toLowerCase().includes('kinetics'));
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
    const validPresets = ['sickleCell', 'g6pd', 'lysozyme', 'lactase'];
    const validLoadInto = ['sequence', 'mutation', 'kinetics'];
    for (const step of GUIDED_DEMO) {
      if (step.demoAction.type === 'preset') {
        assert.ok(validPresets.includes(step.demoAction.presetId), `Invalid presetId: ${step.demoAction.presetId}`);
        assert.ok(validLoadInto.includes(step.demoAction.loadInto), `Invalid loadInto: ${step.demoAction.loadInto}`);
      }
    }
  });

  test('highlight targets reference valid element IDs', () => {
    // These are the IDs used in index.html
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
    // Regression test: each step must have a demoAction that causes
    // visible computation or tab switching, not just a scroll.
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

  test('all Km values are positive', () => {
    for (const preset of Object.values(PRESETS)) {
      assert.ok(preset.kinetics.wildType.Km > 0);
      assert.ok(preset.kinetics.mutant.Km > 0);
    }
  });

  test('all kcat values are positive', () => {
    for (const preset of Object.values(PRESETS)) {
      assert.ok(preset.kinetics.wildType.kcat > 0);
      assert.ok(preset.kinetics.mutant.kcat > 0);
    }
  });

  test('Vmax equals kcat * enzymeConc for each preset', () => {
    for (const preset of Object.values(PRESETS)) {
      const wt = preset.kinetics.wildType;
      const expected = wt.kcat * wt.enzymeConc;
      assert.ok(Math.abs(wt.Vmax - expected) < 0.01, `${preset.id} WT Vmax mismatch`);
      const mut = preset.kinetics.mutant;
      const expectedMut = mut.kcat * mut.enzymeConc;
      assert.ok(Math.abs(mut.Vmax - expectedMut) < 0.01, `${preset.id} MUT Vmax mismatch`);
    }
  });
});
