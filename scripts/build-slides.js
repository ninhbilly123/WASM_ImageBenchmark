import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const REPORTED_PATH = path.join(REPO_ROOT, 'results', 'reported-benchmark.json');
const REPRO_PATH = path.join(REPO_ROOT, 'results', 'runs', 'run-20261225-063217.json');
const MANIFEST_PATH = path.join(REPO_ROOT, 'dataset', 'manifest.json');
const OUTPUT_PDF_PATH = path.join(REPO_ROOT, 'slides.pdf');

const viInt = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });
const vi1 = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const vi2 = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function fmtInt(n) {
  return viInt.format(n);
}

function fmt1(n) {
  return vi1.format(n);
}

function fmt2(n) {
  return vi2.format(n);
}

function fmtSigned2(n) {
  const prefix = n > 0 ? '+' : n < 0 ? '−' : '';
  return `${prefix}${fmt2(Math.abs(n))}`;
}

function fmtSigned1(n) {
  const prefix = n > 0 ? '+' : n < 0 ? '−' : '';
  return `${prefix}${fmt1(Math.abs(n))}`;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function findChromeBinary() {
  const candidates = [
    process.env.CHROME_PATH,
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    'google-chrome',
    'chromium',
  ].filter(Boolean);

  for (const bin of candidates) {
    try {
      execFileSync(bin, ['--version'], { stdio: 'ignore' });
      return bin;
    } catch {
      // try next candidate
    }
  }
  throw new Error('Could not locate google-chrome or chromium binary for PDF export.');
}

function buildLatencyChartSvg(p20, p100) {
  const rows = [
    {
      group: '20 Mbps · 40 ms RTT',
      label: 'Baseline (server)',
      mode: 'server',
      compressMs: p20.summary.serverCompressMs.median,
      totalMs: p20.summary.endToEndLatencyMs.server.median,
      rangeLabel: `[${fmt1(p20.summary.endToEndLatencyMs.server.min)} – ${fmt1(p20.summary.endToEndLatencyMs.server.max)}]`,
    },
    {
      group: '20 Mbps · 40 ms RTT',
      label: 'Thay đổi (browser)',
      mode: 'browser',
      compressMs: p20.summary.browserCompressMs.median,
      totalMs: p20.summary.endToEndLatencyMs.browser.median,
      rangeLabel: `[${fmt1(p20.summary.endToEndLatencyMs.browser.min)} – ${fmt1(p20.summary.endToEndLatencyMs.browser.max)}]`,
    },
    {
      group: '100 Mbps · 5 ms RTT',
      label: 'Baseline (server)',
      mode: 'server',
      compressMs: p100.summary.serverCompressMs.median,
      totalMs: p100.summary.endToEndLatencyMs.server.median,
      rangeLabel: `[${fmt1(p100.summary.endToEndLatencyMs.server.min)} – ${fmt1(p100.summary.endToEndLatencyMs.server.max)}]`,
    },
    {
      group: '100 Mbps · 5 ms RTT',
      label: 'Thay đổi (browser)',
      mode: 'browser',
      compressMs: p100.summary.browserCompressMs.median,
      totalMs: p100.summary.endToEndLatencyMs.browser.median,
      rangeLabel: `[${fmt1(p100.summary.endToEndLatencyMs.browser.min)} – ${fmt1(p100.summary.endToEndLatencyMs.browser.max)}]`,
    },
  ];

  const svgW = 790;
  const svgH = 236;
  const labelX = 165;
  const chartW = 475;
  const maxMs = 36000;
  const scale = (ms) => (ms / maxMs) * chartW;
  const yPositions = [38, 80, 138, 180];
  const barH = 30;

  const ticks = [0, 10000, 20000, 30000];
  const gridLines = ticks
    .map((t) => {
      const x = labelX + scale(t);
      return `
        <line x1="${x.toFixed(1)}" y1="24" x2="${x.toFixed(1)}" y2="218" stroke="#dce5f0" stroke-width="1" stroke-dasharray="${t === 0 ? '' : '3 3'}" />
        <text x="${x.toFixed(1)}" y="232" text-anchor="middle" font-size="11" fill="#5b6f86">${t / 1000} s</text>
      `;
    })
    .join('');

  const groupHeaders = `
    <text x="6" y="30" font-size="11.5" font-weight="700" fill="#185bc6">CONTROLLED-20MBPS</text>
    <text x="6" y="130" font-size="11.5" font-weight="700" fill="#185bc6">FAST-100MBPS</text>
    <line x1="6" y1="117" x2="${svgW - 6}" y2="117" stroke="#e4ecf5" stroke-width="1" />
  `;

  const bars = rows
    .map((r, i) => {
      const y = yPositions[i];
      const netMs = Math.max(0, r.totalMs - r.compressMs);
      const wComp = scale(r.compressMs);
      const wNet = scale(netMs);
      const compColor = r.mode === 'server' ? '#475569' : '#185bc6';
      const netColor = r.mode === 'server' ? '#ea8c38' : '#0ea5a4';

      const compText = wComp > 72 ? `${fmt1(r.compressMs / 1000)} s` : '';
      const netText = wNet > 34 ? `${fmt1(netMs / 1000)} s` : '';

      return `
        <text x="${labelX - 10}" y="${y + 20}" text-anchor="end" font-size="13" font-weight="${r.mode === 'browser' ? '700' : '600'}" fill="${r.mode === 'browser' ? '#123a7a' : '#2c3e55'}">${escapeHtml(r.label)}</text>
        <rect x="${labelX}" y="${y}" width="${wComp.toFixed(1)}" height="${barH}" rx="4" fill="${compColor}" />
        <rect x="${(labelX + wComp).toFixed(1)}" y="${y}" width="${wNet.toFixed(1)}" height="${barH}" rx="4" fill="${netColor}" />
        ${compText ? `<text x="${(labelX + wComp / 2).toFixed(1)}" y="${y + 19}" text-anchor="middle" font-size="11.5" font-weight="700" fill="#ffffff">${compText}</text>` : ''}
        ${netText ? `<text x="${(labelX + wComp + wNet / 2).toFixed(1)}" y="${y + 19}" text-anchor="middle" font-size="11.5" font-weight="700" fill="#ffffff">${netText}</text>` : ''}
        <text x="${(labelX + wComp + wNet + 8).toFixed(1)}" y="${y + 19}" font-size="12.5" font-weight="700" fill="#142339">${fmt1(r.totalMs)} ms</text>
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${svgW} ${svgH}" width="100%" height="100%" role="img" aria-label="Biểu đồ cột chồng giải phẫu độ trễ đầu-cuối">
      ${gridLines}
      ${groupHeaders}
      ${bars}
    </svg>
  `;
}

function buildHtml(reported, repro, manifest) {
  const p20 = reported.profiles.find((p) => p.name === 'controlled-20mbps');
  const p100 = reported.profiles.find((p) => p.name === 'fast-100mbps');
  const repro20 = repro.profiles.find((p) => p.name === 'controlled-20mbps');

  if (!p20 || !p100 || !repro20) {
    throw new Error('Expected controlled-20mbps and fast-100mbps profiles in benchmark logs.');
  }

  const outputTotalBytes = p20.runs[0].outputTotalBytes;
  const minW = Math.min(...manifest.files.map((f) => f.width));
  const minH = Math.min(...manifest.files.map((f) => f.height));
  const maxW = Math.max(...manifest.files.map((f) => f.width));
  const maxH = Math.max(...manifest.files.map((f) => f.height));

  const p20NetSavedS =
    (p20.summary.endToEndLatencyMs.server.median -
      p20.summary.serverCompressMs.median -
      (p20.summary.endToEndLatencyMs.browser.median - p20.summary.browserCompressMs.median)) /
    1000;
  const p100NetSavedS =
    (p100.summary.endToEndLatencyMs.server.median -
      p100.summary.serverCompressMs.median -
      (p100.summary.endToEndLatencyMs.browser.median - p100.summary.browserCompressMs.median)) /
    1000;

  const latencySvg = buildLatencyChartSvg(p20, p100);

  const footer = (n) => `
    <footer class="slide-footer">
      <span>Seminar D5 · CSC13114 CQ2023/3</span>
      <span>github.com/ninhbilly123/WASM_ImageBenchmark</span>
      <span>Slide ${n} / 8</span>
    </footer>
  `;

  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>Seminar D5 — WebAssembly Image Compression Benchmark</title>
  <style>
    @page {
      size: 1280px 720px;
      margin: 0;
    }

    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    html, body {
      margin: 0;
      padding: 0;
      font-family: "Noto Sans", "DejaVu Sans", system-ui, sans-serif;
      color: #142339;
      background: #ffffff;
    }

    .slide {
      width: 1280px;
      height: 720px;
      position: relative;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      padding: 36px 52px 54px;
      background: #f4f7fb;
      break-after: page;
      page-break-after: always;
    }

    .slide:last-child {
      break-after: auto;
      page-break-after: auto;
    }

    .slide.dark {
      background: radial-gradient(ellipse at 92% 12%, #245688 0%, transparent 56%), #102546;
      color: #f8fbff;
    }

    .kicker {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 12.5px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #185bc6;
      margin-bottom: 6px;
    }

    .slide.dark .kicker {
      color: #92c9ff;
    }

    .slide-header {
      margin-bottom: 18px;
      border-bottom: 1px solid #d8e3f0;
      padding-bottom: 10px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 20px;
    }

    .slide.dark .slide-header {
      border-bottom-color: rgba(146, 201, 255, 0.25);
    }

    h1 {
      margin: 0;
      font-size: 40px;
      line-height: 1.13;
      letter-spacing: -0.025em;
    }

    h2 {
      margin: 0;
      font-size: 27px;
      line-height: 1.18;
      letter-spacing: -0.02em;
      color: #102546;
    }

    .slide.dark h2 {
      color: #ffffff;
    }

    h3 {
      margin: 0 0 8px;
      font-size: 16.5px;
      font-weight: 700;
      color: #102546;
    }

    .speaker-pill {
      flex: none;
      font-size: 12.5px;
      font-weight: 700;
      color: #185bc6;
      background: #e9f2ff;
      border: 1px solid #bfd7fa;
      padding: 5px 12px;
      border-radius: 999px;
    }

    .slide.dark .speaker-pill {
      color: #dbeeff;
      background: rgba(146, 201, 255, 0.14);
      border-color: rgba(146, 201, 255, 0.35);
    }

    .content {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 14px;
      min-height: 0;
    }

    .card {
      background: #ffffff;
      border: 1px solid #dce5f0;
      border-radius: 14px;
      padding: 16px 20px;
      box-shadow: 0 4px 14px rgba(16, 37, 70, 0.04);
    }

    .grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 18px;
    }

    .grid-3 {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 14px;
    }

    .mono {
      font-family: "Noto Mono", "DejaVu Sans Mono", monospace;
    }

    .muted {
      color: #53647c;
    }

    .slide-footer {
      position: absolute;
      left: 52px;
      right: 52px;
      bottom: 18px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 12px;
      color: #5b6f86;
      border-top: 1px solid #dce5f0;
      padding-top: 8px;
    }

    .slide.dark .slide-footer {
      color: #9cb8d9;
      border-top-color: rgba(146, 201, 255, 0.22);
    }

    /* Slide 1 */
    .cover-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 24px;
    }

    .brand-tag {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      font-size: 14px;
      font-weight: 700;
      color: #92c9ff;
      letter-spacing: 0.06em;
      text-transform: uppercase;
    }

    .brand-dot {
      width: 10px;
      height: 10px;
      border-radius: 999px;
      background: #53b3ff;
    }

    .question-box {
      margin-top: 22px;
      padding: 20px 24px;
      border-left: 5px solid #53b3ff;
      border-radius: 0 14px 14px 0;
      background: rgba(255, 255, 255, 0.08);
      font-size: 18.5px;
      line-height: 1.5;
      color: #f3f8ff;
      font-style: italic;
    }

    .cover-bottom {
      margin-top: auto;
      display: grid;
      grid-template-columns: 1.05fr 1.15fr;
      gap: 22px;
      align-items: stretch;
    }

    .team-box {
      background: rgba(255, 255, 255, 0.07);
      border: 1px solid rgba(146, 201, 255, 0.25);
      border-radius: 14px;
      padding: 16px 20px;
    }

    .team-box h3 {
      color: #92c9ff;
      font-size: 13px;
      letter-spacing: 0.07em;
      text-transform: uppercase;
      margin-bottom: 10px;
    }

    .team-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 7px;
      font-size: 15.5px;
    }

    .team-list li {
      display: flex;
      justify-content: space-between;
      border-bottom: 1px solid rgba(146, 201, 255, 0.14);
      padding-bottom: 5px;
    }

    .team-list li:last-child {
      border-bottom: 0;
      padding-bottom: 0;
    }

    .kpi-pair {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
    }

    .kpi-hero {
      background: rgba(14, 165, 164, 0.14);
      border: 1px solid rgba(94, 234, 212, 0.35);
      border-radius: 14px;
      padding: 16px 18px;
      display: flex;
      flex-direction: column;
      justify-content: center;
    }

    .kpi-hero.blue {
      background: rgba(59, 130, 246, 0.18);
      border-color: rgba(147, 197, 253, 0.4);
    }

    .kpi-hero .num {
      font-size: 40px;
      font-weight: 800;
      line-height: 1.05;
      color: #7bf1d9;
      font-variant-numeric: tabular-nums;
    }

    .kpi-hero.blue .num {
      color: #93c5fd;
    }

    .kpi-hero .lbl {
      margin-top: 6px;
      font-size: 14.5px;
      font-weight: 700;
      color: #ffffff;
    }

    .kpi-hero .sub {
      margin-top: 4px;
      font-size: 12.5px;
      color: #cfe3fb;
    }

    /* Slide 2 flows */
    .flow-lane {
      display: grid;
      grid-template-columns: 165px 1fr;
      align-items: center;
      gap: 14px;
      padding: 13px 16px;
      border-radius: 12px;
      border: 1px solid #d8e3f0;
      background: #ffffff;
    }

    .flow-lane.browser {
      background: #f0f6ff;
      border-color: #9fc2f5;
    }

    .lane-badge {
      font-weight: 800;
      font-size: 15px;
      color: #102546;
    }

    .lane-badge small {
      display: block;
      font-weight: 600;
      font-size: 12px;
      color: #53647c;
      margin-top: 2px;
    }

    .flow-steps {
      display: grid;
      grid-template-columns: 1fr 22px 1.25fr 22px 1.25fr 22px 0.85fr;
      align-items: center;
      gap: 4px;
    }

    .step-box {
      padding: 10px 10px;
      border-radius: 9px;
      text-align: center;
      font-size: 13.5px;
      font-weight: 700;
      line-height: 1.3;
      border: 1px solid #cbd9ea;
      background: #f8fbff;
      color: #142339;
    }

    .step-box.net-heavy {
      background: #fff4e6;
      border-color: #f3b574;
      color: #8a4308;
    }

    .step-box.net-light {
      background: #e6f8f7;
      border-color: #6cd3ce;
      color: #0b5d5c;
    }

    .step-box.wasm {
      background: #185bc6;
      border-color: #185bc6;
      color: #ffffff;
    }

    .step-box.wasm.server {
      background: #334e68;
      border-color: #334e68;
    }

    .step-box.ok {
      background: #ecfdf5;
      border-color: #6ee7b7;
      color: #065f46;
    }

    .arrow {
      text-align: center;
      font-size: 18px;
      font-weight: 800;
      color: #6b819c;
    }

    .fixed-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
    }

    .fixed-item {
      background: #ffffff;
      border: 1px solid #dce5f0;
      border-radius: 11px;
      padding: 12px 14px;
    }

    .fixed-item > strong {
      display: block;
      font-size: 14px;
      color: #185bc6;
      margin-bottom: 4px;
    }

    .fixed-item p {
      margin: 0;
      font-size: 13.5px;
      line-height: 1.4;
      color: #253852;
    }

    /* Tables */
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 14px;
      font-variant-numeric: tabular-nums;
    }

    th {
      background: #102546;
      color: #ffffff;
      font-weight: 700;
      text-align: left;
      padding: 9px 11px;
      font-size: 13px;
    }

    td {
      padding: 8px 11px;
      border-bottom: 1px solid #e2eaf3;
      color: #142339;
    }

    tr:nth-child(even) td {
      background: #f8fbff;
    }

    .delta-good {
      color: #047857;
      font-weight: 800;
    }

    .tag {
      display: inline-block;
      font-size: 12px;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 6px;
      background: #e9f2ff;
      color: #185bc6;
    }

    .tag.alt {
      background: #eef2f6;
      color: #334e68;
    }

    /* Slide 4 Terminal & JSON */
    .terminal {
      background: #0d1b2e;
      color: #e2eeff;
      border-radius: 12px;
      padding: 14px 15px;
      font-family: "Noto Mono", "DejaVu Sans Mono", monospace;
      font-size: 11px;
      line-height: 1.52;
      border: 1px solid #243b5a;
      white-space: pre-wrap;
    }

    .terminal .cmd {
      color: #7bf1d9;
      font-weight: 700;
    }

    .terminal .dim {
      color: #8ba3c2;
    }

    .terminal .hi {
      color: #ffd166;
    }

    /* Slide 5 layout */
    .chart-row {
      display: grid;
      grid-template-columns: 1.85fr 1fr;
      gap: 16px;
      flex: 1;
      min-height: 0;
    }

    .legend {
      display: flex;
      flex-wrap: wrap;
      gap: 14px;
      font-size: 12px;
      color: #334e68;
      margin-bottom: 6px;
    }

    .legend span {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-weight: 600;
    }

    .swatch {
      width: 12px;
      height: 12px;
      border-radius: 3px;
      display: inline-block;
    }

    /* Bullet lists */
    ul.clean {
      margin: 0;
      padding-left: 18px;
      display: grid;
      gap: 7px;
      font-size: 14px;
      line-height: 1.42;
    }

    ul.clean li strong {
      color: #102546;
    }

    /* Cost & recommendation cards */
    .cost-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }

    .cost-card {
      background: #f8fbff;
      border: 1px solid #d5e2f2;
      border-radius: 10px;
      padding: 11px 13px;
    }

    .cost-card > strong {
      display: block;
      font-size: 13.5px;
      color: #102546;
      margin-bottom: 4px;
    }

    .cost-card p {
      margin: 0;
      font-size: 12.8px;
      line-height: 1.42;
      color: #3a4f69;
    }

    .cost-card p strong {
      color: #102546;
    }

    .rec-box {
      border-radius: 12px;
      padding: 14px 16px;
      border: 1px solid;
    }

    .rec-box.use {
      background: #ecfdf5;
      border-color: #6ee7b7;
    }

    .rec-box.avoid {
      background: #fef3f2;
      border-color: #fda29b;
    }

    .rec-box h3 {
      margin-bottom: 7px;
      font-size: 15.5px;
    }

    .rec-box.use h3 {
      color: #065f46;
    }

    .rec-box.avoid h3 {
      color: #912018;
    }

    .limit-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 9px;
    }

    .limit-list li {
      display: grid;
      grid-template-columns: 26px 1fr;
      gap: 10px;
      align-items: start;
      font-size: 13.8px;
      line-height: 1.4;
    }

    .limit-num {
      width: 24px;
      height: 24px;
      border-radius: 999px;
      background: #e9f2ff;
      color: #185bc6;
      font-weight: 800;
      font-size: 12.5px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-top: 1px;
    }

    /* Slide 8 dark cards */
    .dark-card {
      background: rgba(255, 255, 255, 0.07);
      border: 1px solid rgba(146, 201, 255, 0.25);
      border-radius: 14px;
      padding: 18px 20px;
    }

    .dark-card h3 {
      color: #92c9ff;
      font-size: 15px;
      margin-bottom: 10px;
    }

    .source-list {
      margin: 0;
      padding-left: 16px;
      display: grid;
      gap: 7px;
      font-size: 13px;
      line-height: 1.38;
      color: #e4f0ff;
    }

    .source-list strong {
      color: #ffffff;
    }

    .source-list span {
      color: #9cb8d9;
      white-space: nowrap;
    }
  </style>
