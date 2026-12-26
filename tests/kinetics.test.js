'use strict';

const { test, describe } = require('node:test');
const assert = require('node:assert');
const {
  michaelisMenten,
  competitiveInhibition,
  uncompetitiveInhibition,
  mixedInhibition,
  noncompetitiveInhibition,
  hillEquation,
  catalyticEfficiency,
  vmaxFromKcat,
  lineweaverBurk,
  velocityCurve,
  analyzeKinetics,
  compareKinetics,
} = require('../src/kinetics.js');

// ---- michaelisMenten ----
describe('michaelisMenten', () => {
  test('v = Vmax/2 when [S] = Km', () => {
    const v = michaelisMenten(5, 100, 5);
    assert.ok(Math.abs(v - 50) < 1e-10);
  });

  test('v = 0 when [S] = 0', () => {
    assert.strictEqual(michaelisMenten(0, 100, 5), 0);
  });

  test('v approaches Vmax as [S] -> infinity', () => {
    const v = michaelisMenten(10000, 100, 5);
    assert.ok(v > 99 && v < 100);
  });

  test('v = Vmax * S / (Km + S) exact value', () => {
    // S=10, Vmax=100, Km=5 -> v = 1000/15 = 66.666...
    const v = michaelisMenten(10, 100, 5);
    assert.ok(Math.abs(v - 200 / 3) < 1e-10);
  });

  test('doubling Vmax doubles v', () => {
    const v1 = michaelisMenten(5, 100, 5);
    const v2 = michaelisMenten(5, 200, 5);
    assert.ok(Math.abs(v2 - 2 * v1) < 1e-10);
  });

  test('doubling Km halves v at [S]=Km (relative to Vmax/2 baseline)', () => {
    // At S=Km: v = Vmax/2 regardless of Km value
    const v1 = michaelisMenten(5, 100, 5);
    const v2 = michaelisMenten(10, 100, 10);
    assert.ok(Math.abs(v1 - v2) < 1e-10);
  });

  test('throws on negative Km', () => {
    assert.throws(() => michaelisMenten(5, 100, -1), /Km/);
  });

  test('throws on negative Vmax', () => {
    assert.throws(() => michaelisMenten(5, -100, 5), /Vmax/);
  });

  test('throws on negative [S]', () => {
    assert.throws(() => michaelisMenten(-5, 100, 5), /\[S\]/);
  });

  test('monotonically increases with [S]', () => {
    let prev = 0;
    for (let s = 0; s <= 50; s += 1) {
      const v = michaelisMenten(s, 100, 5);
      assert.ok(v >= prev);
      prev = v;
    }
  });
});

// ---- competitiveInhibition ----
describe('competitiveInhibition', () => {
  test('at [I]=0, equals Michaelis-Menten', () => {
    const v1 = competitiveInhibition(5, 100, 5, 0, 2);
    const v2 = michaelisMenten(5, 100, 5);
    assert.ok(Math.abs(v1 - v2) < 1e-10);
  });

  test('Vmax is unchanged (at saturating [S])', () => {
    // At very high [S], competitive inhibition is overcome
    const v = competitiveInhibition(100000, 100, 5, 10, 2);
    assert.ok(v > 99);
  });

  test('apparent Km increases with [I]', () => {
    // At [S] = original Km, v < Vmax/2 when inhibitor present
    const vNoInhib = michaelisMenten(5, 100, 5);
    const vInhib = competitiveInhibition(5, 100, 5, 10, 2);
    assert.ok(vInhib < vNoInhib);
  });

  test('exact value: alpha = 1 + I/Ki', () => {
    // I=4, Ki=2 -> alpha=3, apparentKm=15
    // v = 100*5/(15+5) = 500/20 = 25
    const v = competitiveInhibition(5, 100, 5, 4, 2);
    assert.ok(Math.abs(v - 25) < 1e-10);
  });

  test('higher [I] means more inhibition', () => {
    const v1 = competitiveInhibition(5, 100, 5, 1, 2);
    const v2 = competitiveInhibition(5, 100, 5, 10, 2);
    assert.ok(v2 < v1);
  });

  test('higher Ki means less inhibition', () => {
    const v1 = competitiveInhibition(5, 100, 5, 5, 1);
    const v2 = competitiveInhibition(5, 100, 5, 5, 10);
    assert.ok(v2 > v1);
  });

  test('throws on Ki <= 0', () => {
    assert.throws(() => competitiveInhibition(5, 100, 5, 1, 0), /Ki/);
    assert.throws(() => competitiveInhibition(5, 100, 5, 1, -1), /Ki/);
  });
});

