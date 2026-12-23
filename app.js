'use strict';

/**
 * EnzymeFold - Main Application
 * Browser-only code. Depends on bundle.js (window.EnzymeFold).
 */

(function () {
  const EF = window.EnzymeFold;
  const { Sequence, Kinetics, Presets, Export, AATable } = EF;

  // ---- State ----
  const state = {
    currentTab: 'sequence',
    sequenceResult: null,
    mutationResult: null,
    kineticsResult: null,
    currentPreset: null,
    theme: 'light',
    demoStep: 0,
    demoActive: false,
  };

  // ---- DOM Helpers ----
  function $(id) { return document.getElementById(id); }
  function $all(sel) { return document.querySelectorAll(sel); }

  function show(el) { if (el) el.style.display = ''; }
  function hide(el) { if (el) el.style.display = 'none'; }

  // ---- Theme ----
  function initTheme() {
    const saved = localStorage.getItem('enzymefold-theme');
    const preferred = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    state.theme = saved || preferred;
    applyTheme();
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    const icon = $('theme-icon');
    if (icon) icon.innerHTML = state.theme === 'dark' ? '&#9728;' : '&#9790;';
    localStorage.setItem('enzymefold-theme', state.theme);
  }

  function toggleTheme() {
    state.theme = state.theme === 'light' ? 'dark' : 'light';
    applyTheme();
  }

  // ---- Tabs ----
  function initTabs() {
    $all('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.tab;
        switchTab(tab);
      });
    });
  }

  function switchTab(tab) {
    state.currentTab = tab;
    $all('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    $all('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === 'panel-' + tab));

    if (tab === 'kinetics') updateKinetics();
    if (tab === 'presets') renderPresets();
  }

  // ---- SVG Chart Helpers ----
  const SVG_NS = 'http://www.w3.org/2000/svg';

  function svgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, v);
    }
    return el;
  }

  function clearSvg(svg) {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
  }

  // ---- Hydropathy Chart ----
  function renderHydropathyChart(svgId, hydro, options = {}) {
    const svg = $(svgId);
    if (!svg) return;
    clearSvg(svg);

    const W = 800, H = 300;
    const margin = { top: 20, right: 20, bottom: 40, left: 50 };
    const chartW = W - margin.left - margin.right;
    const chartH = H - margin.top - margin.bottom;

    const { positions, scores } = hydro;
    if (positions.length === 0) return;

    const maxScore = Math.max(...scores.map(Math.abs), 1);
    const yScale = (v) => margin.top + chartH / 2 - (v / maxScore) * (chartH / 2);
    const xScale = (i) => margin.left + (i / Math.max(positions.length - 1, 1)) * chartW;

    // Background
    svg.appendChild(svgEl('rect', {
      x: margin.left, y: margin.top, width: chartW, height: chartH,
      fill: 'var(--bg-tertiary)', rx: 4,
    }));

    // Zero line
    svg.appendChild(svgEl('line', {
      x1: margin.left, y1: yScale(0), x2: W - margin.right, y2: yScale(0),
      stroke: 'var(--text-muted)', 'stroke-width': 1, 'stroke-dasharray': '4,4',
    }));

    // Threshold lines at +1.6 and -1.6 (common hydrophobic/hydrophilic thresholds)
    for (const threshold of [1.6, -1.6]) {
      if (Math.abs(threshold) <= maxScore) {
        svg.appendChild(svgEl('line', {
          x1: margin.left, y1: yScale(threshold), x2: W - margin.right, y2: yScale(threshold),
          stroke: threshold > 0 ? 'var(--hydrophobic)' : 'var(--hydrophilic)',
          'stroke-width': 0.5, 'stroke-dasharray': '2,4', opacity: 0.5,
        }));
      }
    }

    // Data line
    const points = positions.map((pos, i) => `${xScale(i)},${yScale(scores[i])}`).join(' ');
    svg.appendChild(svgEl('polyline', {
      points,
      fill: 'none',
      stroke: options.color || 'var(--accent)',
      'stroke-width': 2,
      'stroke-linejoin': 'round',
    }));

    // Fill area
    const areaPoints = `${xScale(0)},${yScale(0)} ` + points + ` ${xScale(positions.length - 1)},${yScale(0)}`;
    svg.appendChild(svgEl('polygon', {
      points: areaPoints,
      fill: options.color || 'var(--accent)',
      opacity: 0.1,
    }));

    // Axes labels
    const addText = (x, y, text, anchor = 'middle', size = 11) => {
      const t = svgEl('text', {
        x, y, 'text-anchor': anchor, 'font-size': size,
        fill: 'var(--text-secondary)', 'font-family': 'inherit',
      });
      t.textContent = text;
      svg.appendChild(t);
    };

    addText(margin.left / 2, margin.top + chartH / 2, 'KD', 'middle', 10);
    addText(W / 2, H - 5, 'Position', 'middle', 12);
    addText(margin.left, H - margin.bottom + 20, '0', 'middle', 10);
    addText(W - margin.right, H - margin.bottom + 20, String(positions.length), 'middle', 10);
    addText(margin.left - 5, yScale(maxScore) + 4, maxScore.toFixed(1), 'end', 10);
    addText(margin.left - 5, yScale(-maxScore) + 4, (-maxScore).toFixed(1), 'end', 10);
    addText(margin.left - 5, yScale(0) + 4, '0', 'end', 10);
  }

  // ---- Secondary Structure Chart ----
  function renderSSChart(svgId, ssResult, seqLength) {
    const svg = $(svgId);
    if (!svg) return;
    clearSvg(svg);

    const W = 800, H = 60;
    const barH = 30;
    const barY = 15;

    // Background (coil)
    svg.appendChild(svgEl('rect', {
      x: 0, y: barY, width: W, height: barH,
      fill: 'var(--coil-color)', rx: 4,
    }));

    // Draw regions
    for (const region of ssResult.regions) {
      const x = (region.start / seqLength) * W;
      const w = ((region.end - region.start) / seqLength) * W;
      const color = region.type === 'helix' ? 'var(--helix-color)'
        : region.type === 'sheet' ? 'var(--sheet-color)'
        : 'var(--turn-color)';
      svg.appendChild(svgEl('rect', {
        x, y: barY, width: Math.max(w, 1), height: barH,
        fill: color, rx: 2,
      }));
    }

    // Labels
    const addText = (x, y, text, size = 10) => {
      const t = svgEl('text', {
        x, y, 'text-anchor': 'middle', 'font-size': size,
        fill: 'var(--text-secondary)', 'font-family': 'inherit',
      });
      t.textContent = text;
      svg.appendChild(t);
    };

    addText(W / 2, H - 2, 'Secondary Structure Map (N-term to C-term)', 10);
  }

  function renderSSFractions(containerId, fractions) {
    const container = $(containerId);
    if (!container) return;
    container.innerHTML = '';

    const items = [
      { label: 'Helix', value: fractions.helix, color: 'var(--helix-color)' },
      { label: 'Sheet', value: fractions.sheet, color: 'var(--sheet-color)' },
      { label: 'Turn', value: fractions.turn, color: 'var(--turn-color)' },
      { label: 'Coil', value: fractions.coil, color: 'var(--coil-color)' },
    ];

    for (const item of items) {
      const div = document.createElement('div');
      div.className = 'ss-fraction';
      div.innerHTML = `
        <span>${item.label}</span>
        <div class="ss-fraction-bar">
          <div class="ss-fraction-fill" style="width:${(item.value * 100).toFixed(1)}%;background:${item.color}"></div>
        </div>
        <span>${(item.value * 100).toFixed(1)}%</span>
      `;
      container.appendChild(div);
    }
  }

  // ---- Composition Chart ----
  function renderComposition(containerId, composition, seqLength) {
    const container = $(containerId);
    if (!container) return;
    container.innerHTML = '';

    const sorted = Object.entries(composition).sort((a, b) => b[1] - a[1]);
    const maxCount = Math.max(...sorted.map(([, c]) => c), 1);

    for (const [aa, count] of sorted) {
      const div = document.createElement('div');
      div.className = 'composition-item';
      div.innerHTML = `
        <span class="composition-aa">${aa}</span>
        <span class="composition-count">${count}</span>
        <div class="composition-bar">
          <div class="composition-bar-fill" style="width:${(count / maxCount) * 100}%"></div>
        </div>
      `;
      div.title = `${AATable.AA_NAMES[aa]}: ${count} (${((count / seqLength) * 100).toFixed(1)}%)`;
      container.appendChild(div);
    }
  }

  // ---- Sequence Analysis ----
  function analyzeSequence() {
    const raw = $('seq-input').value;
    const window = parseInt($('window-size').value, 10);
    const pH = parseFloat($('ph-input').value);

    try {
      const result = Sequence.analyzeSequence(raw, { window, pH });
      state.sequenceResult = result;
      renderSequenceResults(result);
      show($('sequence-results'));
    } catch (err) {
      alert('Error analyzing sequence: ' + err.message);
    }
  }

  function renderSequenceResults(result) {
    $('stat-length').textContent = result.length;
    $('stat-mw').textContent = result.molecularWeight.toLocaleString();
    $('stat-pi').textContent = result.pI.toFixed(2);
    $('stat-gravy').textContent = result.gravy.toFixed(3);
    $('stat-charge').textContent = result.netChargeAtPH.toFixed(2);
    $('stat-ph').textContent = result.pH.toFixed(1);

    renderHydropathyChart('hydropathy-svg', result.hydropathy);
    renderSSChart('ss-svg', result.secondaryStructure, result.length);
    renderSSFractions('ss-fractions', result.secondaryStructure.fractions);
    renderComposition('composition-chart', result.composition, result.length);
  }

  // ---- Mutation Comparison ----
  function compareMutations() {
    const wtSeq = $('wt-seq').value;
    const mutSeq = $('mut-seq').value;
    const isActiveSite = $('is-active-site').checked;
    const isCatalytic = $('is-catalytic').checked;
    const environment = $('mutation-environment').value;

    try {
      const result = Sequence.compareSequences(wtSeq, mutSeq, {
        context: { isActiveSite, isCatalytic, environment, buried: environment === 'buried' },
      });
      state.mutationResult = result;
      renderMutationResults(result);
      show($('mutation-results'));
    } catch (err) {
      alert('Error comparing sequences: ' + err.message);
    }
  }

  function renderMutationResults(result) {
    const { summary, mutations, wildType, mutant } = result;

    // Summary stats
    const summaryEl = $('mutation-summary');
    summaryEl.innerHTML = `
      <div class="stat-card">
        <span class="stat-label">Mutations</span>
        <span class="stat-value">${summary.totalMutations}</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Net Stability Index</span>
        <span class="stat-value" style="color:${summary.netDDG > 0 ? 'var(--danger)' : 'var(--success)'}">${summary.netDDG > 0 ? '+' : ''}${summary.netDDG.toFixed(2)}</span>
        <span class="stat-unit">heuristic</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Max Disruption</span>
        <span class="stat-value">${summary.maxDisruption.toFixed(1)}</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">pI Change</span>
        <span class="stat-value">${summary.dPI > 0 ? '+' : ''}${summary.dPI.toFixed(2)}</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">GRAVY Change</span>
        <span class="stat-value">${summary.dGRAVY > 0 ? '+' : ''}${summary.dGRAVY.toFixed(3)}</span>
      </div>
    `;

    // Mutation list
    const listEl = $('mutation-list');
    listEl.innerHTML = '';

    if (mutations.length === 0) {
      listEl.innerHTML = '<p style="color:var(--text-secondary);padding:1rem;">No mutations found. Sequences are identical.</p>';
    } else {
      for (const m of mutations) {
        const card = document.createElement('div');
        card.className = 'mutation-card';
        const badgeClass = 'badge-' + m.interpretation;
        const hsi = m.heuristicStabilityIndex ?? m.ddG;
        const envLabel = m.environment === 'buried' ? 'buried core' : 'surface';
        card.innerHTML = `
          <div class="mutation-header">
            <span class="mutation-title">${m.wt}${m.position}${m.mut}</span>
            <span class="mutation-badge ${badgeClass}">${m.interpretation.replace(/_/g, ' ')}</span>
          </div>
          <div style="font-size:0.875rem;color:var(--text-secondary);margin-bottom:0.5rem;">
            ${AATable.AA_NAMES[m.wt]} &rarr; ${AATable.AA_NAMES[m.mut]} at position ${m.position} (${envLabel})
            ${m.surfaceHydrophobicShift ? '<span style="color:var(--warning);font-weight:bold;"> | Surface hydrophobicity shift (aggregation risk)</span>' : ''}
          </div>
          <div style="display:flex;gap:1rem;flex-wrap:wrap;font-size:0.875rem;">
            <span>Stability Index: <strong style="color:${hsi > 0 ? 'var(--danger)' : 'var(--success)'}">${hsi > 0 ? '+' : ''}${hsi.toFixed(2)}</strong> <span style="color:var(--text-secondary);font-size:0.75rem;">(heuristic, non-experimental)</span></span>
            <span>Disruption: <strong>${m.disruption.score.toFixed(1)}</strong> (${m.disruption.severity})</span>
            <span>dHydropathy: <strong>${m.dHydropathy > 0 ? '+' : ''}${m.dHydropathy.toFixed(2)}</strong></span>
          </div>
          <div class="mutation-components">
            <div class="component-item"><span class="component-label">Hydropathy</span><span class="component-value">${m.components.hydropathy > 0 ? '+' : ''}${m.components.hydropathy}</span></div>
            <div class="component-item"><span class="component-label">Volume</span><span class="component-value">${m.components.volume > 0 ? '+' : ''}${m.components.volume}</span></div>
            <div class="component-item"><span class="component-label">Charge</span><span class="component-value">${m.components.charge > 0 ? '+' : ''}${m.components.charge}</span></div>
            <div class="component-item"><span class="component-label">Sec.Struct</span><span class="component-value">${m.components.secondaryStructure > 0 ? '+' : ''}${m.components.secondaryStructure}</span></div>
            <div class="component-item"><span class="component-label">Special</span><span class="component-value">${m.components.special > 0 ? '+' : ''}${m.components.special}</span></div>
          </div>
          ${m.disruption.factors.length > 0 ? `<div style="margin-top:0.5rem;font-size:0.8rem;color:var(--warning);">${m.disruption.factors.join(' | ')}</div>` : ''}
        `;
        listEl.appendChild(card);
      }
    }

    // Hydropathy comparison chart
    renderMutationHydropathyChart(wildType.hydropathy, mutant.hydropathy);
  }

  function renderMutationHydropathyChart(wtHydro, mutHydro) {
    const svg = $('mutation-hydropathy-svg');
    if (!svg) return;
    clearSvg(svg);

    const W = 800, H = 300;
    const margin = { top: 20, right: 20, bottom: 40, left: 50 };
    const chartW = W - margin.left - margin.right;
    const chartH = H - margin.top - margin.bottom;

    const allScores = [...wtHydro.scores, ...mutHydro.scores];
    const maxScore = Math.max(...allScores.map(Math.abs), 1);
    const yScale = (v) => margin.top + chartH / 2 - (v / maxScore) * (chartH / 2);
    const xScale = (i, len) => margin.left + (i / Math.max(len - 1, 1)) * chartW;

    // Background
    svg.appendChild(svgEl('rect', {
      x: margin.left, y: margin.top, width: chartW, height: chartH,
      fill: 'var(--bg-tertiary)', rx: 4,
    }));

    // Zero line
    svg.appendChild(svgEl('line', {
      x1: margin.left, y1: yScale(0), x2: W - margin.right, y2: yScale(0),
      stroke: 'var(--text-muted)', 'stroke-width': 1, 'stroke-dasharray': '4,4',
    }));

    // WT line
    const wtPoints = wtHydro.positions.map((pos, i) =>
      `${xScale(i, wtHydro.positions.length)},${yScale(wtHydro.scores[i])}`
    ).join(' ');
    svg.appendChild(svgEl('polyline', {
      points: wtPoints, fill: 'none', stroke: 'var(--wt-color)',
      'stroke-width': 2, 'stroke-linejoin': 'round',
    }));

    // Mutant line
    const mutPoints = mutHydro.positions.map((pos, i) =>
      `${xScale(i, mutHydro.positions.length)},${yScale(mutHydro.scores[i])}`
    ).join(' ');
    svg.appendChild(svgEl('polyline', {
      points: mutPoints, fill: 'none', stroke: 'var(--mut-color)',
      'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-dasharray': '6,3',
    }));

    // Labels
    const addText = (x, y, text, anchor = 'middle', size = 11) => {
      const t = svgEl('text', {
        x, y, 'text-anchor': anchor, 'font-size': size,
        fill: 'var(--text-secondary)', 'font-family': 'inherit',
      });
      t.textContent = text;
      svg.appendChild(t);
    };

    addText(W / 2, H - 5, 'Position', 'middle', 12);
    addText(margin.left - 5, yScale(maxScore) + 4, maxScore.toFixed(1), 'end', 10);
    addText(margin.left - 5, yScale(-maxScore) + 4, (-maxScore).toFixed(1), 'end', 10);
    addText(margin.left - 5, yScale(0) + 4, '0', 'end', 10);
  }

  // ---- Kinetics ----
  function updateKinetics() {
    const Vmax = parseFloat($('vmax-input').value);
    const Km = parseFloat($('km-input').value);
    const kcat = parseFloat($('kcat-input').value);
    const enzymeConc = Vmax / kcat; // Derive enzyme concentration

    const inhibitionType = $('inhibition-type').value;
    let inhibition = null;
    if (inhibitionType !== 'none') {
      inhibition = {
        type: inhibitionType,
        I: parseFloat($('inhibitor-conc').value),
        Ki: parseFloat($('ki-input').value),
      };
      if (inhibitionType === 'mixed') {
        inhibition.KiPrime = parseFloat($('kiprime-input').value);
      }
    }

    const hillEnabled = $('hill-enabled').checked;
    let hill = null;
    if (hillEnabled) {
      hill = {
        K05: parseFloat($('hill-k05').value),
        nH: parseFloat($('hill-n').value),
      };
    }

    // Enforce mutual exclusivity: if both would be active, Hill wins in UI
    // (the change handlers prevent this state, but guard here too)
    if (hill && inhibition) {
      inhibition = null;
    }

    try {
      const result = Kinetics.analyzeKinetics({
        Vmax, Km, kcat, enzymeConc, inhibition, hill,
        substrateRange: [0, Math.max(Km * 5, 20)],
      });
      state.kineticsResult = result;
      renderKineticsResults(result);
      updateModeIndicator(result);
    } catch (err) {
      console.error('Kinetics error:', err);
    }
  }

  function updateModeIndicator(result) {
    const modeName = $('kinetics-mode-name');
    const modeNote = $('kinetics-mode-note');
    if (!modeName) return;

    const model = result.activeModel;
    if (model === 'hill') {
      modeName.textContent = 'Hill Cooperativity';
      const nH = result.hillCoefficient;
      modeNote.textContent = nH !== 1
        ? ' (nH=' + nH.toFixed(1) + ': sigmoidal curve, LB plot is nonlinear)'
        : ' (nH=1: equivalent to Michaelis-Menten)';
    } else if (model === 'inhibition') {
      const type = result.inhibition ? result.inhibition.type : '';
      modeName.textContent = 'Inhibition: ' + type.charAt(0).toUpperCase() + type.slice(1);
      modeNote.textContent = '';
    } else {
      modeName.textContent = 'Michaelis-Menten';
      modeNote.textContent = ' (no inhibition, no cooperativity)';
    }
  }

  function renderKineticsResults(result) {
    $('kin-vmax').textContent = result.Vmax.toFixed(1);
    $('kin-km').textContent = result.Km.toFixed(2);
    $('kin-efficiency').textContent = result.catalyticEfficiency
      ? result.catalyticEfficiency.toLocaleString(undefined, { maximumFractionDigits: 0 })
      : '-';
    $('kin-vatkM').textContent = result.vAtKm.toFixed(2);

    // Show/hide nonlinear LB warning
    const lbWarning = $('lb-nonlinear-warning');
    if (lbWarning) {
      lbWarning.style.display = result.lineweaverBurk.isNonlinear ? '' : 'none';
    }

    renderMMPlot(result);
    renderLBPlot(result);
  }

  function renderMMPlot(result) {
    const svg = $('mm-svg');
    if (!svg) return;
    clearSvg(svg);

    const W = 800, H = 400;
    const margin = { top: 30, right: 30, bottom: 50, left: 60 };
    const chartW = W - margin.left - margin.right;
    const chartH = H - margin.top - margin.bottom;

    const { substrate, velocity } = result.curve;
    const maxS = Math.max(...substrate);
    const maxV = Math.max(...velocity, result.Vmax * 1.1);

    const xScale = (s) => margin.left + (s / maxS) * chartW;
    const yScale = (v) => margin.top + chartH - (v / maxV) * chartH;

    // Background
    svg.appendChild(svgEl('rect', {
      x: margin.left, y: margin.top, width: chartW, height: chartH,
      fill: 'var(--bg-tertiary)', rx: 4,
    }));

    // Axes
    svg.appendChild(svgEl('line', {
      x1: margin.left, y1: margin.top + chartH, x2: W - margin.right, y2: margin.top + chartH,
      stroke: 'var(--text-secondary)', 'stroke-width': 1.5,
    }));
    svg.appendChild(svgEl('line', {
      x1: margin.left, y1: margin.top, x2: margin.left, y2: margin.top + chartH,
      stroke: 'var(--text-secondary)', 'stroke-width': 1.5,
    }));

    // Vmax line
    svg.appendChild(svgEl('line', {
      x1: margin.left, y1: yScale(result.Vmax), x2: W - margin.right, y2: yScale(result.Vmax),
      stroke: 'var(--warning)', 'stroke-width': 1, 'stroke-dasharray': '6,4',
    }));

    // Km line
    svg.appendChild(svgEl('line', {
      x1: xScale(result.Km), y1: margin.top, x2: xScale(result.Km), y2: margin.top + chartH,
      stroke: 'var(--warning)', 'stroke-width': 1, 'stroke-dasharray': '6,4',
    }));

    // Curve
    const points = substrate.map((s, i) => `${xScale(s)},${yScale(velocity[i])}`).join(' ');
    svg.appendChild(svgEl('polyline', {
      points, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2.5,
      'stroke-linejoin': 'round',
    }));

    // Labels
    const addText = (x, y, text, anchor = 'middle', size = 12) => {
      const t = svgEl('text', {
        x, y, 'text-anchor': anchor, 'font-size': size,
        fill: 'var(--text-secondary)', 'font-family': 'inherit',
      });
      t.textContent = text;
      svg.appendChild(t);
    };

    addText(W / 2, H - 10, '[S] (mM)', 'middle', 13);
    const yLabel = svgEl('text', {
      x: 15, y: margin.top + chartH / 2, 'text-anchor': 'middle', 'font-size': 13,
      fill: 'var(--text-secondary)', 'font-family': 'inherit',
      transform: `rotate(-90, 15, ${margin.top + chartH / 2})`,
    });
    yLabel.textContent = 'v (umol/min)';
    svg.appendChild(yLabel);

    addText(W - margin.right - 40, yScale(result.Vmax) - 8, `Vmax=${result.Vmax.toFixed(0)}`, 'end', 11);
    addText(xScale(result.Km) + 5, margin.top + chartH - 5, `Km=${result.Km.toFixed(1)}`, 'start', 11);
    addText(margin.left - 5, margin.top + 15, maxV.toFixed(0), 'end', 10);
    addText(margin.left - 5, margin.top + chartH, '0', 'end', 10);
    addText(W - margin.right, margin.top + chartH + 20, maxS.toFixed(0), 'middle', 10);
  }

  function renderLBPlot(result) {
    const svg = $('lb-svg');
    if (!svg) return;
    clearSvg(svg);

    const W = 800, H = 400;
    const margin = { top: 30, right: 30, bottom: 50, left: 60 };
    const chartW = W - margin.left - margin.right;
    const chartH = H - margin.top - margin.bottom;

    const lb = result.lineweaverBurk;
    const { points, slope, yIntercept, xIntercept } = lb;

    if (points.length === 0) return;

    // Determine ranges
    const xVals = points.map((p) => p.x);
    const yVals = points.map((p) => p.y);
    const maxX = Math.max(...xVals, Math.abs(xIntercept) * 1.2, 0.5);
    const minX = Math.min(...xVals, xIntercept * 1.2, 0);
    const maxY = Math.max(...yVals, yIntercept * 1.5, 0.01);
    const minY = Math.min(...yVals, 0);

    const xRange = maxX - minX || 1;
    const yRange = maxY - minY || 1;

    const xScale = (x) => margin.left + ((x - minX) / xRange) * chartW;
    const yScale = (y) => margin.top + chartH - ((y - minY) / yRange) * chartH;

    // Background
    svg.appendChild(svgEl('rect', {
      x: margin.left, y: margin.top, width: chartW, height: chartH,
      fill: 'var(--bg-tertiary)', rx: 4,
    }));

    // Axes (at x=0 and y=0 if visible)
    const zeroX = xScale(0);
    const zeroY = yScale(0);

    if (zeroX >= margin.left && zeroX <= W - margin.right) {
      svg.appendChild(svgEl('line', {
        x1: zeroX, y1: margin.top, x2: zeroX, y2: margin.top + chartH,
        stroke: 'var(--text-secondary)', 'stroke-width': 1.5,
      }));
    }
    if (zeroY >= margin.top && zeroY <= margin.top + chartH) {
      svg.appendChild(svgEl('line', {
        x1: margin.left, y1: zeroY, x2: W - margin.right, y2: zeroY,
        stroke: 'var(--text-secondary)', 'stroke-width': 1.5,
      }));
    }

    // Regression line
    const lineStartX = minX;
    const lineStartY = slope * lineStartX + yIntercept;
    const lineEndX = maxX;
    const lineEndY = slope * lineEndX + yIntercept;

    svg.appendChild(svgEl('line', {
      x1: xScale(lineStartX), y1: yScale(lineStartY),
      x2: xScale(lineEndX), y2: yScale(lineEndY),
      stroke: 'var(--accent)', 'stroke-width': 2,
    }));

    // Data points
    for (const p of points) {
      svg.appendChild(svgEl('circle', {
        cx: xScale(p.x), cy: yScale(p.y), r: 4,
        fill: 'var(--accent)', stroke: 'var(--bg-secondary)', 'stroke-width': 1.5,
      }));
    }

    // Intercept markers
    if (xIntercept < 0 && xIntercept > minX) {
      svg.appendChild(svgEl('circle', {
        cx: xScale(xIntercept), cy: yScale(0), r: 5,
        fill: 'var(--danger)',
      }));
    }
    if (yIntercept > 0 && yIntercept < maxY) {
      svg.appendChild(svgEl('circle', {
        cx: xScale(0), cy: yScale(yIntercept), r: 5,
        fill: 'var(--warning)',
      }));
    }

    // Labels
    const addText = (x, y, text, anchor = 'middle', size = 12) => {
      const t = svgEl('text', {
        x, y, 'text-anchor': anchor, 'font-size': size,
        fill: 'var(--text-secondary)', 'font-family': 'inherit',
      });
      t.textContent = text;
      svg.appendChild(t);
    };

    addText(W / 2, H - 10, '1/[S] (mM^-1)', 'middle', 13);
    const yLabel = svgEl('text', {
      x: 15, y: margin.top + chartH / 2, 'text-anchor': 'middle', 'font-size': 13,
      fill: 'var(--text-secondary)', 'font-family': 'inherit',
      transform: `rotate(-90, 15, ${margin.top + chartH / 2})`,
    });
    yLabel.textContent = '1/v (min/umol)';
    svg.appendChild(yLabel);

    // Intercept labels
    addText(margin.left + 5, margin.top + 15,
      `y-int (1/Vmax) = ${yIntercept.toFixed(4)}`, 'start', 11);
    addText(margin.left + 5, margin.top + 30,
      `x-int (-1/Km) = ${xIntercept.toFixed(4)}`, 'start', 11);
    addText(W - margin.right - 5, margin.top + 15,
      `Km(app) = ${lb.apparentKm.toFixed(3)}`, 'end', 11);
    addText(W - margin.right - 5, margin.top + 30,
      `Vmax(app) = ${lb.apparentVmax.toFixed(1)}`, 'end', 11);
  }

  // ---- Presets ----
  function renderPresets() {
    const grid = $('presets-grid');
    if (!grid) return;
    grid.innerHTML = '';

    const presets = Presets.getAllPresets();
    for (const preset of presets) {
      const card = document.createElement('div');
      card.className = 'preset-card';
      card.id = 'preset-' + preset.id;
      card.innerHTML = `
        <span class="preset-category">${preset.category}</span>
        <h3>${preset.name}</h3>
        <p>${preset.description}</p>
      `;
      card.addEventListener('click', () => showPresetDetail(preset));
      grid.appendChild(card);
    }
  }

  function showPresetDetail(preset) {
    state.currentPreset = preset;
    $('preset-detail-title').textContent = preset.name;
    $('preset-detail-desc').textContent = preset.description;
    $('preset-detail-ref').textContent = 'Reference: ' + preset.reference;

    const ul = $('preset-learning-points');
    ul.innerHTML = '';
    for (const point of preset.learningPoints) {
      const li = document.createElement('li');
      li.textContent = point;
      ul.appendChild(li);
    }

    show($('preset-detail'));
    $('preset-detail').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function loadPresetIntoSequence() {
    if (!state.currentPreset) return;
    $('seq-input').value = state.currentPreset.wildType.sequence;
    switchTab('sequence');
    analyzeSequence();
  }

  function loadPresetIntoMutation() {
    if (!state.currentPreset) return;
    $('wt-seq').value = state.currentPreset.wildType.sequence;
    $('mut-seq').value = state.currentPreset.mutant.sequence;
    const ctx = state.currentPreset.activeSiteContext;
    $('is-active-site').checked = ctx.isActiveSite;
    $('is-catalytic').checked = ctx.isCatalytic;
    // Set environment based on preset (sickle cell E6V is surface-exposed)
    $('mutation-environment').value = state.currentPreset.id === 'sickleCell' ? 'surface' : 'buried';
    switchTab('mutation');
    compareMutations();
  }

  function loadPresetIntoKinetics() {
    if (!state.currentPreset) return;
    const kin = state.currentPreset.kinetics.wildType;
    $('vmax-input').value = kin.Vmax;
    $('km-input').value = kin.Km;
    $('kcat-input').value = kin.kcat;
    $('vmax-value').textContent = kin.Vmax;
    $('km-value').textContent = kin.Km;
    $('kcat-value').textContent = kin.kcat;
    switchTab('kinetics');
    updateKinetics();
  }

  // ---- Export ----
  function downloadFile(content, mimeType, filename) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function showExportStatus(msg) {
    const el = $('export-status');
    el.textContent = msg;
    el.className = 'export-status success';
    setTimeout(() => { el.className = 'export-status'; }, 3000);
  }

  function handleExport(type) {
    try {
      switch (type) {
        case 'hydropathy-csv':
          if (!state.sequenceResult) throw new Error('Run sequence analysis first');
          downloadFile(
            Export.hydropathyToCSV(state.sequenceResult.hydropathy),
            'text/csv',
            'enzymefold-hydropathy.csv'
          );
          showExportStatus('Hydropathy CSV downloaded');
          break;
        case 'composition-csv':
          if (!state.sequenceResult) throw new Error('Run sequence analysis first');
          downloadFile(
            Export.compositionToCSV(state.sequenceResult.composition, state.sequenceResult.length),
            'text/csv',
            'enzymefold-composition.csv'
          );
          showExportStatus('Composition CSV downloaded');
          break;
        case 'sequence-json':
          if (!state.sequenceResult) throw new Error('Run sequence analysis first');
          downloadFile(
            Export.toJSON(state.sequenceResult),
            'application/json',
            'enzymefold-sequence.json'
          );
          showExportStatus('Sequence JSON downloaded');
          break;
        case 'mutations-csv':
          if (!state.mutationResult) throw new Error('Run mutation comparison first');
          downloadFile(
            Export.mutationsToCSV(state.mutationResult.mutations),
            'text/csv',
            'enzymefold-mutations.csv'
          );
          showExportStatus('Mutations CSV downloaded');
          break;
        case 'mutation-json':
          if (!state.mutationResult) throw new Error('Run mutation comparison first');
          downloadFile(
            Export.toJSON(state.mutationResult),
            'application/json',
            'enzymefold-mutation.json'
          );
          showExportStatus('Mutation JSON downloaded');
          break;
        case 'kinetics-csv':
          if (!state.kineticsResult) throw new Error('Run kinetics simulation first');
          downloadFile(
            Export.kineticsCurveToCSV(state.kineticsResult.curve),
            'text/csv',
            'enzymefold-kinetics.csv'
          );
          showExportStatus('Kinetics CSV downloaded');
          break;
        case 'lb-csv':
          if (!state.kineticsResult) throw new Error('Run kinetics simulation first');
          downloadFile(
            Export.lineweaverBurkToCSV(state.kineticsResult.lineweaverBurk),
            'text/csv',
            'enzymefold-lineweaver-burk.csv'
          );
          showExportStatus('Lineweaver-Burk CSV downloaded');
          break;
        case 'kinetics-json':
          if (!state.kineticsResult) throw new Error('Run kinetics simulation first');
          downloadFile(
            Export.toJSON(state.kineticsResult),
            'application/json',
            'enzymefold-kinetics.json'
          );
          showExportStatus('Kinetics JSON downloaded');
          break;
        default:
          throw new Error('Unknown export type: ' + type);
      }
    } catch (err) {
      showExportStatus('Error: ' + err.message);
    }
  }

  // ---- Guided Demo ----
  function startDemo() {
    state.demoActive = true;
    state.demoStep = 0;
    show($('demo-overlay'));
    executeDemoStep();
    renderDemoStep();
  }

  function executeDemoStep() {
    const steps = Presets.getGuidedDemo();
    const step = steps[state.demoStep];
    if (!step || !step.demoAction) return;

    const action = step.demoAction;
    if (action.type === 'tab') {
      switchTab(action.tab);
    } else if (action.type === 'preset') {
      const preset = Presets.getPreset(action.presetId);
      if (!preset) return;
      state.currentPreset = preset;
      if (action.loadInto === 'sequence') {
        $('seq-input').value = preset.wildType.sequence;
        switchTab('sequence');
        analyzeSequence();
      } else if (action.loadInto === 'mutation') {
        $('wt-seq').value = preset.wildType.sequence;
        $('mut-seq').value = preset.mutant.sequence;
        const ctx = preset.activeSiteContext;
        $('is-active-site').checked = ctx.isActiveSite;
        $('is-catalytic').checked = ctx.isCatalytic;
        // Sickle cell E6V is a surface-exposed residue
        $('mutation-environment').value = preset.id === 'sickleCell' ? 'surface' : 'surface';
        switchTab('mutation');
        compareMutations();
      } else if (action.loadInto === 'kinetics') {
        const kin = preset.kinetics.wildType;
        $('vmax-input').value = kin.Vmax;
        $('km-input').value = kin.Km;
        $('kcat-input').value = kin.kcat;
        $('vmax-value').textContent = kin.Vmax;
        $('km-value').textContent = kin.Km;
        $('kcat-value').textContent = kin.kcat;
        switchTab('kinetics');
        updateKinetics();
      }
    }
  }

  function renderDemoStep() {
    const steps = Presets.getGuidedDemo();
    const step = steps[state.demoStep];
    if (!step) return endDemo();

    $('demo-step-num').textContent = step.step;
    $('demo-title').textContent = step.title;
    $('demo-description').textContent = step.description;
    $('demo-prev').style.display = state.demoStep > 0 ? '' : 'none';
    $('demo-next').textContent = state.demoStep === steps.length - 1 ? 'Finish' : 'Next';

    // Highlight target
    $all('.demo-highlight').forEach((el) => el.classList.remove('demo-highlight'));
    if (step.highlight) {
      const target = $(step.highlight);
      if (target) {
        target.classList.add('demo-highlight');
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }

  function nextDemoStep() {
    const steps = Presets.getGuidedDemo();
    if (state.demoStep >= steps.length - 1) {
      endDemo();
      return;
    }
    state.demoStep++;
    executeDemoStep();
    renderDemoStep();
  }

  function prevDemoStep() {
    if (state.demoStep > 0) {
      state.demoStep--;
      executeDemoStep();
      renderDemoStep();
    }
  }

  function endDemo() {
    state.demoActive = false;
    hide($('demo-overlay'));
    $all('.demo-highlight').forEach((el) => el.classList.remove('demo-highlight'));
  }

  // ---- Event Listeners ----
  function initEventListeners() {
    // Theme
    $('theme-toggle').addEventListener('click', toggleTheme);

    // Sequence tab
    $('analyze-btn').addEventListener('click', analyzeSequence);
    $('window-size').addEventListener('input', (e) => {
      $('window-value').textContent = e.target.value;
    });
    $('ph-input').addEventListener('input', (e) => {
      $('ph-value').textContent = parseFloat(e.target.value).toFixed(1);
    });

    // Mutation tab
    $('compare-btn').addEventListener('click', compareMutations);

    // Kinetics tab
    $('vmax-input').addEventListener('input', (e) => {
      $('vmax-value').textContent = e.target.value;
      updateKinetics();
    });
    $('km-input').addEventListener('input', (e) => {
      $('km-value').textContent = parseFloat(e.target.value).toFixed(1);
      updateKinetics();
    });
    $('kcat-input').addEventListener('input', (e) => {
      $('kcat-value').textContent = e.target.value;
      updateKinetics();
    });
    $('inhibition-type').addEventListener('change', (e) => {
      const type = e.target.value;
      const showInhibitor = type !== 'none';
      $('inhibitor-conc-group').style.display = showInhibitor ? '' : 'none';
      $('ki-group').style.display = showInhibitor ? '' : 'none';
      $('kiprime-group').style.display = type === 'mixed' ? '' : 'none';

      // Mutual exclusivity: enabling inhibition disables Hill
      if (showInhibitor && $('hill-enabled').checked) {
        $('hill-enabled').checked = false;
        $('hill-params').style.display = 'none';
        $('hill-k05-group').style.display = 'none';
        $('hill-n').disabled = false;
        $('hill-k05').disabled = false;
      }
      // Disable Hill checkbox when inhibition is active
      $('hill-enabled').disabled = showInhibitor;

      updateKinetics();
    });
    $('inhibitor-conc').addEventListener('input', (e) => {
      $('inhibitor-conc-value').textContent = parseFloat(e.target.value).toFixed(1);
      updateKinetics();
    });
    $('ki-input').addEventListener('input', (e) => {
      $('ki-value').textContent = parseFloat(e.target.value).toFixed(1);
      updateKinetics();
    });
    $('kiprime-input').addEventListener('input', (e) => {
      $('kiprime-value').textContent = parseFloat(e.target.value).toFixed(1);
      updateKinetics();
    });
    $('hill-enabled').addEventListener('change', (e) => {
      const enabled = e.target.checked;
      $('hill-params').style.display = enabled ? '' : 'none';
      $('hill-k05-group').style.display = enabled ? '' : 'none';

      // Mutual exclusivity: enabling Hill resets inhibition to none
      if (enabled && $('inhibition-type').value !== 'none') {
        $('inhibition-type').value = 'none';
        $('inhibitor-conc-group').style.display = 'none';
        $('ki-group').style.display = 'none';
        $('kiprime-group').style.display = 'none';
      }
      // Disable inhibition select when Hill is active
      $('inhibition-type').disabled = enabled;

      updateKinetics();
    });
    $('hill-n').addEventListener('input', (e) => {
      $('hill-n-value').textContent = parseFloat(e.target.value).toFixed(1);
      updateKinetics();
    });
    $('hill-k05').addEventListener('input', (e) => {
      $('hill-k05-value').textContent = parseFloat(e.target.value).toFixed(1);
      updateKinetics();
    });

    // Presets
    $('preset-close').addEventListener('click', () => hide($('preset-detail')));
    $('preset-load-seq').addEventListener('click', loadPresetIntoSequence);
    $('preset-load-mutation').addEventListener('click', loadPresetIntoMutation);
    $('preset-load-kinetics').addEventListener('click', loadPresetIntoKinetics);

    // Export
    $all('[data-export]').forEach((btn) => {
      btn.addEventListener('click', () => handleExport(btn.dataset.export));
    });

    // Demo
    $('demo-start').addEventListener('click', startDemo);
    $('demo-next').addEventListener('click', nextDemoStep);
    $('demo-prev').addEventListener('click', prevDemoStep);
    $('demo-skip').addEventListener('click', endDemo);
  }

  // ---- Service Worker ----
  function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').catch((err) => {
        console.log('SW registration failed:', err);
      });
    }
  }

  // ---- Init ----
  function init() {
    initTheme();
    initTabs();
    initEventListeners();
    renderPresets();
    updateKinetics();
    registerServiceWorker();

    // Run initial sequence analysis with the default hemoglobin sequence
    analyzeSequence();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
