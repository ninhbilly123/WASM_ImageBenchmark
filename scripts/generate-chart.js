import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const INPUT_PATH = path.join(REPO_ROOT, 'results', 'reported-benchmark.json');
const OUTPUT_PATH = path.join(REPO_ROOT, 'results', 'benchmark-summary.svg');

function fmtNum(n, digits = 2) {
  return n.toFixed(digits);
}

async function main() {
  const raw = await fs.readFile(INPUT_PATH, 'utf8');
  const data = JSON.parse(raw);

  const p20 = data.profiles.find((p) => p.name === 'controlled-20mbps');
  const p100 = data.profiles.find((p) => p.name === 'fast-100mbps');
  if (!p20 || !p100) {
    throw new Error('Expected both controlled-20mbps and fast-100mbps in reported-benchmark.json');
  }

  // Panel 1: Upload payload (MB)
  const payloadMax = 55;
  const p1Left = 56;
  const p1Top = 62;
  const p1W = 240;
  const p1H = 195;
  const yPayload = (mb) => p1Top + p1H - (mb / payloadMax) * p1H;

  const sPayload = p20.summary.uploadPayloadMB.server.median;
  const bPayload = p20.summary.uploadPayloadMB.browser.median;
  const payloadDeltaPct = p20.summary.uploadPayloadMB.deltaPercent;

  // Panel 2: End-to-end latency (s) stacked by Wasm compress vs transfer/other
  const latMax = 38;
  const p2Left = 376;
  const p2Top = 62;
  const p2W = 452;
  const p2H = 195;
  const yLat = (sec) => p2Top + p2H - (sec / latMax) * p2H;

  const groups = [
    {
      label: '20 Mbps · RTT 40 ms',
      delta: `${fmtNum(p20.summary.endToEndLatencyMs.delta / 1000, 2)} s (${fmtNum(p20.summary.endToEndLatencyMs.deltaPercent, 1)}%)`,
      bars: [
        {
          mode: 'Server',
          total: p20.summary.endToEndLatencyMs.server.median / 1000,
          min: p20.summary.endToEndLatencyMs.server.min / 1000,
          max: p20.summary.endToEndLatencyMs.server.max / 1000,
          compress: p20.summary.serverCompressMs.median / 1000,
          isBrowser: false,
        },
        {
          mode: 'Browser',
          total: p20.summary.endToEndLatencyMs.browser.median / 1000,
          min: p20.summary.endToEndLatencyMs.browser.min / 1000,
          max: p20.summary.endToEndLatencyMs.browser.max / 1000,
          compress: p20.summary.browserCompressMs.median / 1000,
          isBrowser: true,
        },
      ],
    },
    {
      label: '100 Mbps · RTT 5 ms',
      delta: `${fmtNum(p100.summary.endToEndLatencyMs.delta / 1000, 2)} s (${fmtNum(p100.summary.endToEndLatencyMs.deltaPercent, 1)}%)`,
      bars: [
        {
          mode: 'Server',
          total: p100.summary.endToEndLatencyMs.server.median / 1000,
          min: p100.summary.endToEndLatencyMs.server.min / 1000,
          max: p100.summary.endToEndLatencyMs.server.max / 1000,
          compress: p100.summary.serverCompressMs.median / 1000,
          isBrowser: false,
        },
        {
          mode: 'Browser',
          total: p100.summary.endToEndLatencyMs.browser.median / 1000,
          min: p100.summary.endToEndLatencyMs.browser.min / 1000,
          max: p100.summary.endToEndLatencyMs.browser.max / 1000,
          compress: p100.summary.browserCompressMs.median / 1000,
          isBrowser: true,
        },
      ],
    },
  ];

  const payloadGridLines = [0, 10, 20, 30, 40, 50]
    .map((tick) => {
      const y = yPayload(tick);
      return `<line x1="${p1Left}" y1="${y}" x2="${p1Left + p1W}" y2="${y}" stroke="#e2e8f0" stroke-width="1"/>
  <text x="${p1Left - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="#475569">${tick}</text>`;
    })
    .join('\n  ');

  const latGridLines = [0, 10, 20, 30]
    .map((tick) => {
      const y = yLat(tick);
      return `<line x1="${p2Left}" y1="${y}" x2="${p2Left + p2W}" y2="${y}" stroke="#e2e8f0" stroke-width="1"/>
  <text x="${p2Left - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="#475569">${tick}</text>`;
    })
    .join('\n  ');

  const latBarsSvg = groups
    .map((group, gIdx) => {
      const groupCenterX = p2Left + (gIdx === 0 ? 115 : 335);
      const barWidth = 64;
      const gap = 18;
      const xs = [groupCenterX - barWidth - gap / 2, groupCenterX + gap / 2];

      const bars = group.bars
        .map((bar, bIdx) => {
          const x = xs[bIdx];
          const yTotal = yLat(bar.total);
          const yCompressTop = yLat(bar.compress);
          const hCompress = p2Top + p2H - yCompressTop;
          const hTransfer = yCompressTop - yTotal;

          const yMin = yLat(bar.min);
          const yMax = yLat(bar.max);
          const cx = x + barWidth / 2;

          const transferColor = bar.isBrowser ? '#0f766e' : '#334155';
          const compressColor = bar.isBrowser ? '#5eead4' : '#94a3b8';

          return `
    <rect x="${x}" y="${yCompressTop}" width="${barWidth}" height="${hCompress}" fill="${compressColor}" rx="2"/>
    <rect x="${x}" y="${yTotal}" width="${barWidth}" height="${hTransfer}" fill="${transferColor}" rx="2"/>
    <line x1="${cx}" y1="${yMax}" x2="${cx}" y2="${yMin}" stroke="#0f172a" stroke-width="1.5"/>
    <line x1="${cx - 6}" y1="${yMax}" x2="${cx + 6}" y2="${yMax}" stroke="#0f172a" stroke-width="1.5"/>
    <line x1="${cx - 6}" y1="${yMin}" x2="${cx + 6}" y2="${yMin}" stroke="#0f172a" stroke-width="1.5"/>
    <text x="${cx}" y="${yMax - 6}" text-anchor="middle" font-size="11" font-weight="600" fill="#0f172a">${fmtNum(bar.total, 2)} s</text>
    <text x="${cx}" y="${p2Top + p2H + 17}" text-anchor="middle" font-size="11" fill="#334155">${bar.mode}</text>`;
        })
        .join('');

      return `
    ${bars}
    <text x="${groupCenterX}" y="${p2Top + p2H + 35}" text-anchor="middle" font-size="11.5" font-weight="600" fill="#0f172a">${group.label}</text>
    <text x="${groupCenterX}" y="${p2Top + p2H + 50}" text-anchor="middle" font-size="10.5" fill="#0f766e">${group.delta}</text>`;
    })
    .join('\n');

  const sBarX = p1Left + 44;
  const bBarX = p1Left + 138;
  const pBarW = 58;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 355" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" role="img" aria-label="Biểu đồ so sánh dung lượng tải lên và độ trễ đầu-cuối từ reported-benchmark.json">
  <rect width="860" height="355" fill="#ffffff" rx="8"/>
  <text x="24" y="28" font-size="15" font-weight="700" fill="#0f172a">Seminar D5 — Nén Wasm ở máy chủ (Server) vs. trình duyệt (Browser)</text>
  <text x="24" y="45" font-size="11" fill="#475569">Lô 10 ảnh JPEG cố định (49,61 MB gốc) · @jsquash/jpeg@1.6.0 (quality 75, tuần tự) · 5 cặp xen kẽ/cấu hình · Trung vị &amp; [min, max]</text>

  <!-- Panel 1: Upload Payload -->
  <text x="${p1Left + p1W / 2}" y="${p1Top - 8}" text-anchor="middle" font-size="12.5" font-weight="600" fill="#0f172a">Dung lượng tải lên (MB)</text>
  ${payloadGridLines}
  <line x1="${p1Left}" y1="${p1Top + p1H}" x2="${p1Left + p1W}" y2="${p1Top + p1H}" stroke="#64748b" stroke-width="1.2"/>

  <rect x="${sBarX}" y="${yPayload(sPayload)}" width="${pBarW}" height="${p1Top + p1H - yPayload(sPayload)}" fill="#334155" rx="3"/>
  <text x="${sBarX + pBarW / 2}" y="${yPayload(sPayload) - 6}" text-anchor="middle" font-size="11" font-weight="600" fill="#0f172a">${fmtNum(sPayload, 2)} MB</text>
  <text x="${sBarX + pBarW / 2}" y="${p1Top + p1H + 17}" text-anchor="middle" font-size="11" fill="#334155">Server</text>

  <rect x="${bBarX}" y="${yPayload(bPayload)}" width="${pBarW}" height="${p1Top + p1H - yPayload(bPayload)}" fill="#0f766e" rx="3"/>
  <text x="${bBarX + pBarW / 2}" y="${yPayload(bPayload) - 6}" text-anchor="middle" font-size="11" font-weight="600" fill="#0f172a">${fmtNum(bPayload, 2)} MB</text>
  <text x="${bBarX + pBarW / 2}" y="${p1Top + p1H + 17}" text-anchor="middle" font-size="11" fill="#334155">Browser</text>

  <text x="${p1Left + p1W / 2}" y="${p1Top + p1H + 35}" text-anchor="middle" font-size="11.5" font-weight="600" fill="#0f172a">HTTP request body</text>
  <text x="${p1Left + p1W / 2}" y="${p1Top + p1H + 50}" text-anchor="middle" font-size="10.5" fill="#0f766e">${fmtNum(bPayload - sPayload, 2)} MB (${fmtNum(payloadDeltaPct, 2)}%)</text>

  <!-- Panel 2: End-to-End Latency -->
  <text x="${p2Left + p2W / 2}" y="${p2Top - 8}" text-anchor="middle" font-size="12.5" font-weight="600" fill="#0f172a">Độ trễ đầu-cuối trung vị (giây) &amp; [min, max]</text>
  ${latGridLines}
  <line x1="${p2Left}" y1="${p2Top + p2H}" x2="${p2Left + p2W}" y2="${p2Top + p2H}" stroke="#64748b" stroke-width="1.2"/>
  ${latBarsSvg}

  <!-- Legend -->
  <g transform="translate(24, 329)">
    <rect x="0" y="0" width="12" height="12" fill="#94a3b8" rx="2"/>
    <text x="17" y="10" font-size="11" fill="#334155">Server: nén Wasm</text>
    <rect x="135" y="0" width="12" height="12" fill="#334155" rx="2"/>
    <text x="152" y="10" font-size="11" fill="#334155">Server: tải lên &amp; còn lại</text>
    <rect x="305" y="0" width="12" height="12" fill="#5eead4" rx="2"/>
    <text x="322" y="10" font-size="11" fill="#334155">Browser: nén Wasm</text>
    <rect x="448" y="0" width="12" height="12" fill="#0f766e" rx="2"/>
    <text x="465" y="10" font-size="11" fill="#334155">Browser: tải lên &amp; còn lại</text>
    <text x="812" y="10" text-anchor="end" font-size="10" fill="#64748b">Nguồn: results/reported-benchmark.json</text>
  </g>
</svg>
`;

  await fs.writeFile(OUTPUT_PATH, svg, 'utf8');
  console.log(`Generated ${path.relative(REPO_ROOT, OUTPUT_PATH)} (${Buffer.byteLength(svg)} bytes).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
