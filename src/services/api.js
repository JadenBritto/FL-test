/**
 * API Service Layer — connects React frontend to FastAPI backend.
 *
 * Provides graceful fallback to dummy data when the backend is
 * unreachable (e.g., development without running the Python server).
 *
 * Base URL defaults to http://localhost:8000 but can be overridden
 * with the VITE_API_URL environment variable.
 */

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

let _backendOnline = null; // null = unknown, true/false after first check

/**
 * Generic fetch wrapper with timeout & error handling.
 */
async function apiFetch(path, options = {}) {
  const url = `${BASE_URL}${path}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeout || 8000);

  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
    clearTimeout(timeout);

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.detail || `HTTP ${res.status}`);
    }
    return await res.json();
  } catch (err) {
    clearTimeout(timeout);
    if (err.name === 'AbortError') {
      throw new Error('Request timed out');
    }
    throw err;
  }
}

// ── Health / connectivity ─────────────────────────
export async function checkBackend() {
  try {
    const data = await apiFetch('/api/health', { timeout: 3000 });
    _backendOnline = true;
    return data;
  } catch {
    _backendOnline = false;
    return null;
  }
}

export function isBackendOnline() {
  return _backendOnline === true;
}

// ── Auth ──────────────────────────────────────────
export async function demoLogin(role, clientId = 1) {
  return apiFetch('/api/auth/demo-login', {
    method: 'POST',
    body: JSON.stringify({ role, client_id: clientId }),
  });
}

export async function googleLogin(credential, role, clientId = 1) {
  return apiFetch('/api/auth/google', {
    method: 'POST',
    body: JSON.stringify({ credential, role, client_id: clientId }),
  });
}

// ── Admin endpoints ───────────────────────────────
export async function fetchGlobalMetrics() {
  return apiFetch('/api/admin/metrics');
}

export async function fetchAccuracyCurve() {
  return apiFetch('/api/admin/accuracy-curve');
}

export async function fetchClientComparison() {
  return apiFetch('/api/admin/client-comparison');
}

export async function fetchAllClients() {
  return apiFetch('/api/admin/clients');
}

export async function fetchTrainingHistory(limit = 50) {
  return apiFetch(`/api/admin/training-history?limit=${limit}`);
}

export async function fetchDetectionSummary() {
  return apiFetch('/api/admin/detection');
}

export async function fetchActivityFeed(limit = 20) {
  return apiFetch(`/api/admin/activity?limit=${limit}`);
}

export async function fetchPrivacyReport() {
  return apiFetch('/api/admin/privacy');
}

export async function fetchAggregationHistory() {
  return apiFetch('/api/admin/aggregation-history');
}

export async function triggerAggregation() {
  return apiFetch('/api/admin/aggregate', { method: 'POST' });
}

export async function runSimulation(rounds = 3, epochs = 5) {
  return apiFetch(`/api/admin/simulate?rounds=${rounds}&epochs=${epochs}`, {
    method: 'POST',
    timeout: 120000, // simulations can take a while
  });
}

// ── Client endpoints ──────────────────────────────
export async function fetchClientMetrics(clientId) {
  return apiFetch(`/api/client/${clientId}/metrics`);
}

export async function fetchClientAccuracyCurve(clientId) {
  return apiFetch(`/api/client/${clientId}/accuracy-curve`);
}

export async function fetchClientTrainingHistory(clientId, limit = 50) {
  return apiFetch(`/api/client/${clientId}/training-history?limit=${limit}`);
}

export async function fetchClientSentiment(clientId) {
  return apiFetch(`/api/client/${clientId}/sentiment`);
}

export async function fetchClientDataInfo(clientId) {
  return apiFetch(`/api/client/${clientId}/data-info`);
}

export async function startClientTraining(clientId, { epochs = 10, learningRate = 0.01, batchSize = 32, applyDp = true } = {}) {
  return apiFetch(`/api/client/${clientId}/train`, {
    method: 'POST',
    body: JSON.stringify({
      epochs,
      learning_rate: learningRate,
      batch_size: batchSize,
      apply_dp: applyDp,
    }),
    timeout: 120000, // training can take a while
  });
}

export async function fetchTrainStatus(clientId) {
  return apiFetch(`/api/client/${clientId}/train/status`);
}

export async function uploadDataset(clientId, file) {
  const formData = new FormData();
  formData.append('file', file);

  const url = `${BASE_URL}/api/client/${clientId}/upload`;
  const res = await fetch(url, { method: 'POST', body: formData });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail || `Upload failed: HTTP ${res.status}`);
  }
  return res.json();
}

// ── Config ────────────────────────────────────────
export async function fetchConfig() {
  return apiFetch('/api/config');
}

export async function fetchPublicStats() {
  return apiFetch('/api/stats');
}

// ── WebSocket ─────────────────────────────────────
export function connectWebSocket(onMessage) {
  const wsUrl = BASE_URL.replace(/^http/, 'ws') + '/ws/updates';
  let ws;
  let reconnectTimer;

  const connect = () => {
    ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      console.log('[WS] Connected');
      ws.send(JSON.stringify({ type: 'subscribe', channel: 'all' }));
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        onMessage(data);
      } catch {
        // ignore non-JSON
      }
    };

    ws.onclose = () => {
      console.log('[WS] Disconnected, reconnecting in 5s...');
      reconnectTimer = setTimeout(connect, 5000);
    };

    ws.onerror = () => {
      ws.close();
    };
  };

  connect();

  // Return cleanup function
  return () => {
    clearTimeout(reconnectTimer);
    if (ws) ws.close();
  };
}

export default {
  checkBackend,
  isBackendOnline,
  demoLogin,
  googleLogin,
  fetchGlobalMetrics,
  fetchAccuracyCurve,
  fetchClientComparison,
  fetchAllClients,
  fetchTrainingHistory,
  fetchDetectionSummary,
  fetchActivityFeed,
  fetchPrivacyReport,
  fetchAggregationHistory,
  triggerAggregation,
  runSimulation,
  fetchClientMetrics,
  fetchClientAccuracyCurve,
  fetchClientTrainingHistory,
  fetchClientSentiment,
  fetchClientDataInfo,
  startClientTraining,
  fetchTrainStatus,
  uploadDataset,
  fetchConfig,
  fetchPublicStats,
  connectWebSocket,
};
