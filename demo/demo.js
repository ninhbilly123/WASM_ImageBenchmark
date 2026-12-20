import {
  compressBatchSequential,
  DEFAULT_QUALITY,
  initCodec,
} from '../shared/codec.js';

const mainEl = document.querySelector('#main');
const fileInput = document.querySelector('#files');
const dropZone = document.querySelector('#drop-zone');
const batch = document.querySelector('#batch');
const fileAlert = document.querySelector('#file-alert');
const fileList = document.querySelector('#file-list');
const fileSummary = document.querySelector('#file-summary');
const clearFiles = document.querySelector('#clear-files');
const runButton = document.querySelector('#run-benchmark');
const statusMessage = document.querySelector('#status-message');
const metricPayload = document.querySelector('#metric-payload');
const metricPayloadWrap = document.querySelector('#metric-payload-wrap');
const metricLatency = document.querySelector('#metric-latency');
const metricLatencyWrap = document.querySelector('#metric-latency-wrap');
const resultNote = document.querySelector('#result-note');
const runDetails = document.querySelector('#run-details');
const detailMode = document.querySelector('#detail-mode');
const detailSizes = document.querySelector('#detail-sizes');
const detailCompress = document.querySelector('#detail-compress');
const detailWrite = document.querySelector('#detail-write');
const detailWasm = document.querySelector('#detail-wasm');
const flows = document.querySelectorAll('[data-flow]');
const modeInputs = document.querySelectorAll('input[name="mode"]');

const numberFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });

let selectedFiles = [];
let codecInfo = null;
let isInitialized = false;
let isRunning = false;
let runCounter = 0;

function round2(value) {
  return Number(value.toFixed(2));
}

function formatSize(bytes) {
  if (bytes < 1_000_000) return `${numberFormat.format(bytes / 1_000)} kB`;
  return `${numberFormat.format(bytes / 1_000_000)} MB`;
}

function setBenchmarkState(state) {
  mainEl.dataset.benchmarkState = state;
}

function setStatus(message, { error = false } = {}) {
  statusMessage.textContent = message;
  statusMessage.classList.toggle('is-error', error);
}

function getSelectedMode() {
  return document.querySelector('input[name="mode"]:checked')?.value || 'server';
}

function syncControls() {
  runButton.disabled = !isInitialized || isRunning || selectedFiles.length === 0;
  clearFiles.disabled = isRunning;
  fileInput.disabled = isRunning;
  for (const input of modeInputs) {
    input.disabled = isRunning;
  }
}

function showFiles(fileCollection) {
  const files = Array.from(fileCollection);
  const jpegFiles = files.filter(
    (file) => file.type === 'image/jpeg' || (!file.type && /\.jpe?g$/i.test(file.name)),
  );
  const rejectedCount = files.length - jpegFiles.length;
  fileAlert.hidden = rejectedCount === 0;
  fileAlert.textContent = rejectedCount
    ? `Đã bỏ qua ${rejectedCount} tệp ngoài định dạng JPEG.`
    : '';

  selectedFiles = jpegFiles;

  fileList.replaceChildren();
  for (const file of jpegFiles) {
    const item = document.createElement('li');
    const name = document.createElement('span');
    const size = document.createElement('span');
    name.textContent = file.name;
    size.textContent = formatSize(file.size);
    item.append(name, size);
    fileList.append(item);
  }

  const totalBytes = jpegFiles.reduce((sum, file) => sum + file.size, 0);
  batch.hidden = jpegFiles.length === 0;
  fileSummary.textContent = jpegFiles.length
    ? `${jpegFiles.length} ảnh · ${formatSize(totalBytes)}`
    : '';

  if (isInitialized && !isRunning) {
    if (mainEl.dataset.benchmarkState !== 'ready') {
      setBenchmarkState('ready');
    }
    setStatus(
      selectedFiles.length
        ? `Sẵn sàng đo ${selectedFiles.length} ảnh JPEG (${codecInfo.codecVersion}).`
        : 'Codec Wasm và máy chủ đã sẵn sàng. Chọn ít nhất 1 ảnh JPEG để chạy phép đo.',
    );
  }

  syncControls();
}

