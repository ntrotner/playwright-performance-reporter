import {
  entityDurationMetric,
  metricUnit,
  webVitalThresholds,
} from '@test-metrics/core';
import {
  chartJsScriptTag,
  reportContentSecurityPolicy,
} from '../helpers/platform/html-assets/index.js';
import {
  type ComparisonReport,
  type LongAnimationFrameScript,
  type RunSummary,
  type WebVitalsAttribution,
} from './comparison.interfaces.js';

/**
 * Sorting and labeling of the runs on the x-axis of the timeline chart
 */
type RunAxis = {
  sortValue: (run: RunSummary) => number;
  label: (run: RunSummary) => string;

  /**
   * Embed Chart.js instead of loading it from the CDN, defaults to true
   */
  inlineAssets?: boolean;
};

/* eslint-disable @typescript-eslint/naming-convention */
const metricLabels: Record<string, string> = {
  entityDuration: 'Duration',
  cpuProfileActiveTime: 'CPU active',
  cpuProfileIdleTime: 'CPU idle',
  cpuProfileScriptTime: 'CPU script',
  cpuProfileGarbageCollectorTime: 'CPU GC',
  cpuProfileProgramTime: 'CPU program',
  TaskDuration: 'Task time',
  ScriptDuration: 'Script time',
  JSHeapUsedSize: 'JS heap used',
  JSHeapTotalSize: 'JS heap total',
  totalNetworkRequests: 'Requests',
  totalNetworkTransferSize: 'Transferred',
  largestContentfulPaint: 'LCP',
  firstContentfulPaint: 'FCP',
  cumulativeLayoutShift: 'CLS',
  interactionToNextPaint: 'INP',
  totalBlockingTime: 'TBT',
};
/* eslint-enable @typescript-eslint/naming-convention */

/**
 * Data embedded into the visual report
 */
type EmbeddedData = {
  currentRunId: string | undefined;
  runs: Array<{id: string; label: string}>;
  steps: Array<{key: string; name: string; kind: string; attribution?: WebVitalsAttribution; scripts?: LongAnimationFrameScript[]}>;
  metrics: Array<{name: string; label: string; unit: string}>;
  thresholds: Record<string, {good: number; poor: number}>;
  bandPercentile: number;
  values: Record<string, Record<string, Array<{median: number; lower: number; upper: number; observations: number} | undefined>>>;
};

/**
 * Serialize data to be safely embedded in a script tag
 *
 * @param data serializable data
 */
function serializeForScript(data: unknown): string {
  return JSON.stringify(data)
    .replaceAll('<', String.raw`\u003C`)
    .replaceAll('\u2028', String.raw`\u2028`)
    .replaceAll('\u2029', String.raw`\u2029`);
}

/**
 * Collect the value and percentiles of every metric of every entity per run
 *
 * @param runs compared runs, sorted for the x-axis
 */
function buildValueMatrix(runs: RunSummary[]): EmbeddedData['values'] {
  const values: EmbeddedData['values'] = {};
  for (const [runIndex, run] of runs.entries()) {
    for (const [entityKey, entity] of Object.entries(run.entities)) {
      values[entityKey] ||= {};
      for (const [metric, summary] of Object.entries(entity.metrics)) {
        values[entityKey][metric] ||= runs.map(() => undefined);
        values[entityKey][metric][runIndex] = {
          median: summary.median,
          lower: summary.lower,
          upper: summary.upper,
          observations: summary.observations,
        };
      }
    }
  }

  return values;
}

/**
 * Browser side logic of the report
 */
