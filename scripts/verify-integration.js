import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

import encode from '../node_modules/@jsquash/jpeg/encode.js';
import { compressBatchSequential, DEFAULT_QUALITY, initCodec } from '../shared/codec.js';
import { startServer } from '../server/index.js';

function createSyntheticRgba(width, height, seed) {
  const data = new Uint8ClampedArray(width * height * 4);
  let state = (seed + 1) * 2654435761;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      state = (Math.imul(state ^ (x * 374761393), 1103515245) + 12345) >>> 0;
      const idx = (y * width + x) * 4;
      data[idx] = (x * 3 + (state & 63)) & 255;
      data[idx + 1] = (y * 3 + ((state >>> 8) & 63)) & 255;
      data[idx + 2] = ((x + y) * 2 + ((state >>> 16) & 63)) & 255;
      data[idx + 3] = 255;
    }
  }
  return { data, width, height };
}

async function generateSampleJpeg(width, height, seed, quality = 98) {
  const imageData = createSyntheticRgba(width, height, seed);
  const encoded = await encode(imageData, { quality });
  return new Uint8Array(encoded);
}

async function sendMultipartBenchmark(baseUrl, { mode, runId, files }) {
  const formData = new FormData();
  formData.append('mode', mode);
  formData.append('runId', runId);
  for (const file of files) {
    formData.append('files', new Blob([file.bytes], { type: 'image/jpeg' }), file.name);
  }

  // Materialize body first so we know exact wire byte count for independent verification.
  const materialized = new Response(formData);
  const contentType = materialized.headers.get('content-type');
  const rawBody = Buffer.from(await materialized.arrayBuffer());

  const response = await fetch(`${baseUrl}/api/benchmark`, {
    method: 'POST',
    headers: { 'Content-Type': contentType },
    body: rawBody,
  });
  const json = await response.json();
  return { status: response.status, json, exactBodyBytes: rawBody.byteLength };
}