</head>
<body>

  <!-- ==================== SLIDE 1 ==================== -->
  <section class="slide dark">
    <div class="cover-top">
      <div class="brand-tag"><span class="brand-dot"></span> Seminar D5 · CSC13114 CQ2023/3</div>
      <div class="speaker-pill">Phạm An Ninh · Mở đầu</div>
    </div>

    <h1>Nén ảnh WebAssembly trên trình duyệt<br />hay trên máy chủ Node.js?</h1>

    <div class="question-box">
      “For a fixed batch of 10 high-resolution JPEGs (~50 MB), how do upload payload (MB) and submit-to-server-confirmation latency (ms) change when the same WebAssembly compression pipeline runs in the browser before upload instead of on the Node.js server after upload, under controlled network conditions?”
    </div>

    <div class="cover-bottom">
      <div class="team-box">
        <h3>Thành viên thực hiện</h3>
        <ul class="team-list">
          <li><span>Nguyễn Nhật Duy</span><span class="mono">23120244</span></li>
          <li><span>Huỳnh Đăng Khoa</span><span class="mono">23120285</span></li>
          <li><span>Phạm An Ninh</span><span class="mono">23120314</span></li>
        </ul>
      </div>

      <div class="kpi-pair">
        <div class="kpi-hero">
          <div class="num">${fmtSigned2(p20.summary.uploadPayloadMB.deltaPercent)}%</div>
          <div class="lbl">Dung lượng tải lên (MB)</div>
          <div class="sub">${fmt2(p20.summary.uploadPayloadMB.server.median)} → ${fmt2(p20.summary.uploadPayloadMB.browser.median)} MB (khớp SHA-256 5/5 cặp)</div>
        </div>
        <div class="kpi-hero blue">
          <div class="num">${fmtSigned2(p20.summary.endToEndLatencyMs.deltaPercent)}%</div>
          <div class="lbl">Độ trễ đầu-cuối (20 Mbps)</div>
          <div class="sub">${fmt1(p20.summary.endToEndLatencyMs.server.median / 1000)} s → ${fmt1(p20.summary.endToEndLatencyMs.browser.median / 1000)} s (median 5 cặp)</div>
        </div>
      </div>
    </div>

    ${footer(1)}
  </section>

  <!-- ==================== SLIDE 2 ==================== -->
  <section class="slide">
    <div class="slide-header">
      <div>
        <div class="kicker">Phương pháp &amp; Cô lập biến</div>
        <h2>Baseline, Thay đổi &amp; Các yếu tố giữ cố định</h2>
      </div>
      <div class="speaker-pill">Nguyễn Nhật Duy</div>
    </div>

    <div class="content">
      <div class="flow-lane">
        <div class="lane-badge">
          Baseline (<span class="mono">server</span>)
          <small>Nén trên máy chủ sau upload</small>
        </div>
        <div class="flow-steps">
          <div class="step-box">10 JPEG gốc<br /><span class="mono">${fmt2(reported.dataset.inputTotalMB)} MB</span></div>
          <div class="arrow">→</div>
          <div class="step-box net-heavy">Upload 1 HTTP POST<br /><span class="mono">${fmt2(p20.summary.uploadPayloadMB.server.median)} MB</span></div>
          <div class="arrow">→</div>
          <div class="step-box wasm server">Node.js nén Wasm<br /><span class="mono">@jsquash/jpeg · q=75</span></div>
          <div class="arrow">→</div>
          <div class="step-box ok">Lưu 10 tệp<br />200 OK JSON</div>
        </div>
      </div>

      <div class="flow-lane browser">
        <div class="lane-badge">
          Thay đổi (<span class="mono">browser</span>)
          <small>Nén trên trình duyệt trước upload</small>
        </div>
        <div class="flow-steps">
          <div class="step-box">10 JPEG gốc<br /><span class="mono">${fmt2(reported.dataset.inputTotalMB)} MB</span></div>
          <div class="arrow">→</div>
          <div class="step-box wasm">Browser nén Wasm<br /><span class="mono">@jsquash/jpeg · q=75</span></div>
          <div class="arrow">→</div>
          <div class="step-box net-light">Upload 1 HTTP POST<br /><span class="mono">${fmt2(p20.summary.uploadPayloadMB.browser.median)} MB</span></div>
          <div class="arrow">→</div>
          <div class="step-box ok">Lưu 10 tệp<br />200 OK JSON</div>
        </div>
      </div>

      <div class="card" style="padding: 14px 18px; flex: 1;">
        <h3 style="margin-bottom: 10px;">6 yếu tố giữ cố định tuyệt đối (chỉ đổi duy nhất vị trí chạy Wasm)</h3>
        <div class="fixed-grid">
          <div class="fixed-item">
            <strong>1. Cùng bản build Wasm</strong>
            <p>Ghim <span class="mono">@jsquash/jpeg@1.6.0</span> trong <span class="mono">shared/codec.js</span>; dùng chung <span class="mono">mozjpeg_dec/enc.wasm</span> (${fmtInt(reported.environment.wasmBinaryBytes)} B).</p>
          </div>
          <div class="fixed-item">
            <strong>2. Cùng đường xử lý</strong>
            <p><span class="mono">decode → encode</span> với <span class="mono">quality: 75</span>. Không dùng <span class="mono">createImageBitmap</span> hay <span class="mono">&lt;canvas&gt;</span> ở trình duyệt.</p>
          </div>
          <div class="fixed-item">
            <strong>3. Tuần tự &amp; cố định thứ tự</strong>
            <p><span class="mono">concurrency = 1</span>, xử lý đúng thứ tự <span class="mono">01.jpg → 10.jpg</span> trên cả hai môi trường.</p>
          </div>
          <div class="fixed-item">
            <strong>4. Pre-warm đối xứng</strong>
            <p>Gọi <span class="mono">initCodec()</span> (kèm warm-up 1×1 px) ở cả server &amp; browser trước khi bấm giờ; tách chi phí khởi tạo riêng.</p>
          </div>
          <div class="fixed-item">
            <strong>5. Cùng cách đóng gói HTTP</strong>
            <p>1 request <span class="mono">POST /api/benchmark</span> dạng <span class="mono">multipart/form-data</span>; server đếm byte trực tiếp trên raw stream.</p>
          </div>
          <div class="fixed-item">
            <strong>6. Cùng mốc kết thúc</strong>
            <p>Chỉ trả <span class="mono">HTTP 200 OK</span> sau khi ghi xong đủ 10 ảnh nén xuống <span class="mono">tmp/uploads/</span> và tính <span class="mono">sha256</span>.</p>
          </div>
        </div>
      </div>
    </div>

    ${footer(2)}
  </section>

  <!-- ==================== SLIDE 3 ==================== -->
  <section class="slide">
    <div class="slide-header">
      <div>
        <div class="kicker">Dữ liệu &amp; Thiết kế thực nghiệm</div>
        <h2>Bộ ảnh chuẩn, Giả lập mạng CDP &amp; Kiểm chứng đầu ra</h2>
      </div>
      <div class="speaker-pill">Nguyễn Nhật Duy</div>
    </div>

    <div class="content">
      <div class="grid-2" style="flex: 1;">
        <div class="card" style="display: flex; flex-direction: column; justify-content: space-between;">
          <div>
            <h3>Bộ ảnh cố định (<span class="mono">dataset/manifest.json</span>)</h3>
            <ul class="clean">
              <li><strong>Số lượng &amp; dung lượng:</strong> <strong>${manifest.fileCount} ảnh JPEG</strong> độ phân giải cao (<span class="mono">01.jpg → 10.jpg</span>), tổng <strong>${fmtInt(manifest.totalBytes)} B (${fmt2(manifest.totalMB)} MB)</strong>.</li>
              <li><strong>Độ phân giải thực tế:</strong> Từ <span class="mono">${fmtInt(minW)}×${fmtInt(minH)}</span> đến <span class="mono">${fmtInt(maxW)}×${fmtInt(maxH)}</span> px (4,50–5,38 MB/ảnh).</li>
              <li><strong>Nguồn &amp; bản quyền:</strong> Wikimedia Commons (<span class="mono">CC BY 3.0</span>, <span class="mono">CC BY-SA 3.0/4.0</span>, <span class="mono">Public domain</span>), ghi rõ tác giả, URL và checksum từng ảnh.</li>
              <li><strong>Toàn vẹn dữ liệu:</strong> Script tự kiểm tra khớp <span class="mono">bytes</span> và <span class="mono">sha256</span> của cả 10 tệp trước khi chạy benchmark.</li>
            </ul>
          </div>

          <div style="margin-top: 14px; background: #ecfdf5; border: 1px solid #6ee7b7; border-radius: 10px; padding: 12px 14px;">
            <strong style="color: #065f46; font-size: 14px; display: block; margin-bottom: 4px;">✓ Kiểm chứng đầu ra tương đương 100%</strong>
            <div style="font-size: 13.5px; color: #064e3b; line-height: 1.4;">
              Đầu ra 10 ảnh sau nén đạt <strong>${fmtInt(outputTotalBytes)} B</strong> ở cả hai luồng; <strong>khớp từng bit SHA-256 trên 5/5 cặp</strong> ở cả hai cấu hình mạng (<span class="mono">sha256Parity.allMatched: true</span>).
            </div>
          </div>
        </div>

        <div class="card" style="display: flex; flex-direction: column; gap: 14px;">
          <div>
            <h3>2 cấu hình mạng bằng code (Playwright + CDP)</h3>
            <p class="muted" style="margin: 0 0 8px; font-size: 13.5px;">Áp dụng <span class="mono">Network.emulateNetworkConditions</span> ngay trong <span class="mono">npm run measure</span>:</p>
            <table>
              <thead>
                <tr>
                  <th>Cấu hình</th>
                  <th>Up / Down</th>
                  <th>RTT</th>
                  <th>Vai trò</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td class="mono"><strong>controlled-20mbps</strong></td>
                  <td>20 Mbps (<span class="mono">2,5 MB/s</span>)</td>
                  <td>40 ms</td>
                  <td><span class="tag">Chính</span></td>
                </tr>
                <tr>
                  <td class="mono"><strong>fast-100mbps</strong></td>
                  <td>100 Mbps (<span class="mono">12,5 MB/s</span>)</td>
                  <td>5 ms</td>
                  <td><span class="tag alt">Mở rộng</span></td>
                </tr>
              </tbody>
            </table>
          </div>

          <div>
            <h3>Quy trình chống nhiễu &amp; định nghĩa chỉ số</h3>
            <ul class="clean">
              <li><strong>5 cặp xen kẽ mỗi cấu hình:</strong> Cặp lẻ <span class="mono">server → browser</span>, cặp chẵn <span class="mono">browser → server</span> để phân bổ đều nhiệt CPU/tải nền.</li>
              <li><strong>Payload (<span class="mono">MB</span>):</strong> Đếm byte raw HTTP body tại server; quy đổi thập phân <span class="mono">1 MB = 1.000.000 B</span>.</li>
              <li><strong>Độ trễ (<span class="mono">ms</span>):</strong> Đo bằng <span class="mono">performance.now()</span> từ lúc bấm gửi đến khi nhận JSON <span class="mono">ok: true</span>. Báo cáo <strong>median</strong>, <strong>[min, max]</strong> và <strong>browser − server</strong>.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>

    ${footer(3)}
  </section>

  <!-- ==================== SLIDE 4 ==================== -->
  <section class="slide">
    <div class="slide-header">
      <div>
        <div class="kicker">Thực thi tự động &amp; Kiểm chứng</div>
        <h2>Minh họa chạy <span class="mono">npm run measure</span> &amp; Log nguồn</h2>
      </div>
      <div class="speaker-pill">Huỳnh Đăng Khoa</div>
    </div>

    <div class="content">
      <div class="grid-2" style="flex: 1;">
        <div style="display: flex; flex-direction: column; gap: 12px;">
          <div class="terminal"><span class="cmd">$ npm run measure -- --profiles controlled-20mbps,fast-100mbps --save-reported</span>
