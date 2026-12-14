// Module: Ket noi WebSocket va goi REST API Backend

const ENV_BACKEND = typeof import.meta !== 'undefined' && import.meta.env?.VITE_BACKEND_URL
  ? import.meta.env.VITE_BACKEND_URL.replace(/\/$/, '')
  : null;

const API_KEY = typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_KEY
  ? import.meta.env.VITE_API_KEY.trim()
  : '';

function getAuthHeaders(includeJson = true) {
  const headers = {};
  if (includeJson) headers['Content-Type'] = 'application/json';
  if (API_KEY) headers['X-API-Key'] = API_KEY;
  return headers;
}

export const BACKEND_URL = ENV_BACKEND
  ? ENV_BACKEND
  : typeof window !== 'undefined'
    ? (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
        ? `${window.location.protocol}//${window.location.hostname}:5000`
        : window.location.origin)
    : 'http://localhost:5000';

const WS_PROTOCOL = BACKEND_URL.startsWith('https') ? 'wss' : 'ws';
const BASE_WS_URL = BACKEND_URL.replace(/^http(s)?:\/\//, `${WS_PROTOCOL}://`);
export const WS_URL = API_KEY ? `${BASE_WS_URL}?apiKey=${encodeURIComponent(API_KEY)}` : BASE_WS_URL;

class SocketClient {
  constructor() {
    this.ws = null;
    this.listeners = new Map();
    this.connect();
  }

  connect() {
    try {
      this.ws = new WebSocket(WS_URL);

      this.ws.onopen = () => {
        console.log('[WebSocket] Đã kết nối tới Backend CareGuard');
        const callbacks = this.listeners.get('ws_status') || [];
        callbacks.forEach((cb) => cb(true));
      };

      this.ws.onmessage = (event) => {
        try {
          const { event: eventName, data } = JSON.parse(event.data);
          const callbacks = this.listeners.get(eventName) || [];
          callbacks.forEach((cb) => cb(data));
        } catch (e) {
          console.warn('[WebSocket] Lỗi phân tích gói tin:', e);
        }
      };

      this.ws.onclose = () => {
        console.log('[WebSocket] Mất kết nối. Đang thử kết nối lại sau 2.5s...');
        const callbacks = this.listeners.get('ws_status') || [];
        callbacks.forEach((cb) => cb(false));
        setTimeout(() => this.connect(), 2500);
      };

      this.ws.onerror = (err) => {
        console.warn('[WebSocket] Lỗi kết nối:', err.message);
      };
    } catch (e) {
      setTimeout(() => this.connect(), 3000);
    }
  }

  on(eventName, callback) {
    if (!this.listeners.has(eventName)) {
      this.listeners.set(eventName, []);
    }
    this.listeners.get(eventName).push(callback);
  }

  off(eventName, callback) {
    if (!this.listeners.has(eventName)) return;
    if (!callback) {
      this.listeners.delete(eventName);
    } else {
      const arr = this.listeners.get(eventName).filter((cb) => cb !== callback);
      this.listeners.set(eventName, arr);
    }
  }

  emit(eventName, data) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ event: eventName, data }));
    }
  }
}

export const socket = new SocketClient();

export const triggerRemoteFall = async (deviceId = 'CARE_S3_01') => {
  try {
    const res = await fetch(`${BACKEND_URL}/api/simulation/trigger-fall`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ deviceId, source: 'WEB_TEST' })
    });
    return await res.json();
  } catch (err) {
    return { success: false, error: err.message };
  }
};

export const triggerRemoteSOS = async (deviceId = 'CARE_S3_01') => {
  try {
    const res = await fetch(`${BACKEND_URL}/api/simulation/trigger-sos`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ deviceId, source: 'WEB_TEST' })
    });
    return await res.json();
  } catch (err) {
    return { success: false, error: err.message };
  }
};

