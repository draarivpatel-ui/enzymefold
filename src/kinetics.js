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
 * Km is provided in mM (millimolar) as entered in the UI.
 * The result is expressed in M^-1 s^-1, so Km is converted from mM to M.
 * @param {number} kcat - Turnover number (s^-1)
 * @param {number} Km_mM - Michaelis constant (mM)
 * @returns {number} Catalytic efficiency (M^-1 s^-1)
 *
 * Example: kcat=50 s^-1, Km=5.0 mM -> 50 / (5.0 * 1e-3) = 10,000 M^-1 s^-1
 */
function catalyticEfficiency(kcat, Km_mM) {
  if (Km_mM <= 0) throw new Error('Km must be positive');
  const Km_M = Km_mM * 1e-3; // Convert mM to M
  return kcat / Km_M;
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
 *
 * Hill and inhibition are mutually exclusive modes. When Hill is active
 * with nH != 1, the double-reciprocal plot is nonlinear; the returned
 * points are computed from the Hill equation and `isNonlinear` is true.
 *
 * @param {number[]} substrateConc - Array of [S] values
 * @param {number} Vmax - Maximum velocity
 * @param {number} Km - Michaelis constant
 * @param {object} inhibition - Optional { type, I, Ki, KiPrime }
 * @param {object} hill - Optional { K05, nH }
 * @returns {object} { points, slope, yIntercept, xIntercept, apparentKm, apparentVmax, isNonlinear, model }
 */
function lineweaverBurk(substrateConc, Vmax, Km, inhibition = null, hill = null) {
  if (hill && inhibition) {
    throw new Error('Hill cooperativity and inhibition are mutually exclusive modes');
  }

  const points = [];
  for (const S of substrateConc) {
    if (S <= 0) continue; // Skip zero to avoid division by zero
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
    if (v > 0) {
      points.push({ x: 1 / S, y: 1 / v, S, v });
    }
  }

  // Compute slope and intercept for the active model.
  // For Hill with nH != 1 the LB plot is nonlinear; we still report
  // the K05-based asymptotic values and flag isNonlinear=true.
  let slope, yIntercept;
  let isNonlinear = false;
  let model = 'michaelis-menten';

  if (hill) {
    model = 'hill';
    if (hill.nH === 1) {
      // nH=1 reduces to Michaelis-Menten with Km = K05
      slope = hill.K05 / Vmax;
      yIntercept = 1 / Vmax;
    } else {
      isNonlinear = true;
      // Asymptotic estimates: at very low [S], 1/v ~ (K05^nH / Vmax) * (1/[S])^nH
      // which is nonlinear in 1/[S]. We report the limiting low-[S] slope
      // scaled to the K05 reference point for display purposes.
      slope = hill.K05 / Vmax;
      yIntercept = 1 / Vmax;
    }
  } else if (inhibition) {
    model = 'inhibition';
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
    } else {
      slope = Km / Vmax;
      yIntercept = 1 / Vmax;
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
    isNonlinear,
    model,
  };
}

/**
 * Generate velocity curve data for plotting.
 * Hill and inhibition are mutually exclusive modes.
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

  if (hill && inhibition) {
    throw new Error('Hill cooperativity and inhibition are mutually exclusive modes');
  }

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
 * Hill cooperativity and inhibition are mutually exclusive modes.
 * All outputs (curve, Lineweaver-Burk, vAtKm, apparent values) are computed
 * from the SAME active model.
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

  if (hill && inhibition) {
    throw new Error('Hill cooperativity and inhibition are mutually exclusive modes. Disable one to use the other.');
  }

  const actualVmax = kcat !== null && enzymeConc !== null
    ? vmaxFromKcat(kcat, enzymeConc)
    : Vmax;

  // Determine the single active model
  const activeModel = hill ? 'hill' : inhibition ? 'inhibition' : 'michaelis-menten';

  // Single velocity function for the active model, used everywhere
  function activeVelocity(S) {
    if (hill) {
      return hillEquation(S, actualVmax, hill.K05, hill.nH);
    } else if (inhibition) {
      const { type, I, Ki, KiPrime } = inhibition;
      if (type === 'competitive') {
        return competitiveInhibition(S, actualVmax, Km, I, Ki);
      } else if (type === 'uncompetitive') {
        return uncompetitiveInhibition(S, actualVmax, Km, I, Ki);
      } else if (type === 'mixed') {
        return mixedInhibition(S, actualVmax, Km, I, Ki, KiPrime ?? Ki);
      } else if (type === 'noncompetitive') {
        return noncompetitiveInhibition(S, actualVmax, Km, I, Ki);
      }
    }
    return michaelisMenten(S, actualVmax, Km);
  }

  const curve = velocityCurve({
    Vmax: actualVmax,
    Km,
    inhibition,
    hill,
    range: substrateRange,
  });

  // Generate LB plot data from the SAME active model, dynamically scaled to Km / K0.5
  const refK = hill ? hill.K05 : (Km > 0 ? Km : 1);
  const lbMultipliers = [0.25, 0.35, 0.5, 0.75, 1, 1.5, 2, 3, 5, 8, 10];
  const lbSubstrates = lbMultipliers.map((m) => refK * m);
  const lb = lineweaverBurk(lbSubstrates, actualVmax, Km, inhibition, hill);

  // vAtKm: velocity at [S] = Km computed with the ACTIVE model
  const vAtKm = activeVelocity(Km);

  // Catalytic efficiency: Km is in mM, result in M^-1 s^-1
  const efficiency = kcat !== null ? catalyticEfficiency(kcat, Km) : null;

  return {
    Vmax: actualVmax,
    Km,
    kcat,
    catalyticEfficiency: efficiency,
    vAtKm: Math.round(vAtKm * 10000) / 10000,
    hillCoefficient: hill?.nH ?? 1,
    inhibition: inhibition ? { ...inhibition } : null,
    activeModel,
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