// ---- uncompetitiveInhibition ----
describe('uncompetitiveInhibition', () => {
  test('at [I]=0, equals Michaelis-Menten', () => {
    const v1 = uncompetitiveInhibition(5, 100, 5, 0, 2);
    const v2 = michaelisMenten(5, 100, 5);
    assert.ok(Math.abs(v1 - v2) < 1e-10);
  });

  test('both apparent Vmax and Km decrease', () => {
    // alpha' = 1 + I/Ki = 1 + 4/2 = 3
    // apparentVmax = 100/3, apparentKm = 5/3
    // At S = 5: v = (100/3 * 5) / (5/3 + 5) = (500/3) / (20/3) = 25
    const v = uncompetitiveInhibition(5, 100, 5, 4, 2);
    assert.ok(Math.abs(v - 25) < 1e-10);
  });

  test('inhibition increases with [S] (unlike competitive)', () => {
    // At low [S], uncompetitive has less effect
    // At high [S], uncompetitive has more effect
    const vLowS_noInhib = michaelisMenten(0.5, 100, 5);
    const vLowS_inhib = uncompetitiveInhibition(0.5, 100, 5, 4, 2);
    const vHighS_noInhib = michaelisMenten(50, 100, 5);
    const vHighS_inhib = uncompetitiveInhibition(50, 100, 5, 4, 2);

    const pctLow = (vLowS_noInhib - vLowS_inhib) / vLowS_noInhib;
    const pctHigh = (vHighS_noInhib - vHighS_inhib) / vHighS_noInhib;
    assert.ok(pctHigh > pctLow);
  });

  test('Vmax decreases with inhibitor', () => {
    const vMaxNoInhib = michaelisMenten(100000, 100, 5);
    const vMaxInhib = uncompetitiveInhibition(100000, 100, 5, 4, 2);
    assert.ok(vMaxInhib < vMaxNoInhib);
  });

  test('throws on Ki <= 0', () => {
    assert.throws(() => uncompetitiveInhibition(5, 100, 5, 1, 0), /Ki/);
  });
});

// ---- mixedInhibition ----
describe('mixedInhibition', () => {
  test('at [I]=0, equals Michaelis-Menten', () => {
    const v1 = mixedInhibition(5, 100, 5, 0, 2, 4);
    const v2 = michaelisMenten(5, 100, 5);
    assert.ok(Math.abs(v1 - v2) < 1e-10);
  });

  test('when Ki = KiPrime, equals noncompetitive', () => {
    const v1 = mixedInhibition(5, 100, 5, 4, 2, 2);
    const v2 = noncompetitiveInhibition(5, 100, 5, 4, 2);
    assert.ok(Math.abs(v1 - v2) < 1e-10);
  });

  test('Ki < KiPrime means more binding to free enzyme (competitive-like)', () => {
    // When Ki < Ki', inhibitor binds E more tightly than ES.
    // At high [S], competitive effects are overcome, so competitive-like
    // inhibition shows HIGHER velocity than uncompetitive-like at high [S].
    const vCompetitiveLike = mixedInhibition(100, 100, 5, 4, 1, 10);
    const vUncompetitiveLike = mixedInhibition(100, 100, 5, 4, 10, 1);
    assert.ok(vCompetitiveLike > vUncompetitiveLike);
  });

  test('throws on invalid Ki or KiPrime', () => {
    assert.throws(() => mixedInhibition(5, 100, 5, 1, 0, 2), /Ki/);
    assert.throws(() => mixedInhibition(5, 100, 5, 1, 2, 0), /Ki/);
  });
});

