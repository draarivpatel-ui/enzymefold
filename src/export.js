'use strict';

/**
 * EnzymeFold - CSV/JSON Export
 * Pure deterministic JS, zero external dependencies.
 */

/**
 * Escape a CSV field value.
 * @param {*} value - Field value
 * @returns {string} Escaped CSV field
 */
function csvEscape(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

/**
 * Convert an array of objects to CSV string.
 * @param {object[]} rows - Array of flat objects
 * @param {string[]} columns - Column names (defaults to keys of first row)
 * @returns {string} CSV string
 */
function toCSV(rows, columns = null) {
  if (!Array.isArray(rows) || rows.length === 0) return '';

  const cols = columns || Object.keys(rows[0]);
  const header = cols.map(csvEscape).join(',');
  const lines = rows.map((row) =>
    cols.map((col) => csvEscape(row[col])).join(',')
  );
  return [header, ...lines].join('\n');
}

/**
 * Export hydropathy profile as CSV.
 * @param {object} hydro - Result from hydropathyProfile()
 * @returns {string} CSV string
 */
function hydropathyToCSV(hydro) {
  const rows = hydro.positions.map((pos, i) => ({
    position: pos + 1,
    hydropathy: hydro.scores[i],
  }));
  return toCSV(rows, ['position', 'hydropathy']);
}

/**
 * Export mutation analysis as CSV.
 * Uses explicit Heuristic Stability Index column names (not experimental ddG).
 * @param {object[]} mutations - Array of mutation objects
 * @returns {string} CSV string
 */
function mutationsToCSV(mutations) {
  const rows = mutations.map((m) => ({
    position: m.position,
    wild_type: m.wt,
    mutant: m.mut,
    heuristic_stability_index: m.heuristicStabilityIndex ?? m.ddG,
    interpretation: m.interpretation,
    hsi_hydropathy: m.components?.hydropathy ?? '',
    hsi_volume: m.components?.volume ?? '',
    hsi_charge: m.components?.charge ?? '',
    hsi_secondary: m.components?.secondaryStructure ?? '',
    hsi_special: m.components?.special ?? '',
    disruption_score: m.disruption?.score ?? '',
    disruption_severity: m.disruption?.severity ?? '',
  }));
  return toCSV(rows, [
    'position', 'wild_type', 'mutant', 'heuristic_stability_index', 'interpretation',
    'hsi_hydropathy', 'hsi_volume', 'hsi_charge', 'hsi_secondary', 'hsi_special',
    'disruption_score', 'disruption_severity',
  ]);
}

/**
 * Export kinetics curve as CSV.
 * @param {object} curve - { substrate: number[], velocity: number[] }
 * @returns {string} CSV string
 */
function kineticsCurveToCSV(curve) {
  const rows = curve.substrate.map((s, i) => ({
    substrate: s,
    velocity: curve.velocity[i],
  }));
  return toCSV(rows, ['substrate', 'velocity']);
}

/**
 * Export Lineweaver-Burk data as CSV.
 * @param {object} lb - Result from lineweaverBurk()
 * @returns {string} CSV string
 */
function lineweaverBurkToCSV(lb) {
  const rows = lb.points.map((p) => ({
    reciprocal_substrate: p.x,
    reciprocal_velocity: p.y,
    substrate: p.S,
    velocity: p.v,
  }));
  return toCSV(rows, ['reciprocal_substrate', 'reciprocal_velocity', 'substrate', 'velocity']);
}

/**
 * Export amino acid composition as CSV.
 * @param {object} composition - { AA: count }
 * @param {number} seqLength - Total sequence length
 * @returns {string} CSV string
 */
function compositionToCSV(composition, seqLength) {
  const rows = Object.entries(composition)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([aa, count]) => ({
      amino_acid: aa,
      count,
      frequency: seqLength > 0 ? (count / seqLength).toFixed(4) : '0.0000',
    }));
  return toCSV(rows, ['amino_acid', 'count', 'frequency']);
}

/**
 * Export a full analysis report as JSON.
 * @param {object} report - Full analysis report
 * @returns {string} JSON string (pretty-printed)
 */
function toJSON(report) {
  return JSON.stringify(report, null, 2);
}

/**
 * Create a downloadable blob (browser only, no-op in Node).
 * @param {string} content - File content
 * @param {string} mimeType - MIME type
 * @param {string} filename - Suggested filename
 * @returns {object} { content, mimeType, filename }
 */
function createDownload(content, mimeType, filename) {
  return { content, mimeType, filename };
}

module.exports = {
  csvEscape,
  toCSV,
  hydropathyToCSV,
  mutationsToCSV,
  kineticsCurveToCSV,
  lineweaverBurkToCSV,
  compositionToCSV,
  toJSON,
  createDownload,
};
