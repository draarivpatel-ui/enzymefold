'use strict';

const { test, describe } = require('node:test');
const assert = require('node:assert');
const {
  csvEscape,
  toCSV,
  hydropathyToCSV,
  mutationsToCSV,
  kineticsCurveToCSV,
  lineweaverBurkToCSV,
  compositionToCSV,
  toJSON,
  createDownload,
} = require('../src/export.js');

// ---- csvEscape ----
describe('csvEscape', () => {
  test('returns empty string for null', () => {
    assert.strictEqual(csvEscape(null), '');
  });

  test('returns empty string for undefined', () => {
    assert.strictEqual(csvEscape(undefined), '');
  });

  test('passes through simple strings', () => {
    assert.strictEqual(csvEscape('hello'), 'hello');
    assert.strictEqual(csvEscape('ABC'), 'ABC');
  });

  test('passes through numbers', () => {
    assert.strictEqual(csvEscape(42), '42');
    assert.strictEqual(csvEscape(3.14), '3.14');
    assert.strictEqual(csvEscape(0), '0');
  });

  test('quotes fields containing commas', () => {
    assert.strictEqual(csvEscape('a,b'), '"a,b"');
  });

  test('quotes fields containing double quotes and escapes them', () => {
    assert.strictEqual(csvEscape('a"b'), '"a""b"');
  });

  test('quotes fields containing newlines', () => {
    assert.strictEqual(csvEscape('a\nb'), '"a\nb"');
  });

  test('quotes fields containing carriage returns', () => {
    assert.strictEqual(csvEscape('a\rb'), '"a\rb"');
  });

  test('handles combined special characters', () => {
    assert.strictEqual(csvEscape('a,"b"\n'), '"a,""b""\n"');
  });
});

// ---- toCSV ----
describe('toCSV', () => {
  test('converts array of objects to CSV', () => {
    const rows = [
      { a: 1, b: 2 },
      { a: 3, b: 4 },
    ];
    const csv = toCSV(rows);
    assert.strictEqual(csv, 'a,b\n1,2\n3,4');
  });

  test('uses specified columns', () => {
    const rows = [{ a: 1, b: 2, c: 3 }];
    const csv = toCSV(rows, ['c', 'a']);
    assert.strictEqual(csv, 'c,a\n3,1');
  });

  test('returns empty string for empty array', () => {
    assert.strictEqual(toCSV([]), '');
  });

  test('returns empty string for non-array', () => {
    assert.strictEqual(toCSV(null), '');
    assert.strictEqual(toCSV('string'), '');
  });

  test('handles missing keys gracefully', () => {
    const rows = [{ a: 1, b: 2 }, { a: 3 }];
    const csv = toCSV(rows);
    assert.strictEqual(csv, 'a,b\n1,2\n3,');
  });

  test('escapes special characters in data', () => {
    const rows = [{ name: 'Smith, John', value: 42 }];
    const csv = toCSV(rows);
    assert.strictEqual(csv, 'name,value\n"Smith, John",42');
  });
});

// ---- hydropathyToCSV ----
describe('hydropathyToCSV', () => {
  test('produces correct header', () => {
    const hydro = { positions: [0, 1], scores: [1.5, -2.0], window: 9 };
    const csv = hydropathyToCSV(hydro);
    const lines = csv.split('\n');
    assert.strictEqual(lines[0], 'position,hydropathy');
  });

  test('positions are 1-indexed', () => {
    const hydro = { positions: [0, 1, 2], scores: [1, 2, 3], window: 9 };
    const csv = hydropathyToCSV(hydro);
    const lines = csv.split('\n');
    assert.strictEqual(lines[1], '1,1');
    assert.strictEqual(lines[2], '2,2');
    assert.strictEqual(lines[3], '3,3');
  });

  test('row count matches data length plus header', () => {
    const hydro = { positions: [0, 1, 2, 3, 4], scores: [1, 2, 3, 4, 5], window: 9 };
    const csv = hydropathyToCSV(hydro);
    assert.strictEqual(csv.split('\n').length, 6);
  });
});

// ---- mutationsToCSV ----
describe('mutationsToCSV', () => {
  const sampleMutations = [
    {
      position: 6,
      wt: 'E',
      mut: 'V',
      ddG: 2.5,
      interpretation: 'destabilizing',
      components: {
        hydropathy: 3.85,
        volume: 0.5,
        charge: 1.0,
        secondaryStructure: -0.2,
        special: 0,
      },
      disruption: { score: 5.5, severity: 'high' },
    },
  ];

  test('produces Heuristic Stability Index CSV header (no ddG columns)', () => {
    const csv = mutationsToCSV(sampleMutations);
    const header = csv.split('\n')[0];
    assert.ok(header.includes('position'));
    assert.ok(header.includes('wild_type'));
    assert.ok(header.includes('mutant'));
    assert.ok(header.includes('heuristic_stability_index'));
    assert.ok(header.includes('hsi_hydropathy'));
    assert.ok(header.includes('hsi_volume'));
    assert.ok(header.includes('hsi_charge'));
    assert.ok(header.includes('hsi_secondary'));
    assert.ok(header.includes('hsi_special'));
    assert.ok(header.includes('interpretation'));
    assert.ok(!header.includes('ddG'), 'CSV header should not label heuristic score as experimental ddG');
  });

  test('contains mutation data', () => {
    const csv = mutationsToCSV(sampleMutations);
    assert.ok(csv.includes('6'));
    assert.ok(csv.includes('E'));
    assert.ok(csv.includes('V'));
    assert.ok(csv.includes('2.5'));
    assert.ok(csv.includes('destabilizing'));
  });

  test('handles empty mutations array', () => {
    assert.strictEqual(mutationsToCSV([]), '');
  });

  test('includes disruption data', () => {
    const csv = mutationsToCSV(sampleMutations);
    assert.ok(csv.includes('5.5'));
    assert.ok(csv.includes('high'));
  });

  test('handles missing components gracefully', () => {
    const muts = [{ position: 1, wt: 'A', mut: 'G', ddG: 0.5, interpretation: 'neutral' }];
    const csv = mutationsToCSV(muts);
    assert.ok(csv.includes('A'));
    assert.ok(csv.includes('G'));
  });
});

