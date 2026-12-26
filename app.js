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
    kineticsMode: 'michaelis-menten', // 'michaelis-menten' | 'inhibition' | 'hill'
    kineticsPreset: null,
    kineticsVariant: 'wildType', // 'wildType' | 'mutant'
    kineticsIsEnzyme: true,
    kineticsReference: null, // Snapshot of WT params for dashed reference overlay
    theme: 'light',
    demoStep: 0,
    demoActive: false,
  };

  // ---- DOM Helpers ----
  function $(id) { return document.getElementById(id); }
  function $all(sel) { return document.querySelectorAll(sel); }

  function show(el) { if (el) el.style.display = ''; }
  function hide(el) { if (el) el.style.display = 'none'; }

  function showInlineError(id, msg) {
    const el = $(id);
    if (!el) return;
    el.textContent = msg;
    el.className = 'inline-error error';
    show(el);
  }

  function clearInlineError(id) {
    const el = $(id);
    if (!el) return;
    el.textContent = '';
    hide(el);
  }

  function formatKmValue(val) {
    return Number(val).toFixed(2);
  }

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
    updateTakeawayBanner();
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

  // ---- Hydropathy Chart (split hydrophobic >0 and hydrophilic <0 colors) ----
  function renderHydropathyChart(svgId, hydro) {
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
    const zeroY = yScale(0);

    // Clip paths to split positive (hydrophobic) and negative (hydrophilic) regions exactly at y=0
    const defs = svgEl('defs');
    const posClipId = svgId + '-pos-clip';
    const negClipId = svgId + '-neg-clip';

    const posClip = svgEl('clipPath', { id: posClipId });
    posClip.appendChild(svgEl('rect', {
      x: margin.left, y: margin.top, width: chartW, height: Math.max(0, zeroY - margin.top),
    }));
    defs.appendChild(posClip);

    const negClip = svgEl('clipPath', { id: negClipId });
    negClip.appendChild(svgEl('rect', {
      x: margin.left, y: zeroY, width: chartW, height: Math.max(0, margin.top + chartH - zeroY),
    }));
    defs.appendChild(negClip);
    svg.appendChild(defs);

    // Background
    svg.appendChild(svgEl('rect', {
      x: margin.left, y: margin.top, width: chartW, height: chartH,
      fill: 'var(--bg-tertiary)', rx: 4,
    }));

    // Zero line
    svg.appendChild(svgEl('line', {
      x1: margin.left, y1: zeroY, x2: W - margin.right, y2: zeroY,
      stroke: 'var(--text-muted)', 'stroke-width': 1, 'stroke-dasharray': '4,4',
    }));

    // Threshold lines at +1.6 and -1.6
    for (const threshold of [1.6, -1.6]) {
      if (Math.abs(threshold) <= maxScore) {
        svg.appendChild(svgEl('line', {
          x1: margin.left, y1: yScale(threshold), x2: W - margin.right, y2: yScale(threshold),
          stroke: threshold > 0 ? 'var(--hydrophobic)' : 'var(--hydrophilic)',
          'stroke-width': 0.75, 'stroke-dasharray': '2,4', opacity: 0.45,
        }));
      }
    }

    const points = positions.map((pos, i) => `${xScale(i)},${yScale(scores[i])}`).join(' ');
    const areaPoints = `${xScale(0)},${zeroY} ` + points + ` ${xScale(positions.length - 1)},${zeroY}`;

    // Hydrophobic (>0) area and line
    const posGroup = svgEl('g', { 'clip-path': `url(#${posClipId})` });
    posGroup.appendChild(svgEl('polygon', {
      points: areaPoints,
      fill: 'var(--hydrophobic)',
      opacity: 0.18,
    }));
    posGroup.appendChild(svgEl('polyline', {
      points,
      fill: 'none',
      stroke: 'var(--hydrophobic)',
      'stroke-width': 2,
      'stroke-linejoin': 'round',
    }));
    svg.appendChild(posGroup);

    // Hydrophilic (<0) area and line
    const negGroup = svgEl('g', { 'clip-path': `url(#${negClipId})` });
    negGroup.appendChild(svgEl('polygon', {
      points: areaPoints,
      fill: 'var(--hydrophilic)',
      opacity: 0.18,
    }));
    negGroup.appendChild(svgEl('polyline', {
      points,
      fill: 'none',
      stroke: 'var(--hydrophilic)',
      'stroke-width': 2,
      'stroke-linejoin': 'round',
    }));
    svg.appendChild(negGroup);

    // Axes labels (1-indexed residue positions: 1 to N)
    const addText = (x, y, text, anchor = 'middle', size = 11) => {
      const t = svgEl('text', {
        x, y, 'text-anchor': anchor, 'font-size': size,
        fill: 'var(--text-secondary)', 'font-family': 'inherit',
      });
      t.textContent = text;
      svg.appendChild(t);
    };

    addText(margin.left / 2, margin.top + chartH / 2, 'KD', 'middle', 10);
    addText(W / 2, H - 5, 'Residue Position', 'middle', 12);
    addText(margin.left, H - margin.bottom + 18, '1', 'middle', 10);
    if (positions.length >= 10) {
      const midPos = Math.round(positions.length / 2);
      addText(xScale(midPos - 1), H - margin.bottom + 18, String(midPos), 'middle', 10);
    }
    addText(W - margin.right, H - margin.bottom + 18, String(positions.length), 'middle', 10);
    addText(margin.left - 6, yScale(maxScore) + 4, maxScore.toFixed(1), 'end', 10);
    addText(margin.left - 6, yScale(-maxScore) + 4, (-maxScore).toFixed(1), 'end', 10);
    addText(margin.left - 6, zeroY + 4, '0', 'end', 10);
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
      clearInlineError('sequence-error');
      const result = Sequence.analyzeSequence(raw, { window, pH });
      state.sequenceResult = result;
      renderSequenceResults(result);
      show($('sequence-results'));
      updateTakeawayBanner();
    } catch (err) {
      showInlineError('sequence-error', 'Error analyzing sequence: ' + err.message);
      hide($('sequence-results'));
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
      clearInlineError('mutation-error');
      const result = Sequence.compareSequences(wtSeq, mutSeq, {
        context: { isActiveSite, isCatalytic, environment, buried: environment === 'buried' },
      });
      state.mutationResult = result;
      renderMutationResults(result);
      show($('mutation-results'));
      updateTakeawayBanner();
    } catch (err) {
      showInlineError('mutation-error', 'Error comparing sequences: ' + err.message);
      hide($('mutation-results'));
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

    // Labels (1-indexed residue positions: 1 to N)
    const addText = (x, y, text, anchor = 'middle', size = 11) => {
      const t = svgEl('text', {
        x, y, 'text-anchor': anchor, 'font-size': size,
        fill: 'var(--text-secondary)', 'font-family': 'inherit',
      });
      t.textContent = text;
      svg.appendChild(t);
    };

    const len = wtHydro.positions.length;
    addText(W / 2, H - 5, 'Residue Position', 'middle', 12);
    addText(margin.left, H - margin.bottom + 18, '1', 'middle', 10);
    if (len >= 10) {
      const midPos = Math.round(len / 2);
      addText(xScale(midPos - 1, len), H - margin.bottom + 18, String(midPos), 'middle', 10);
    }
    addText(W - margin.right, H - margin.bottom + 18, String(len), 'middle', 10);
    addText(margin.left - 6, yScale(maxScore) + 4, maxScore.toFixed(1), 'end', 10);
    addText(margin.left - 6, yScale(-maxScore) + 4, (-maxScore).toFixed(1), 'end', 10);
    addText(margin.left - 6, yScale(0) + 4, '0', 'end', 10);
  }

  // ---- Kinetics Mode & Controls ----
  function syncKineticsLabelsFromInputs() {
    const vmaxVal = parseFloat($('vmax-input').value);
    const kmVal = parseFloat($('km-input').value);
    const kcatVal = parseFloat($('kcat-input').value);
    const inhConcVal = parseFloat($('inhibitor-conc').value);
    const kiVal = parseFloat($('ki-input').value);
    const kiPrimeVal = parseFloat($('kiprime-input').value);
    const hillNVal = parseFloat($('hill-n').value);
    const hillK05Val = parseFloat($('hill-k05').value);

    $('vmax-value').textContent = String(vmaxVal);
    $('km-value').textContent = formatKmValue(kmVal);
    $('kcat-value').textContent = String(kcatVal);
    $('inhibitor-conc-value').textContent = inhConcVal.toFixed(1);
    $('ki-value').textContent = kiVal.toFixed(1);
    $('kiprime-value').textContent = kiPrimeVal.toFixed(1);
    $('hill-n-value').textContent = hillNVal.toFixed(1);
    $('hill-k05-value').textContent = formatKmValue(hillK05Val);
  }

  function updateKineticsBindingUI() {
    const isNonEnzymeBinding = state.kineticsMode === 'hill' && !state.kineticsIsEnzyme;

    // Show/hide mode-specific parameter panels
    $('inhibition-controls').style.display = state.kineticsMode === 'inhibition' ? '' : 'none';
    $('hill-controls').style.display = state.kineticsMode === 'hill' ? '' : 'none';
    $('kiprime-group').style.display = $('inhibition-type').value === 'mixed' ? '' : 'none';

    // In Hill mode, K0.5 replaces Km; in non-enzyme binding (Hb), kcat is hidden (not an enzyme)
    $('km-control-group').style.display = state.kineticsMode === 'hill' ? 'none' : '';
    $('kcat-control-group').style.display = isNonEnzymeBinding ? 'none' : '';

    if (isNonEnzymeBinding) {
      $('vmax-label').textContent = 'Max O2 Sat.';
      $('vmax-unit').textContent = '%';
      $('hill-section-title').textContent = 'Cooperative Oxygen Binding (Hill Model, Non-Enzymatic)';
      $('hill-k05-label').innerHTML = 'P<sub>50</sub> (K<sub>0.5</sub>)';
      $('hill-k05-unit').textContent = 'mmHg';
      $('mm-plot-title').textContent = 'Oxygen Dissociation Curve (Hill Cooperativity)';
      $('kin-vmax-label').textContent = 'Max O2 Sat.';
      $('kin-vmax-unit').textContent = '%';
      $('kin-km-label').innerHTML = 'P<sub>50</sub> (K<sub>0.5</sub>)';
      $('kin-km-unit').textContent = 'mmHg';
      $('kin-eff-label').innerHTML = 'Hill n<sub>H</sub>';
      $('kin-eff-unit').textContent = 'cooperativity (no kcat)';
      $('kin-vatkm-label').innerHTML = 'O<sub>2</sub> Sat. at P<sub>50</sub>';
      $('kin-vatkm-unit').textContent = '%';
    } else {
      $('vmax-label').innerHTML = 'V<sub>max</sub>';
      $('vmax-unit').innerHTML = '&mu;mol/min';
      $('hill-section-title').textContent = 'Hill Cooperativity Parameters';
      $('hill-k05-label').innerHTML = 'K<sub>0.5</sub>';
      $('hill-k05-unit').textContent = 'mM';
      $('mm-plot-title').textContent = state.kineticsMode === 'hill'
        ? 'Hill Cooperativity Velocity Plot'
        : 'Michaelis-Menten Plot';
      $('kin-vmax-label').innerHTML = 'V<sub>max</sub>';
      $('kin-vmax-unit').innerHTML = '&mu;mol/min';
      $('kin-km-label').innerHTML = state.kineticsMode === 'hill' ? 'K<sub>0.5</sub>' : 'K<sub>m</sub>';
      $('kin-km-unit').textContent = 'mM';
      $('kin-eff-label').innerHTML = state.kineticsMode === 'hill' ? 'Hill n<sub>H</sub>' : 'k<sub>cat</sub>/K<sub>m</sub>';
      $('kin-eff-unit').innerHTML = state.kineticsMode === 'hill' ? 'cooperativity' : 'M<sup>-1</sup>s<sup>-1</sup>';
      $('kin-vatkm-label').innerHTML = state.kineticsMode === 'hill' ? 'v at [S]=K<sub>0.5</sub>' : 'v at [S]=K<sub>m</sub>';
      $('kin-vatkm-unit').innerHTML = '&mu;mol/min';
    }
  }

  function setKineticsMode(mode, opts = {}) {
    state.kineticsMode = mode;

    // If user manually switches away from Hill on a non-enzyme preset (Hb), return to enzyme labeling
    if (mode !== 'hill' && !state.kineticsIsEnzyme && !opts.preserveNonEnzyme) {
      state.kineticsIsEnzyme = true;
      state.kineticsPreset = null;
      hide($('kinetics-preset-bar'));
    }

    // Update segmented buttons
    $all('#kinetics-mode-selector .segment-btn').forEach((btn) => {
      const active = btn.dataset.kineticsMode === mode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    updateKineticsBindingUI();
    if (!opts.skipUpdate) updateKinetics();
  }

  function applyKineticsPreset(preset, variant = 'wildType') {
    state.kineticsPreset = preset;
    state.kineticsVariant = variant;
    const kinMeta = preset.kinetics;
    const isEnzyme = kinMeta.isEnzyme !== false;
    state.kineticsIsEnzyme = isEnzyme;

    const params = kinMeta[variant] || kinMeta.wildType;
    const wtParams = kinMeta.wildType;

    // Show contextual preset variant bar
    $('kinetics-preset-name').textContent = preset.name;
    $('kinetics-variant-wt').classList.toggle('active', variant === 'wildType');
    $('kinetics-variant-mut').classList.toggle('active', variant === 'mutant');
    show($('kinetics-preset-bar'));

    if (kinMeta.mode === 'hill' || !isEnzyme) {
      // Load into Hill Cooperativity mode (e.g., Hemoglobin HbA / HbS)
      $('vmax-input').value = params.Vmax;
      $('hill-k05').value = params.K05;
      $('hill-n').value = params.nH;
      $('km-input').value = params.K05;

      state.kineticsReference = {
        mode: 'hill',
        Vmax: wtParams.Vmax,
        K05: wtParams.K05,
        nH: wtParams.nH,
        label: variant === 'mutant' ? 'WT (HbA) reference' : 'Non-cooperative (nH=1) ref',
        useHyperbolic: variant === 'wildType',
      };

      setKineticsMode('hill', { preserveNonEnzyme: true, skipUpdate: true });
    } else {
      // Load into Michaelis-Menten enzyme mode
      $('vmax-input').value = params.Vmax;
      $('km-input').value = params.Km;
      $('kcat-input').value = params.kcat;
      $('hill-k05').value = params.Km;

      state.kineticsReference = {
        mode: 'michaelis-menten',
        Vmax: wtParams.Vmax,
        Km: wtParams.Km,
        kcat: wtParams.kcat,
        label: 'Wild-Type reference',
      };

      setKineticsMode('michaelis-menten', { skipUpdate: true });
    }

    // Always sync displayed labels from the actual effective DOM slider values
    syncKineticsLabelsFromInputs();
    updateKinetics();
  }

  function buildReferenceOverlay(activeResult, substrateRange) {
    const mode = state.kineticsMode;

    if (mode === 'inhibition') {
      // Dashed uninhibited Michaelis-Menten reference
      const refCurve = Kinetics.velocityCurve({
        Vmax: activeResult.Vmax,
        Km: activeResult.Km,
        range: substrateRange,
      });
      const refK = activeResult.Km > 0 ? activeResult.Km : 1;
      const lbMults = [0.25, 0.35, 0.5, 0.75, 1, 1.5, 2, 3, 5, 8, 10];
      const refLB = Kinetics.lineweaverBurk(
        lbMults.map((m) => refK * m),
        activeResult.Vmax,
        activeResult.Km
      );
      return {
        label: 'Uninhibited reference',
        curve: refCurve,
        lb: refLB,
      };
    }

    if (mode === 'hill') {
      const ref = state.kineticsReference;
      if (ref && ref.mode === 'hill' && !ref.useHyperbolic) {
        // Comparing mutant vs WT cooperative curve (e.g. HbS vs HbA)
        const refCurve = Kinetics.velocityCurve({
          Vmax: ref.Vmax,
          Km: ref.K05,
          hill: { K05: ref.K05, nH: ref.nH },
          range: substrateRange,
        });
        return {
          label: ref.label || 'Wild-Type reference',
          curve: refCurve,
          lb: null,
        };
      }
      // Hyperbolic non-cooperative (nH = 1) reference for same Vmax and K0.5
      const k05 = parseFloat($('hill-k05').value);
      const refCurve = Kinetics.velocityCurve({
        Vmax: activeResult.Vmax,
        Km: k05,
        range: substrateRange,
      });
      return {
        label: 'Non-cooperative (nH=1) reference',
        curve: refCurve,
        lb: null,
      };
    }

    // Michaelis-Menten mode: show dashed WT reference whenever current params differ from WT snapshot
    const ref = state.kineticsReference;
    if (ref && ref.mode === 'michaelis-menten') {
      const differs = Math.abs(ref.Vmax - activeResult.Vmax) > 1e-6 || Math.abs(ref.Km - activeResult.Km) > 1e-6;
      if (differs) {
        const refCurve = Kinetics.velocityCurve({
          Vmax: ref.Vmax,
          Km: ref.Km,
          range: substrateRange,
        });
        const refK = ref.Km > 0 ? ref.Km : 1;
        const lbMults = [0.25, 0.35, 0.5, 0.75, 1, 1.5, 2, 3, 5, 8, 10];
        const refLB = Kinetics.lineweaverBurk(
          lbMults.map((m) => refK * m),
          ref.Vmax,
          ref.Km
        );
        return {
          label: ref.label || 'Wild-Type reference',
          curve: refCurve,
          lb: refLB,
        };
      }
    }

    return null;
  }

  function updateKinetics() {
    // Always read actual effective values from inputs and display them
    syncKineticsLabelsFromInputs();

    const Vmax = parseFloat($('vmax-input').value);
    const Km = parseFloat($('km-input').value);
    const kcat = parseFloat($('kcat-input').value);
    const mode = state.kineticsMode;
    const isNonEnzymeBinding = mode === 'hill' && !state.kineticsIsEnzyme;

    let inhibition = null;
    let hill = null;
    let effectiveKm = Km;
    let effectiveKcat = isNonEnzymeBinding ? null : kcat;
    let effectiveEnzymeConc = isNonEnzymeBinding ? null : Vmax / kcat;

    if (mode === 'inhibition') {
      const inhibitionType = $('inhibition-type').value;
      inhibition = {
        type: inhibitionType,
        I: parseFloat($('inhibitor-conc').value),
        Ki: parseFloat($('ki-input').value),
      };
      if (inhibitionType === 'mixed') {
        inhibition.KiPrime = parseFloat($('kiprime-input').value);
      }
    } else if (mode === 'hill') {
      const K05 = parseFloat($('hill-k05').value);
      const nH = parseFloat($('hill-n').value);
      hill = { K05, nH };
      effectiveKm = K05;
    }

    // Scale substrate range dynamically to Km / K0.5 (and reference Km if comparing)
    let scaleK = effectiveKm;
    if (state.kineticsReference) {
      const refK = state.kineticsReference.mode === 'hill'
        ? state.kineticsReference.K05
        : state.kineticsReference.Km;
      if (refK && refK > scaleK) scaleK = refK;
    }
    const maxS = Math.max(scaleK * 6, 0.1);
    const substrateRange = [0, maxS];

    try {
      clearInlineError('kinetics-error');
      const result = Kinetics.analyzeKinetics({
        Vmax,
        Km: effectiveKm,
        kcat: effectiveKcat,
        enzymeConc: effectiveEnzymeConc,
        inhibition,
        hill,
        substrateRange,
      });
      state.kineticsResult = result;
      const refOverlay = buildReferenceOverlay(result, substrateRange);
      renderKineticsResults(result, refOverlay);
      updateModeIndicator(result);
      updateTakeawayBanner();
    } catch (err) {
      showInlineError('kinetics-error', 'Kinetics error: ' + err.message);
    }
  }

  function updateModeIndicator(result) {
    const modeName = $('kinetics-mode-name');
    const modeNote = $('kinetics-mode-note');
    if (!modeName) return;

    const model = result.activeModel;
    if (model === 'hill') {
      const nH = result.hillCoefficient;
      if (!state.kineticsIsEnzyme) {
        const variantLabel = state.kineticsVariant === 'mutant' ? 'HbS E6V' : 'HbA WT';
        modeName.textContent = 'Cooperative Oxygen-Binding Protein (' + variantLabel + ')';
        modeNote.textContent = ' | Non-enzymatic Hill model (P50 = ' + formatKmValue(result.Km) + ' mmHg, nH = ' + nH.toFixed(1) + ', no kcat)';
      } else {
        modeName.textContent = 'Hill Cooperativity';
        modeNote.textContent = nH !== 1
          ? ' (nH = ' + nH.toFixed(1) + ': sigmoidal curve, LB plot is nonlinear)'
          : ' (nH = 1.0: equivalent to Michaelis-Menten)';
      }
    } else if (model === 'inhibition') {
      const type = result.inhibition ? result.inhibition.type : '';
      modeName.textContent = 'Inhibition: ' + type.charAt(0).toUpperCase() + type.slice(1);
      modeNote.textContent = ' (dashed overlay shows uninhibited Michaelis-Menten reference)';
    } else {
      modeName.textContent = 'Michaelis-Menten';
      modeNote.textContent = state.kineticsPreset
        ? ' (' + state.kineticsPreset.name + ', ' + (state.kineticsVariant === 'mutant' ? 'Mutant' : 'Wild-Type') + ')'
        : ' (no inhibition, no cooperativity)';
    }
  }

  function renderKineticsResults(result, refOverlay) {
    const isHill = result.activeModel === 'hill';
    $('kin-vmax').textContent = result.Vmax.toFixed(1);
    $('kin-km').textContent = formatKmValue(result.Km);

    if (isHill) {
      $('kin-efficiency').textContent = result.hillCoefficient.toFixed(1);
    } else {
      $('kin-efficiency').textContent = result.catalyticEfficiency
        ? result.catalyticEfficiency.toLocaleString(undefined, { maximumFractionDigits: 0 })
        : '-';
    }
    $('kin-vatkM').textContent = result.vAtKm.toFixed(2);

    // Show/hide nonlinear LB warning
    const lbWarning = $('lb-nonlinear-warning');
    if (lbWarning) {
      lbWarning.style.display = result.lineweaverBurk.isNonlinear ? '' : 'none';
    }

    // Update legends
    const mmRefLegend = $('mm-ref-legend');
    const lbRefLegend = $('lb-ref-legend');
    if (refOverlay && refOverlay.curve) {
      $('mm-ref-label').textContent = refOverlay.label;
      show(mmRefLegend);
    } else {
      hide(mmRefLegend);
    }
    if (refOverlay && refOverlay.lb) {
      $('lb-ref-label').textContent = refOverlay.label;
      show(lbRefLegend);
    } else {
      hide(lbRefLegend);
    }

    renderMMPlot(result, refOverlay);
    renderLBPlot(result, refOverlay);
  }

  function renderMMPlot(result, refOverlay) {
    const svg = $('mm-svg');
    if (!svg) return;
    clearSvg(svg);

    const W = 800, H = 400;
    const margin = { top: 30, right: 30, bottom: 50, left: 64 };
    const chartW = W - margin.left - margin.right;
    const chartH = H - margin.top - margin.bottom;

    const { substrate, velocity } = result.curve;
    const maxS = Math.max(...substrate, 0.01);
    const refMaxV = refOverlay && refOverlay.curve ? Math.max(...refOverlay.curve.velocity) : 0;
    const maxV = Math.max(...velocity, refMaxV, result.Vmax * 1.1, 1);

    const xScale = (s) => margin.left + (s / maxS) * chartW;
    const yScale = (v) => margin.top + chartH - (v / maxV) * chartH;

    // Clip path for plot area
    const defs = svgEl('defs');
    const clip = svgEl('clipPath', { id: 'mm-plot-clip' });
    clip.appendChild(svgEl('rect', {
      x: margin.left, y: margin.top, width: chartW, height: chartH, rx: 4,
    }));
    defs.appendChild(clip);
    svg.appendChild(defs);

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

    const plotGroup = svgEl('g', { 'clip-path': 'url(#mm-plot-clip)' });

    // Vmax reference guide
    plotGroup.appendChild(svgEl('line', {
      x1: margin.left, y1: yScale(result.Vmax), x2: W - margin.right, y2: yScale(result.Vmax),
      stroke: 'var(--warning)', 'stroke-width': 1, 'stroke-dasharray': '6,4', opacity: 0.7,
    }));

    // Km / K0.5 reference guide
    plotGroup.appendChild(svgEl('line', {
      x1: xScale(result.Km), y1: margin.top, x2: xScale(result.Km), y2: margin.top + chartH,
      stroke: 'var(--warning)', 'stroke-width': 1, 'stroke-dasharray': '6,4', opacity: 0.7,
    }));

    // Dashed uninhibited / WT reference curve
    if (refOverlay && refOverlay.curve) {
      const refPts = refOverlay.curve.substrate
        .map((s, i) => `${xScale(s)},${yScale(refOverlay.curve.velocity[i])}`)
        .join(' ');
      plotGroup.appendChild(svgEl('polyline', {
        points: refPts,
        fill: 'none',
        stroke: 'var(--text-muted)',
        'stroke-width': 2,
        'stroke-dasharray': '6,4',
        'stroke-linejoin': 'round',
      }));
    }

    // Active curve
    const points = substrate.map((s, i) => `${xScale(s)},${yScale(velocity[i])}`).join(' ');
    plotGroup.appendChild(svgEl('polyline', {
      points, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2.5,
      'stroke-linejoin': 'round',
    }));

    svg.appendChild(plotGroup);

    // Labels
    const addText = (x, y, text, anchor = 'middle', size = 12) => {
      const t = svgEl('text', {
        x, y, 'text-anchor': anchor, 'font-size': size,
        fill: 'var(--text-secondary)', 'font-family': 'inherit',
      });
      t.textContent = text;
      svg.appendChild(t);
    };

    const isNonEnzymeBinding = result.activeModel === 'hill' && !state.kineticsIsEnzyme;
    const xAxisLabel = isNonEnzymeBinding ? 'pO2 (mmHg)' : '[S] (mM)';
    const yAxisLabel = isNonEnzymeBinding ? 'O2 Saturation (%)' : 'v (umol/min)';
    const kTag = isNonEnzymeBinding ? 'P50' : (result.activeModel === 'hill' ? 'K0.5' : 'Km');
    const vTag = isNonEnzymeBinding ? 'Max' : 'Vmax';

    addText(W / 2, H - 10, xAxisLabel, 'middle', 13);
    const yLabel = svgEl('text', {
      x: 16, y: margin.top + chartH / 2, 'text-anchor': 'middle', 'font-size': 13,
      fill: 'var(--text-secondary)', 'font-family': 'inherit',
      transform: `rotate(-90, 16, ${margin.top + chartH / 2})`,
    });
    yLabel.textContent = yAxisLabel;
    svg.appendChild(yLabel);

    addText(W - margin.right - 8, Math.max(margin.top + 14, yScale(result.Vmax) - 6), `${vTag}=${result.Vmax.toFixed(0)}`, 'end', 11);
    addText(Math.min(xScale(result.Km) + 6, W - margin.right - 65), margin.top + chartH - 8, `${kTag}=${formatKmValue(result.Km)}`, 'start', 11);
    addText(margin.left - 6, margin.top + 12, maxV.toFixed(0), 'end', 10);
    addText(margin.left - 6, margin.top + chartH, '0', 'end', 10);
    addText(margin.left, margin.top + chartH + 20, '0', 'middle', 10);
    addText(W - margin.right, margin.top + chartH + 20, maxS < 1 ? maxS.toFixed(2) : maxS.toFixed(1), 'middle', 10);
  }

  function renderLBPlot(result, refOverlay) {
    const svg = $('lb-svg');
    if (!svg) return;
    clearSvg(svg);

    const W = 800, H = 400;
    const margin = { top: 30, right: 30, bottom: 50, left: 68 };
    const chartW = W - margin.left - margin.right;
    const chartH = H - margin.top - margin.bottom;

    const lb = result.lineweaverBurk;
    const { points, slope, yIntercept, xIntercept, isNonlinear } = lb;
    if (points.length === 0) return;

    // Include reference LB bounds if present so both lines stay framed cleanly
    const allPoints = [...points];
    const extraX = [xIntercept];
    const extraY = [yIntercept];
    if (refOverlay && refOverlay.lb) {
      allPoints.push(...refOverlay.lb.points);
      extraX.push(refOverlay.lb.xIntercept);
      extraY.push(refOverlay.lb.yIntercept);
    }

    const xVals = allPoints.map((p) => p.x);
    const yVals = allPoints.map((p) => p.y);

    const maxPointX = Math.max(...xVals, 0.1);
    const minInterceptX = Math.min(...extraX.filter(Number.isFinite), 0);
    const maxX = maxPointX * 1.12;
    const minX = Math.min(minInterceptX * 1.2, -maxPointX * 0.25);

    const maxPointY = Math.max(...yVals, ...extraY.filter(Number.isFinite), 0.001);
    const maxY = maxPointY * 1.15;
    const minY = -maxY * 0.12;

    const xRange = maxX - minX || 1;
    const yRange = maxY - minY || 1;

    const xScale = (x) => margin.left + ((x - minX) / xRange) * chartW;
    const yScale = (y) => margin.top + chartH - ((y - minY) / yRange) * chartH;

    // Clip path so regression lines NEVER overflow the plot area
    const defs = svgEl('defs');
    const clip = svgEl('clipPath', { id: 'lb-plot-clip' });
    clip.appendChild(svgEl('rect', {
      x: margin.left, y: margin.top, width: chartW, height: chartH, rx: 4,
    }));
    defs.appendChild(clip);
    svg.appendChild(defs);

    // Background
    svg.appendChild(svgEl('rect', {
      x: margin.left, y: margin.top, width: chartW, height: chartH,
      fill: 'var(--bg-tertiary)', rx: 4,
    }));

    // Axes (x=0 and y=0)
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

    // Clipped plot group for all lines and markers
    const plotGroup = svgEl('g', { 'clip-path': 'url(#lb-plot-clip)' });

    // Dashed reference line (uninhibited or WT)
    if (refOverlay && refOverlay.lb) {
      const rlb = refOverlay.lb;
      const rStartY = rlb.slope * minX + rlb.yIntercept;
      const rEndY = rlb.slope * maxX + rlb.yIntercept;
      plotGroup.appendChild(svgEl('line', {
        x1: xScale(minX), y1: yScale(rStartY),
        x2: xScale(maxX), y2: yScale(rEndY),
        stroke: 'var(--text-muted)', 'stroke-width': 2, 'stroke-dasharray': '6,4',
      }));
    }

    if (isNonlinear) {
      // Nonlinear Hill double-reciprocal curve through actual (1/[S], 1/v) points
      const sortedPts = [...points].sort((a, b) => a.x - b.x);
      const polyPts = sortedPts.map((p) => `${xScale(p.x)},${yScale(p.y)}`).join(' ');
      plotGroup.appendChild(svgEl('polyline', {
        points: polyPts,
        fill: 'none',
        stroke: 'var(--accent)',
        'stroke-width': 2.2,
        'stroke-linejoin': 'round',
      }));
    } else {
      // Linear Lineweaver-Burk regression line (clipped strictly to plot box)
      const lineStartY = slope * minX + yIntercept;
      const lineEndY = slope * maxX + yIntercept;
      plotGroup.appendChild(svgEl('line', {
        x1: xScale(minX), y1: yScale(lineStartY),
        x2: xScale(maxX), y2: yScale(lineEndY),
        stroke: 'var(--accent)', 'stroke-width': 2.2,
      }));
    }

    // Data points
    for (const p of points) {
      plotGroup.appendChild(svgEl('circle', {
        cx: xScale(p.x), cy: yScale(p.y), r: 4,
        fill: 'var(--accent)', stroke: 'var(--bg-secondary)', 'stroke-width': 1.5,
      }));
    }

    // Intercept markers (for linear models)
    if (!isNonlinear) {
      if (xIntercept < 0 && xIntercept >= minX) {
        plotGroup.appendChild(svgEl('circle', {
          cx: xScale(xIntercept), cy: zeroY, r: 5,
          fill: 'var(--danger)',
        }));
      }
      if (yIntercept > 0 && yIntercept <= maxY) {
        plotGroup.appendChild(svgEl('circle', {
          cx: zeroX, cy: yScale(yIntercept), r: 5,
          fill: 'var(--warning)',
        }));
      }
    }

    svg.appendChild(plotGroup);

    // Labels
    const addText = (x, y, text, anchor = 'middle', size = 12) => {
      const t = svgEl('text', {
        x, y, 'text-anchor': anchor, 'font-size': size,
        fill: 'var(--text-secondary)', 'font-family': 'inherit',
      });
      t.textContent = text;
      svg.appendChild(t);
    };

    const isNonEnzymeBinding = result.activeModel === 'hill' && !state.kineticsIsEnzyme;
    addText(W / 2, H - 10, isNonEnzymeBinding ? '1/pO2 (mmHg^-1)' : '1/[S] (mM^-1)', 'middle', 13);
    const yLabel = svgEl('text', {
      x: 16, y: margin.top + chartH / 2, 'text-anchor': 'middle', 'font-size': 13,
      fill: 'var(--text-secondary)', 'font-family': 'inherit',
      transform: `rotate(-90, 16, ${margin.top + chartH / 2})`,
    });
    yLabel.textContent = isNonEnzymeBinding ? '1/Sat (%^-1)' : '1/v (min/umol)';
    svg.appendChild(yLabel);

    // Intercept / summary annotations
    if (isNonlinear) {
      addText(margin.left + 8, margin.top + 16, 'Nonlinear Hill double-reciprocal curve', 'start', 11);
      addText(W - margin.right - 8, margin.top + 16, `nH = ${result.hillCoefficient.toFixed(1)}`, 'end', 11);
    } else {
      addText(margin.left + 8, margin.top + 16, `y-int (1/Vmax) = ${yIntercept.toFixed(4)}`, 'start', 11);
      addText(margin.left + 8, margin.top + 32, `x-int (-1/Km) = ${xIntercept.toFixed(3)}`, 'start', 11);
      addText(W - margin.right - 8, margin.top + 16, `Km(app) = ${lb.apparentKm.toFixed(3)}`, 'end', 11);
      addText(W - margin.right - 8, margin.top + 32, `Vmax(app) = ${lb.apparentVmax.toFixed(1)}`, 'end', 11);
    }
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

    const loadKinBtn = $('preset-load-kinetics');
    if (loadKinBtn) {
      loadKinBtn.textContent = preset.kinetics.isEnzyme === false
        ? 'Load in Hill Binding Simulator'
        : 'Load in Kinetics Simulator';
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
    $('mutation-environment').value = state.currentPreset.id === 'sickleCell' ? 'surface' : 'buried';
    switchTab('mutation');
    compareMutations();
  }

  function loadPresetIntoKinetics() {
    if (!state.currentPreset) return;
    applyKineticsPreset(state.currentPreset, 'wildType');
    switchTab('kinetics');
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

  function showExportStatus(msg, isError = false) {
    const el = $('export-status');
    el.textContent = msg;
    el.className = isError ? 'export-status error' : 'export-status success';
    setTimeout(() => { el.className = 'export-status'; }, 3500);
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
      showExportStatus('Error: ' + err.message, true);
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
        $('mutation-environment').value = preset.id === 'sickleCell' ? 'surface' : 'buried';
        switchTab('mutation');
        compareMutations();
      } else if (action.loadInto === 'kinetics') {
        applyKineticsPreset(preset, 'wildType');
        switchTab('kinetics');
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

  // ---- Takeaway Banner ----
  function buildSequenceTakeaway(result) {
    const gravyLabel = result.gravy > 0 ? 'hydrophobic' : result.gravy < 0 ? 'hydrophilic' : 'balanced';
    return 'This ' + result.length + '-aa protein is mostly ' + gravyLabel +
      ' (GRAVY ' + result.gravy.toFixed(2) + '), pI ' + result.pI.toFixed(1) +
      ', net charge ' + result.netChargeAtPH.toFixed(1) + ' at pH ' + result.pH.toFixed(1) + '.';
  }

  function buildMutationTakeaway(result) {
    const { summary, mutations } = result;
    if (!mutations || mutations.length === 0) {
      return 'No mutations detected. The wild-type and mutant sequences are identical.';
    }
    const m = mutations[0];
    const wtName = AATable.AA_NAMES[m.wt] || m.wt;
    const mutName = AATable.AA_NAMES[m.mut] || m.mut;
    const direction = summary.netDDG > 0.3 ? 'destabilizing'
      : summary.netDDG < -0.3 ? 'stabilizing' : 'neutral';
    const countLabel = summary.totalMutations === 1 ? '1 mutation' : summary.totalMutations + ' mutations';
    const leadLabel = summary.totalMutations === 1
      ? m.wt + m.position + m.mut + ' (' + wtName + ' to ' + mutName + ')'
      : mutations.slice(0, 3).map((x) => x.wt + x.position + x.mut).join(', ') +
        (mutations.length > 3 ? ' (+' + (mutations.length - 3) + ' more)' : '');
    let sentence = leadLabel + ': ' + countLabel + ', net stability index ' +
      (summary.netDDG > 0 ? '+' : '') + summary.netDDG.toFixed(2) +
      ' (' + direction + ').';
    if (mutations.some((x) => x.surfaceHydrophobicShift)) {
      sentence += ' Surface hydrophobicity shift detected (aggregation risk).';
    }
    if (mutations.some((x) => x.disruption && x.disruption.severity === 'critical')) {
      sentence += ' Active-site disruption rated critical.';
    }
    return sentence;
  }

  function buildKineticsTakeaway(result) {
    const model = result.activeModel;
    if (model === 'hill') {
      const nH = result.hillCoefficient.toFixed(1);
      const coopLabel = result.hillCoefficient > 1 ? 'positive cooperativity'
        : result.hillCoefficient < 1 ? 'negative cooperativity' : 'non-cooperative';
      if (!state.kineticsIsEnzyme) {
        return 'Non-enzymatic Hill model: nH ' + nH + ' (' + coopLabel + '), P50 ' +
          formatKmValue(result.Km) + ' mmHg, max O2 saturation ' +
          result.Vmax.toFixed(0) + '%.';
      }
      return 'Hill model: nH ' + nH + ' (' + coopLabel + '), K0.5 ' +
        formatKmValue(result.Km) + ' mM, Vmax ' + result.Vmax.toFixed(0) + ' umol/min.';
    }
    if (model === 'inhibition') {
      const type = result.inhibition ? result.inhibition.type : '';
      const label = type.charAt(0).toUpperCase() + type.slice(1);
      const lb = result.lineweaverBurk || {};
      const appKm = Number.isFinite(lb.apparentKm) ? lb.apparentKm : result.Km;
      const appVmax = Number.isFinite(lb.apparentVmax) ? lb.apparentVmax : result.Vmax;
      return label + ' inhibition: apparent Km ' + formatKmValue(appKm) +
        ' mM, apparent Vmax ' + appVmax.toFixed(1) + ' umol/min.';
    }
    let sentence = 'Michaelis-Menten: Km ' + formatKmValue(result.Km) +
      ' mM, Vmax ' + result.Vmax.toFixed(0) + ' umol/min, v at [S]=Km ' +
      result.vAtKm.toFixed(1) + ' umol/min.';
    if (result.catalyticEfficiency !== null) {
      sentence += ' Catalytic efficiency ' +
        result.catalyticEfficiency.toLocaleString(undefined, { maximumFractionDigits: 0 }) +
        ' M^-1 s^-1.';
    }
    return sentence;
  }

  function updateTakeawayBanner() {
    const banner = $('takeaway-banner');
    const text = $('takeaway-text');
    if (!banner || !text) return;

    let sentence = '';

    if (state.currentTab === 'mutation' && state.mutationResult) {
      sentence = buildMutationTakeaway(state.mutationResult);
    } else if (state.currentTab === 'kinetics' && state.kineticsResult) {
      sentence = buildKineticsTakeaway(state.kineticsResult);
    } else if (state.sequenceResult) {
      sentence = buildSequenceTakeaway(state.sequenceResult);
    }

    if (sentence) {
      text.textContent = sentence;
      show(banner);
    } else {
      hide(banner);
    }
  }

  // ---- Event Listeners ----
  function initEventListeners() {
    // Theme
    $('theme-toggle').addEventListener('click', toggleTheme);

    // Sequence tab (live window and pH updates)
    $('analyze-btn').addEventListener('click', analyzeSequence);
    $('window-size').addEventListener('input', (e) => {
      $('window-value').textContent = e.target.value;
      analyzeSequence();
    });
    $('ph-input').addEventListener('input', (e) => {
      $('ph-value').textContent = parseFloat(e.target.value).toFixed(1);
      analyzeSequence();
    });

    // Mutation tab
    $('compare-btn').addEventListener('click', compareMutations);

    // Kinetics segmented mode selector
    $all('#kinetics-mode-selector .segment-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        setKineticsMode(btn.dataset.kineticsMode);
      });
    });

    // Kinetics preset variant toggle (WT / Mutant)
    $('kinetics-variant-wt').addEventListener('click', () => {
      if (state.kineticsPreset) applyKineticsPreset(state.kineticsPreset, 'wildType');
    });
    $('kinetics-variant-mut').addEventListener('click', () => {
      if (state.kineticsPreset) applyKineticsPreset(state.kineticsPreset, 'mutant');
    });

    // Kinetics sliders
    $('vmax-input').addEventListener('input', () => updateKinetics());
    $('km-input').addEventListener('input', () => updateKinetics());
    $('kcat-input').addEventListener('input', () => updateKinetics());
    $('inhibition-type').addEventListener('change', (e) => {
      $('kiprime-group').style.display = e.target.value === 'mixed' ? '' : 'none';
      updateKinetics();
    });
    $('inhibitor-conc').addEventListener('input', () => updateKinetics());
    $('ki-input').addEventListener('input', () => updateKinetics());
    $('kiprime-input').addEventListener('input', () => updateKinetics());
    $('hill-n').addEventListener('input', () => updateKinetics());
    $('hill-k05').addEventListener('input', () => updateKinetics());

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

    // Pre-populate Mutation Impact tab on boot with Hb WT vs HbS E6V computed
    const sicklePreset = Presets.getPreset('sickleCell');
    if (sicklePreset) {
      $('wt-seq').value = sicklePreset.wildType.sequence;
      $('mut-seq').value = sicklePreset.mutant.sequence;
      $('is-active-site').checked = sicklePreset.activeSiteContext.isActiveSite;
      $('is-catalytic').checked = sicklePreset.activeSiteContext.isCatalytic;
      $('mutation-environment').value = 'surface';
      compareMutations();
    }

    // Initialize default WT reference snapshot for Kinetics tab
    state.kineticsReference = {
      mode: 'michaelis-menten',
      Vmax: parseFloat($('vmax-input').value),
      Km: parseFloat($('km-input').value),
      kcat: parseFloat($('kcat-input').value),
      label: 'Initial WT reference',
    };
    setKineticsMode('michaelis-menten');

    registerServiceWorker();

    // Run initial sequence analysis with the default hemoglobin sequence
    analyzeSequence();

    // Render the live takeaway banner for the default view
    updateTakeawayBanner();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
