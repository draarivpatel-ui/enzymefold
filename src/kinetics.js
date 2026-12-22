'use strict';

/**
 * EnzymeFold - Michaelis-Menten & Enzyme Kinetics Simulator
 * Pure deterministic JS, zero external dependencies.
 *
 * References:
 * - Michaelis & Menten (1913) Biochem. Z. 49:333-369
 * - Briggs & Haldane (1925) Biochem. J. 19:338-395
 * - Lineweaver & Burk (1934) J. Am. Chem. Soc. 56:658-666
 * - Hill (1910) J. Physiol. 40:iv-vii (cooperativity)
 */

/**
 * Basic Michaelis-Menten velocity.
 * v = (Vmax * [S]) / (Km + [S])
 * @param {number} S - Substrate concentration
 * @param {number} Vmax - Maximum velocity
 * @param {number} Km - Michaelis constant
 * @returns {number} Reaction velocity
 */
function michaelisMenten(S, Vmax, Km) {
  if (Km < 0) throw new Error('Km must be non-negative');
  if (Vmax < 0) throw new Error('Vmax must be non-negative');
  if (S < 0) throw new Error('[S] must be non-negative');
  return (Vmax * S) / (Km + S);
}

/**
 * Michaelis-Menten with competitive inhibition.
 * v = (Vmax * [S]) / (Km * (1 + [I]/Ki) + [S])
 * Apparanet Km increases, Vmax unchanged.
 */
function competitiveInhibition(S, Vmax, Km, I, Ki) {
  if (Ki <= 0) throw new Error('Ki must be positive');
  if (I < 0) throw new Error('[I] must be non-negative');
  const alpha = 1 + I / Ki;
  const apparentKm = Km * alpha;
  return (Vmax * S) / (apparentKm + S);
}

/**
 * Michaelis-Menten with uncompetitive inhibition.
 * v = (Vmax * [S]) / (Km + [S] * (1 + [I]/Ki))
 * Both apparent Km and Vmax decrease.
 */
function uncompetitiveInhibition(S, Vmax, Km, I, Ki) {
  if (Ki <= 0) throw new Error('Ki must be positive');
  if (I < 0) throw new Error('[I] must be non-negative');
  const alphaPrime = 1 + I / Ki;
  const apparentVmax = Vmax / alphaPrime;
  const apparentKm = Km / alphaPrime;
  return (apparentVmax * S) / (apparentKm + S);
}

/**
 * Michaelis-Menten with mixed (non-competitive) inhibition.
 * v = (Vmax * [S]) / (Km * (1 + [I]/Ki) + [S] * (1 + [I]/Ki'))
 * Ki = inhibitor binding to free enzyme
 * Ki' = inhibitor binding to ES complex
 * When Ki = Ki', this reduces to pure non-competitive inhibition.
 */
function mixedInhibition(S, Vmax, Km, I, Ki, KiPrime) {
  if (Ki <= 0) throw new Error('Ki must be positive');
  if (KiPrime <= 0) throw new Error("Ki' must be positive");
  if (I < 0) throw new Error('[I] must be non-negative');
  const alpha = 1 + I / Ki;
  const alphaPrime = 1 + I / KiPrime;
  const apparentVmax = Vmax / alphaPrime;
  const apparentKm = Km * (alpha / alphaPrime);
  return (apparentVmax * S) / (apparentKm + S);
}

/**
 * Pure non-competitive inhibition (special case of mixed where Ki = Ki').
 * v = (Vmax / (1 + [I]/Ki)) * [S] / (Km + [S])
 */
function noncompetitiveInhibition(S, Vmax, Km, I, Ki) {
  return mixedInhibition(S, Vmax, Km, I, Ki, Ki);
}

/**
 * Hill equation for cooperative binding.
 * v = (Vmax * [S]^nH) / (K0.5^nH + [S]^nH)
 * @param {number} S - Substrate concentration
 * @param {number} Vmax - Maximum velocity
 * @param {number} K05 - Half-saturation constant (S at v = Vmax/2)
 * @param {number} nH - Hill coefficient (>1 positive coop, <1 negative coop, =1 no coop)
 * @returns {number} Reaction velocity
 */
function hillEquation(S, Vmax, K05, nH) {
  if (K05 <= 0) throw new Error('K0.5 must be positive');
  if (nH <= 0) throw new Error('nH must be positive');
  if (S < 0) throw new Error('[S] must be non-negative');
  if (S === 0) return 0;
  const sPow = Math.pow(S, nH);
  const kPow = Math.pow(K05, nH);
  return (Vmax * sPow) / (kPow + sPow);
}

