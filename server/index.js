import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import {
  compressBatchSequential,
  DEFAULT_QUALITY,
  initCodec,
} from '../shared/codec.js';
import { parseMultipartFormData } from './multipart.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const DEFAULT_UPLOADS_DIR = path.join(REPO_ROOT, 'tmp', 'uploads');
const MAX_UPLOAD_BYTES = 250 * 1_000_000; // 250 MB safety cap

const STATIC_ALLOWLIST = [
  { prefix: '/demo/', root: path.join(REPO_ROOT, 'demo') },
  { prefix: '/shared/', root: path.join(REPO_ROOT, 'shared') },
  {
    prefix: '/node_modules/@jsquash/jpeg/',
    root: path.join(REPO_ROOT, 'node_modules', '@jsquash', 'jpeg'),
  },
];

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.wasm': 'application/wasm',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

function round2(value) {
  return Number(value.toFixed(2));
}

function isJpegBytes(bytes) {
  return bytes && bytes.byteLength >= 2 && bytes[0] === 0xff && bytes[1] === 0xd8;
}

function sanitizeSegment(input, fallback) {
  const cleaned = String(input || '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!cleaned || cleaned === '.' || cleaned === '..') {
    return fallback;
  }
  return cleaned.slice(0, 120);
}

function sha256Hex(bytes) {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readRequestBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    let settled = false;

    const fail = (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    };

    req.on('data', (chunk) => {
      if (settled) return;
      totalBytes += chunk.length;
      if (totalBytes > maxBytes) {
        const err = new Error(`Upload payload exceeds limit of ${maxBytes} bytes`);
        err.statusCode = 413;
        req.resume();
        fail(err);
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      resolve({
        rawBody: Buffer.concat(chunks, totalBytes),
        uploadPayloadBytes: totalBytes,
      });
    });

    req.on('error', fail);
    req.on('aborted', () => {
      const err = new Error('Client aborted upload request');
      err.statusCode = 499;
      fail(err);
    });
  });
}

function resolveStaticFile(pathname) {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    return null;
  }

  if (decodedPath.includes('\0')) {
    return null;
  }

  for (const { prefix, root } of STATIC_ALLOWLIST) {
    if (!decodedPath.startsWith(prefix)) continue;

    let relPath = decodedPath.slice(prefix.length);
    if (prefix === '/demo/' && relPath === '') {
      relPath = 'index.html';
    }

    const absRoot = path.resolve(root);
    const absFile = path.resolve(absRoot, relPath);
    if (absFile !== absRoot && !absFile.startsWith(absRoot + path.sep)) {
      return null;
    }
    return absFile;
  }

  return null;
}