export const cancelRemoteAlert = async (deviceId = 'CARE_S3_01') => {
  try {
    const res = await fetch(`${BACKEND_URL}/api/alerts/cancel`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ deviceId, reason: 'Người thân bấm hủy từ xa trên Web Dashboard' })
    });
    return await res.json();
  } catch (err) {
    return { success: false, error: err.message };
  }
};

export const fetchHistory = async (limit = 40, deviceId = null) => {
  try {
    const query = deviceId
      ? `limit=${limit}&deviceId=${encodeURIComponent(deviceId)}`
      : `limit=${limit}`;
    const res = await fetch(`${BACKEND_URL}/api/telemetry/history?${query}`, {
      headers: getAuthHeaders(false)
    });
    return await res.json();
  } catch (err) {
    return [];
  }
};

export const fetchIncidents = async (deviceId = null) => {
  try {
    const url = deviceId
      ? `${BACKEND_URL}/api/incidents?deviceId=${encodeURIComponent(deviceId)}`
      : `${BACKEND_URL}/api/incidents`;
    const res = await fetch(url, { headers: getAuthHeaders(false) });
    return await res.json();
  } catch (err) {
    return [];
  }
};

export const fetchHealthHistory = async (deviceId = null, limit = 100) => {
  try {
    const url = deviceId
      ? `${BACKEND_URL}/api/health-history?deviceId=${deviceId}&limit=${limit}`
      : `${BACKEND_URL}/api/health-history?limit=${limit}`;
    const res = await fetch(url, { headers: getAuthHeaders(false) });
    return await res.json();
  } catch (err) {
    return [];
  }
};

export const triggerHourlySnapshot = async () => {
  try {
    const res = await fetch(`${BACKEND_URL}/api/health-history/snapshot`, {
      method: 'POST',
      headers: getAuthHeaders(false)
    });
    return await res.json();
  } catch (err) {
    return { success: false, error: err.message };
  }
};

export const triggerRemoteDisconnect = async (deviceId = 'CARE_S3_01') => {
  try {
    const res = await fetch(`${BACKEND_URL}/api/simulation/trigger-disconnect`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ deviceId, reason: 'Mô phỏng ngắt kết nối Wi-Fi từ Web' })
    });
    return await res.json();
  } catch (err) {
    return { success: false, error: err.message };
  }
};

export const triggerRemoteReconnect = async (deviceId = 'CARE_S3_01') => {
  try {
    const res = await fetch(`${BACKEND_URL}/api/simulation/trigger-reconnect`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ deviceId })
    });
    return await res.json();
  } catch (err) {
    return { success: false, error: err.message };
  }
};

export const sendCustomTelemetry = async (telemetryData) => {
  try {
    const res = await fetch(`${BACKEND_URL}/api/simulation/telemetry`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(telemetryData)
    });
    return await res.json();
  } catch (err) {
    return { success: false, error: err.message };
  }
};

export const fetchDevicesList = async () => {
  try {
    const res = await fetch(`${BACKEND_URL}/api/devices`, { headers: getAuthHeaders(false) });
    return await res.json();
  } catch (err) {
    return [];
  }
};

export const fetchDeviceProfile = async (deviceId) => {
  try {
    const res = await fetch(`${BACKEND_URL}/api/devices/${deviceId}`, { headers: getAuthHeaders(false) });
    return await res.json();
  } catch (err) {
    return null;
  }
};

export const saveDeviceProfile = async (deviceId, profile) => {
  try {
    const res = await fetch(`${BACKEND_URL}/api/devices/${deviceId}/profile`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(profile)
    });
    return await res.json();
  } catch (err) {
    return { success: false, error: err.message };
  }
};

export const createDevice = async (deviceData) => {
  try {
    const res = await fetch(`${BACKEND_URL}/api/devices`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(deviceData)
    });
    return await res.json();
  } catch (err) {
    return { success: false, error: err.message };
  }
};

export const deleteDevice = async (deviceId) => {
  try {
    const res = await fetch(`${BACKEND_URL}/api/devices/${deviceId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(false)
    });
    return await res.json();
  } catch (err) {
    return { success: false, error: err.message };
  }
};