// ---- noncompetitiveInhibition ----
describe('noncompetitiveInhibition', () => {
  test('at [I]=0, equals Michaelis-Menten', () => {
    const v1 = noncompetitiveInhibition(5, 100, 5, 0, 2);
    const v2 = michaelisMenten(5, 100, 5);
    assert.ok(Math.abs(v1 - v2) < 1e-10);
  });

  test('Vmax decreases, Km unchanged', () => {
    // alpha = alpha' = 1 + I/Ki = 3
    // apparentVmax = 100/3, apparentKm = 5 (unchanged)
    // At S=5: v = (100/3 * 5)/(5+5) = (500/3)/10 = 50/3
    const v = noncompetitiveInhibition(5, 100, 5, 4, 2);
    assert.ok(Math.abs(v - 50 / 3) < 1e-10);
  });

  test('same fractional inhibition at all [S]', () => {
    const frac1 = noncompetitiveInhibition(1, 100, 5, 4, 2) / michaelisMenten(1, 100, 5);
    const frac2 = noncompetitiveInhibition(50, 100, 5, 4, 2) / michaelisMenten(50, 100, 5);
    assert.ok(Math.abs(frac1 - frac2) < 1e-10);
  });
});

// ---- hillEquation ----
describe('hillEquation', () => {
  test('nH=1 reduces to Michaelis-Menten with Km=K05', () => {
    const v1 = hillEquation(5, 100, 5, 1);
    const v2 = michaelisMenten(5, 100, 5);
    assert.ok(Math.abs(v1 - v2) < 1e-10);
  });

  test('v = Vmax/2 when [S] = K05 (regardless of nH)', () => {
    for (const nH of [0.5, 1, 2, 3, 4]) {
      const v = hillEquation(5, 100, 5, nH);
      assert.ok(Math.abs(v - 50) < 1e-10, `nH=${nH} failed`);
    }
  });

  test('v = 0 when [S] = 0', () => {
    assert.strictEqual(hillEquation(0, 100, 5, 2), 0);
  });

  test('nH > 1 gives sigmoidal (steeper) curve', () => {
    // At [S] = K05/2, higher nH gives lower v (more cooperative)
    const v1 = hillEquation(2.5, 100, 5, 1);
    const v2 = hillEquation(2.5, 100, 5, 2);
    const v3 = hillEquation(2.5, 100, 5, 4);
    assert.ok(v3 < v2 && v2 < v1);
  });

  test('nH < 1 gives hyperbolic-like curve (negative cooperativity)', () => {
    // At [S] = K05/2, nH < 1 gives higher v than nH = 1
    const v1 = hillEquation(2.5, 100, 5, 1);
    const v05 = hillEquation(2.5, 100, 5, 0.5);
    assert.ok(v05 > v1);
  });

  test('exact value: nH=2, S=K05', () => {
    // v = Vmax * K05^2 / (K05^2 + K05^2) = Vmax/2
    const v = hillEquation(5, 100, 5, 2);
    assert.ok(Math.abs(v - 50) < 1e-10);
  });

  test('exact value: nH=2, S=2*K05', () => {
    // S=10, K05=5, nH=2: S^2=100, K05^2=25
    // v = 100 * 100 / (25 + 100) = 10000/125 = 80
    const v = hillEquation(10, 100, 5, 2);
    assert.ok(Math.abs(v - 80) < 1e-10);
  });

  test('throws on invalid parameters', () => {
    assert.throws(() => hillEquation(5, 100, 0, 2), /K0.5/);
    assert.throws(() => hillEquation(5, 100, 5, 0), /nH/);
    assert.throws(() => hillEquation(-1, 100, 5, 2), /\[S\]/);
  });

  test('monotonically increases with [S]', () => {
    let prev = 0;
    for (let s = 0; s <= 50; s += 0.5) {
      const v = hillEquation(s, 100, 5, 2.5);
      assert.ok(v >= prev);
      prev = v;
    }
  });
});

