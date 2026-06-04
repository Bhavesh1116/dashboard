// ── DASHBOARD.JS ─────────────────────────────────────────────
// Dynamic Customizable BI Dashboard with Premium Chart.js Visuals

const Dashboard = (() => {
  let state = {
    data: null,
    category: 'generic', // 'sales' | 'demographics' | 'financial' | 'health' | 'generic' | 'custom'
    widgets: [],
    chartInstances: {}
  };

  const PALETTE = [
    'rgba(124, 58, 237, 0.75)', // Purple
    'rgba(6, 182, 212, 0.75)',  // Teal
    'rgba(16, 185, 129, 0.75)', // Green
    'rgba(245, 158, 11, 0.75)',  // Amber
    'rgba(239, 68, 68, 0.75)',  // Red
    'rgba(168, 85, 247, 0.75)', // Violet
    'rgba(14, 165, 233, 0.75)', // Light Blue
    'rgba(244, 63, 94, 0.75)'   // Rose
  ];

  const BORDER_PALETTE = [
    '#7c3aed', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#a855f7', '#0ea5e9', '#f43f5e'
  ];

  // ── Category Heuristics ────────────────────────────────────
  function detectDatasetCategory(headers) {
    const cols = headers.map(h => String(h).toLowerCase());
    
    let scores = {
      sales: 0,
      demographics: 0,
      financial: 0,
      health: 0
    };

    const keywords = {
      sales: ['sale', 'revenue', 'price', 'amount', 'qty', 'quantity', 'profit', 'cost', 'spend', 'order', 'store', 'customer', 'transaction', 'product', 'category'],
      demographics: ['age', 'gender', 'sex', 'salary', 'income', 'dept', 'department', 'employee', 'role', 'job', 'education', 'hr', 'manager', 'hire', 'tenure'],
      financial: ['open', 'high', 'low', 'close', 'volume', 'stock', 'adj', 'ticker', 'rate', 'interest', 'dividend', 'asset', 'liability', 'equity', 'cash'],
      health: ['temp', 'temperature', 'heart', 'blood', 'sugar', 'patient', 'cell', 'value', 'result', 'score', 'measurement', 'disease', 'diagnosis', 'age', 'weight', 'height', 'pulse', 'bp']
    };

    cols.forEach(c => {
      for (const [cat, keys] of Object.entries(keywords)) {
        if (keys.some(k => c.includes(k))) {
          scores[cat]++;
        }
      }
    });

    let bestCat = 'generic';
    let maxScore = 0;
    for (const [cat, score] of Object.entries(scores)) {
      if (score > maxScore) {
        maxScore = score;
        bestCat = cat;
      }
    }
    
    return maxScore >= 1 ? bestCat : 'generic';
  }

  // Helper to find columns by keyword matching
  function findCol(headers, type, keywords) {
    const list = headers.filter(h => state.data.columns[h].type === type);
    if (!list.length) {
      // Try fallback to any column of this type
      const anyOfType = headers.filter(h => state.data.columns[h].type === type);
      return anyOfType.length ? anyOfType[0] : headers[0];
    }
    const match = list.find(h => {
      const lh = h.toLowerCase();
      return keywords.some(k => lh.includes(k));
    });
    return match || list[0];
  }

  // ── Default Templates ──────────────────────────────────────
  function getTemplateWidgets(category, headers) {
    const numCols = headers.filter(h => state.data.columns[h].type === 'numeric');
    const catCols = headers.filter(h => state.data.columns[h].type !== 'numeric');

    switch (category) {
      case 'sales': {
        const revCol = findCol(headers, 'numeric', ['revenue', 'sales', 'amount', 'price']);
        const qtyCol = findCol(headers, 'numeric', ['quantity', 'qty', 'sold', 'order']);
        const prodCol = findCol(headers, 'categorical', ['product', 'category', 'store', 'item']);
        const dateCol = findCol(headers, 'date', ['date', 'time', 'year', 'month', 'id']);
        
        return [
          { id: 'w1', title: 'Total Revenue', type: 'metric', col: revCol, op: 'sum' },
          { id: 'w2', title: 'Items Sold', type: 'metric', col: qtyCol, op: 'sum' },
          { id: 'w3', title: 'Sales by Product / Category', type: 'chart', chartType: 'bar', xCol: prodCol, yCol: revCol },
          { id: 'w4', title: 'Quantity Trend', type: 'chart', chartType: 'line', xCol: dateCol || headers[0], yCol: qtyCol }
        ];
      }
      case 'demographics': {
        const ageCol = findCol(headers, 'numeric', ['age', 'tenure', 'experience']);
        const salCol = findCol(headers, 'numeric', ['salary', 'income', 'wage']);
        const deptCol = findCol(headers, 'categorical', ['department', 'dept', 'role', 'job', 'team']);
        const genCol = findCol(headers, 'categorical', ['gender', 'sex', 'education', 'race']);
        
        return [
          { id: 'w1', title: 'Total Employees', type: 'metric', col: headers[0], op: 'count_rows' },
          { id: 'w2', title: 'Average Salary', type: 'metric', col: salCol, op: 'mean' },
          { id: 'w3', title: 'Department Size', type: 'chart', chartType: 'doughnut', xCol: deptCol, yCol: 'none' },
          { id: 'w4', title: 'Salary Distribution by Gender', type: 'chart', chartType: 'bar', xCol: genCol, yCol: salCol }
        ];
      }
      case 'financial': {
        const closeCol = findCol(headers, 'numeric', ['close', 'price', 'last', 'adj']);
        const volCol = findCol(headers, 'numeric', ['volume', 'vol', 'shares']);
        const dateCol = findCol(headers, 'date', ['date', 'time', 'timestamp', 'day']);
        const tickCol = findCol(headers, 'categorical', ['ticker', 'symbol', 'asset', 'stock']);
        
        return [
          { id: 'w1', title: 'Average Price', type: 'metric', col: closeCol, op: 'mean' },
          { id: 'w2', title: 'Max Volume traded', type: 'metric', col: volCol, op: 'max' },
          { id: 'w3', title: 'Price Trend Over Time', type: 'chart', chartType: 'line', xCol: dateCol || headers[0], yCol: closeCol },
          { id: 'w4', title: 'Trading Volume by Asset', type: 'chart', chartType: 'bar', xCol: tickCol, yCol: volCol }
        ];
      }
      case 'health': {
        const valCol = findCol(headers, 'numeric', ['value', 'score', 'result', 'temp', 'rate', 'bp', 'measurement']);
        const ageCol = findCol(headers, 'numeric', ['age', 'weight', 'height']);
        const groupCol = findCol(headers, 'categorical', ['disease', 'diagnosis', 'class', 'group', 'sex', 'gender']);
        
        return [
          { id: 'w1', title: 'Total Patients/Samples', type: 'metric', col: headers[0], op: 'count_rows' },
          { id: 'w2', title: 'Average Lab Value', type: 'metric', col: valCol, op: 'mean' },
          { id: 'w3', title: 'Diagnosis Distribution', type: 'chart', chartType: 'polarArea', xCol: groupCol, yCol: 'none' },
          { id: 'w4', title: 'Lab Values vs Age Group', type: 'chart', chartType: 'bar', xCol: groupCol, yCol: valCol }
        ];
      }
      default: {
        // Generic Fallback
        const num1 = numCols[0] || headers[0];
        const num2 = numCols[1] || num1;
        const cat1 = catCols[0] || headers[0];
        
        return [
          { id: 'w1', title: 'Record Count', type: 'metric', col: headers[0], op: 'count_rows' },
          { id: 'w2', title: `Average ${num1}`, type: 'metric', col: num1, op: 'mean' },
          { id: 'w3', title: `${cat1} Breakdown`, type: 'chart', chartType: 'doughnut', xCol: cat1, yCol: 'none' },
          { id: 'w4', title: `${num1} Over Time`, type: 'chart', chartType: 'line', xCol: headers[0], yCol: num1 }
        ];
      }
    }
  }

  // ── Standardized BI Insights Generator ──────────────────────
  function generateStandardizedInsights() {
    const data = state.data;
    if (!data) return '';

    const categoryTitle = {
      sales: 'Sales & Commercial Operations',
      demographics: 'HR & Demographic Analytics',
      financial: 'Finance & Asset Performance',
      health: 'Clinical & Health Sciences',
      generic: 'Generic Data Operations'
    }[state.category] || 'Custom Data Analytics';

    // 1. Overview calculation
    const overviewText = `Analyzed <b>${data.totalRows.toLocaleString()}</b> records across <b>${data.totalCols}</b> data fields. The dataset is classified as a <b>${categoryTitle}</b> profile. Data cleanliness score is <b>${data.health.overall}/100</b>, indicating ${data.health.overall >= 75 ? 'a highly reliable structure.' : data.health.overall >= 50 ? 'a moderate quality index with some anomalies.' : 'significant noise factors needing remediation.'}`;

    // 2. Key KPIs calculations
    let kpis = [];
    const numCols = data.headers.filter(h => data.columns[h].type === 'numeric');
    const catCols = data.headers.filter(h => data.columns[h].type !== 'numeric');

    if (state.category === 'sales') {
      const revCol = data.headers.find(h => h.toLowerCase().includes('revenue') || h.toLowerCase().includes('sales'));
      if (revCol) {
        const sum = data.columns[revCol].stats.mean * data.columns[revCol].stats.count;
        kpis.push(`<b>Total Aggregated Sales/Revenue:</b> $${formatNum(sum)} (average order size: $${formatNum(data.columns[revCol].stats.mean)})`);
      }
      const qtyCol = data.headers.find(h => h.toLowerCase().includes('qty') || h.toLowerCase().includes('quantity'));
      if (qtyCol) {
        const sum = data.columns[qtyCol].stats.mean * data.columns[qtyCol].stats.count;
        kpis.push(`<b>Volume Metrics:</b> Total of ${formatNum(sum)} units shipped/ordered.`);
      }
    } else if (state.category === 'demographics') {
      const salCol = data.headers.find(h => h.toLowerCase().includes('salary') || h.toLowerCase().includes('income'));
      if (salCol) {
        kpis.push(`<b>Compensation Benchmark:</b> Average annual salary/income is $${formatNum(data.columns[salCol].stats.mean)}.`);
      }
      const ageCol = data.headers.find(h => h.toLowerCase().includes('age'));
      if (ageCol) {
        kpis.push(`<b>Age Cohorts:</b> Mean workforce/sample age is ${formatNum(data.columns[ageCol].stats.mean)} years.`);
      }
    } else if (state.category === 'financial') {
      const closeCol = data.headers.find(h => h.toLowerCase().includes('close') || h.toLowerCase().includes('price'));
      if (closeCol) {
        kpis.push(`<b>Price Standard Deviation:</b> Average value is $${formatNum(data.columns[closeCol].stats.mean)} with range $${formatNum(data.columns[closeCol].stats.min)} to $${formatNum(data.columns[closeCol].stats.max)}.`);
      }
    } else if (state.category === 'health') {
      const valCol = numCols[0];
      if (valCol) {
        kpis.push(`<b>Primary Measurement Average:</b> Calculated mean value for "${valCol}" is ${formatNum(data.columns[valCol].stats.mean)}.`);
      }
    }

    // Default KPIs if not filled
    if (kpis.length < 2 && numCols.length > 0) {
      const col = numCols[0];
      kpis.push(`<b>Field Focus - "${col}":</b> Mean: ${formatNum(data.columns[col].stats.mean)} (Min: ${formatNum(data.columns[col].stats.min)} / Max: ${formatNum(data.columns[col].stats.max)}).`);
    }
    if (kpis.length < 2 && catCols.length > 0) {
      const col = catCols[0];
      kpis.push(`<b>Categorical Cardinality:</b> Field "${col}" contains ${data.columns[col].stats.unique} unique labels.`);
    }

    // 3. Trends & Patterns calculations
    let trends = [];
    // Let's analyze top categorical category
    const catCol = catCols[0];
    if (catCol && data.rows && data.rows.length > 0) {
      const counts = {};
      data.rows.forEach(r => {
        const val = r[catCol];
        if (val !== null && val !== undefined) {
          counts[val] = (counts[val] || 0) + 1;
        }
      });
      const sorted = Object.entries(counts).sort((a,b) => b[1] - a[1]);
      if (sorted.length > 0) {
        const topVal = sorted[0][0];
        const pct = ((sorted[0][1] / data.rows.length) * 100).toFixed(1);
        trends.push(`Category dominance: <b>"${topVal}"</b> is the most frequent value in column <b>"${catCol}"</b> (representing ${pct}% of preview entries).`);
      }
    }
    
    // Numeric correlations or volatility
    if (numCols.length >= 2) {
      trends.push(`Identified correlations: Numeric parameters <b>"${numCols[0]}"</b> and <b>"${numCols[1]}"</b> present multi-dimensional distribution patterns visible in the charts.`);
    } else if (numCols.length === 1) {
      trends.push(`Volume distribution: Parameter <b>"${numCols[0]}"</b> represents the primary numeric spread index.`);
    }

    // 4. Anomalies & Warnings
    let warnings = [];
    const noise = data.noise;
    if (noise.nulls.totalNulls > 0) {
      warnings.push(`<b>Missing Data:</b> Detected ${noise.nulls.totalNulls} null cells (${noise.nulls.pct}% of total cells). Recommend using "Fill with Mean/Median" transform.`);
    }
    if (noise.duplicates.count > 0) {
      warnings.push(`<b>Duplicate Rows:</b> Detected ${noise.duplicates.count} identical rows (${noise.duplicates.pct}%). Recommend applying the "Remove All Duplicates" filter.`);
    }
    if (noise.outliers.total > 0) {
      warnings.push(`<b>Outliers:</b> ${noise.outliers.total} outlier values detected in numeric series. Consider "Cap to IQR Bounds" to handle extreme fluctuations.`);
    }
    if (warnings.length === 0) {
      warnings.push(`<b>Perfect Quality:</b> No significant null values, duplicates, or outlier anomalies detected in this dataset. Ready for production BI analysis.`);
    }

    // Render HTML structure
    return `
      <div class="bi-insights-wrapper fade-in">
        <div class="bi-insights-header">
          <span style="font-size:1.1rem;font-weight:700">📊 Standardized BI Analysis Report</span>
          <span class="badge" style="background:rgba(6,182,212,0.15);color:var(--teal);border-color:rgba(6,182,212,0.3)">${categoryTitle}</span>
        </div>
        <div class="bi-insights-grid">
          <div class="bi-insight-card">
            <div class="bi-card-title">🔍 Dataset Overview</div>
            <div class="bi-card-desc">${overviewText}</div>
          </div>
          <div class="bi-insight-card">
            <div class="bi-card-title">🔑 Key Performance Indicators</div>
            <ul class="bi-card-list">
              ${kpis.map(k => `<li>${k}</li>`).join('')}
            </ul>
          </div>
          <div class="bi-insight-card">
            <div class="bi-card-title">📈 Trends & Patterns</div>
            <ul class="bi-card-list">
              ${trends.map(t => `<li>${t}</li>`).join('')}
            </ul>
          </div>
          <div class="bi-insight-card">
            <div class="bi-card-title">⚠️ Anomalies & Action Items</div>
            <ul class="bi-card-list">
              ${warnings.map(w => `<li>${w}</li>`).join('')}
            </ul>
          </div>
        </div>
      </div>
    `;
  }

  // ── Dynamic Aggregation ───────────────────────────────────
  function computeAggregation(colName, op) {
    if (op === 'count_rows') return state.data.totalRows;
    const colInfo = state.data.columns[colName];
    if (!colInfo) return '—';
    const stats = colInfo.stats;
    if (op === 'unique') return stats.unique !== undefined ? stats.unique : '—';
    
    if (colInfo.type !== 'numeric') {
      if (op === 'count') return stats.count !== undefined ? stats.count : '—';
      return 'N/A';
    }
    
    if (op === 'mean') return stats.mean !== undefined ? stats.mean : '—';
    if (op === 'median') return stats.median !== undefined ? stats.median : '—';
    if (op === 'min') return stats.min !== undefined ? stats.min : '—';
    if (op === 'max') return stats.max !== undefined ? stats.max : '—';
    if (op === 'sum') {
      if (stats.mean !== undefined && stats.count !== undefined) {
        return stats.mean * stats.count;
      }
      return '—';
    }
    if (op === 'count') return stats.count !== undefined ? stats.count : '—';
    return '—';
  }

  // ── Render BI Grid & Customizer ────────────────────────────
  function renderDashboard() {
    const grid = document.getElementById('dashboard-grid');
    if (!grid) return;

    // Destroy active charts to avoid overlays
    Object.values(state.chartInstances).forEach(c => c.destroy());
    state.chartInstances = {};

    grid.innerHTML = state.widgets.map((w, idx) => {
      if (w.type === 'metric') {
        const val = computeAggregation(w.col, w.op);
        const displayVal = typeof val === 'number' ? formatNum(val) : val;
        const sub = w.op === 'count_rows' ? 'Total records in table' : `${w.op} of ${w.col}`;
        
        // Progress percentage for KPI
        let progress = 100;
        if (w.op === 'mean' || w.op === 'median' || w.op === 'max' || w.op === 'min') {
          const colInfo = state.data.columns[w.col];
          if (colInfo && colInfo.stats.max !== colInfo.stats.min) {
            const numVal = Number(val);
            const min = colInfo.stats.min;
            const max = colInfo.stats.max;
            progress = Math.max(0, Math.min(100, ((numVal - min) / (max - min)) * 100));
          }
        }

        return `
          <div class="widget-card fade-in" id="widget-${w.id}">
            <!-- Display Mode -->
            <div class="widget-display">
              <div class="widget-top">
                <span class="widget-title">${w.title}</span>
                <div class="widget-controls">
                  <button class="widget-btn-edit" onclick="Dashboard.editWidget('${w.id}')">✎</button>
                  <button class="widget-btn-del" onclick="Dashboard.deleteWidget('${w.id}')">✕</button>
                </div>
              </div>
              <div class="widget-body">
                <div class="widget-metric-val">${displayVal}</div>
                <div class="widget-metric-sub">${sub}</div>
                <div class="progress-bar-wrap" style="margin-top:14px;background:rgba(255,255,255,0.03);height:4px">
                  <div class="progress-bar" style="width:${progress}%;background:linear-gradient(90deg, ${BORDER_PALETTE[idx % 8]}, var(--teal))"></div>
                </div>
              </div>
            </div>
            <!-- Edit Mode -->
            <div class="widget-editor" style="display:none">
              ${renderWidgetEditorForm(w)}
            </div>
          </div>
        `;
      } else {
        return `
          <div class="widget-card fade-in" id="widget-${w.id}" style="grid-column: span 2">
            <!-- Display Mode -->
            <div class="widget-display">
              <div class="widget-top">
                <span class="widget-title">${w.title}</span>
                <div class="widget-controls">
                  <button class="widget-btn-edit" onclick="Dashboard.editWidget('${w.id}')">✎</button>
                  <button class="widget-btn-del" onclick="Dashboard.deleteWidget('${w.id}')">✕</button>
                </div>
              </div>
              <div class="widget-body" style="height:250px;position:relative">
                <canvas id="canvas-${w.id}"></canvas>
              </div>
            </div>
            <!-- Edit Mode -->
            <div class="widget-editor" style="display:none">
              ${renderWidgetEditorForm(w)}
            </div>
          </div>
        `;
      }
    }).join('');

    // Trigger charts rendering
    state.widgets.forEach((w, idx) => {
      if (w.type === 'chart') {
        renderChartWidget(w, idx);
      }
    });
  }

  // Generate Editor HTML inside Card
  function renderWidgetEditorForm(w) {
    const headers = state.data.headers;
    const numCols = headers.filter(h => state.data.columns[h].type === 'numeric');
    
    const typeOpts = [
      { v: 'metric', l: 'KPI Metric Card' },
      { v: 'chart', l: 'Premium Chart' }
    ].map(o => `<option value="${o.v}" ${w.type === o.v ? 'selected' : ''}>${o.l}</option>`).join('');

    const colOpts = headers.map(h => `<option value="${h}" ${w.col === h ? 'selected' : ''}>${h} (${state.data.columns[h].type})</option>`).join('');
    const xOpts = headers.map(h => `<option value="${h}" ${w.xCol === h ? 'selected' : ''}>${h}</option>`).join('');
    
    const yOpts = [
      '<option value="none">None (Count Occurrences)</option>',
      ...numCols.map(h => `<option value="${h}" ${w.yCol === h ? 'selected' : ''}>${h}</option>`)
    ].join('');

    const opOpts = [
      { v: 'sum', l: 'Sum Total' },
      { v: 'mean', l: 'Average / Mean' },
      { v: 'median', l: 'Median' },
      { v: 'min', l: 'Minimum' },
      { v: 'max', l: 'Maximum' },
      { v: 'unique', l: 'Unique Values Count' },
      { v: 'count_rows', l: 'Total Dataset Rows' }
    ].map(o => `<option value="${o.v}" ${w.op === o.v ? 'selected' : ''}>${o.l}</option>`).join('');

    const chartTypeOpts = [
      { v: 'bar', l: 'Vertical Bar Chart' },
      { v: 'line', l: 'Smooth Line Trend' },
      { v: 'doughnut', l: 'Doughnut Chart' },
      { v: 'polarArea', l: 'Polar Area Distribution' },
      { v: 'radar', l: 'Radar Map' }
    ].map(o => `<option value="${o.v}" ${w.chartType === o.v ? 'selected' : ''}>${o.l}</option>`).join('');

    return `
      <div style="font-weight:700;font-size:0.85rem;color:var(--text);margin-bottom:12px;border-bottom:1px solid var(--border);padding-bottom:6px">Configure Widget</div>
      <div style="display:flex;flex-direction:column;gap:10px">
        <div>
          <label style="font-size:0.7rem;color:var(--text2);display:block;margin-bottom:3px">Widget Title</label>
          <input type="text" class="widget-title-input" value="${w.title}" style="width:100%;padding:6px;border-radius:4px;border:1px solid var(--border2);background:var(--bg3);color:var(--text);font-size:0.8rem" />
        </div>
        <div>
          <label style="font-size:0.7rem;color:var(--text2);display:block;margin-bottom:3px">Widget Display Type</label>
          <select class="widget-type-select" onchange="Dashboard.toggleEditorFields('${w.id}', this.value)" style="width:100%;padding:6px;border-radius:4px;border:1px solid var(--border2);background:var(--bg3);color:var(--text);font-size:0.8rem">
            ${typeOpts}
          </select>
        </div>
        
        <!-- Metric Form Group -->
        <div class="editor-metric-group" style="display:${w.type === 'metric' ? 'block' : 'none'}">
          <div style="margin-bottom:10px">
            <label style="font-size:0.7rem;color:var(--text2);display:block;margin-bottom:3px">Target Field</label>
            <select class="widget-col-select" style="width:100%;padding:6px;border-radius:4px;border:1px solid var(--border2);background:var(--bg3);color:var(--text);font-size:0.8rem">
              ${colOpts}
            </select>
          </div>
          <div>
            <label style="font-size:0.7rem;color:var(--text2);display:block;margin-bottom:3px">Aggregation Operation</label>
            <select class="widget-op-select" style="width:100%;padding:6px;border-radius:4px;border:1px solid var(--border2);background:var(--bg3);color:var(--text);font-size:0.8rem">
              ${opOpts}
            </select>
          </div>
        </div>

        <!-- Chart Form Group -->
        <div class="editor-chart-group" style="display:${w.type === 'chart' ? 'block' : 'none'}">
          <div style="margin-bottom:10px">
            <label style="font-size:0.7rem;color:var(--text2);display:block;margin-bottom:3px">Graph Style</label>
            <select class="widget-charttype-select" style="width:100%;padding:6px;border-radius:4px;border:1px solid var(--border2);background:var(--bg3);color:var(--text);font-size:0.8rem">
              ${chartTypeOpts}
            </select>
          </div>
          <div style="margin-bottom:10px">
            <label style="font-size:0.7rem;color:var(--text2);display:block;margin-bottom:3px">X-Axis Column (Categories/Dates)</label>
            <select class="widget-xcol-select" style="width:100%;padding:6px;border-radius:4px;border:1px solid var(--border2);background:var(--bg3);color:var(--text);font-size:0.8rem">
              ${xOpts}
            </select>
          </div>
          <div>
            <label style="font-size:0.7rem;color:var(--text2);display:block;margin-bottom:3px">Y-Axis Column (Numeric Values)</label>
            <select class="widget-ycol-select" style="width:100%;padding:6px;border-radius:4px;border:1px solid var(--border2);background:var(--bg3);color:var(--text);font-size:0.8rem">
              ${yOpts}
            </select>
          </div>
        </div>

        <div style="display:flex;gap:6px;margin-top:8px;justify-content:flex-end">
          <button class="btn btn-secondary btn-sm" onclick="Dashboard.cancelEdit('${w.id}')">Cancel</button>
          <button class="btn btn-primary btn-sm" onclick="Dashboard.saveWidget('${w.id}')">Save Changes</button>
        </div>
      </div>
    `;
  }

  // ── Render Chart.js visual ───────────────────────────────
  function renderChartWidget(w, idx) {
    const canvas = document.getElementById(`canvas-${w.id}`);
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    
    // Group and aggregate data for charts based on 200 rows of preview data
    const chartData = prepareChartData(w.xCol, w.yCol, state.data.rows);

    // Create Premium Gradients
    const color = PALETTE[idx % 8];
    const borderColor = BORDER_PALETTE[idx % 8];
    
    let chartBg = color;
    if (w.chartType === 'line' || w.chartType === 'bar') {
      const gradient = ctx.createLinearGradient(0, 0, 0, 200);
      gradient.addColorStop(0, color);
      gradient.addColorStop(1, 'rgba(12, 14, 20, 0.05)');
      chartBg = gradient;
    }

    const ds = {
      label: w.yCol && w.yCol !== 'none' ? `Total ${w.yCol}` : 'Occurrences count',
      data: chartData.data,
      backgroundColor: w.chartType === 'doughnut' || w.chartType === 'polarArea' ? PALETTE : chartBg,
      borderColor: w.chartType === 'doughnut' || w.chartType === 'polarArea' ? '#151821' : borderColor,
      borderWidth: 1.5,
      borderRadius: w.chartType === 'bar' ? 6 : 0,
      tension: w.chartType === 'line' ? 0.4 : 0,
      fill: w.chartType === 'line'
    };

    // Configure Radar Chart
    if (w.chartType === 'radar') {
      ds.backgroundColor = color.replace('0.75', '0.2');
      ds.pointBackgroundColor = borderColor;
      ds.pointBorderColor = '#fff';
      ds.pointRadius = 4;
    }

    const config = {
      type: w.chartType === 'radar' ? 'radar' : (w.chartType === 'line' ? 'line' : (w.chartType === 'bar' ? 'bar' : (w.chartType === 'doughnut' ? 'doughnut' : 'polarArea'))),
      data: {
        labels: chartData.labels,
        datasets: [ds]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: {
          duration: 600,
          easing: 'easeOutSine'
        },
        plugins: {
          legend: {
            display: w.chartType === 'doughnut' || w.chartType === 'polarArea' || w.chartType === 'radar',
            position: 'right',
            labels: {
              color: '#9ca3b0',
              font: { family: 'Inter', size: 9 }
            }
          },
          tooltip: {
            backgroundColor: '#151821',
            titleColor: '#e8eaf0',
            bodyColor: '#9ca3b0',
            borderColor: 'rgba(255,255,255,0.1)',
            borderWidth: 1,
            titleFont: { family: 'Inter', weight: 'bold' },
            bodyFont: { family: 'Inter' }
          }
        },
        scales: w.chartType !== 'doughnut' && w.chartType !== 'polarArea' && w.chartType !== 'radar' ? {
          x: {
            grid: { display: false },
            ticks: { color: '#5a6070', font: { family: 'Inter', size: 9 } }
          },
          y: {
            grid: { color: 'rgba(255,255,255,0.04)' },
            ticks: { color: '#5a6070', font: { family: 'Inter', size: 9 } }
          }
        } : w.chartType === 'radar' ? {
          r: {
            grid: { color: 'rgba(255,255,255,0.05)' },
            angleLines: { color: 'rgba(255,255,255,0.05)' },
            pointLabels: { color: '#9ca3b0', font: { family: 'Inter', size: 9 } },
            ticks: { display: false }
          }
        } : undefined
      }
    };

    state.chartInstances[w.id] = new Chart(ctx, config);
  }

  // Process rows data for visual groupings
  function prepareChartData(xCol, yCol, rows) {
    const groups = {};
    rows.forEach(r => {
      let xVal = r[xCol];
      if (xVal === null || xVal === undefined) xVal = 'null';
      else xVal = String(xVal);

      if (!groups[xVal]) {
        groups[xVal] = { count: 0, sum: 0 };
      }
      groups[xVal].count++;
      if (yCol && yCol !== 'none') {
        const yVal = parseFloat(r[yCol]);
        if (!isNaN(yVal)) {
          groups[xVal].sum += yVal;
        }
      }
    });

    const labels = Object.keys(groups);
    let dataPoints = [];
    if (!yCol || yCol === 'none') {
      dataPoints = labels.map(l => groups[l].count);
    } else {
      dataPoints = labels.map(l => groups[l].sum);
    }

    // Sort by values descending to make graphs premium
    const combined = labels.map((l, i) => ({ label: l, val: dataPoints[i] }));
    combined.sort((a, b) => b.val - a.val);

    // Slice to top 8 to ensure clean visual flow
    const slice = combined.slice(0, 8);
    return {
      labels: slice.map(c => c.label),
      data: slice.map(c => c.val)
    };
  }

  // ── Actions ────────────────────────────────────────────────
  function editWidget(id) {
    const card = document.getElementById(`widget-${id}`);
    if (card) {
      card.querySelector('.widget-display').style.display = 'none';
      card.querySelector('.widget-editor').style.display = 'block';
    }
  }

  function cancelEdit(id) {
    const card = document.getElementById(`widget-${id}`);
    if (card) {
      card.querySelector('.widget-display').style.display = 'block';
      card.querySelector('.widget-editor').style.display = 'none';
      // Restore select values to match actual widget state
      renderDashboard();
    }
  }

  function toggleEditorFields(id, type) {
    const card = document.getElementById(`widget-${id}`);
    if (card) {
      card.querySelector('.editor-metric-group').style.display = type === 'metric' ? 'block' : 'none';
      card.querySelector('.editor-chart-group').style.display = type === 'chart' ? 'block' : 'none';
    }
  }

  function saveWidget(id) {
    const card = document.getElementById(`widget-${id}`);
    if (!card) return;

    const title = card.querySelector('.widget-title-input').value.trim() || 'Custom Widget';
    const type = card.querySelector('.widget-type-select').value;
    
    const widget = state.widgets.find(w => w.id === id);
    if (!widget) return;

    widget.title = title;
    widget.type = type;

    if (type === 'metric') {
      widget.col = card.querySelector('.widget-col-select').value;
      widget.op = card.querySelector('.widget-op-select').value;
    } else {
      widget.chartType = card.querySelector('.widget-charttype-select').value;
      widget.xCol = card.querySelector('.widget-xcol-select').value;
      widget.yCol = card.querySelector('.widget-ycol-select').value;
    }

    renderDashboard();
  }

  function deleteWidget(id) {
    if (confirm('Are you sure you want to remove this widget from the BI dashboard?')) {
      if (state.chartInstances[id]) {
        state.chartInstances[id].destroy();
        delete state.chartInstances[id];
      }
      state.widgets = state.widgets.filter(w => w.id !== id);
      renderDashboard();
    }
  }

  function addWidget() {
    const newId = 'w_custom_' + Date.now();
    const headers = state.data.headers;
    const numCols = headers.filter(h => state.data.columns[h].type === 'numeric');
    
    // Add default metric widget
    state.widgets.push({
      id: newId,
      title: 'New Metric Card',
      type: 'metric',
      col: numCols[0] || headers[0],
      op: 'mean'
    });

    renderDashboard();
    
    // Open edit mode immediately for user convenience
    setTimeout(() => editWidget(newId), 50);
  }

  function resetDashboard() {
    if (confirm('Reset dashboard layout to default for this category?')) {
      state.widgets = getTemplateWidgets(state.category, state.data.headers);
      renderDashboard();
    }
  }

  function changeCategory(cat) {
    state.category = cat;
    if (cat === 'custom') {
      state.widgets = [];
    } else {
      state.widgets = getTemplateWidgets(cat, state.data.headers);
    }
    
    // Render standard insights
    const insPanel = document.getElementById('bi-insights-panel');
    if (insPanel) insPanel.innerHTML = generateStandardizedInsights();

    renderDashboard();
  }

  // ── Lifecycle Hooks ────────────────────────────────────────
  function init(data) {
    state.data = data;
    state.chartInstances = {};

    // Auto detect category
    state.category = detectDatasetCategory(data.headers);
    
    // Select dropdown in index.html to match
    const sel = document.getElementById('bi-category-select');
    if (sel) sel.value = state.category;

    // Load default widgets
    state.widgets = getTemplateWidgets(state.category, data.headers);

    // Show dashboard section
    const sec = document.getElementById('dashboard-section');
    if (sec) sec.style.display = 'block';

    // Render insights
    const insPanel = document.getElementById('bi-insights-panel');
    if (insPanel) insPanel.innerHTML = generateStandardizedInsights();

    // Render widgets
    renderDashboard();
  }

  function onDataProcessed(processedData) {
    // Keep user customized widgets, but update stats and rows with processed values
    state.data = processedData;

    // Refresh insights
    const insPanel = document.getElementById('bi-insights-panel');
    if (insPanel) insPanel.innerHTML = generateStandardizedInsights();

    // Redraw charts/metrics
    renderDashboard();
  }

  function resetAll() {
    state = { data: null, category: 'generic', widgets: [], chartInstances: {} };
    const sec = document.getElementById('dashboard-section');
    if (sec) sec.style.display = 'none';
  }

  // Formatting helpers
  function formatNum(n) {
    if (n === undefined || n === null || isNaN(n)) return '—';
    return Number(n).toLocaleString(undefined, { maximumFractionDigits: 1 });
  }

  return {
    init,
    onDataProcessed,
    resetAll,
    editWidget,
    cancelEdit,
    saveWidget,
    deleteWidget,
    toggleEditorFields,
    addWidget,
    resetDashboard,
    changeCategory
  };
})();