async function serveStatic(req, res, pathname) {
  if (pathname === '/' || pathname === '/demo') {
    res.writeHead(302, { Location: '/demo/' });
    res.end();
    return;
  }

  const filePath = resolveStaticFile(pathname);
  if (!filePath) {
    sendJson(res, 404, { ok: false, error: 'Not found' });
    return;
  }

  let stat;
  try {
    stat = await fs.stat(filePath);
  } catch {
    sendJson(res, 404, { ok: false, error: 'Not found' });
    return;
  }

  if (!stat.isFile()) {
    sendJson(res, 404, { ok: false, error: 'Not found' });
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const headers = {
    'Content-Type': contentType,
    'Content-Length': stat.size,
  };

  if (req.method === 'HEAD') {
    res.writeHead(200, headers);
    res.end();
    return;
  }

  const content = await fs.readFile(filePath);
  res.writeHead(200, headers);
  res.end(content);
}

/**
 * Starts the local benchmark HTTP server after pre-warming the shared Wasm codec.
 *
 * @param {{ host?: string, port?: number, uploadsDir?: string, quiet?: boolean }} [options]
 * @returns {Promise<{
 *   server: http.Server,
 *   host: string,
 *   port: number,
 *   url: string,
 *   codecInfo: { codecInitMs: number, wasmBinaryBytes: number, codecVersion: string },
 *   close: () => Promise<void>
 * }>}
 */
export async function startServer(options = {}) {
  const host = options.host ?? process.env.HOST ?? '127.0.0.1';
  const requestedPort = options.port ?? Number(process.env.PORT ?? 3000);
  const uploadsDir = path.resolve(options.uploadsDir ?? DEFAULT_UPLOADS_DIR);
  const quiet = options.quiet ?? false;

  // Symmetric pre-warm: compile and instantiate MozJPEG decode/encode Wasm before accepting requests.
  const codecInfo = await initCodec();
  let benchmarkBusy = false;

  const server = http.createServer(async (req, res) => {
    try {
      const requestUrl = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);
      const { pathname } = requestUrl;

      if (pathname === '/api/health') {
        if (req.method !== 'GET' && req.method !== 'HEAD') {
          sendJson(res, 405, { ok: false, error: 'Method not allowed' });
          return;
        }
        const payload = {
          ok: true,
          codecReady: true,
          codecVersion: codecInfo.codecVersion,
          codecInitMs: codecInfo.codecInitMs,
          wasmBinaryBytes: codecInfo.wasmBinaryBytes,
          jpegQuality: DEFAULT_QUALITY,
          concurrency: 1,
        };
        if (req.method === 'HEAD') {
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end();
          return;
        }
        sendJson(res, 200, payload);
        return;
      }

      if (pathname === '/api/benchmark') {
        if (req.method !== 'POST') {
          sendJson(res, 405, { ok: false, error: 'Method not allowed; use POST' });
          return;
        }

        if (benchmarkBusy) {
          sendJson(res, 409, {
            ok: false,
            error: 'A benchmark run is already in progress on the server',
          });
          return;
        }

        const contentType = req.headers['content-type'];
        if (!contentType || !/^multipart\/form-data\b/i.test(contentType)) {
          sendJson(res, 415, {
            ok: false,
            error: 'Content-Type must be multipart/form-data',
          });
          return;
        }

        benchmarkBusy = true;
        try {
          const { rawBody, uploadPayloadBytes } = await readRequestBody(req, MAX_UPLOAD_BYTES);
          const tServerStart = performance.now();

          let parsed;
          try {
            parsed = parseMultipartFormData(rawBody, contentType);
          } catch (err) {
            sendJson(res, 400, { ok: false, error: `Invalid multipart body: ${err.message}` });
            return;
          }

          const mode = parsed.fields.mode;
          if (mode !== 'server' && mode !== 'browser') {
            sendJson(res, 400, {
              ok: false,
              error: 'Field "mode" must be either "server" or "browser"',
            });
            return;
          }

          const uploadedFiles = parsed.files.filter((file) => file.field === 'files');
          if (uploadedFiles.length === 0) {
            sendJson(res, 400, {
              ok: false,
              error: 'At least one JPEG file must be uploaded under field "files"',
            });
            return;
          }

          for (let i = 0; i < uploadedFiles.length; i++) {
            if (!isJpegBytes(uploadedFiles[i].bytes)) {
              sendJson(res, 400, {
                ok: false,
                error: `File "${uploadedFiles[i].name || `#${i + 1}`}" is not a valid JPEG`,
              });
              return;
            }
          }

          const runId = parsed.fields.runId?.trim() || `${mode}-${Date.now()}`;
          const safeRunId = sanitizeSegment(runId, `${mode}-${Date.now()}`);

          let serverCompressMs = 0;
          let outputsToSave;

          if (mode === 'server') {
            const { outputs, compressMs } = await compressBatchSequential(
              uploadedFiles.map((file) => ({ name: file.name, bytes: file.bytes })),
              { quality: DEFAULT_QUALITY },
            );
            serverCompressMs = compressMs;
            outputsToSave = outputs.map((output, idx) => ({
              name: output.name,
              receivedBytes: uploadedFiles[idx].bytes.byteLength,
              bytes: output.bytes,
            }));
          } else {
            outputsToSave = uploadedFiles.map((file) => ({
              name: file.name,
              receivedBytes: file.bytes.byteLength,
              bytes: file.bytes,
            }));
          }

          // Clean previous temporary batch and persist all output files before responding 200 OK.
          const tWriteStart = performance.now();
          await fs.rm(uploadsDir, { recursive: true, force: true });
          const runDir = path.join(uploadsDir, safeRunId);
          await fs.mkdir(runDir, { recursive: true });

          const usedFilenames = new Set();
          for (let i = 0; i < outputsToSave.length; i++) {
            const item = outputsToSave[i];
            const fallbackName = `${String(i + 1).padStart(2, '0')}.jpg`;
            let diskName = sanitizeSegment(path.basename(item.name || fallbackName), fallbackName);
            if (usedFilenames.has(diskName)) {
              diskName = `${String(i + 1).padStart(2, '0')}-${diskName}`;
            }
            usedFilenames.add(diskName);
            await fs.writeFile(path.join(runDir, diskName), item.bytes);
          }
          const serverWriteMs = round2(performance.now() - tWriteStart);

          const savedFiles = outputsToSave.map((item) => ({
            name: item.name,
            receivedBytes: item.receivedBytes,
            savedBytes: item.bytes.byteLength,
            sha256: sha256Hex(item.bytes),
          }));

          const outputTotalBytes = savedFiles.reduce((sum, file) => sum + file.savedBytes, 0);
          const uploadPayloadMB = round2(uploadPayloadBytes / 1_000_000);
          const serverTotalMs = round2(performance.now() - tServerStart);

          sendJson(res, 200, {
            ok: true,
            mode,
            runId,
            fileCount: savedFiles.length,
            uploadPayloadBytes,
            uploadPayloadMB,
            outputTotalBytes,
            serverCompressMs,
            serverWriteMs,
            serverTotalMs,
            savedFiles,
          });
          return;
        } finally {
          benchmarkBusy = false;
        }
      }

      if (req.method === 'GET' || req.method === 'HEAD') {
        await serveStatic(req, res, pathname);
        return;
      }

      sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    } catch (err) {
      if (res.headersSent) {
        res.destroy();
        return;
      }
      const statusCode = Number.isInteger(err?.statusCode) ? err.statusCode : 500;
      sendJson(res, statusCode, {
        ok: false,
        error: err instanceof Error ? err.message : 'Internal server error',
      });
    }
  });

  // Disable request timeout so slow network-throttled uploads never time out prematurely.
  server.requestTimeout = 0;

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(requestedPort, host, () => {
      server.off('error', reject);
      resolve();
    });
  });

  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : requestedPort;
  const url = `http://${host}:${port}`;

  if (!quiet) {
    console.log(
      `[benchmark-server] Ready at ${url}/demo/ (${codecInfo.codecVersion}, pre-warm ${codecInfo.codecInitMs} ms, wasm ${codecInfo.wasmBinaryBytes} bytes)`,
    );
  }

  const close = () =>
    new Promise((resolve, reject) => {
      server.closeIdleConnections?.();
      server.close((err) => (err ? reject(err) : resolve()));
    });

  return { server, host, port, url, codecInfo, close };
}

const isMainModule =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMainModule) {
  const instance = await startServer();

  const shutdown = async () => {
    await instance.close();
    process.exit(0);
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}