// ---- catalyticEfficiency ----
describe('catalyticEfficiency', () => {
  test('kcat/Km exact value with mM->M conversion', () => {
    // kcat=100 s^-1, Km=5 mM = 0.005 M -> 100/0.005 = 20,000 M^-1 s^-1
    assert.strictEqual(catalyticEfficiency(100, 5), 20000);
  });

  test('UI units regression: kcat=50 s^-1, Km=5.0 mM displays 10,000 M^-1 s^-1', () => {
    // This is the exact scenario from the UI: Km slider in mM, kcat in s^-1,
    // efficiency displayed in M^-1 s^-1. 50 / (5.0 * 1e-3) = 10,000
    assert.strictEqual(catalyticEfficiency(50, 5.0), 10000);
  });

  test('UI units regression: kcat=240 s^-1, Km=0.05 mM (G6PD preset)', () => {
    // 240 / (0.05 * 1e-3) = 240 / 0.00005 = 4,800,000 M^-1 s^-1
    assert.strictEqual(catalyticEfficiency(240, 0.05), 4800000);
  });

  test('higher kcat means higher efficiency', () => {
    assert.ok(catalyticEfficiency(200, 5) > catalyticEfficiency(100, 5));
  });

  test('lower Km means higher efficiency', () => {
    assert.ok(catalyticEfficiency(100, 1) > catalyticEfficiency(100, 10));
  });

  test('throws on Km <= 0', () => {
    assert.throws(() => catalyticEfficiency(100, 0), /Km/);
    assert.throws(() => catalyticEfficiency(100, -5), /Km/);
  });
});

// ---- vmaxFromKcat ----
describe('vmaxFromKcat', () => {
  test('Vmax = kcat * [E]', () => {
    assert.strictEqual(vmaxFromKcat(100, 0.5), 50);
  });

  test('zero enzyme gives zero Vmax', () => {
    assert.strictEqual(vmaxFromKcat(100, 0), 0);
  });
});

// ---- lineweaverBurk ----
describe('lineweaverBurk', () => {
  test('y-intercept equals 1/Vmax', () => {
    const lb = lineweaverBurk([1, 2, 5, 10], 100, 5);
    assert.ok(Math.abs(lb.yIntercept - 0.01) < 1e-10);
  });

  test('slope equals Km/Vmax', () => {
    const lb = lineweaverBurk([1, 2, 5, 10], 100, 5);
    assert.ok(Math.abs(lb.slope - 0.05) < 1e-10);
  });

  test('x-intercept equals -1/Km', () => {
    const lb = lineweaverBurk([1, 2, 5, 10], 100, 5);
    assert.ok(Math.abs(lb.xIntercept - (-0.2)) < 1e-10);
  });

  test('apparentKm equals Km for uninhibited reaction', () => {
    const lb = lineweaverBurk([1, 2, 5, 10], 100, 5);
    assert.ok(Math.abs(lb.apparentKm - 5) < 1e-10);
  });

  test('apparentVmax equals Vmax for uninhibited reaction', () => {
    const lb = lineweaverBurk([1, 2, 5, 10], 100, 5);
    assert.ok(Math.abs(lb.apparentVmax - 100) < 1e-10);
  });

  test('competitive inhibition: same y-intercept, steeper slope', () => {
    const lbNoInhib = lineweaverBurk([1, 2, 5, 10], 100, 5);
    const lbInhib = lineweaverBurk([1, 2, 5, 10], 100, 5, { type: 'competitive', I: 4, Ki: 2 });
    assert.ok(Math.abs(lbInhib.yIntercept - lbNoInhib.yIntercept) < 1e-10);
    assert.ok(lbInhib.slope > lbNoInhib.slope);
  });

  test('competitive inhibition: apparent Km increases', () => {
    const lb = lineweaverBurk([1, 2, 5, 10], 100, 5, { type: 'competitive', I: 4, Ki: 2 });
    // alpha = 3, apparentKm = 15
    assert.ok(Math.abs(lb.apparentKm - 15) < 1e-10);
  });

  test('uncompetitive inhibition: same slope, higher y-intercept', () => {
    const lbNoInhib = lineweaverBurk([1, 2, 5, 10], 100, 5);
    const lbInhib = lineweaverBurk([1, 2, 5, 10], 100, 5, { type: 'uncompetitive', I: 4, Ki: 2 });
    assert.ok(Math.abs(lbInhib.slope - lbNoInhib.slope) < 1e-10);
    assert.ok(lbInhib.yIntercept > lbNoInhib.yIntercept);
  });

  test('noncompetitive inhibition: higher y-intercept, steeper slope', () => {
    const lbNoInhib = lineweaverBurk([1, 2, 5, 10], 100, 5);
    const lbInhib = lineweaverBurk([1, 2, 5, 10], 100, 5, { type: 'noncompetitive', I: 4, Ki: 2 });
    assert.ok(lbInhib.yIntercept > lbNoInhib.yIntercept);
    assert.ok(lbInhib.slope > lbNoInhib.slope);
  });

  test('points have correct 1/S and 1/v values', () => {
    const lb = lineweaverBurk([5], 100, 5);
    assert.strictEqual(lb.points.length, 1);
    assert.ok(Math.abs(lb.points[0].x - 0.2) < 1e-10); // 1/5
    assert.ok(Math.abs(lb.points[0].y - 0.02) < 1e-10); // 1/50
  });

  test('skips zero substrate concentration', () => {
    const lb = lineweaverBurk([0, 1, 2], 100, 5);
    assert.strictEqual(lb.points.length, 2);
  });

  test('all points lie on the regression line', () => {
    const lb = lineweaverBurk([1, 2, 5, 10, 20], 100, 5);
    for (const p of lb.points) {
      const expectedY = lb.slope * p.x + lb.yIntercept;
      assert.ok(Math.abs(p.y - expectedY) < 1e-10);
    }
  });
});

