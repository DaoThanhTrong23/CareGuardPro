// Module: Ket noi WebSocket va API chuyen tiep du lieu len Cloud

let ws = null;
let reconnectTimer = null;
let connectionEpoch = 0;

const DEFAULT_HOST = 'https://carecuard-trong.onrender.com';
const API_KEY = (typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_API_KEY)
  ? process.env.EXPO_PUBLIC_API_KEY.trim()
  : '';

export function getAuthHeaders(includeJson = true) {
  const headers = {};
  if (includeJson) headers['Content-Type'] = 'application/json';
  if (API_KEY) headers['X-API-Key'] = API_KEY;
  return headers;
}

export const disconnectSocket = () => {
  connectionEpoch += 1;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (ws) {
    try {
      ws.onopen = null;
      ws.onmessage = null;
      ws.onclose = null;
      ws.onerror = null;
      ws.close();
    } catch (e) {}
    ws = null;
  }
};

export const connectSocket = (serverUrl = DEFAULT_HOST, onEvent) => {
  disconnectSocket();
  const myEpoch = connectionEpoch;
  const cleanUrl = (serverUrl || DEFAULT_HOST).replace(/\/$/, '');
  const baseWsUrl = cleanUrl.replace(/^http/, 'ws');
  const wsUrl = API_KEY ? `${baseWsUrl}?apiKey=${encodeURIComponent(API_KEY)}` : baseWsUrl;

  const openConnection = () => {
    if (myEpoch !== connectionEpoch) return;
    try {
      const socket = new WebSocket(wsUrl);
      ws = socket;

      socket.onopen = () => {
        if (myEpoch !== connectionEpoch) {
          try { socket.close(); } catch (e) {}
          return;
        }
        console.log('[Mobile WS] Đã kết nối WebSocket tới Backend');
        if (onEvent) onEvent('connected', { url: wsUrl });
      };

      socket.onmessage = (event) => {
        if (myEpoch !== connectionEpoch) return;
        try {
          const { event: eventName, data } = JSON.parse(event.data);
          if (onEvent) onEvent(eventName, data);
        } catch (e) {
          console.warn('[Mobile WS] Lỗi giải mã message:', e);
        }
      };

      socket.onclose = () => {
        if (myEpoch !== connectionEpoch) return;
        if (onEvent) onEvent('disconnected');
        reconnectTimer = setTimeout(openConnection, 3000);
      };

      socket.onerror = (err) => {
        if (myEpoch !== connectionEpoch) return;
        console.warn('[Mobile WS] WebSocket status:', err?.message || 'reconnecting');
      };
    } catch (err) {
      if (myEpoch !== connectionEpoch) return;
      reconnectTimer = setTimeout(openConnection, 3000);
    }
  };

  openConnection();
  return () => {
    if (myEpoch === connectionEpoch) {
      disconnectSocket();
    }
  };
};

export const forwardBleTelemetry = async (serverUrl = DEFAULT_HOST, telemetry) => {
  try {
    const res = await fetch(`${serverUrl}/api/gateway/ble-telemetry`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(telemetry)
    });
    return await res.json();
  } catch (err) {
    return { success: false, error: err.message };
  }
};

export const forwardBleAlert = async (serverUrl = DEFAULT_HOST, alertData) => {
  try {
    const res = await fetch(`${serverUrl}/api/gateway/ble-alert`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(alertData)
    });
    return await res.json();
  } catch (err) {
    return { success: false, error: err.message };
  }
};

export const forwardBleCancel = async (serverUrl = DEFAULT_HOST, deviceId = 'CARE_S3_01', reason = 'Hủy từ vòng tay qua BLE') => {
  try {
    const res = await fetch(`${serverUrl}/api/gateway/ble-cancel`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ deviceId, reason })
    });
    return await res.json();
  } catch (err) {
    return { success: false, error: err.message };
  }
};

export const cancelAlertRemotely = async (serverUrl = DEFAULT_HOST, deviceId = 'CARE_S3_01') => {
  try {
    const res = await fetch(`${serverUrl}/api/alerts/cancel`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ deviceId, reason: 'Người thân hủy qua App Mobile' })
    });
    return await res.json();
  } catch (err) {
    return { success: false };
  }
};