const clientScript = String.raw`
const data = JSON.parse(document.getElementById('comparisonData').textContent);
let chart = null;

function el(tag, attributes, children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attributes || {})) {
    if (key === 'text') { node.textContent = value; } else if (key === 'class') { node.className = value; } else { node.setAttribute(key, value); }
  }
  for (const child of children || []) { node.append(child); }
  return node;
}

function formatValue(metric, value) {
  if (value === undefined || value === null || Number.isNaN(value)) { return '–'; }
  const unit = metric.unit;
  const abs = Math.abs(value);
  if (unit === 'bytes') {
    if (abs >= 1048576) { return (value / 1048576).toFixed(2) + ' MB'; }
    if (abs >= 1024) { return (value / 1024).toFixed(1) + ' KB'; }
    return value.toFixed(0) + ' B';
  }
  if (unit === 'ms') { return abs >= 1000 ? (value / 1000).toFixed(2) + ' s' : value.toFixed(1) + ' ms'; }
  if (unit === 's') { return abs < 1 ? (value * 1000).toFixed(1) + ' ms' : value.toFixed(2) + ' s'; }
  if (unit === 'score') { return value.toFixed(3); }
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function metricByName(name) {
  return data.metrics.find(function (m) { return m.name === name; });
}

function fillSelect(select, options) {
  select.replaceChildren(...options.map(function (option) {
    return el('option', {value: option.value, text: option.label});
  }));
}

function renderAttribution(step) {
  const container = document.getElementById('attribution');
  const attribution = (data.steps.find(function (candidate) { return candidate.key === step; }) || {}).attribution || {};
  const lines = [];
  if (attribution.lcp) { lines.push('LCP element: ' + (attribution.lcp.element || 'unknown') + (attribution.lcp.url ? ' (' + attribution.lcp.url + ')' : '')); }
  if (attribution.inp) { lines.push('Slowest interaction: ' + (attribution.inp.eventType || 'event') + ' on ' + (attribution.inp.target || 'unknown')); }
  if (attribution.cls) { lines.push('Largest layout shift: ' + (attribution.cls.source || 'unknown')); }
  container.replaceChildren.apply(container, lines.map(function (line) { return el('div', {text: line}); }));
  container.hidden = lines.length === 0;
}

function renderScripts(step) {
  const container = document.getElementById('scripts');
  const scripts = (data.steps.find(function (candidate) { return candidate.key === step; }) || {}).scripts || [];
  const items = scripts.map(function (script) {
    const source = (script.sourceURL || 'inline') + (script.sourceFunctionName ? ' ' + script.sourceFunctionName : '');
    return el('li', {text: source + ' via ' + (script.invoker || script.invokerType || 'unknown') + ': ' + script.duration.toFixed(1) + ' ms in ' + script.count + ' frame(s)'});
  });
  container.replaceChildren(el('div', {text: 'Slowest scripts in long animation frames of the current run:'}), el('ol', {}, items));
  container.hidden = items.length === 0;
}

function updateMetrics() {
  const step = document.getElementById('stepSelect').value;
  renderAttribution(step);
  renderScripts(step);
  const metricSelect = document.getElementById('metricSelect');
  const selected = metricSelect.value;
  const metrics = Object.keys(data.values[step] || {}).map(function (name) {
    const metric = metricByName(name);
    return {value: name, label: metric ? metric.label + ' (' + name + ')' : name};
  });
  fillSelect(metricSelect, metrics);
  metricSelect.value = metrics.some(function (m) { return m.value === selected; })
    ? selected
    : (metrics.length > 0 ? metrics[0].value : '');
  renderChart();
}

function renderSelectors() {
  const stepSelect = document.getElementById('stepSelect');
  const metricSelect = document.getElementById('metricSelect');

  fillSelect(stepSelect, data.steps.map(function (step) {
    return {value: step.key, label: step.name + (step.kind === 'test' ? ' (whole test)' : '')};
  }));

  stepSelect.addEventListener('change', updateMetrics);
  metricSelect.addEventListener('change', renderChart);

  if (data.steps.length > 0) { stepSelect.value = data.steps[0].key; }
  updateMetrics();
}

const thresholdBandsPlugin = {
  id: 'thresholdBands',
  afterDraw: function (chartInstance) {
    const metricName = document.getElementById('metricSelect').value;
    const threshold = data.thresholds[metricName];
    if (!threshold) { return; }
    const {left, right, top, bottom} = chartInstance.chartArea;
    const yAxis = chartInstance.scales.y;
    const ctx = chartInstance.ctx;
    const clamp = function (value) { return Math.min(Math.max(yAxis.getPixelForValue(value), top), bottom); };
    const goodY = clamp(threshold.good);
    const poorY = clamp(threshold.poor);
    const drawLine = function (y, color) {
      if (y <= top || y >= bottom) { return; }
      ctx.strokeStyle = color;
      ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke();
    };
    ctx.save();
    ctx.fillStyle = 'rgba(22,163,74,0.08)';
    ctx.fillRect(left, goodY, right - left, bottom - goodY);
    ctx.fillStyle = 'rgba(217,119,6,0.08)';
    ctx.fillRect(left, poorY, right - left, goodY - poorY);
    ctx.fillStyle = 'rgba(220,38,38,0.08)';
    ctx.fillRect(left, top, right - left, poorY - top);
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    drawLine(goodY, 'rgba(22,163,74,0.5)');
    drawLine(poorY, 'rgba(220,38,38,0.5)');
    ctx.restore();
  },
};

function renderChart() {
  const step = document.getElementById('stepSelect').value;
  const metricName = document.getElementById('metricSelect').value;
  const metric = metricByName(metricName);
  if (!metric) { return; }

  const entries = (data.values[step] || {})[metricName] || [];
  const values = entries.map(function (e) { return e ? e.median : null; });
  const mins = entries.map(function (e) { return e ? e.lower : null; });
  const maxs = entries.map(function (e) { return e ? e.upper : null; });
  const observations = entries.map(function (e) { return e ? e.observations : 0; });
  const currentIndex = data.runs.findIndex(function (run) { return run.id === data.currentRunId; });
  const lowerLabel = 'p' + Math.round(data.bandPercentile * 100);
  const upperLabel = 'p' + Math.round((1 - data.bandPercentile) * 100);

  const datasets = [
    {
      label: lowerLabel,
      data: mins,
      borderColor: 'transparent',
      backgroundColor: 'rgba(37,99,235,0.12)',
      pointRadius: 0,
      spanGaps: true,
      fill: '+1',
    },
    {
      label: upperLabel,
      data: maxs,
      borderColor: 'transparent',
      pointRadius: 0,
      spanGaps: true,
      fill: false,
    },
    {
      label: 'median',
      data: values,
      borderColor: '#2563eb',
      borderWidth: 2,
      pointRadius: 0,
      spanGaps: true,
      fill: false,
    },
    {
      label: 'run',
      data: values,
      showLine: false,
      borderColor: '#2563eb',
      backgroundColor: '#2563eb',
      pointRadius: values.map(function (_, i) { return i === currentIndex ? 6 : (observations[i] <= 1 ? 2 : 3); }),
      pointBackgroundColor: values.map(function (_, i) { return i === currentIndex ? '#dc2626' : '#93c5fd'; }),
      pointBorderColor: values.map(function (_, i) { return i === currentIndex ? '#dc2626' : '#2563eb'; }),
    },
  ];

  if (chart) { chart.destroy(); }
  if (typeof Chart === 'undefined') { return; }
  chart = new Chart(document.getElementById('historyChart'), {
    type: 'line',
    data: {
      labels: data.runs.map(function (run, i) { return run.label + (i === currentIndex ? ' (current)' : ''); }),
      datasets,
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: {mode: 'index', intersect: false},
      plugins: {
        legend: {labels: {filter: function (item) { return ['median', 'run'].includes(item.text); }}},
        title: {display: true, text: metric.label + ' across past runs (median with ' + lowerLabel + '/' + upperLabel + ' range)'},
        tooltip: {callbacks: {
          title: function (items) { return items.length > 0 ? data.runs[items[0].dataIndex].label : ''; },
          label: function (ctx) {
            const obs = observations[ctx.dataIndex];
            return ctx.dataset.label + ': ' + formatValue(metric, ctx.parsed.y) + ' (' + obs + ' samples)';
          },
        }},
      },
      scales: {
        x: {title: {display: true, text: 'Test runs (sorted)'}},
        y: {ticks: {callback: function (value) { return formatValue(metric, value); }}},
      },
    },
    plugins: [thresholdBandsPlugin],
  });
}

renderSelectors();
`;