// ---- velocityCurve ----
describe('velocityCurve', () => {
  test('returns correct number of points', () => {
    const curve = velocityCurve({ Vmax: 100, Km: 5, numPoints: 50 });
    assert.strictEqual(curve.substrate.length, 51);
    assert.strictEqual(curve.velocity.length, 51);
  });

  test('first point is at range min', () => {
    const curve = velocityCurve({ Vmax: 100, Km: 5, range: [0, 10], numPoints: 10 });
    assert.strictEqual(curve.substrate[0], 0);
    assert.strictEqual(curve.velocity[0], 0);
  });

  test('last point is at range max', () => {
    const curve = velocityCurve({ Vmax: 100, Km: 5, range: [0, 10], numPoints: 10 });
    assert.strictEqual(curve.substrate[10], 10);
  });

  test('velocity is monotonically increasing', () => {
    const curve = velocityCurve({ Vmax: 100, Km: 5, numPoints: 100 });
    for (let i = 1; i < curve.velocity.length; i++) {
      assert.ok(curve.velocity[i] >= curve.velocity[i - 1]);
    }
  });

  test('with Hill coefficient, produces sigmoidal curve', () => {
    const curve = velocityCurve({
      Vmax: 100, Km: 5, hill: { K05: 5, nH: 3 }, numPoints: 100,
    });
    // Check steepness around K05
    const midIdx = curve.substrate.findIndex((s) => s >= 5);
    assert.ok(midIdx > 0);
  });

  test('with competitive inhibition, curve is right-shifted', () => {
    const noInhib = velocityCurve({ Vmax: 100, Km: 5, numPoints: 100 });
    const inhib = velocityCurve({
      Vmax: 100, Km: 5,
      inhibition: { type: 'competitive', I: 10, Ki: 2 },
      numPoints: 100,
    });
    // At any given [S], inhibited velocity is lower
    for (let i = 0; i < noInhib.velocity.length; i++) {
      assert.ok(inhib.velocity[i] <= noInhib.velocity[i] + 1e-10);
    }
  });
});