/**
 * Catalytic efficiency kcat/Km.
 * @param {number} kcat - Turnover number (1/s)
 * @param {number} Km - Michaelis constant (M)
 * @returns {number} Catalytic efficiency (M^-1 s^-1)
 */
function catalyticEfficiency(kcat, Km) {
  if (Km <= 0) throw new Error('Km must be positive');
  return kcat / Km;
}

/**
 * Compute Vmax from kcat and enzyme concentration.
 * Vmax = kcat * [E]
 */
function vmaxFromKcat(kcat, enzymeConc) {
  return kcat * enzymeConc;
}

/**
 * Lineweaver-Burk linear transformation data.
 * 1/v = (Km/Vmax) * (1/[S]) + 1/Vmax
 * @param {number[]} substrateConc - Array of [S] values
 * @param {number} Vmax - Maximum velocity
 * @param {number} Km - Michaelis constant
 * @param {object} inhibition - Optional { type, I, Ki, KiPrime }
 * @returns {object} { points: [{x: 1/[S], y: 1/v}], slope, yIntercept, xIntercept }
 */
function lineweaverBurk(substrateConc, Vmax, Km, inhibition = null) {
  const points = [];
  for (const S of substrateConc) {
    if (S <= 0) continue; // Skip zero to avoid division by zero
    let v;
    if (inhibition) {
      const { type, I, Ki, KiPrime } = inhibition;
      if (type === 'competitive') {
        v = competitiveInhibition(S, Vmax, Km, I, Ki);
      } else if (type === 'uncompetitive') {
        v = uncompetitiveInhibition(S, Vmax, Km, I, Ki);
      } else if (type === 'mixed') {
        v = mixedInhibition(S, Vmax, Km, I, Ki, KiPrime ?? Ki);
      } else if (type === 'noncompetitive') {
        v = noncompetitiveInhibition(S, Vmax, Km, I, Ki);
      } else {
        v = michaelisMenten(S, Vmax, Km);
      }
    } else {
      v = michaelisMenten(S, Vmax, Km);
    }
    if (v > 0) {
      points.push({ x: 1 / S, y: 1 / v, S, v });
    }
  }

  // Compute linear regression for slope and intercept
  // 1/v = (Km/Vmax) * (1/[S]) + 1/Vmax
  // For inhibited reactions, use apparent values
  let slope, yIntercept;

  if (inhibition) {
    const { type, I, Ki, KiPrime } = inhibition;
    if (type === 'competitive') {
      const alpha = 1 + I / Ki;
      slope = (Km * alpha) / Vmax;
      yIntercept = 1 / Vmax;
    } else if (type === 'uncompetitive') {
      const alphaPrime = 1 + I / Ki;
      slope = Km / Vmax;
      yIntercept = alphaPrime / Vmax;
    } else if (type === 'mixed' || type === 'noncompetitive') {
      const alpha = 1 + I / Ki;
      const alphaPrime = 1 + I / (KiPrime ?? Ki);
      slope = (Km * alpha) / Vmax;
      yIntercept = alphaPrime / Vmax;
    }
  } else {
    slope = Km / Vmax;
    yIntercept = 1 / Vmax;
  }

  const xIntercept = -yIntercept / slope;

  return {
    points,
    slope,
    yIntercept,
    xIntercept,
    apparentKm: -1 / xIntercept,
    apparentVmax: 1 / yIntercept,
  };
}

/**
 * Generate velocity curve data for plotting.
 * @param {object} params - { Vmax, Km, inhibition, hill: { K05, nH }, range: [min, max], points }
 * @returns {object} { substrate: number[], velocity: number[] }
 */
function velocityCurve(params) {
  const {
    Vmax,
    Km,
    inhibition = null,
    hill = null,
    range = [0, 10],
    numPoints = 100,
  } = params;

  const [minS, maxS] = range;
  const substrate = [];
  const velocity = [];

  for (let i = 0; i <= numPoints; i++) {
    const S = minS + (maxS - minS) * (i / numPoints);
    substrate.push(S);

    let v;
    if (hill) {
      v = hillEquation(S, Vmax, hill.K05, hill.nH);
    } else if (inhibition) {
      const { type, I, Ki, KiPrime } = inhibition;
      if (type === 'competitive') {
        v = competitiveInhibition(S, Vmax, Km, I, Ki);
      } else if (type === 'uncompetitive') {
        v = uncompetitiveInhibition(S, Vmax, Km, I, Ki);
      } else if (type === 'mixed') {
        v = mixedInhibition(S, Vmax, Km, I, Ki, KiPrime ?? Ki);
      } else if (type === 'noncompetitive') {
        v = noncompetitiveInhibition(S, Vmax, Km, I, Ki);
      } else {
        v = michaelisMenten(S, Vmax, Km);
      }
    } else {
      v = michaelisMenten(S, Vmax, Km);
    }
    velocity.push(v);
  }

  return { substrate, velocity };
}