/**
 * Escape text for HTML content
 *
 * @param text text to escape
 */
function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll('\'', '&#039;');
}

/**
 * Generate the visual comparison report focused on test steps
 *
 * @param report machine readable report
 * @param runs compared runs, oldest first
 * @param runAxis sorting and labeling of the runs on the x-axis
 */
export function renderComparisonHtml(report: ComparisonReport, runs: RunSummary[], runAxis: RunAxis): string {
  const sortedRuns = [...runs].toSorted((a, b) => runAxis.sortValue(a) - runAxis.sortValue(b));
  const currentRun = runs.find(run => run.id === report.currentRun?.id);

  const values = buildValueMatrix(sortedRuns);
  const metricNames = [...new Set(Object.values(values).flatMap(metrics => Object.keys(metrics)))]
    .toSorted((a, b) => Number(b === entityDurationMetric) - Number(a === entityDurationMetric) || a.localeCompare(b));

  const data: EmbeddedData = {
    currentRunId: report.currentRun?.id,
    runs: sortedRuns.map(run => ({id: run.id, label: runAxis.label(run)})),
    steps: report.steps.map(step => ({
      key: step.key, name: step.name, kind: step.kind, attribution: currentRun?.entities[step.key]?.attribution, scripts: currentRun?.entities[step.key]?.longAnimationFrameScripts,
    })),
    metrics: metricNames.map(name => ({name, label: metricLabels[name] ?? name, unit: metricUnit(name)})),
    thresholds: webVitalThresholds,
    bandPercentile: report.settings.bandPercentile,
    values,
  };

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Step Performance Comparison</title>
  ${reportContentSecurityPolicy(runAxis.inlineAssets ?? true)}
  ${chartJsScriptTag(runAxis.inlineAssets ?? true)}
  <style>
    :root {
      --bg: #f5f5f5; --panel: #ffffff; --text: #1f2937; --muted: #6b7280; --border: #e5e7eb;
    }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 20px; background: var(--bg); color: var(--text); }
    h1 { margin: 0 0 8px; font-size: 22px; }
    section { background: var(--panel); border-radius: 8px; padding: 20px; margin-bottom: 20px; box-shadow: 0 1px 3px rgba(0,0,0,0.08); }
    .controls { display: flex; gap: 16px; flex-wrap: wrap; margin-bottom: 12px; align-items: center; }
    .controls label { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: var(--muted); font-weight: 600; }
    .controls select { min-width: 220px; padding: 6px 8px; border: 1px solid var(--border); border-radius: 6px; font-size: 13px; background: #fff; }
    .chart-box { position: relative; height: 420px; }
    .conditions { margin: 0; font-size: 13px; color: var(--muted); }
    .attribution { margin-top: 12px; font-size: 13px; color: var(--muted); }
    .scripts { margin-top: 12px; font-size: 13px; color: var(--muted); }
    .scripts ol { margin: 4px 0 0; padding-left: 20px; }
  </style>
</head>
<body>
  <section>
    <h1>Step Performance Comparison</h1>
    ${report.conditions ? `<p class="conditions">Measured under: ${escapeHtml(report.conditions)}. Only runs under the same conditions are compared.</p>` : ''}
  </section>

  <section>
    <div class="controls">
      <label>Test step
        <select id="stepSelect"></select>
      </label>
      <label>Metric
        <select id="metricSelect"></select>
      </label>
    </div>
    <div class="chart-box"><canvas id="historyChart"></canvas></div>
    <div id="attribution" class="attribution" hidden></div>
    <div id="scripts" class="scripts" hidden></div>
  </section>

  <script id="comparisonData" type="application/json">${serializeForScript(data)}</script>
  <script>${clientScript}</script>
</body>
</html>`;
}