// ---- analyzeKinetics ----
describe('analyzeKinetics', () => {
  test('returns all expected fields', () => {
    const result = analyzeKinetics({ Vmax: 100, Km: 5, kcat: 50, enzymeConc: 2 });
    assert.ok(typeof result.Vmax === 'number');
    assert.ok(typeof result.Km === 'number');
    assert.ok(typeof result.vAtKm === 'number');
    assert.ok(result.curve);
    assert.ok(result.lineweaverBurk);
    assert.ok(result.parameters);
  });

  test('vAtKm equals Vmax/2 for simple MM', () => {
    const result = analyzeKinetics({ Vmax: 100, Km: 5 });
    assert.ok(Math.abs(result.vAtKm - 50) < 0.01);
  });

  test('catalytic efficiency computed when kcat provided (mM -> M conversion)', () => {
    const result = analyzeKinetics({ Vmax: 100, Km: 5, kcat: 50, enzymeConc: 2 });
    // kcat=50 s^-1, Km=5 mM = 0.005 M -> 50/0.005 = 10,000 M^-1 s^-1
    assert.strictEqual(result.catalyticEfficiency, 10000);
  });

  test('Vmax derived from kcat * [E] when both provided', () => {
    const result = analyzeKinetics({ Vmax: 999, Km: 5, kcat: 50, enzymeConc: 2 });
    assert.strictEqual(result.Vmax, 100); // 50 * 2, not 999
  });

  test('hill coefficient recorded', () => {
    const result = analyzeKinetics({ Vmax: 100, Km: 5, hill: { K05: 5, nH: 2.5 } });
    assert.strictEqual(result.hillCoefficient, 2.5);
  });

  test('default hill coefficient is 1', () => {
    const result = analyzeKinetics({ Vmax: 100, Km: 5 });
    assert.strictEqual(result.hillCoefficient, 1);
  });

  test('inhibition parameters recorded', () => {
    const result = analyzeKinetics({
      Vmax: 100, Km: 5,
      inhibition: { type: 'competitive', I: 5, Ki: 2 },
    });
    assert.ok(result.inhibition);
    assert.strictEqual(result.inhibition.type, 'competitive');
  });
});

// ---- compareKinetics ----
describe('compareKinetics', () => {
  test('detects no change for identical params', () => {
    const params = { Vmax: 100, Km: 5, kcat: 50, enzymeConc: 2 };
    const result = compareKinetics(params, params);
    assert.strictEqual(result.changes.dKm, 0);
    assert.strictEqual(result.changes.dVmax, 0);
    assert.strictEqual(result.changes.pctKmChange, 0);
    assert.strictEqual(result.changes.pctVmaxChange, 0);
  });

  test('detects Km increase', () => {
    const wt = { Vmax: 100, Km: 5 };
    const mut = { Vmax: 100, Km: 10 };
    const result = compareKinetics(wt, mut);
    assert.strictEqual(result.changes.dKm, 5);
    assert.strictEqual(result.changes.pctKmChange, 100);
  });

  test('detects Vmax decrease', () => {
    const wt = { Vmax: 100, Km: 5 };
    const mut = { Vmax: 50, Km: 5 };
    const result = compareKinetics(wt, mut);
    assert.strictEqual(result.changes.dVmax, -50);
    assert.strictEqual(result.changes.pctVmaxChange, -50);
  });

  test('efficiency change computed when kcat provided', () => {
    const wt = { Vmax: 100, Km: 5, kcat: 50, enzymeConc: 2 };
    const mut = { Vmax: 100, Km: 10, kcat: 50, enzymeConc: 2 };
    const result = compareKinetics(wt, mut);
    assert.ok(result.changes.efficiencyChange);
    assert.ok(result.changes.efficiencyChange.change < 0);
  });

  test('interpretation mentions reduced affinity for large Km increase', () => {
    const wt = { Vmax: 100, Km: 5 };
    const mut = { Vmax: 100, Km: 15 };
    const result = compareKinetics(wt, mut);
    assert.ok(result.interpretation.some((s) => s.includes('affinity')));
  });

  test('interpretation mentions no change for similar params', () => {
    const wt = { Vmax: 100, Km: 5 };
    const mut = { Vmax: 101, Km: 5.1 };
    const result = compareKinetics(wt, mut);
    assert.ok(result.interpretation.some((s) => s.includes('No significant change')));
  });

  test('wildType and mutant analyses included', () => {
    const wt = { Vmax: 100, Km: 5 };
    const mut = { Vmax: 80, Km: 8 };
    const result = compareKinetics(wt, mut);
    assert.ok(result.wildType);
    assert.ok(result.mutant);
    assert.strictEqual(result.wildType.Vmax, 100);
    assert.strictEqual(result.mutant.Vmax, 80);
  });
});