function renderResult(result) {
  const payloadText = numberFormat.format(result.uploadPayloadMB);
  const latencyText = numberFormat.format(result.endToEndLatencyMs);

  metricPayload.textContent = payloadText;
  metricPayloadWrap.setAttribute('aria-label', `${payloadText} MB`);

  metricLatency.textContent = latencyText;
  metricLatencyWrap.setAttribute('aria-label', `${latencyText} ms`);

  const modeLabel =
    result.mode === 'browser' ? 'Trình duyệt (nén trước khi tải lên)' : 'Máy chủ (tải lên rồi nén)';

  resultNote.textContent = `Đã xác nhận lưu ${result.fileCount} ảnh trên máy chủ (${result.uploadPayloadBytes.toLocaleString('vi-VN')} byte HTTP body).`;

  detailMode.textContent = modeLabel;
  detailSizes.textContent = `${formatSize(result.inputTotalBytes)} → ${formatSize(result.outputTotalBytes)}`;
  detailCompress.textContent = `${numberFormat.format(result.browserCompressMs)} ms / ${numberFormat.format(result.serverCompressMs)} ms`;
  detailWrite.textContent = `${numberFormat.format(result.serverWriteMs)} ms (tổng xử lý server: ${numberFormat.format(result.serverTotalMs)} ms)`;
  detailWasm.textContent = `${numberFormat.format(result.codecInitMs)} ms · ${formatSize(result.wasmBinaryBytes)}`;
  runDetails.hidden = false;
}

