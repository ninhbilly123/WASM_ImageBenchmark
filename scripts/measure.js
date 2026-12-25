import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from 'playwright';

import { startServer } from '../server/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const DEFAULT_DATASET_DIR = path.join(REPO_ROOT, 'dataset');
const DEFAULT_RUNS_DIR = path.join(REPO_ROOT, 'results', 'runs');
const DEFAULT_REPORTED_PATH = path.join(REPO_ROOT, 'results', 'reported-benchmark.json');
const DEFAULT_PAIRS = 5;
const RUN_TIMEOUT_MS = 180_000;

const NETWORK_PROFILES = {
  'controlled-20mbps': {
    name: 'controlled-20mbps',
    offline: false,
    uploadBytesPerSec: 2_500_000, // 20 Mbps (decimal)
    downloadBytesPerSec: 2_500_000, // 20 Mbps (decimal)
    latencyMs: 40,
  },
  'fast-100mbps': {
    name: 'fast-100mbps',
    offline: false,
    uploadBytesPerSec: 12_500_000, // 100 Mbps (decimal)
    downloadBytesPerSec: 12_500_000, // 100 Mbps (decimal)
    latencyMs: 5,
  },
};

function round2(value) {
  return Number(value.toFixed(2));
}

function sha256Hex(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

function formatRunTimestamp(date) {
  const iso = date.toISOString(); // e.g. 2026-12-25T03:20:15.123Z
  return iso.replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
}

function printHelp() {
  console.log(`Usage: npm run measure -- [options]

Options:
  --pairs <N>          Number of interleaved (server, browser) pairs per profile (default: ${DEFAULT_PAIRS})
  --profiles <list>    Comma-separated profiles: controlled-20mbps, fast-100mbps, or "all" (default: controlled-20mbps)
  --save-reported      Also write results to results/reported-benchmark.json
  --headed             Run Chromium in headed mode (useful for recording demos)
  --dataset-dir <dir>  Dataset directory containing manifest.json (default: dataset)
  --output-dir <dir>   Directory for per-run logs (default: results/runs)
  --help               Show this help message`);
}

function parseArgs(argv) {
  const options = {
    pairs: DEFAULT_PAIRS,
    profiles: ['controlled-20mbps'],
    saveReported: false,
    headless: true,
    datasetDir: DEFAULT_DATASET_DIR,
    outputDir: DEFAULT_RUNS_DIR,
    reportedPath: DEFAULT_REPORTED_PATH,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (arg === '--save-reported') {
      options.saveReported = true;
    } else if (arg === '--headed') {
      options.headless = false;
    } else if (arg === '--pairs') {
      const raw = argv[++i];
      const parsed = Number.parseInt(raw, 10);
      if (!Number.isInteger(parsed) || parsed < 1) {
        throw new Error(`Invalid --pairs value "${raw}"; expected a positive integer.`);
      }
      options.pairs = parsed;
    } else if (arg === '--profiles') {
      const raw = argv[++i];
      if (!raw) throw new Error('Missing value for --profiles.');
      if (raw === 'all') {
        options.profiles = Object.keys(NETWORK_PROFILES);
      } else {
        const names = raw
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        for (const name of names) {
          if (!NETWORK_PROFILES[name]) {
            throw new Error(
              `Unknown profile "${name}". Available profiles: ${Object.keys(NETWORK_PROFILES).join(', ')}`,
            );
          }
        }
        options.profiles = names;
      }
    } else if (arg === '--dataset-dir') {
      const raw = argv[++i];
      if (!raw) throw new Error('Missing value for --dataset-dir.');
      options.datasetDir = path.resolve(raw);
    } else if (arg === '--output-dir') {
      const raw = argv[++i];
      if (!raw) throw new Error('Missing value for --output-dir.');
      options.outputDir = path.resolve(raw);
    } else {
      throw new Error(`Unknown option: ${arg}`);
    }
  }

  return options;
}

async function loadAndVerifyDataset(datasetDir) {
  const manifestPath = path.join(datasetDir, 'manifest.json');
  let rawManifest;
  try {
    rawManifest = await fs.readFile(manifestPath, 'utf8');
  } catch (err) {
    throw new Error(
      `Could not read dataset manifest at ${manifestPath}: ${err.message}`,
    );
  }

  const manifest = JSON.parse(rawManifest);
  if (!Array.isArray(manifest.files) || manifest.files.length === 0) {
    throw new Error(`Dataset manifest ${manifestPath} has no files.`);
  }

  const filePaths = [];
  let inputTotalBytes = 0;

  for (const entry of manifest.files) {
    const filePath = path.join(datasetDir, entry.filename);
    const bytes = await fs.readFile(filePath);
    if (bytes.byteLength !== entry.bytes) {
      throw new Error(
        `Dataset size mismatch for ${entry.filename}: expected ${entry.bytes} bytes, got ${bytes.byteLength} bytes.`,
      );
    }
    const actualSha = sha256Hex(bytes);
    if (actualSha !== entry.sha256) {
      throw new Error(
        `Dataset SHA-256 mismatch for ${entry.filename}: expected ${entry.sha256}, got ${actualSha}.`,
      );
    }
    filePaths.push(filePath);
    inputTotalBytes += bytes.byteLength;
  }

  return {
    manifest,
    filePaths,
    inputTotalBytes,
    inputTotalMB: round2(inputTotalBytes / 1_000_000),
  };
}

function computeStats(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const mid = Math.floor(n / 2);
  const medianRaw = n % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  const minRaw = sorted[0];
  const maxRaw = sorted[n - 1];
  return {
    median: round2(medianRaw),
    min: round2(minRaw),
    max: round2(maxRaw),
    range: round2(maxRaw - minRaw),
  };
}

function computeComparison(serverValues, browserValues) {
  const server = computeStats(serverValues);
  const browser = computeStats(browserValues);
  const delta = round2(browser.median - server.median);
  const deltaPercent =
    server.median === 0 ? 0 : round2(((browser.median - server.median) / server.median) * 100);
  return { server, browser, delta, deltaPercent };
}

function buildCommandString(argv) {
  return argv.length > 0 ? `npm run measure -- ${argv.join(' ')}` : 'npm run measure';
}

function printProfileSummary(profileResult) {
  const { name, network, pairs, summary, sha256Parity } = profileResult;
  console.log(`\n=== Profile: ${name} ===`);
  console.log(
    `Network: up ${network.uploadBytesPerSec} B/s (${(network.uploadBytesPerSec * 8) / 1_000_000} Mbps), down ${network.downloadBytesPerSec} B/s (${(network.downloadBytesPerSec * 8) / 1_000_000} Mbps), RTT ${network.latencyMs} ms | Pairs: ${pairs}`,
  );
  console.log(
    `Upload payload (MB):   server ${summary.uploadPayloadMB.server.median} [${summary.uploadPayloadMB.server.min}, ${summary.uploadPayloadMB.server.max}] | browser ${summary.uploadPayloadMB.browser.median} [${summary.uploadPayloadMB.browser.min}, ${summary.uploadPayloadMB.browser.max}] | delta ${summary.uploadPayloadMB.delta} MB (${summary.uploadPayloadMB.deltaPercent}%)`,
  );
  console.log(
    `End-to-end (ms):       server ${summary.endToEndLatencyMs.server.median} [${summary.endToEndLatencyMs.server.min}, ${summary.endToEndLatencyMs.server.max}] | browser ${summary.endToEndLatencyMs.browser.median} [${summary.endToEndLatencyMs.browser.min}, ${summary.endToEndLatencyMs.browser.max}] | delta ${summary.endToEndLatencyMs.delta} ms (${summary.endToEndLatencyMs.deltaPercent}%)`,
  );
  console.log(
    `Compress time (ms):    server ${summary.serverCompressMs.median} [${summary.serverCompressMs.min}, ${summary.serverCompressMs.max}] | browser ${summary.browserCompressMs.median} [${summary.browserCompressMs.min}, ${summary.browserCompressMs.max}]`,
  );
  console.log(
    `SHA-256 parity across pairs: ${sha256Parity.allMatched ? 'MATCHED' : 'MISMATCHED'} (${sha256Parity.matchedPairs}/${sha256Parity.totalPairs} pairs)`,
  );
}

async function waitForRunCompletion(page, expectedRunId) {
  await page.waitForFunction(
    (runId) => {
      const state = document.querySelector('#main')?.dataset.benchmarkState;
      if (state === 'error') return true;
      return state === 'done' && window.__lastBenchmarkResult?.runId === runId;
    },
    expectedRunId,
    { timeout: RUN_TIMEOUT_MS },
  );

  const state = await page.locator('#main').getAttribute('data-benchmark-state');
  if (state === 'error') {
    const message = await page.locator('#status-message').textContent();
    throw new Error(`Benchmark run "${expectedRunId}" failed in browser: ${message}`);
  }

  return page.evaluate(() => window.__lastBenchmarkResult);
}

async function main() {
  const rawArgv = process.argv.slice(2);
  const options = parseArgs(rawArgv);
  if (options.help) {
    printHelp();
    return;
  }

  console.log(`[measure] Verifying dataset in ${options.datasetDir}...`);
  const dataset = await loadAndVerifyDataset(options.datasetDir);
  console.log(
    `[measure] Dataset verified: ${dataset.manifest.files.length} files, ${dataset.inputTotalBytes} bytes (${dataset.inputTotalMB} MB).`,
  );

  const uploadsDir = path.join(REPO_ROOT, 'tmp', 'measure-uploads');
  const serverInstance = await startServer({
    host: '127.0.0.1',
    port: 0,
    uploadsDir,
    quiet: true,
  });

  let browser;
  const startedAt = new Date();

  try {
    // Confirm health endpoint reports ready before starting Chromium.
    const healthRes = await fetch(`${serverInstance.url}/api/health`, { cache: 'no-store' });
    if (!healthRes.ok) {
      throw new Error(`Server health check failed with HTTP ${healthRes.status}`);
    }
    const health = await healthRes.json();
    if (!health?.ok || !health?.codecReady) {
      throw new Error('Server did not finish pre-warming Wasm codec.');
    }

    console.log(
      `[measure] Server ready at ${serverInstance.url} (${health.codecVersion}, server pre-warm ${health.codecInitMs} ms, wasm ${health.wasmBinaryBytes} bytes).`,
    );

    browser = await chromium.launch({ headless: options.headless });
    const browserVersion = `Chromium ${browser.version()}`;
    const context = await browser.newContext();
    const page = await context.newPage();

    await page.goto(`${serverInstance.url}/demo/`, { waitUntil: 'load' });
    await page.waitForSelector('#main[data-benchmark-state="ready"]', { timeout: 60_000 });
    await page.setInputFiles('#files', dataset.filePaths);

    // Measure browser pre-warm metadata reported by demo/demo.js after a quick probe?
    // codecInitMs & wasmBinaryBytes are emitted in every run result once the run completes.
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');

    let browserPrewarm = null;
    const profileResults = [];

    for (const profileName of options.profiles) {
      const profile = NETWORK_PROFILES[profileName];
      await cdp.send('Network.emulateNetworkConditions', {
        offline: profile.offline,
        latency: profile.latencyMs,
        downloadThroughput: profile.downloadBytesPerSec,
        uploadThroughput: profile.uploadBytesPerSec,
      });

      console.log(
        `\n[measure] Running profile "${profile.name}" (${options.pairs} interleaved pairs, up/down ${(profile.uploadBytesPerSec * 8) / 1_000_000} Mbps, RTT ${profile.latencyMs} ms)...`,
      );

      const runs = [];
      const pairChecks = [];

      for (let pair = 1; pair <= options.pairs; pair++) {
        // Alternate execution order: odd pairs server->browser, even pairs browser->server.
        const order = pair % 2 === 1 ? ['server', 'browser'] : ['browser', 'server'];
        const pairOutputs = {};

        for (let idx = 0; idx < order.length; idx++) {
          const mode = order[idx];
          const orderInPair = idx + 1;
          const runId = `${profile.name}-p${pair}-${mode}`;

          await page.evaluate((id) => {
            window.__nextRunId = id;
          }, runId);
          await page.locator(`input[name="mode"][value="${mode}"]`).check();
          await page.locator('#run-benchmark').click();

          const result = await waitForRunCompletion(page, runId);
          if (result.fileCount !== dataset.manifest.files.length) {
            throw new Error(
              `Expected ${dataset.manifest.files.length} files for ${runId}, got ${result.fileCount}.`,
            );
          }

          if (!browserPrewarm) {
            browserPrewarm = {
              codecInitMs: result.codecInitMs,
              wasmBinaryBytes: result.wasmBinaryBytes,
            };
          }

          pairOutputs[mode] = result.savedFiles;

          const runEntry = {
            pair,
            orderInPair,
            mode,
            runId: result.runId,
            uploadPayloadBytes: result.uploadPayloadBytes,
            uploadPayloadMB: result.uploadPayloadMB,
            endToEndLatencyMs: result.endToEndLatencyMs,
            browserCompressMs: result.browserCompressMs,
            serverCompressMs: result.serverCompressMs,
            serverWriteMs: result.serverWriteMs,
            serverTotalMs: result.serverTotalMs,
            outputTotalBytes: result.outputTotalBytes,
          };
          runs.push(runEntry);

          console.log(
            `  [pair ${pair}/${options.pairs} #${orderInPair}] ${mode.padEnd(7)} -> payload ${runEntry.uploadPayloadMB.toFixed(2)} MB (${runEntry.uploadPayloadBytes} B) | latency ${runEntry.endToEndLatencyMs.toFixed(2)} ms | compress B:${runEntry.browserCompressMs.toFixed(1)} S:${runEntry.serverCompressMs.toFixed(1)} ms`,
          );
        }

        const serverFiles = pairOutputs.server;
        const browserFiles = pairOutputs.browser;
        const mismatchedFiles = [];
        for (let i = 0; i < serverFiles.length; i++) {
          if (
            serverFiles[i].name !== browserFiles[i].name ||
            serverFiles[i].savedBytes !== browserFiles[i].savedBytes ||
            serverFiles[i].sha256 !== browserFiles[i].sha256
          ) {
            mismatchedFiles.push(serverFiles[i].name);
          }
        }
        pairChecks.push({
          pair,
          matched: mismatchedFiles.length === 0,
          mismatchedFiles,
        });
      }

      const serverRuns = runs.filter((r) => r.mode === 'server');
      const browserRuns = runs.filter((r) => r.mode === 'browser');

      const profileResult = {
        name: profile.name,
        network: {
          uploadBytesPerSec: profile.uploadBytesPerSec,
          downloadBytesPerSec: profile.downloadBytesPerSec,
          latencyMs: profile.latencyMs,
        },
        pairs: options.pairs,
        runs,
        summary: {
          uploadPayloadMB: computeComparison(
            serverRuns.map((r) => r.uploadPayloadMB),
            browserRuns.map((r) => r.uploadPayloadMB),
          ),
          uploadPayloadBytes: computeComparison(
            serverRuns.map((r) => r.uploadPayloadBytes),
            browserRuns.map((r) => r.uploadPayloadBytes),
          ),
          endToEndLatencyMs: computeComparison(
            serverRuns.map((r) => r.endToEndLatencyMs),
            browserRuns.map((r) => r.endToEndLatencyMs),
          ),
          browserCompressMs: computeStats(browserRuns.map((r) => r.browserCompressMs)),
          serverCompressMs: computeStats(serverRuns.map((r) => r.serverCompressMs)),
          serverWriteMs: {
            server: computeStats(serverRuns.map((r) => r.serverWriteMs)),
            browser: computeStats(browserRuns.map((r) => r.serverWriteMs)),
          },
        },
        sha256Parity: {
          totalPairs: pairChecks.length,
          matchedPairs: pairChecks.filter((p) => p.matched).length,
          allMatched: pairChecks.every((p) => p.matched),
          details: pairChecks,
        },
      };

      printProfileSummary(profileResult);
      profileResults.push(profileResult);
    }

    const cpus = os.cpus();
    const report = {
      command: buildCommandString(rawArgv),
      timestamp: startedAt.toISOString(),
      environment: {
        os: `${os.type()} ${os.release()} (${os.arch()})`,
        cpu: cpus[0]?.model || 'unknown',
        cpuCores: cpus.length,
        totalMemoryGB: round2(os.totalmem() / 1_000_000_000),
        nodeVersion: process.version,
        browserVersion,
        codecPackage: health.codecVersion,
        jpegQuality: health.jpegQuality,
        concurrency: health.concurrency,
        prewarm: true,
        wasmBinaryBytes: health.wasmBinaryBytes,
        serverCodecInitMs: health.codecInitMs,
        browserCodecInitMs: browserPrewarm?.codecInitMs ?? null,
        throttlingMethod: 'Chrome DevTools Protocol Network.emulateNetworkConditions',
        headless: options.headless,
      },
      dataset: {
        fileCount: dataset.manifest.files.length,
        inputTotalBytes: dataset.inputTotalBytes,
        inputTotalMB: dataset.inputTotalMB,
        manifest: 'dataset/manifest.json',
      },
      profiles: profileResults,
    };

    await fs.mkdir(options.outputDir, { recursive: true });
    const runFileName = `run-${formatRunTimestamp(startedAt)}.json`;
    const runFilePath = path.join(options.outputDir, runFileName);
    await fs.writeFile(runFilePath, JSON.stringify(report, null, 2) + '\n', 'utf8');
    console.log(`\n[measure] Saved run log to ${path.relative(REPO_ROOT, runFilePath)}`);

    if (options.saveReported) {
      await fs.mkdir(path.dirname(options.reportedPath), { recursive: true });
      await fs.writeFile(options.reportedPath, JSON.stringify(report, null, 2) + '\n', 'utf8');
      console.log(
        `[measure] Updated reported log at ${path.relative(REPO_ROOT, options.reportedPath)}`,
      );
    }
  } finally {
    await browser?.close();
    await serverInstance.close();
    await fs.rm(uploadsDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('[measure] FAILED:', err);
  process.exit(1);
});