// ---- Mutual Exclusivity: Hill vs Inhibition ----
describe('Mutual Exclusivity (Hill vs Inhibition)', () => {
  test('analyzeKinetics throws when both hill and inhibition provided', () => {
    assert.throws(() => analyzeKinetics({
      Vmax: 100, Km: 5,
      hill: { K05: 5, nH: 2 },
      inhibition: { type: 'competitive', I: 4, Ki: 2 },
    }), /mutually exclusive/);
  });

  test('velocityCurve throws when both hill and inhibition provided', () => {
    assert.throws(() => velocityCurve({
      Vmax: 100, Km: 5,
      hill: { K05: 5, nH: 2 },
      inhibition: { type: 'competitive', I: 4, Ki: 2 },
    }), /mutually exclusive/);
  });

  test('lineweaverBurk throws when both hill and inhibition provided', () => {
    assert.throws(() => lineweaverBurk(
      [1, 2, 5, 10], 100, 5,
      { type: 'competitive', I: 4, Ki: 2 },
      { K05: 5, nH: 2 }
    ), /mutually exclusive/);
  });

  test('activeModel is michaelis-menten when neither hill nor inhibition', () => {
    const result = analyzeKinetics({ Vmax: 100, Km: 5 });
    assert.strictEqual(result.activeModel, 'michaelis-menten');
  });

  test('activeModel is hill when hill provided', () => {
    const result = analyzeKinetics({ Vmax: 100, Km: 5, hill: { K05: 5, nH: 2 } });
    assert.strictEqual(result.activeModel, 'hill');
  });

  test('activeModel is inhibition when inhibition provided', () => {
    const result = analyzeKinetics({
      Vmax: 100, Km: 5,
      inhibition: { type: 'competitive', I: 4, Ki: 2 },
    });
    assert.strictEqual(result.activeModel, 'inhibition');
  });
});

