import decode, { init as initDecode } from '../node_modules/@jsquash/jpeg/decode.js';
import encode, { init as initEncode } from '../node_modules/@jsquash/jpeg/encode.js';

export const CODEC_VERSION = '@jsquash/jpeg@1.6.0';
export const DEFAULT_QUALITY = 75;

const DEC_WASM_URL = new URL('../node_modules/@jsquash/jpeg/codec/dec/mozjpeg_dec.wasm', import.meta.url);
const ENC_WASM_URL = new URL('../node_modules/@jsquash/jpeg/codec/enc/mozjpeg_enc.wasm', import.meta.url);

let initPromise = null;
let cachedInitResult = null;

async function loadWasmBytes(url) {
  if (typeof window === 'undefined' && typeof process !== 'undefined' && process.versions?.node) {
    const { readFile } = await import('node:fs/promises');
    const buf = await readFile(url);
    return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  }
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch Wasm binary ${url}: ${response.status} ${response.statusText}`);
  }
  return response.arrayBuffer();
}

function toArrayBuffer(inputBytes) {
  if (inputBytes instanceof ArrayBuffer) {
    return inputBytes;
  }
  if (ArrayBuffer.isView(inputBytes)) {
    if (inputBytes.byteOffset === 0 && inputBytes.byteLength === inputBytes.buffer.byteLength) {
      return inputBytes.buffer;
    }
    return inputBytes.buffer.slice(inputBytes.byteOffset, inputBytes.byteOffset + inputBytes.byteLength);
  }
  throw new TypeError('Expected Uint8Array or ArrayBuffer for inputBytes');
}

/**
 * Nạp, biên dịch và khởi tạo sẵn module Wasm (decode + encode).
 * Gọi 1 lần lúc khởi động server và 1 lần lúc tải trang demo.
 * @returns {Promise<{ codecInitMs: number, wasmBinaryBytes: number, codecVersion: string }>}
 */
export async function initCodec() {
  if (cachedInitResult) {
    return cachedInitResult;
  }
  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    const t0 = performance.now();

    const [decBytes, encBytes] = await Promise.all([
      loadWasmBytes(DEC_WASM_URL),
      loadWasmBytes(ENC_WASM_URL),
    ]);

    const [decModule, encModule] = await Promise.all([
      WebAssembly.compile(decBytes),
      WebAssembly.compile(encBytes),
    ]);

    await initDecode(decModule);
    await initEncode(encModule);

    // Warm-up 1x1 pixel to ensure both Emscripten runtimes are fully instantiated before timing.
    const warmupImage = {
      data: new Uint8ClampedArray([128, 128, 128, 255]),
      width: 1,
      height: 1,
    };
    const warmupJpeg = await encode(warmupImage, { quality: DEFAULT_QUALITY });
    await decode(warmupJpeg);

    const t1 = performance.now();
    cachedInitResult = {
      codecInitMs: Number((t1 - t0).toFixed(2)),
      wasmBinaryBytes: decBytes.byteLength + encBytes.byteLength,
      codecVersion: CODEC_VERSION,
    };
    return cachedInitResult;
  })();

  try {
    return await initPromise;
  } catch (err) {
    initPromise = null;
    throw err;
  }
}

/**
 * Nén một ảnh JPEG bằng đường decode -> encode của @jsquash/jpeg.
 * @param {Uint8Array | ArrayBuffer} inputBytes
 * @param {{ quality?: number }} [options] - Mặc định { quality: 75 }
 * @returns {Promise<Uint8Array>}
 */
export async function compressJpeg(inputBytes, options = { quality: DEFAULT_QUALITY }) {
  await initCodec();
  const quality = options?.quality ?? DEFAULT_QUALITY;
  const imageData = await decode(toArrayBuffer(inputBytes));
  const encodedBuffer = await encode(imageData, { quality });
  return new Uint8Array(encodedBuffer);
}

/**
 * Nén tuần tự toàn bộ lô ảnh theo đúng thứ tự đầu vào (concurrency = 1).
 * @param {Array<{ name: string, bytes: Uint8Array | ArrayBuffer }>} files
 * @param {{ quality?: number }} [options]
 * @returns {Promise<{
 *   outputs: Array<{ name: string, bytes: Uint8Array }>,
 *   compressMs: number
 * }>}
 */
export async function compressBatchSequential(files, options = { quality: DEFAULT_QUALITY }) {
  await initCodec();
  const quality = options?.quality ?? DEFAULT_QUALITY;
  const outputs = [];

  const t0 = performance.now();
  for (const file of files) {
    const bytes = await compressJpeg(file.bytes, { quality });
    outputs.push({ name: file.name, bytes });
  }
  const t1 = performance.now();

  return {
    outputs,
    compressMs: Number((t1 - t0).toFixed(2)),
  };
}