function sha256(bytes) {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

async function main() {
  await initCodec();
  const uploadsDir = path.resolve('tmp', 'verify-integration-uploads');
  const instance = await startServer({ port: 0, uploadsDir, quiet: true });

  try {
    // 1. Health check & static asset routing
    const healthRes = await fetch(`${instance.url}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.ok, true);
    assert.equal(health.codecReady, true);
    assert.equal(health.codecVersion, '@jsquash/jpeg@1.6.0');
    assert.equal(health.jpegQuality, DEFAULT_QUALITY);
    assert.equal(health.concurrency, 1);

    const rootRes = await fetch(`${instance.url}/`, { redirect: 'manual' });
    assert.equal(rootRes.status, 302);
    assert.equal(rootRes.headers.get('location'), '/demo/');

    const demoHtmlRes = await fetch(`${instance.url}/demo/`);
    assert.equal(demoHtmlRes.status, 200);
    const demoHtml = await demoHtmlRes.text();
    assert.match(demoHtml, /id="metric-payload"/);
    assert.match(demoHtml, /id="metric-latency"/);
    assert.match(demoHtml, /data-benchmark-state="initializing"/);

    const wasmRes = await fetch(
      `${instance.url}/node_modules/@jsquash/jpeg/codec/dec/mozjpeg_dec.wasm`,
    );
    assert.equal(wasmRes.status, 200);
    assert.equal(wasmRes.headers.get('content-type'), 'application/wasm');

    const traversalRes = await fetch(`${instance.url}/demo/..%2Fpackage.json`);
    assert.equal(traversalRes.status, 404);

    // 2. Validation error checks
    const badMethod = await fetch(`${instance.url}/api/benchmark`);
    assert.equal(badMethod.status, 405);

    const badContentType = await fetch(`${instance.url}/api/benchmark`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'server' }),
    });
    assert.equal(badContentType.status, 415);

    const badMode = await sendMultipartBenchmark(instance.url, {
      mode: 'invalid',
      runId: 'bad-mode',
      files: [{ name: '01.jpg', bytes: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]) }],
    });
    assert.equal(badMode.status, 400);

    const nonJpeg = await sendMultipartBenchmark(instance.url, {
      mode: 'server',
      runId: 'bad-file',
      files: [{ name: 'not-jpeg.jpg', bytes: new TextEncoder().encode('hello world') }],
    });
    assert.equal(nonJpeg.status, 400);

    // 3. Single-JPEG end-to-end parity & exact payload byte counting
    const singleJpeg = await generateSampleJpeg(256, 256, 42, 98);
    const singleServer = await sendMultipartBenchmark(instance.url, {
      mode: 'server',
      runId: 'single-server',
      files: [{ name: '01.jpg', bytes: singleJpeg }],
    });
    assert.equal(singleServer.status, 200);
    assert.equal(singleServer.json.ok, true);
    assert.equal(singleServer.json.fileCount, 1);
    assert.equal(singleServer.json.uploadPayloadBytes, singleServer.exactBodyBytes);
    assert.equal(
      singleServer.json.uploadPayloadMB,
      Number((singleServer.exactBodyBytes / 1_000_000).toFixed(2)),
    );
    assert.ok(singleServer.json.serverCompressMs > 0);

    const diskSingle = await fs.readFile(path.join(uploadsDir, 'single-server', '01.jpg'));
    assert.equal(diskSingle.byteLength, singleServer.json.savedFiles[0].savedBytes);
    assert.equal(sha256(diskSingle), singleServer.json.savedFiles[0].sha256);

    const singleCompressed = await compressBatchSequential(
      [{ name: '01.jpg', bytes: singleJpeg }],
      { quality: DEFAULT_QUALITY },
    );
    const singleBrowser = await sendMultipartBenchmark(instance.url, {
      mode: 'browser',
      runId: 'single-browser',
      files: singleCompressed.outputs,
    });
    assert.equal(singleBrowser.status, 200);
    assert.equal(singleBrowser.json.ok, true);
    assert.equal(singleBrowser.json.uploadPayloadBytes, singleBrowser.exactBodyBytes);
    assert.equal(singleBrowser.json.serverCompressMs, 0);
    assert.ok(singleBrowser.json.uploadPayloadBytes < singleServer.json.uploadPayloadBytes);
    assert.equal(
      singleBrowser.json.savedFiles[0].savedBytes,
      singleServer.json.savedFiles[0].savedBytes,
    );
    assert.equal(singleBrowser.json.savedFiles[0].sha256, singleServer.json.savedFiles[0].sha256);

    // Confirm previous run folder was cleaned up
    const dirsAfterSingle = await fs.readdir(uploadsDir);
    assert.deepEqual(dirsAfterSingle, ['single-browser']);

    // 4. Full 10-JPEG batch parity, ordering, and disk persistence
    const tenFiles = [];
    for (let i = 0; i < 10; i++) {
      const name = `${String(i + 1).padStart(2, '0')}.jpg`;
      const bytes = await generateSampleJpeg(200, 160, 100 + i, 98);
      tenFiles.push({ name, bytes });
    }

    const batchServer = await sendMultipartBenchmark(instance.url, {
      mode: 'server',
      runId: 'batch-10-server',
      files: tenFiles,
    });
    assert.equal(batchServer.status, 200);
    assert.equal(batchServer.json.fileCount, 10);
    assert.equal(batchServer.json.uploadPayloadBytes, batchServer.exactBodyBytes);

    const tenCompressed = await compressBatchSequential(tenFiles, { quality: DEFAULT_QUALITY });
    const batchBrowser = await sendMultipartBenchmark(instance.url, {
      mode: 'browser',
      runId: 'batch-10-browser',
      files: tenCompressed.outputs,
    });
    assert.equal(batchBrowser.status, 200);
    assert.equal(batchBrowser.json.fileCount, 10);
    assert.equal(batchBrowser.json.uploadPayloadBytes, batchBrowser.exactBodyBytes);
    assert.equal(batchBrowser.json.serverCompressMs, 0);
    assert.equal(batchBrowser.json.outputTotalBytes, batchServer.json.outputTotalBytes);
    assert.ok(batchBrowser.json.uploadPayloadBytes < batchServer.json.uploadPayloadBytes);

    for (let i = 0; i < 10; i++) {
      const expectedName = `${String(i + 1).padStart(2, '0')}.jpg`;
      assert.equal(batchServer.json.savedFiles[i].name, expectedName);
      assert.equal(batchBrowser.json.savedFiles[i].name, expectedName);
      assert.equal(
        batchBrowser.json.savedFiles[i].savedBytes,
        batchServer.json.savedFiles[i].savedBytes,
      );
      assert.equal(
        batchBrowser.json.savedFiles[i].sha256,
        batchServer.json.savedFiles[i].sha256,
      );
    }

    const savedDiskFiles = (await fs.readdir(path.join(uploadsDir, 'batch-10-browser'))).sort();
    assert.equal(savedDiskFiles.length, 10);

    console.log('Integration verification PASSED:');
    console.log({
      codecVersion: health.codecVersion,
      wasmBinaryBytes: health.wasmBinaryBytes,
      singleServerPayloadBytes: singleServer.json.uploadPayloadBytes,
      singleBrowserPayloadBytes: singleBrowser.json.uploadPayloadBytes,
      singleSha256Match: true,
      batch10ServerPayloadBytes: batchServer.json.uploadPayloadBytes,
      batch10BrowserPayloadBytes: batchBrowser.json.uploadPayloadBytes,
      batch10OutputTotalBytes: batchServer.json.outputTotalBytes,
      batch10AllSha256Match: true,
    });
  } finally {
    await instance.close();
    await fs.rm(uploadsDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('Integration verification FAILED:', err);
  process.exit(1);
});