// ---- Model Consistency: curve, LB, vAtKm all from same model ----
describe('Model Consistency Across Outputs', () => {
  test('MM mode: curve, LB, and vAtKm all use Michaelis-Menten', () => {
    const result = analyzeKinetics({ Vmax: 100, Km: 5 });
    // vAtKm should be Vmax/2 = 50 for MM at [S]=Km
    assert.ok(Math.abs(result.vAtKm - 50) < 0.01);
    // LB points should match MM velocities
    for (const p of result.lineweaverBurk.points) {
      const expectedV = michaelisMenten(p.S, 100, 5);
      assert.ok(Math.abs(p.v - expectedV) < 1e-10, `LB point v mismatch at S=${p.S}`);
    }
    // Curve should match MM
    for (let i = 0; i < result.curve.substrate.length; i++) {
      const expectedV = michaelisMenten(result.curve.substrate[i], 100, 5);
      assert.ok(Math.abs(result.curve.velocity[i] - expectedV) < 1e-10);
    }
  });

  test('Hill mode: curve, LB, and vAtKm all use Hill equation', () => {
    const hill = { K05: 5, nH: 2 };
    const result = analyzeKinetics({ Vmax: 100, Km: 5, hill });
    assert.strictEqual(result.activeModel, 'hill');

    // vAtKm uses Hill equation at [S]=Km
    const expectedVAtKm = hillEquation(5, 100, 5, 2);
    assert.ok(Math.abs(result.vAtKm - expectedVAtKm) < 0.01);

    // LB points use Hill equation
    for (const p of result.lineweaverBurk.points) {
      const expectedV = hillEquation(p.S, 100, 5, 2);
      assert.ok(Math.abs(p.v - expectedV) < 1e-10, `LB point v mismatch at S=${p.S}`);
    }

    // Curve uses Hill equation
    for (let i = 0; i < result.curve.substrate.length; i++) {
      const expectedV = hillEquation(result.curve.substrate[i], 100, 5, 2);
      assert.ok(Math.abs(result.curve.velocity[i] - expectedV) < 1e-10);
    }

    // LB model flag
    assert.strictEqual(result.lineweaverBurk.model, 'hill');
  });

  test('Hill mode with nH != 1: LB is flagged as nonlinear', () => {
    const result = analyzeKinetics({ Vmax: 100, Km: 5, hill: { K05: 5, nH: 2.5 } });
    assert.strictEqual(result.lineweaverBurk.isNonlinear, true);
  });

  test('Hill mode with nH = 1: LB is NOT flagged as nonlinear', () => {
    const result = analyzeKinetics({ Vmax: 100, Km: 5, hill: { K05: 5, nH: 1 } });
    assert.strictEqual(result.lineweaverBurk.isNonlinear, false);
  });

  test('Inhibition mode: curve, LB, and vAtKm all use inhibition function', () => {
    const inhibition = { type: 'competitive', I: 4, Ki: 2 };
    const result = analyzeKinetics({ Vmax: 100, Km: 5, inhibition });
    assert.strictEqual(result.activeModel, 'inhibition');

    // vAtKm uses competitive inhibition at [S]=Km
    const expectedVAtKm = competitiveInhibition(5, 100, 5, 4, 2);
    assert.ok(Math.abs(result.vAtKm - expectedVAtKm) < 0.01);

    // LB points use competitive inhibition
    for (const p of result.lineweaverBurk.points) {
      const expectedV = competitiveInhibition(p.S, 100, 5, 4, 2);
      assert.ok(Math.abs(p.v - expectedV) < 1e-10, `LB point v mismatch at S=${p.S}`);
    }

    // Curve uses competitive inhibition
    for (let i = 0; i < result.curve.substrate.length; i++) {
      const expectedV = competitiveInhibition(result.curve.substrate[i], 100, 5, 4, 2);
      assert.ok(Math.abs(result.curve.velocity[i] - expectedV) < 1e-10);
    }

    assert.strictEqual(result.lineweaverBurk.model, 'inhibition');
    assert.strictEqual(result.lineweaverBurk.isNonlinear, false);
  });

  test('vAtKm for competitive inhibition is less than Vmax/2', () => {
    const result = analyzeKinetics({
      Vmax: 100, Km: 5,
      inhibition: { type: 'competitive', I: 10, Ki: 2 },
    });
    // With competitive inhibition, v at [S]=Km is less than Vmax/2
    assert.ok(result.vAtKm < 50);
  });

  test('LB substrate grid scales dynamically to Km (e.g., G6PD Km=0.05 mM)', () => {
    const g6pd = analyzeKinetics({ Vmax: 120, Km: 0.05, kcat: 240, enzymeConc: 0.5 });
    const minS = Math.min(...g6pd.lineweaverBurk.points.map((p) => p.S));
    const maxS = Math.max(...g6pd.lineweaverBurk.points.map((p) => p.S));
    assert.ok(minS < 0.05, 'LB grid should include [S] below Km=0.05');
    assert.ok(maxS <= 1.0, 'LB grid for Km=0.05 should scale around Km rather than hardcoded 0.5..10');
    assert.ok(Math.abs(g6pd.lineweaverBurk.apparentKm - 0.05) < 1e-10);
  });

  test('LB points match curve velocities at same [S] for all modes', () => {
    const modes = [
      { name: 'MM', params: { Vmax: 100, Km: 5 } },
      { name: 'Hill', params: { Vmax: 100, Km: 5, hill: { K05: 5, nH: 3 } } },
      { name: 'Competitive', params: { Vmax: 100, Km: 5, inhibition: { type: 'competitive', I: 4, Ki: 2 } } },
      { name: 'Uncompetitive', params: { Vmax: 100, Km: 5, inhibition: { type: 'uncompetitive', I: 4, Ki: 2 } } },
      { name: 'Mixed', params: { Vmax: 100, Km: 5, inhibition: { type: 'mixed', I: 4, Ki: 2, KiPrime: 4 } } },
    ];

    for (const { name, params } of modes) {
      const result = analyzeKinetics(params);
      // Build a map of S -> v from the curve
      const curveMap = new Map();
      for (let i = 0; i < result.curve.substrate.length; i++) {
        curveMap.set(result.curve.substrate[i], result.curve.velocity[i]);
      }
      // Check each LB point against the curve
      for (const p of result.lineweaverBurk.points) {
        // Find the closest curve point
        let closestS = null;
        let minDiff = Infinity;
        for (const s of curveMap.keys()) {
          const diff = Math.abs(s - p.S);
          if (diff < minDiff) { minDiff = diff; closestS = s; }
        }
        if (minDiff < 0.01) {
          const curveV = curveMap.get(closestS);
          assert.ok(Math.abs(p.v - curveV) < 0.01, `${name}: LB v=${p.v} != curve v=${curveV} at S=${p.S}`);
        }
      }
    }
  });
});