<span class="dim">[measure] Verified 10/10 dataset JPEGs (49,612,481 B)</span>
<span class="dim">[measure] Server ready (pre-warm 13.6 ms, wasm 417,994 B)</span>
<span class="dim">[measure] Browser ready (Chromium 161.0.8219.4, pre-warm 21.3 ms)</span>

<span class="hi">--- controlled-20mbps (2.5 MB/s, RTT 40 ms) ---</span>
  [pair 1/5 #1] server  -&gt; 49.61 MB | 33716.10 ms | S:13272.2 ms
  [pair 1/5 #2] browser -&gt;  7.24 MB | 15838.10 ms | B:12814.3 ms
  [pair 2/5 #1] browser -&gt;  7.24 MB | 15876.50 ms | B:12846.8 ms
  [pair 2/5 #2] server  -&gt; 49.61 MB | 34045.80 ms | S:13639.9 ms
  ... (5/5 pairs SHA-256 matched · 7,242,131 B output)

<span class="cmd">[measure] Saved run log -&gt; results/runs/run-20261225-032453.json</span>
<span class="cmd">[measure] Updated official -&gt; results/reported-benchmark.json</span></div>

          <div class="card" style="padding: 12px 16px; background: #f0f6ff; border-color: #a9c8f4;">
            <strong style="font-size: 13.5px; color: #123a7a; display: block; margin-bottom: 4px;">Chế độ quay minh họa trực quan trong video</strong>
            <div style="font-size: 13px; color: #243b5a; line-height: 1.4;">
              Chạy <span class="mono">npm run measure -- --headed --pairs 1</span> mở trực tiếp cửa sổ Chromium điều khiển giao diện <span class="mono">demo/</span>, nạp 10 ảnh, tự chuyển chế độ và lưu log mới trong <span class="mono">results/runs/</span> mà <strong>không ghi đè</strong> log chính thức.
            </div>
          </div>
        </div>

        <div style="display: flex; flex-direction: column; gap: 12px;">
          <div class="terminal" style="font-size: 11.7px;"><span class="dim">// results/reported-benchmark.json (trích cấu trúc thực tế)</span>
{
  "environment": {
    "os": "Linux 7.3.9-300.fc45.x86_64 (x64)",
    "cpu": "12th Gen Intel(R) Core(TM) i7-12650H",
    "nodeVersion": "v22.23.4",
    "browserVersion": "Chromium 161.0.8219.4",
    "codecPackage": "@jsquash/jpeg@1.6.0",
    "wasmBinaryBytes": 417994,
    "serverCodecInitMs": 13.6, "browserCodecInitMs": 21.3
  },
  "profiles": [
    { "name": "controlled-20mbps", "pairs": 5,
      "sha256Parity": { "matchedPairs": 5, "allMatched": true } },
    { "name": "fast-100mbps", "pairs": 5,
      "sha256Parity": { "matchedPairs": 5, "allMatched": true } }
  ]
}</div>

          <div class="card" style="padding: 12px 16px; flex: 1;">
            <h3 style="margin-bottom: 6px; font-size: 15px;">Kiểm thử kỹ thuật đã nghiệm thu trước khi đo</h3>
            <ul class="clean" style="font-size: 13px; gap: 5px;">
              <li><strong>Đếm byte chính xác:</strong> Upload <span class="mono">01.jpg</span> (<span class="mono">4.605.645 B</span>) → server đếm đúng <span class="mono">4.606.009 B</span> (+364 B framing); vượt <span class="mono">250 MB</span> trả đúng <span class="mono">HTTP 413</span>.</li>
              <li><strong>Loại bỏ nhiễu parser server:</strong> Thay <span class="mono">Response.formData()</span> (<span class="mono">297,74 ms</span> / 50 MB) bằng zero-copy <span class="mono">Buffer.indexOf()</span> (<span class="mono">11,29 ms</span>).</li>
              <li><strong>Kiểm thử tích hợp:</strong> <span class="mono">npm run test:integration</span> pass 100% (1 ảnh &amp; 10 ảnh).</li>
            </ul>
          </div>
        </div>
      </div>
    </div>

    ${footer(4)}
  </section>

  <!-- ==================== SLIDE 5 ==================== -->
  <section class="slide">
    <div class="slide-header">
      <div>
        <div class="kicker">Kết quả đo chính thức · <span class="mono">results/reported-benchmark.json</span></div>
        <h2>Payload giảm cố định 85,41%; Độ trễ giảm mạnh hơn trên mạng hẹp</h2>
      </div>
      <div class="speaker-pill">Huỳnh Đăng Khoa</div>
    </div>

    <div class="content">
      <div class="card" style="padding: 10px 14px;">
        <table>
          <thead>
            <tr>
              <th>Cấu hình mạng</th>
              <th>Chỉ số</th>
              <th>Baseline (<span class="mono">server</span>) · median [min, max]</th>
              <th>Thay đổi (<span class="mono">browser</span>) · median [min, max]</th>
              <th>Chênh lệch (<span class="mono">browser − server</span>)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td class="mono"><strong>controlled-20mbps</strong></td>
              <td>Dung lượng tải lên</td>
              <td><strong>${fmt2(p20.summary.uploadPayloadMB.server.median)} MB</strong> [${fmt2(p20.summary.uploadPayloadMB.server.min)}, ${fmt2(p20.summary.uploadPayloadMB.server.max)}]</td>
              <td><strong>${fmt2(p20.summary.uploadPayloadMB.browser.median)} MB</strong> [${fmt2(p20.summary.uploadPayloadMB.browser.min)}, ${fmt2(p20.summary.uploadPayloadMB.browser.max)}]</td>
              <td class="delta-good">${fmtSigned2(p20.summary.uploadPayloadMB.delta)} MB (${fmtSigned2(p20.summary.uploadPayloadMB.deltaPercent)}%)</td>
            </tr>
            <tr>
              <td class="mono"><strong>controlled-20mbps</strong></td>
              <td>Độ trễ đầu-cuối</td>
              <td><strong>${fmt1(p20.summary.endToEndLatencyMs.server.median)} ms</strong> [${fmt1(p20.summary.endToEndLatencyMs.server.min)}, ${fmt1(p20.summary.endToEndLatencyMs.server.max)}]</td>
              <td><strong>${fmt1(p20.summary.endToEndLatencyMs.browser.median)} ms</strong> [${fmt1(p20.summary.endToEndLatencyMs.browser.min)}, ${fmt1(p20.summary.endToEndLatencyMs.browser.max)}]</td>
              <td class="delta-good">${fmtSigned1(p20.summary.endToEndLatencyMs.delta)} ms (${fmtSigned2(p20.summary.endToEndLatencyMs.deltaPercent)}%)</td>
            </tr>
            <tr>
              <td class="mono"><strong>fast-100mbps</strong></td>
              <td>Dung lượng tải lên</td>
              <td><strong>${fmt2(p100.summary.uploadPayloadMB.server.median)} MB</strong> [${fmt2(p100.summary.uploadPayloadMB.server.min)}, ${fmt2(p100.summary.uploadPayloadMB.server.max)}]</td>
              <td><strong>${fmt2(p100.summary.uploadPayloadMB.browser.median)} MB</strong> [${fmt2(p100.summary.uploadPayloadMB.browser.min)}, ${fmt2(p100.summary.uploadPayloadMB.browser.max)}]</td>
              <td class="delta-good">${fmtSigned2(p100.summary.uploadPayloadMB.delta)} MB (${fmtSigned2(p100.summary.uploadPayloadMB.deltaPercent)}%)</td>
            </tr>
            <tr>
              <td class="mono"><strong>fast-100mbps</strong></td>
              <td>Độ trễ đầu-cuối</td>
              <td><strong>${fmt1(p100.summary.endToEndLatencyMs.server.median)} ms</strong> [${fmt1(p100.summary.endToEndLatencyMs.server.min)}, ${fmt1(p100.summary.endToEndLatencyMs.server.max)}]</td>
              <td><strong>${fmt1(p100.summary.endToEndLatencyMs.browser.median)} ms</strong> [${fmt1(p100.summary.endToEndLatencyMs.browser.min)}, ${fmt1(p100.summary.endToEndLatencyMs.browser.max)}]</td>
              <td class="delta-good">${fmtSigned1(p100.summary.endToEndLatencyMs.delta)} ms (${fmtSigned2(p100.summary.endToEndLatencyMs.deltaPercent)}%)</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="chart-row">
        <div class="card" style="padding: 12px 16px; display: flex; flex-direction: column;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
            <h3 style="margin: 0; font-size: 15px;">Giải phẫu độ trễ đầu-cuối (median)</h3>
            <div class="legend" style="margin: 0;">
              <span><i class="swatch" style="background:#475569"></i>Nén server</span>
              <span><i class="swatch" style="background:#ea8c38"></i>Mạng (server)</span>
              <span><i class="swatch" style="background:#185bc6"></i>Nén browser</span>
              <span><i class="swatch" style="background:#0ea5a4"></i>Mạng (browser)</span>
            </div>
          </div>
          <div style="flex: 1; min-height: 0;">
            ${latencySvg}
          </div>
        </div>

        <div class="card" style="padding: 14px 16px; display: flex; flex-direction: column; justify-content: space-between; background: #f8fbff;">
          <div>
            <h3 style="font-size: 15px; margin-bottom: 8px;">Vì sao mức giảm co từ −53% còn −26%?</h3>
            <ul class="clean" style="font-size: 13.2px; gap: 7px;">
              <li><strong>Nén Wasm gần không đổi (~12,5–13,6 s):</strong> Khi mạng nhanh lên 5×, thời gian nén chiếm tới <strong>76–95%</strong> tổng độ trễ.</li>
              <li><strong>Phần tiết kiệm đường truyền co lại:</strong> Từ <strong>~${fmt1(p20NetSavedS)} s</strong> (ở 20 Mbps) xuống còn <strong>~${fmt1(p100NetSavedS)} s</strong> (ở 100 Mbps).</li>
              <li><strong>Ghi đĩa server rất nhỏ:</strong> Median chỉ <strong>4,23–6,39 ms</strong>; Chromium nén nhanh hơn Node.js nhẹ (~0,7–1,1 s).</li>
            </ul>
          </div>
          <div style="font-size: 12px; color: #4d6078; border-top: 1px solid #dce5f0; padding-top: 8px;">
            Máy đo chính thức: Linux x64 · Core i7-12650H · 16,44 GB RAM · Node v22.23.4 · Chromium 161.
          </div>
        </div>
      </div>
    </div>

    ${footer(5)}
  </section>

  <!-- ==================== SLIDE 6 ==================== -->
  <section class="slide">
    <div class="slide-header">
      <div>
        <div class="kicker">Tính tái lập &amp; Chi phí đánh đổi (Costs)</div>
        <h2>Chạy lại độc lập trên máy khác &amp; Giá phải trả phía người dùng</h2>
      </div>
      <div class="speaker-pill">Phạm An Ninh</div>
    </div>

    <div class="content">
      <div class="grid-2" style="flex: 1;">
        <div class="card" style="display: flex; flex-direction: column; justify-content: space-between;">
          <div>
            <h3>Chạy lại từ bản clone mới (<span class="mono">run-20261225-063217.json</span>)</h3>
            <p class="muted" style="margin: 0 0 10px; font-size: 13.2px;">
              Windows 10.0.26300 · Intel Core i5-12500H · Node.js <span class="mono">v24.11.1</span> · <span class="mono">controlled-20mbps</span> (5 cặp):
            </p>
            <table>
              <thead>
                <tr>
                  <th>Chỉ số (20 Mbps)</th>
                  <th>Linux (Chính thức)</th>
                  <th>Windows (Clone mới)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>Payload</strong></td>
                  <td>49,61 → 7,24 MB (<span class="delta-good">−85,41%</span>)</td>
                  <td>49,61 → 7,24 MB (<span class="delta-good">−85,41%</span>)</td>
                </tr>
                <tr>
                  <td><strong>SHA-256 parity</strong></td>
                  <td><strong>5/5 cặp khớp</strong></td>
                  <td><strong>5/5 cặp khớp</strong></td>
                </tr>
                <tr>
                  <td><strong>Độ trễ server</strong></td>
                  <td>33.864,5 ms</td>
                  <td>${fmt1(repro20.summary.endToEndLatencyMs.server.median)} ms <span class="muted">[66,7–91,8 s]</span></td>
                </tr>
                <tr>
                  <td><strong>Độ trễ browser</strong></td>
                  <td>15.838,1 ms</td>
                  <td>${fmt1(repro20.summary.endToEndLatencyMs.browser.median)} ms <span class="muted">[68,5–70,6 s]</span></td>
                </tr>
                <tr>
                  <td><strong>Chênh lệch độ trễ</strong></td>
                  <td class="delta-good">−18.026,4 ms (−53,23%)</td>
                  <td class="delta-good">${fmtSigned1(repro20.summary.endToEndLatencyMs.delta)} ms (${fmtSigned2(repro20.summary.endToEndLatencyMs.deltaPercent)}%)</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div style="margin-top: 12px; background: #fff8eb; border: 1px solid #f5cf86; border-radius: 10px; padding: 11px 14px; font-size: 13px; color: #713f12; line-height: 1.4;">
            <strong>Nhận xét:</strong> Payload khớp 100% và thời gian mạng tiết kiệm vẫn quanh <strong>~15–18 s</strong>; nhưng thời gian nén trên Windows nhảy lên <strong>45,8–69,7 s</strong> do khác CPU/tải nền/giảm xung nhiệt — minh chứng trực tiếp rằng hiệu năng tuyệt đối rất nhạy với CPU máy khách.
          </div>
        </div>

        <div class="card" style="display: flex; flex-direction: column; justify-content: space-between;">
          <div>
            <h3>4 nhóm chi phí đánh đổi phía thiết bị người dùng</h3>
            <div class="cost-grid">
              <div class="cost-card">
                <strong>1. Dung lượng &amp; khởi tạo .wasm</strong>
                <p>Phải tải thêm <strong>${fmtInt(reported.environment.wasmBinaryBytes)} B (~0,42 MB)</strong>; pre-warm lần đầu mất <strong>${fmt1(reported.environment.browserCodecInitMs)} ms</strong> (Linux) / <strong>${fmt1(repro.environment.browserCodecInitMs)} ms</strong> (Windows).</p>
              </div>
              <div class="cost-card">
                <strong>2. CPU, pin &amp; Wasm Linear Memory</strong>
                <p>Giải mã 1 ảnh JPEG ~5 MB sang RGBA chiếm hàng chục MB RAM tuyến tính; nén 10 ảnh tiêu thụ CPU liên tục (~12,8 s trên i7, ~65,3 s trên Windows).</p>
              </div>
              <div class="cost-card">
                <strong>3. Khóa luồng chính (UI jank)</strong>
                <p>Chạy Wasm trên main thread sẽ chặn phản hồi giao diện trong lúc nén nếu chưa tách sang Web Worker (tăng độ phức tạp truyền <span class="mono">ArrayBuffer</span>).</p>
              </div>
              <div class="cost-card">
                <strong>4. Độ phủ trình duyệt &amp; triển khai</strong>
                <p><span class="mono">WebAssembly</span> cốt lõi là <em>Baseline Widely available</em> từ 10/2017 (MDN), nhưng mở rộng đa luồng (<span class="mono">SharedArrayBuffer</span>) cần <em>secure context</em> + <em>cross-origin isolation</em>.</p>
              </div>
            </div>
          </div>

          <div style="margin-top: 10px; font-size: 13px; color: #334e68; background: #f4f7fb; border-radius: 9px; padding: 10px 13px;">
            <strong>Tóm tắt chi phí:</strong> Chuyển nén lên trình duyệt không "xóa bỏ" công tính toán — mà <strong>dịch chuyển chi phí CPU/RAM từ máy chủ sang thiết bị người dùng</strong> để đổi lấy giảm băng thông upload.
          </div>
        </div>
      </div>
    </div>

    ${footer(6)}
  </section>

  <!-- ==================== SLIDE 7 ==================== -->
  <section class="slide">
    <div class="slide-header">
      <div>
        <div class="kicker">Giới hạn &amp; Khuyến nghị thực tiễn</div>
        <h2>Giới hạn của phép đo &amp; Khi nào nên dùng / nên tránh</h2>
      </div>
      <div class="speaker-pill">Phạm An Ninh</div>
    </div>

    <div class="content">
      <div class="grid-2" style="flex: 1;">
        <div class="card">
          <h3 style="margin-bottom: 12px;">5 giới hạn có thể làm thay đổi kết quả thực tế</h3>
          <ul class="limit-list">
            <li>
              <span class="limit-num">1</span>
              <div><strong>Cùng 1 máy vật lý:</strong> Browser và Node.js dùng chung CPU/ổ đĩa; ngoài thực tế server chuyên dụng mạnh hơn máy khách sẽ làm thu hẹp (hoặc đảo chiều) lợi ích độ trễ.</div>
            </li>
            <li>
              <span class="limit-num">2</span>
              <div><strong>Chưa tách Web Worker:</strong> Đang chạy trên luồng chính để giữ thiết lập đồng nhất <span class="mono">concurrency = 1</span>; tách Worker tránh đơ UI nhưng phát sinh chi phí <span class="mono">postMessage</span>.</div>
            </li>
            <li>
              <span class="limit-num">3</span>
              <div><strong>Chưa so với codec native server:</strong> Không dùng <span class="mono">sharp</span>/<span class="mono">libvips</span> để giữ duy nhất 1 biến độc lập (vị trí chạy cùng bản Wasm).</div>
            </li>
            <li>
              <span class="limit-num">4</span>
              <div><strong>Giới hạn mô phỏng CDP:</strong> <span class="mono">Network.emulateNetworkConditions</span> chỉ giả lập băng thông và RTT, chưa có jitter hay packet loss thực tế.</div>
            </li>
            <li>
              <span class="limit-num">5</span>
              <div><strong>Nhạy với tải nền &amp; nhiệt máy khách:</strong> Lần chạy Windows ghi nhận biên độ nén rộng (<span class="mono">45,8–69,7 s</span>), ảnh hưởng mạnh tới tổng độ trễ.</div>
            </li>
          </ul>
        </div>

        <div style="display: flex; flex-direction: column; gap: 14px;">
          <div class="rec-box use" style="flex: 1;">
            <h3>✓ Khi nào NÊN nén Wasm ở trình duyệt</h3>
            <ul class="clean" style="font-size: 14px; gap: 8px;">
              <li>Upload lô ảnh JPEG độ phân giải cao trên <strong>mạng chậm / di động (≤ 20 Mbps)</strong> hoặc kết nối không ổn định — tiết kiệm cả băng thông (<strong>−85,41%</strong>) lẫn thời gian chờ (<strong>−53,23%</strong>).</li>
              <li>Hệ thống muốn <strong>cắt giảm chi phí băng thông đầu vào (ingress)</strong> và giảm tải CPU nén tập trung trên máy chủ.</li>
              <li>Nên kết hợp <strong>Web Worker</strong> ở sản phẩm thực tế để không khóa giao diện trong lúc nén.</li>
            </ul>
          </div>

          <div class="rec-box avoid" style="flex: 1;">
            <h3>✕ Khi nào NÊN TRÁNH nén ở trình duyệt</h3>
            <ul class="clean" style="font-size: 14px; gap: 8px;">
              <li><strong>Mạng rất nhanh (≥ 100 Mbps / LAN)</strong> đi kèm thiết bị khách CPU yếu hơn server (lợi ích truyền mạng chỉ ~3,6 s, dễ bị thời gian nén chậm lấn át).</li>
              <li><strong>Thiết bị di động ít RAM</strong> dễ gặp áp lực bộ nhớ khi giải mã ảnh lớn sang RGBA.</li>
              <li>Ứng dụng cần <strong>lưu nguyên ảnh gốc / metadata EXIF</strong>, hoặc đã có pipeline server native (<span class="mono">sharp</span>/<span class="mono">libvips</span>) xử lý bất đồng bộ.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>

    ${footer(7)}
  </section>

  <!-- ==================== SLIDE 8 ==================== -->
  <section class="slide dark">
    <div class="slide-header">
      <div>
        <div class="kicker">Tái lập phép đo &amp; Tài liệu chính thức</div>
        <h2>Chạy lại từ bản clone mới &amp; Nguồn đối chiếu</h2>
      </div>
      <div class="speaker-pill">Phạm An Ninh · Kết thúc</div>
    </div>

    <div class="content">
      <div class="grid-2" style="flex: 1;">
        <div class="dark-card" style="display: flex; flex-direction: column; justify-content: space-between;">
          <div>
            <h3>Chạy lại trong 1 lệnh đo từ GitHub</h3>
            <div class="terminal" style="margin-bottom: 14px; font-size: 11.4px;"><span class="cmd">git clone https://github.com/ninhbilly123/WASM_ImageBenchmark.git</span>
cd WASM_ImageBenchmark
npm ci
npx playwright install chromium
<span class="hi">npm run measure</span></div>
            <ul class="source-list" style="font-size: 13.5px;">
              <li><strong>Log chính thức:</strong> <span class="mono">results/reported-benchmark.json</span></li>
              <li><strong>Log chạy lại độc lập:</strong> <span class="mono">results/runs/run-20261225-063217.json</span></li>
              <li><strong>Báo cáo ≤ 3 trang:</strong> <span class="mono">REPORT.md</span> · <strong>Bộ ảnh:</strong> <span class="mono">dataset/manifest.json</span></li>
            </ul>
          </div>
          <div style="margin-top: 14px; padding-top: 12px; border-top: 1px solid rgba(146, 201, 255, 0.22); font-size: 15px; font-weight: 700; color: #7bf1d9;">
            Cảm ơn thầy và các bạn đã lắng nghe!
          </div>
        </div>

        <div class="dark-card">
          <h3>Nguồn chính thức đã kiểm chứng (kèm ngày truy cập)</h3>
          <ul class="source-list">
            <li><strong>jSquash (<span class="mono">@jsquash/jpeg@1.6.0</span>):</strong> github.com/jamsinclair/jSquash &amp; npmjs.com <span>(2026-12-24)</span></li>
            <li><strong>Node.js Releases:</strong> nodejs.org/en/about/previous-releases — <span class="mono">v22</span> Jod (2024-04-24) &amp; <span class="mono">v24</span> Krypton (2025-05-06) <span>(2026-12-25)</span></li>
            <li><strong>MDN <span class="mono">WebAssembly</span> &amp; <span class="mono">WebAssembly.compile()</span>:</strong> Baseline Widely available từ 10/2017 <span>(2026-12-24 &amp; 2026-12-26)</span></li>
            <li><strong>MDN <span class="mono">SharedArrayBuffer</span>:</strong> yêu cầu secure context &amp; cross-origin isolation <span>(2026-12-26)</span></li>
            <li><strong>MDN <span class="mono">performance.now()</span> &amp; <span class="mono">FormData</span>:</strong> developer.mozilla.org <span>(2026-12-24)</span></li>
            <li><strong>Playwright <span class="mono">1.66.1</span> (<span class="mono">CDPSession</span>) &amp; CDP <span class="mono">Network.emulateNetworkConditions</span>:</strong> playwright.dev &amp; chromedevtools.github.io <span>(2026-12-25)</span></li>
            <li><strong>Wikimedia Commons:</strong> 10 ảnh JPEG (<span class="mono">CC BY / CC BY-SA / Public domain</span>) <span>(2026-12-25)</span></li>
          </ul>
        </div>
      </div>
    </div>

    ${footer(8)}
  </section>

</body>
</html>`;
}

function main() {
  const reported = JSON.parse(fs.readFileSync(REPORTED_PATH, 'utf8'));
  const repro = JSON.parse(fs.readFileSync(REPRO_PATH, 'utf8'));
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));

  const html = buildHtml(reported, repro, manifest);
  const tmpHtml = path.join(os.tmpdir(), `d5-slides-${Date.now()}.html`);
  fs.writeFileSync(tmpHtml, html, 'utf8');

  try {
    const chrome = findChromeBinary();
    execFileSync(
      chrome,
      [
        '--headless=new',
        '--no-sandbox',
        '--disable-gpu',
        '--no-pdf-header-footer',
        `--print-to-pdf=${OUTPUT_PDF_PATH}`,
        `file://${tmpHtml}`,
      ],
      { stdio: 'inherit' },
    );
    const stat = fs.statSync(OUTPUT_PDF_PATH);
    console.log(`[build-slides] Generated ${path.relative(REPO_ROOT, OUTPUT_PDF_PATH)} (${stat.size} bytes)`);
  } finally {
    fs.rmSync(tmpHtml, { force: true });
  }
}

main();