async function checkServerHealth() {
  const response = await fetch('/api/health', { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(`Máy chủ trả mã HTTP ${response.status} tại /api/health`);
  }
  const health = await response.json();
  if (!health?.ok || !health?.codecReady) {
    throw new Error('Máy chủ chưa hoàn tất khởi tạo codec Wasm');
  }
  return health;
}

async function initializeBenchmark() {
  setBenchmarkState('initializing');
  syncControls();

  if (window.location.protocol === 'file:') {
    setStatus(
      'Không thể gọi API và Wasm qua file://. Hãy chạy "npm start" rồi mở http://127.0.0.1:3000/.',
      { error: true },
    );
    setBenchmarkState('error');
    return;
  }

  try {
    await checkServerHealth();
    codecInfo = await initCodec();
    isInitialized = true;
    setStatus(
      selectedFiles.length
        ? `Sẵn sàng đo ${selectedFiles.length} ảnh JPEG (${codecInfo.codecVersion}).`
        : `Codec Wasm (${codecInfo.codecVersion}) và máy chủ đã sẵn sàng. Chọn ảnh JPEG để đo.`,
    );
    syncControls();
    setBenchmarkState('ready');
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    setStatus(`Không thể khởi tạo phép đo: ${message}`, { error: true });
    setBenchmarkState('error');
  }
}

async function runBenchmark() {
  if (!isInitialized || isRunning || selectedFiles.length === 0) return;

  const mode = getSelectedMode();
  const batchFiles = [...selectedFiles];
  const inputTotalBytes = batchFiles.reduce((sum, file) => sum + file.size, 0);
  const customRunId =
    typeof window.__nextRunId === 'string' && window.__nextRunId.trim()
      ? window.__nextRunId.trim()
      : null;
  window.__nextRunId = null;
  const runId = customRunId || `${mode}-${Date.now()}-${++runCounter}`;

  // Transition state synchronously before any await so automation never reads a stale "done" state.
  isRunning = true;
  window.__lastBenchmarkResult = null;
  setBenchmarkState('running');
  syncControls();
  setStatus(
    mode === 'browser'
      ? `Đang nén ${batchFiles.length} ảnh bằng Wasm trên trình duyệt rồi tải lên…`
      : `Đang tải ${batchFiles.length} ảnh JPEG gốc lên để máy chủ nén Wasm…`,
  );

  try {
    const t0 = performance.now();
    let browserCompressMs = 0;

    const formData = new FormData();
    formData.append('mode', mode);
    formData.append('runId', runId);

    if (mode === 'browser') {
      const inputBatch = [];
      for (const file of batchFiles) {
        const buffer = await file.arrayBuffer();
        inputBatch.push({ name: file.name, bytes: new Uint8Array(buffer) });
      }

      const { outputs, compressMs } = await compressBatchSequential(inputBatch, {
        quality: DEFAULT_QUALITY,
      });
      browserCompressMs = compressMs;

      for (const item of outputs) {
        const blob = new Blob([item.bytes], { type: 'image/jpeg' });
        formData.append('files', blob, item.name);
      }
    } else {
      for (const file of batchFiles) {
        formData.append('files', file, file.name);
      }
    }

    const response = await fetch('/api/benchmark', {
      method: 'POST',
      body: formData,
    });

    let data;
    try {
      data = await response.json();
    } catch {
      throw new Error(`Phản hồi từ máy chủ không phải JSON hợp lệ (HTTP ${response.status})`);
    }

    if (!response.ok || !data?.ok) {
      throw new Error(data?.error || `Máy chủ từ chối yêu cầu (HTTP ${response.status})`);
    }

    const t1 = performance.now();
    const endToEndLatencyMs = round2(t1 - t0);

    const result = {
      mode,
      runId: data.runId,
      fileCount: data.fileCount,
      inputTotalBytes,
      uploadPayloadBytes: data.uploadPayloadBytes,
      uploadPayloadMB: data.uploadPayloadMB,
      endToEndLatencyMs,
      browserCompressMs,
      serverCompressMs: data.serverCompressMs,
      serverWriteMs: data.serverWriteMs,
      serverTotalMs: data.serverTotalMs,
      outputTotalBytes: data.outputTotalBytes,
      codecInitMs: codecInfo.codecInitMs,
      wasmBinaryBytes: codecInfo.wasmBinaryBytes,
      savedFiles: data.savedFiles,
    };

    window.__lastBenchmarkResult = result;
    renderResult(result);
    setStatus(
      `Hoàn tất lượt đo (${mode === 'browser' ? 'Trình duyệt' : 'Máy chủ'}): ${numberFormat.format(result.uploadPayloadMB)} MB · ${numberFormat.format(result.endToEndLatencyMs)} ms.`,
    );

    isRunning = false;
    syncControls();
    setBenchmarkState('done');
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    isRunning = false;
    window.__lastBenchmarkResult = null;
    setStatus(`Lỗi khi chạy phép đo: ${message}`, { error: true });
    syncControls();
    setBenchmarkState('error');
  }
}

fileInput.addEventListener('change', () => showFiles(fileInput.files));

dropZone.addEventListener('dragover', (event) => {
  if (isRunning || !event.dataTransfer.types.includes('Files')) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = 'copy';
  dropZone.classList.add('is-over');
});

dropZone.addEventListener('dragleave', (event) => {
  if (!dropZone.contains(event.relatedTarget)) dropZone.classList.remove('is-over');
});

dropZone.addEventListener('drop', (event) => {
  event.preventDefault();
  dropZone.classList.remove('is-over');
  if (isRunning || !event.dataTransfer.files.length) return;
  fileInput.value = '';
  showFiles(event.dataTransfer.files);
});

clearFiles.addEventListener('click', () => {
  if (isRunning) return;
  fileInput.value = '';
  showFiles([]);
  fileInput.focus();
});

for (const mode of modeInputs) {
  mode.addEventListener('change', () => {
    for (const flow of flows) {
      flow.classList.toggle('is-active', flow.dataset.flow === mode.value);
    }
    if (isInitialized && !isRunning && mainEl.dataset.benchmarkState !== 'ready') {
      setBenchmarkState('ready');
    }
  });
}

runButton.addEventListener('click', runBenchmark);

initializeBenchmark();