// ---- kineticsCurveToCSV ----
describe('kineticsCurveToCSV', () => {
  test('produces correct header', () => {
    const curve = { substrate: [0, 1, 2], velocity: [0, 10, 20] };
    const csv = kineticsCurveToCSV(curve);
    assert.strictEqual(csv.split('\n')[0], 'substrate,velocity');
  });

  test('row count matches data', () => {
    const curve = { substrate: [0, 1, 2, 3], velocity: [0, 10, 20, 30] };
    const csv = kineticsCurveToCSV(curve);
    assert.strictEqual(csv.split('\n').length, 5);
  });

  test('data values are correct', () => {
    const curve = { substrate: [1.5, 2.5], velocity: [15.5, 25.5] };
    const csv = kineticsCurveToCSV(curve);
    const lines = csv.split('\n');
    assert.strictEqual(lines[1], '1.5,15.5');
    assert.strictEqual(lines[2], '2.5,25.5');
  });
});

// ---- lineweaverBurkToCSV ----
describe('lineweaverBurkToCSV', () => {
  test('produces correct header', () => {
    const lb = { points: [{ x: 0.2, y: 0.02, S: 5, v: 50 }] };
    const csv = lineweaverBurkToCSV(lb);
    const header = csv.split('\n')[0];
    assert.ok(header.includes('reciprocal_substrate'));
    assert.ok(header.includes('reciprocal_velocity'));
    assert.ok(header.includes('substrate'));
    assert.ok(header.includes('velocity'));
  });

  test('contains point data', () => {
    const lb = { points: [{ x: 0.2, y: 0.02, S: 5, v: 50 }] };
    const csv = lineweaverBurkToCSV(lb);
    assert.ok(csv.includes('0.2'));
    assert.ok(csv.includes('0.02'));
  });

  test('handles multiple points', () => {
    const lb = {
      points: [
        { x: 1, y: 0.1, S: 1, v: 10 },
        { x: 0.5, y: 0.05, S: 2, v: 20 },
      ],
    };
    const csv = lineweaverBurkToCSV(lb);
    assert.strictEqual(csv.split('\n').length, 3);
  });
});

// ---- compositionToCSV ----
describe('compositionToCSV', () => {
  test('produces correct header', () => {
    const csv = compositionToCSV({ A: 5, G: 3 }, 10);
    assert.strictEqual(csv.split('\n')[0], 'amino_acid,count,frequency');
  });

  test('calculates frequency correctly', () => {
    const csv = compositionToCSV({ A: 5, G: 5 }, 10);
    assert.ok(csv.includes('0.5000'));
  });

  test('sorts alphabetically by amino acid', () => {
    const csv = compositionToCSV({ V: 1, A: 2, G: 3 }, 6);
    const lines = csv.split('\n');
    assert.ok(lines[1].startsWith('A,'));
    assert.ok(lines[2].startsWith('G,'));
    assert.ok(lines[3].startsWith('V,'));
  });

  test('handles zero length sequence', () => {
    const csv = compositionToCSV({ A: 0 }, 0);
    assert.ok(csv.includes('0.0000'));
  });

  test('row count matches unique amino acids plus header', () => {
    const csv = compositionToCSV({ A: 1, C: 2, D: 3 }, 6);
    assert.strictEqual(csv.split('\n').length, 4);
  });
});

// ---- toJSON ----
describe('toJSON', () => {
  test('produces valid JSON', () => {
    const obj = { a: 1, b: 'hello', c: [1, 2, 3] };
    const json = toJSON(obj);
    const parsed = JSON.parse(json);
    assert.deepStrictEqual(parsed, obj);
  });

  test('is pretty-printed with 2-space indent', () => {
    const json = toJSON({ a: 1 });
    assert.ok(json.includes('\n'));
    assert.ok(json.includes('  '));
  });

  test('handles nested objects', () => {
    const obj = { a: { b: { c: 42 } } };
    const parsed = JSON.parse(toJSON(obj));
    assert.strictEqual(parsed.a.b.c, 42);
  });

  test('handles arrays', () => {
    const obj = { items: [1, 2, 3] };
    const parsed = JSON.parse(toJSON(obj));
    assert.deepStrictEqual(parsed.items, [1, 2, 3]);
  });

  test('handles null values', () => {
    const obj = { a: null };
    const parsed = JSON.parse(toJSON(obj));
    assert.strictEqual(parsed.a, null);
  });
});

// ---- createDownload ----
describe('createDownload', () => {
  test('returns content, mimeType, and filename', () => {
    const result = createDownload('hello', 'text/plain', 'test.txt');
    assert.strictEqual(result.content, 'hello');
    assert.strictEqual(result.mimeType, 'text/plain');
    assert.strictEqual(result.filename, 'test.txt');
  });

  test('works with CSV content', () => {
    const result = createDownload('a,b\n1,2', 'text/csv', 'data.csv');
    assert.strictEqual(result.mimeType, 'text/csv');
    assert.ok(result.content.includes('a,b'));
  });

  test('works with JSON content', () => {
    const result = createDownload('{"a":1}', 'application/json', 'data.json');
    assert.strictEqual(result.mimeType, 'application/json');
  });
});