/**
 * Full kinetics analysis report.
 * @param {object} params - Kinetics parameters
 * @returns {object} Complete kinetics report
 */
function analyzeKinetics(params) {
  const {
    Vmax,
    Km,
    kcat = null,
    enzymeConc = null,
    inhibition = null,
    hill = null,
    substrateRange = [0, 10],
  } = params;

  const actualVmax = kcat !== null && enzymeConc !== null
    ? vmaxFromKcat(kcat, enzymeConc)
    : Vmax;

  const curve = velocityCurve({
    Vmax: actualVmax,
    Km,
    inhibition,
    hill,
    range: substrateRange,
  });

  // Generate LB plot data
  const lbSubstrates = [];
  for (let s = 0.5; s <= 10; s += 0.5) lbSubstrates.push(s);
  const lb = lineweaverBurk(lbSubstrates, actualVmax, Km, inhibition);

  // Compute key values
  const vAtKm = hill
    ? hillEquation(Km, actualVmax, hill.K05, hill.nH)
    : michaelisMenten(Km, actualVmax, Km);

  const efficiency = kcat !== null ? catalyticEfficiency(kcat, Km) : null;

  return {
    Vmax: actualVmax,
    Km,
    kcat,
    catalyticEfficiency: efficiency,
    vAtKm: Math.round(vAtKm * 10000) / 10000,
    hillCoefficient: hill?.nH ?? 1,
    inhibition: inhibition ? { ...inhibition } : null,
    curve,
    lineweaverBurk: lb,
    parameters: {
      substrateRange,
      hasHill: hill !== null,
      hasInhibition: inhibition !== null,
    },
  };
}

/**
 * Compare wild-type vs mutant enzyme kinetics.
 * @param {object} wtParams - Wild-type kinetics parameters
 * @param {object} mutParams - Mutant kinetics parameters
 * @returns {object} Comparison report
 */
function compareKinetics(wtParams, mutParams) {
  const wt = analyzeKinetics(wtParams);
  const mut = analyzeKinetics(mutParams);

  const dKm = mut.Km - wt.Km;
  const dVmax = mut.Vmax - wt.Vmax;
  const pctKmChange = wt.Km !== 0 ? (dKm / wt.Km) * 100 : 0;
  const pctVmaxChange = wt.Vmax !== 0 ? (dVmax / wt.Vmax) * 100 : 0;

  let efficiencyChange = null;
  if (wt.catalyticEfficiency !== null && mut.catalyticEfficiency !== null) {
    efficiencyChange = {
      wt: wt.catalyticEfficiency,
      mut: mut.catalyticEfficiency,
      change: mut.catalyticEfficiency - wt.catalyticEfficiency,
      pctChange: wt.catalyticEfficiency !== 0
        ? ((mut.catalyticEfficiency - wt.catalyticEfficiency) / wt.catalyticEfficiency) * 100
        : 0,
    };
  }

  return {
    wildType: wt,
    mutant: mut,
    changes: {
      dKm: Math.round(dKm * 10000) / 10000,
      dVmax: Math.round(dVmax * 10000) / 10000,
      pctKmChange: Math.round(pctKmChange * 100) / 100,
      pctVmaxChange: Math.round(pctVmaxChange * 100) / 100,
      efficiencyChange,
    },
    interpretation: interpretKineticsChange(dKm, dVmax, pctKmChange, pctVmaxChange),
  };
}

/**
 * Interpret kinetics changes in biological terms.
 */
function interpretKineticsChange(dKm, dVmax, pctKm, pctVmax) {
  const interpretations = [];

  if (Math.abs(pctKm) < 5 && Math.abs(pctVmax) < 5) {
    interpretations.push('No significant change in enzyme kinetics');
  } else {
    if (pctKm > 20) {
      interpretations.push('Substantially reduced substrate affinity (higher Km)');
    } else if (pctKm < -20) {
      interpretations.push('Increased substrate affinity (lower Km)');
    }
    if (pctVmax < -20) {
      interpretations.push('Reduced catalytic rate (lower Vmax)');
    } else if (pctVmax > 20) {
      interpretations.push('Increased catalytic rate (higher Vmax)');
    }
  }

  return interpretations;
}

module.exports = {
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
};
