// Module: Backend Express REST API, WebSocket va dieu phoi canh bao

const http = require('http');
const express = require('express');
const WebSocket = require('ws');

const db = require('./database');
const { initMQTT, publishCommand } = require('./mqttService');

const path = require('path');
const fs = require('fs');

const app = express();
const server = http.createServer(app);

const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use((req, res, next) => {
  res.header('X-Content-Type-Options', 'nosniff');
  res.header('X-Frame-Options', 'SAMEORIGIN');
  res.header('Referrer-Policy', 'no-referrer');
  res.header('X-XSS-Protection', '0');
  const origin = req.headers.origin;
  if (ALLOWED_ORIGINS.length === 0) {
    res.header('Access-Control-Allow-Origin', '*');
  } else if (origin && ALLOWED_ORIGINS.includes(origin)) {
    res.header('Access-Control-Allow-Origin', origin);
    res.header('Vary', 'Origin');
  }
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization, X-API-Key, X-Admin-Secret');
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});

app.use(express.json({ limit: '256kb' }));

const webDistPath = path.join(__dirname, '../../web/dist');
if (fs.existsSync(webDistPath)) {
  app.use(express.static(webDistPath));
}

const wss = new WebSocket.Server({ server });

function broadcast(event, data) {
  const message = JSON.stringify({ event, data });
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  });
}

async function sendPushNotification({ title, body, data = {}, priority = 'high' }) {
  const tokens = db.getPushTokens();
  if (!tokens || tokens.length === 0) {
    console.log(`Chua co push token nao de gui`);
    return;
  }

  const messages = tokens.map(token => ({
    to: token,
    sound: 'default',
    title: title,
    body: body,
    data: data,
    priority: priority,
    channelId: 'emergency-alerts',
    _displayInForeground: true
  }));

  try {
    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Accept-Encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(messages),
    });
    const resData = await response.json();
    console.log(`Gui push ok toi ${tokens.length} may:`, resData);
  } catch (err) {
    console.error(`Loi gui push :(`, err.message);
  }
}

const initialDeviceState = {
  deviceId: "CARE_S3_01",
  connectionType: "OFFLINE",
  lastSeen: null,
  bpm: null,
  spo2: null,
  temp: null,
  pressure: null,
  steps: 0,
  calories: 0,
  activity: "CHỜ THIẾT BỊ...",
  headingDeg: 0,
  battery: null,
  fingerDetected: false,
  activeAlert: null
};

const devicesState = {};

function ensureDevicesStateFromProfiles() {
  const profiles = db.getAllDevicesProfiles();
  Object.keys(profiles).forEach((id) => {
    if (!devicesState[id]) {
      devicesState[id] = { ...initialDeviceState, deviceId: id };
    }
  });
}
ensureDevicesStateFromProfiles();

function extractAuthToken(req) {
  const authHeader = req.headers.authorization || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  return req.headers['x-api-key'] || bearerToken || req.query.apiKey || '';
}

function requireApiAuth(req, res, next) {
  const apiToken = process.env.API_AUTH_TOKEN;
  if (!apiToken) return next();
  if (extractAuthToken(req) !== apiToken) {
    return res.status(401).json({ success: false, message: 'Không có quyền truy cập (thiếu hoặc sai API_AUTH_TOKEN).' });
  }
  return next();
}

function requireReadApiAuth(req, res, next) {
  if (process.env.PROTECT_READ_API !== 'true') return next();
  return requireApiAuth(req, res, next);
}

function requireAdminAuth(req, res, next) {
  const secret = process.env.ADMIN_SECRET;
  if (!secret) return next();
  const authHeader = req.headers.authorization || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const provided = req.headers['x-admin-secret'] || bearerToken || req.query.secret;
  if (provided !== secret) {
    return res.status(401).json({ success: false, message: 'Không có quyền truy cập (thiếu hoặc sai ADMIN_SECRET).' });
  }
  return next();
}

function createRateLimiter(maxRequests, windowMs = 60000) {
  const hits = new Map();
  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits.entries()) {
      if (now - entry.start > windowMs) hits.delete(key);
    }
  }, windowMs).unref();

  return (req, res, next) => {
    const ip = (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').toString().split(',')[0].trim();
    const now = Date.now();
    const entry = hits.get(ip);
    if (!entry || now - entry.start > windowMs) {
      hits.set(ip, { count: 1, start: now });
      return next();
    }
    entry.count += 1;
    if (entry.count > maxRequests) {
      return res.status(429).json({ success: false, message: 'Quá giới hạn tần suất yêu cầu, vui lòng thử lại sau.' });
    }
    return next();
  };
}

const alertRateLimit = createRateLimiter(30, 60000);
const writeRateLimit = createRateLimiter(60, 60000);

const pendingCommands = {};

function enqueuePendingCommand(deviceId, cmd, highPriority = false) {
  if (!deviceId || !cmd) return;
  if (!Array.isArray(pendingCommands[deviceId])) {
    pendingCommands[deviceId] = [];
  }
  const queue = pendingCommands[deviceId];
  const existingIdx = queue.findIndex((item) => item.action === cmd.action);
  if (existingIdx !== -1) {
    queue.splice(existingIdx, 1);
  }
  if (highPriority) {
    queue.unshift(cmd);
  } else {
    queue.push(cmd);
  }
  if (queue.length > 10) {
    queue.length = 10;
  }
}

function dequeuePendingCommand(deviceId) {
  const queue = pendingCommands[deviceId];
  if (!Array.isArray(queue) || queue.length === 0) return null;
  const nextCmd = queue.shift();
  if (queue.length === 0) {
    delete pendingCommands[deviceId];
  }
  return nextCmd;
}

const lastAlertDispatch = {};
const lastCancelDispatch = {};
const ALERT_DEDUP_WINDOW_MS = 12000;
const CANCEL_DEDUP_WINDOW_MS = 5000;

function markDeviceOffline(deviceId, reason = "Mất tín hiệu kết nối Wi-Fi") {
  if (!devicesState[deviceId]) return;
  const dev = devicesState[deviceId];
  if (dev.connectionType === 'OFFLINE') return;

  dev.connectionType = 'OFFLINE';
  const profile = db.getDeviceProfile(deviceId);
  const elderlyName = profile?.elderlyName || deviceId;
  const now = Date.now();

  const offlineAlert = {
    deviceId,
    elderlyName,
    type: 'DISCONNECTED',
    connectionType: 'OFFLINE',
    lastSeen: dev.lastSeen,
    timestamp: now,
    reason,
    message: `Đồng hồ của ${elderlyName} (${deviceId}) không còn kết nối Wi-Fi!`
  };

  console.log(`Mat ket noi: ${offlineAlert.message} (${reason}) :(`);

  broadcast('connection_alert', offlineAlert);
  broadcast('device_status', offlineAlert);
  broadcast('telemetry_update', {
    deviceId,
    connectionType: 'OFFLINE',
    lastSeen: dev.lastSeen,
    isDisconnected: true
  });

  const incident = {
    id: `INC_DISC_${now}`,
    deviceId,
    type: 'DISCONNECTED',
    timestamp: now,
    source: 'WATCHDOG',
    status: 'ACTIVE',
    details: `Mất tín hiệu kết nối Wi-Fi (${reason})`,
    gForce: 0
  };
  db.saveIncident(incident);

  sendPushNotification({
    title: '⚠️ CẢNH BÁO MẤT KẾT NỐI WI-FI',
    body: `Đồng hồ của ${elderlyName} (${deviceId}) không còn kết nối Wi-Fi. Hãy kiểm tra router hoặc pin đồng hồ!`,
    data: { deviceId, type: 'DISCONNECTED', timestamp: now }
  });
}

function handleIncomingData(deviceId, messageType, payload, source = "WIFI_MQTT") {
  if (!devicesState[deviceId]) {
    devicesState[deviceId] = {
      ...initialDeviceState,
      deviceId,
      connectionType: source === "BLE_GATEWAY" ? "BLE_GATEWAY" : "WIFI",
      lastSeen: Date.now()
    };
  }

  const device = devicesState[deviceId];

  if (messageType === 'disconnect') {
    markDeviceOffline(deviceId, payload.reason || 'Ngắt kết nối Socket');
    return;
  }

  const wasOffline = device.connectionType === 'OFFLINE';
  device.lastSeen = Date.now();
  device.connectionType = source === "BLE_GATEWAY" ? "BLE_GATEWAY" : "WIFI";

  if (wasOffline) {
    const profile = db.getDeviceProfile(deviceId);
    const elderlyName = profile?.elderlyName || deviceId;
    const restoredInfo = {
      deviceId,
      elderlyName,
      type: 'CONNECTED',
      connectionType: device.connectionType,
      timestamp: Date.now(),
      message: `Đồng hồ của ${elderlyName} đã kết nối lại ${device.connectionType === 'WIFI' ? 'Wi-Fi' : 'Cầu nối 4G'}.`
    };
    console.log(`Ket noi lai ok: ${restoredInfo.message}`);
    broadcast('connection_restored', restoredInfo);
    broadcast('device_status', restoredInfo);
  }

  if (messageType === 'telemetry') {
    const isFinger = payload.finger !== undefined ? Boolean(payload.finger) : (payload.bpm > 0);

    device.fingerDetected = isFinger;
    device.bpm = isFinger && payload.bpm > 0 ? payload.bpm : null;
    device.spo2 = isFinger && payload.spo2 > 0 ? payload.spo2 : null;
    if (payload.ip) device.ip = payload.ip;
    if (payload.temp !== undefined && payload.temp !== null) device.temp = payload.temp;
    if (payload.press !== undefined && payload.press !== null) device.pressure = payload.press;
    if (payload.steps !== undefined && payload.steps !== null) device.steps = payload.steps;
    if (payload.calo !== undefined && payload.calo !== null) device.calories = payload.calo;
    if (payload.act) device.activity = payload.act;
    if (payload.heading !== undefined && payload.heading !== null) {
      const hVal = Number(payload.heading);
      device.headingDeg = (hVal >= 0 && hVal <= 360) ? hVal : (device.headingDeg >= 0 ? device.headingDeg : 0);
    }
    if (payload.battery !== undefined) device.battery = payload.battery;
    else if (payload.batt !== undefined) device.battery = payload.batt;

    const dataPoint = {
      deviceId,
      timestamp: Date.now(),
      source,
      ...device
    };
    db.saveTelemetry(dataPoint);
    broadcast('telemetry_update', dataPoint);
  }

  else if (messageType === 'alert_cancelled' || payload?.type === 'CANCEL') {
    const now = Date.now();
    const lastCancel = lastCancelDispatch[deviceId] || 0;
    if (!device.activeAlert && (now - lastCancel < CANCEL_DEDUP_WINDOW_MS)) {
      return;
    }
    lastCancelDispatch[deviceId] = now;
    device.activeAlert = null;
    const cancelInfo = {
      deviceId,
      reason: payload?.reason || 'Người dùng hủy trên vòng tay hoặc tự đứng dậy bước đi',
      timestamp: now
    };
    console.log(`Da huy canh bao cho ${deviceId}: ${cancelInfo.reason}`);
    broadcast('alert_cancelled', cancelInfo);
  }

  else if (messageType === 'alert') {
    const now = Date.now();
    const alertType = payload.type || 'FALL';
    const prev = lastAlertDispatch[deviceId];

    if (prev && prev.type === alertType && (now - prev.timestamp < ALERT_DEDUP_WINDOW_MS) && device.activeAlert) {
      console.log(`Bo qua canh bao trung ${alertType} tu ${deviceId} (${source})`);
      return;
    }

    lastAlertDispatch[deviceId] = { type: alertType, timestamp: now };
    const profile = db.getDeviceProfile(deviceId);
    const countdownSec = Number(profile?.alertCountdownSec) || 10;
    const parsedGForce = payload.gForce !== undefined && payload.gForce !== null ? Number(payload.gForce) : 0;

    const incident = {
      id: `INC_${now}`,
      deviceId,
      type: alertType,
      timestamp: now,
      source,
      status: 'ACTIVE',
      details: payload.details || (alertType === 'FALL' ? 'MPU6050 phát hiện: Rơi tự do + Va đập sàn' : 'Bấm giữ nút khẩn cấp SOS'),
      gForce: alertType === 'FALL' ? parsedGForce : 0
    };

    device.activeAlert = {
      deviceId,
      type: alertType,
      startTime: now,
      countdown: countdownSec,
      gForce: incident.gForce,
      details: incident.details,
      incidentId: incident.id
    };

    db.saveIncident(incident);
    console.log(`Bao dong ${alertType} (${incident.gForce}G) tu ${deviceId} (${source})`);
    broadcast('emergency_alert', { deviceId, incident, activeAlert: device.activeAlert });

    const pName = profile?.elderlyName || deviceId;
    const isFall = alertType === 'FALL';
    sendPushNotification({
      title: isFall ? '🚨 CẢNH BÁO TÉ NGÃ KHẨN CẤP!' : '🆘 BÁO ĐỘNG SOS KHẨN CẤP!',
      body: isFall
        ? `Phát hiện ${pName} (${deviceId}) vừa bị té ngã (${incident.gForce > 0 ? incident.gForce.toFixed(2) + 'G' : 'va chấn mạnh'})! Nhấn vào để kiểm tra ngay!`
        : `${pName} (${deviceId}) vừa bấm nút cứu hộ SOS! Hãy gọi điện hoặc kiểm tra ngay!`,
      data: { deviceId, type: alertType, incidentId: incident.id }
    });
  }
}

setInterval(() => {
  const now = Date.now();
  for (const id in devicesState) {
    const dev = devicesState[id];

    if (dev.lastSeen && (now - dev.lastSeen > 35000) && dev.connectionType !== 'OFFLINE') {
      markDeviceOffline(id, `Hết thời gian chờ phản hồi (${Math.round((now - dev.lastSeen)/1000)} giây không có tín hiệu)`);
    }
  }
}, 3000);

const MQTT_LOCAL_PORT = Number(process.env.MQTT_PORT) || 1883;

initMQTT(MQTT_LOCAL_PORT, (deviceId, msgType, data, source) => {
  handleIncomingData(deviceId, msgType, data, source);
});

function syncDeviceConfigToWatch(deviceId, profile) {
  if (!deviceId || !profile) return;
  const cmd = {
    action: 'UPDATE_CONFIG',
    fallSensitivity: profile.fallSensitivity || 'Standard',
    alertCountdownSec: Number(profile.alertCountdownSec) || 10
  };
  enqueuePendingCommand(deviceId, cmd, false);
  publishCommand(deviceId, cmd);
  console.log(`Day cau hinh (${cmd.fallSensitivity}, ${cmd.alertCountdownSec}s) xuong ${deviceId}`);
}

const IS_CLOUD_ENV = Boolean(process.env.RENDER || process.env.RAILWAY_ENVIRONMENT || process.env.FLY_APP_NAME);

function isPrivateLanIp(ip) {
  if (!ip || typeof ip !== 'string') return false;
  return /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.|127\.)/.test(ip.trim());
}

function sanitizeProfileInput(raw = {}) {
  const clean = { ...raw };
  const clamp = (val, min, max, fallback) => {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, Math.round(n)));
  };
  if (clean.bpmMin !== undefined) clean.bpmMin = clamp(clean.bpmMin, 30, 100, 50);
  if (clean.bpmMax !== undefined) clean.bpmMax = clamp(clean.bpmMax, 80, 220, 115);
  if (clean.bpmMin !== undefined && clean.bpmMax !== undefined && clean.bpmMin >= clean.bpmMax) {
    clean.bpmMax = Math.min(220, clean.bpmMin + 20);
  }
  if (clean.spo2Min !== undefined) clean.spo2Min = clamp(clean.spo2Min, 70, 99, 92);
  if (clean.alertCountdownSec !== undefined) clean.alertCountdownSec = clamp(clean.alertCountdownSec, 5, 60, 10);
  if (clean.fallSensitivity !== undefined && !['High', 'Standard', 'Low'].includes(clean.fallSensitivity)) {
    clean.fallSensitivity = 'Standard';
  }
  if (clean.elderlyAge !== undefined) clean.elderlyAge = clamp(clean.elderlyAge, 1, 120, 70);
  return clean;
}

function cancelAlertForDevice(deviceId = "CARE_S3_01", reason = "Người thân bấm hủy trên Web Dashboard") {
  const now = Date.now();
  const dev = devicesState[deviceId];
  if (dev) {
    dev.activeAlert = null;
  }
  lastCancelDispatch[deviceId] = now;

  broadcast('alert_cancelled', {
    deviceId,
    reason,
    timestamp: now
  });

  enqueuePendingCommand(deviceId, { action: 'CANCEL_ALERT', reason }, true);

  publishCommand(deviceId, { action: 'CANCEL_ALERT', reason });

  if (dev && dev.connectionType !== 'OFFLINE' && dev.ip && !(IS_CLOUD_ENV && isPrivateLanIp(dev.ip))) {
    try {
      const clientReq = http.request(
        { hostname: dev.ip, port: 80, path: '/cancel_alert', method: 'POST', timeout: 1000 },
        () => {
          console.log(`Da gui huy truc tiep toi http://${dev.ip}/cancel_alert`);
        }
      );
      clientReq.on('error', () => {});
      clientReq.on('timeout', () => clientReq.destroy());
      clientReq.end();
    } catch (e) {}
  }
}

app.post('/api/telemetry', requireApiAuth, (req, res) => {
  const { deviceId = "CARE_S3_01", ...telemetry } = req.body;
  handleIncomingData(deviceId, 'telemetry', telemetry, 'WIFI_DIRECT');

  const cmd = dequeuePendingCommand(deviceId);
  if (cmd) {
    console.log(`Gui kem lenh ${cmd.action} ve dong ho qua HTTP`);
  }

  res.json({ success: true, timestamp: Date.now(), command: cmd });
});

app.post('/api/alerts', requireApiAuth, alertRateLimit, (req, res) => {
  const { deviceId = "CARE_S3_01", ...alertData } = req.body;
  handleIncomingData(deviceId, 'alert', alertData, 'WIFI_DIRECT');
  res.json({ success: true, received: true });
});

app.post('/api/alerts/cancel', requireApiAuth, alertRateLimit, (req, res) => {
  const { deviceId = "CARE_S3_01", reason = "Người thân bấm hủy trên Web Dashboard" } = req.body;
  cancelAlertForDevice(deviceId, reason);
  res.json({ success: true, message: "Đã đồng bộ hủy cảnh báo tới thiết bị IoT và điện thoại." });
});

app.post('/api/gateway/ble-telemetry', requireApiAuth, (req, res) => {
  const { deviceId = "CARE_S3_01", ...telemetry } = req.body;
  handleIncomingData(deviceId, 'telemetry', telemetry, 'BLE_GATEWAY');
  res.json({ success: true, timestamp: Date.now() });
});

app.post('/api/gateway/ble-alert', requireApiAuth, alertRateLimit, (req, res) => {
  const { deviceId = "CARE_S3_01", ...alertData } = req.body;
  handleIncomingData(deviceId, 'alert', alertData, 'BLE_GATEWAY');
  res.json({ success: true, received: true });
});

app.post('/api/gateway/ble-cancel', requireApiAuth, alertRateLimit, (req, res) => {
  const { deviceId = "CARE_S3_01", reason = "Hủy từ điện thoại" } = req.body;
  cancelAlertForDevice(deviceId, reason);
  res.json({ success: true });
});

app.get('/api/telemetry/latest', requireReadApiAuth, (req, res) => {
  const deviceId = req.query.deviceId || db.getGlobalSettings()?.activeDeviceId || "CARE_S3_01";
  res.json(devicesState[deviceId] || { ...initialDeviceState, deviceId });
});

app.get('/api/telemetry/history', requireReadApiAuth, (req, res) => {
  const limit = parseInt(req.query.limit, 10) || 60;
  const deviceId = req.query.deviceId || null;
  res.json(db.getTelemetryHistory(limit, deviceId));
});

app.get('/api/incidents', requireReadApiAuth, (req, res) => {
  const deviceId = req.query.deviceId || null;
  res.json(db.getIncidents(deviceId));
});

function performHourlySnapshot() {
  const devices = db.getAllDevicesProfiles();
  const now = Date.now();
  const dateObj = new Date(now);
  const dateStr = dateObj.toLocaleDateString('vi-VN');
  const hours = String(dateObj.getHours()).padStart(2, '0');
  const timeStr = `${hours}:00`;

  Object.keys(devices).forEach(deviceId => {
    const profile = devices[deviceId];
    const state = devicesState[deviceId] || {};
    const isOffline = !state.connectionType || state.connectionType === 'OFFLINE';

    const bpm = isOffline ? 0 : (Number(state.bpm) || 0);
    const spo2 = isOffline ? 0 : (Number(state.spo2) || 0);
    const temp = isOffline ? 0 : (state.temp !== null && state.temp !== undefined ? Number(state.temp) : 0);
    const pressure = isOffline ? 0 : (Number(state.pressure) || 0);
    const steps = isOffline ? 0 : (Number(state.steps) || 0);
    const calories = isOffline ? 0 : (Number(state.calories) || 0);
    const activity = isOffline ? "Ngoại tuyến" : (state.activity || "Nghỉ ngơi");

    let status = 'NORMAL';
    let doctorEvaluation = 'Bình thường';

    if (isOffline) {
      status = 'OFFLINE';
      doctorEvaluation = 'Thiết bị ngoại tuyến, không có dữ liệu đo.';
    } else if (bpm === 0 && spo2 === 0) {
      status = 'NO_DATA';
      doctorEvaluation = 'Chưa có tiếp xúc cảm biến nhịp tim/SpO2.';
    } else {
      const isBpmBad = bpm > 0 && (bpm < (profile.bpmMin || 50) || bpm > (profile.bpmMax || 115));
      const isSpo2Low = spo2 > 0 && spo2 < (profile.spo2Min || 92);

      if (isBpmBad && isSpo2Low) {
        status = 'CRITICAL';
        doctorEvaluation = `Cảnh báo kép: Nhịp tim bất thường (${bpm} BPM) và SpO2 thấp (${spo2}%). Bác sĩ cần chú ý.`;
      } else if (isBpmBad) {
        status = 'WARNING';
        doctorEvaluation = `Nhịp tim ngoài ngưỡng an toàn (${bpm} BPM). Bác sĩ khuyến nghị theo dõi điện tim.`;
      } else if (isSpo2Low) {
        status = 'WARNING';
        doctorEvaluation = `Nồng độ SpO2 giảm xuống ${spo2}%. Kiểm tra thông khí và đường thở.`;
      }
    }

    const logEntry = {
      id: `HL_${deviceId}_${now}`,
      deviceId,
      elderlyName: profile.elderlyName || deviceId,
      timestamp: now,
      dateStr,
      timeStr,
      bpm,
      spo2,
      temp,
      pressure,
      steps,
      calories,
      activity,
      status,
      doctorEvaluation
    };

    db.saveHourlyLog(logEntry);
    broadcast('new_hourly_log', logEntry);
    console.log(`Luu moc gio ${timeStr} cho ${deviceId} (${status}): BPM=${bpm}, SpO2=${spo2}%`);
  });
}

setInterval(performHourlySnapshot, 3600 * 1000);

app.get('/api/health-history', requireReadApiAuth, (req, res) => {
  const { deviceId, limit = 100 } = req.query;
  const logs = db.getHourlyLogs(deviceId, parseInt(limit, 10));
  res.json(logs);
});

app.post('/api/health-history/snapshot', requireApiAuth, writeRateLimit, (req, res) => {
  performHourlySnapshot();
  res.json({ success: true, message: "Đã ghi nhận mốc đo lịch sử sức khỏe thành công." });
});

app.post('/api/notifications/register-token', requireApiAuth, writeRateLimit, (req, res) => {
  const { token, deviceInfo } = req.body;
  if (!token) {
    return res.status(400).json({ success: false, message: "Thiếu push token." });
  }
  const ok = db.registerPushToken(token, deviceInfo);
  console.log(`Da luu push token: ${token.substring(0, 22)}...`);
  res.json({ success: ok, message: "Đã lưu push token thành công." });
});

app.get('/api/devices', requireReadApiAuth, (req, res) => {
  const profiles = db.getAllDevicesProfiles();
  const result = Object.keys(profiles).map(id => {
    const liveState = devicesState[id] || {
      deviceId: id,
      connectionType: 'OFFLINE',
      bpm: null,
      spo2: null,
      temp: null,
      battery: null,
      fingerDetected: false
    };
    return {
      ...profiles[id],
      liveState
    };
  });
  res.json(result);
});

app.post('/api/devices', requireApiAuth, writeRateLimit, (req, res) => {
  const { deviceId } = req.body;
  if (!deviceId || !deviceId.trim()) {
    return res.status(400).json({ success: false, message: "Thiếu mã định danh thiết bị (deviceId)." });
  }

  const cleanId = deviceId.trim().toUpperCase();
  if (!/^[A-Z0-9_-]{2,40}$/.test(cleanId)) {
    return res.status(400).json({ success: false, message: "Mã thiết bị chỉ được gồm chữ, số, dấu gạch dưới hoặc gạch ngang (2-40 ký tự)." });
  }
  const safeBody = sanitizeProfileInput(req.body);
  const newProfile = db.createDeviceProfile({ ...safeBody, deviceId: cleanId });

  if (!devicesState[cleanId]) {
    devicesState[cleanId] = {
      ...initialDeviceState,
      deviceId: cleanId,
      connectionType: 'OFFLINE',
      lastSeen: 0
    };
  }

  console.log(`Them thiet bi: ${cleanId} (${newProfile.elderlyName})`);
  broadcast('device_added', { deviceId: cleanId, profile: newProfile });
  broadcast('devices_updated', { devices: db.getAllDevicesProfiles() });

  res.status(201).json({ success: true, profile: newProfile, deviceId: cleanId });
});

const DEVICE_ID_REGEX = /^[A-Z0-9_-]{2,40}$/;

app.get('/api/devices/:deviceId', requireReadApiAuth, (req, res) => {
  const cleanId = String(req.params.deviceId || '').trim().toUpperCase();
  if (!DEVICE_ID_REGEX.test(cleanId)) {
    return res.status(400).json({ success: false, message: 'Mã thiết bị không hợp lệ.' });
  }
  const profile = db.findDeviceProfile(cleanId);
  if (!profile) {
    return res.status(404).json({ success: false, message: `Không tìm thấy thiết bị ${cleanId}.` });
  }
  const liveState = devicesState[cleanId] || { connectionType: 'OFFLINE' };
  res.json({ ...profile, liveState });
});

const handleUpdateDeviceProfile = (req, res) => {
  const cleanId = String(req.params.deviceId || '').trim().toUpperCase();
  if (!DEVICE_ID_REGEX.test(cleanId)) {
    return res.status(400).json({ success: false, message: 'Mã thiết bị không hợp lệ.' });
  }
  if (!db.findDeviceProfile(cleanId)) {
    return res.status(404).json({ success: false, message: `Không tìm thấy thiết bị ${cleanId}.` });
  }
  const updated = db.updateDeviceProfile(cleanId, sanitizeProfileInput(req.body));
  syncDeviceConfigToWatch(cleanId, updated);
  broadcast('device_profile_updated', { deviceId: cleanId, profile: updated });
  broadcast('settings_updated', updated);
  broadcast('devices_updated', { devices: db.getAllDevicesProfiles() });
  res.json({ success: true, profile: updated });
};

app.put('/api/devices/:deviceId', requireApiAuth, writeRateLimit, handleUpdateDeviceProfile);
app.post('/api/devices/:deviceId/profile', requireApiAuth, writeRateLimit, handleUpdateDeviceProfile);

app.get('/api/backup/export', requireAdminAuth, (req, res) => {
  res.json(db.exportAllData());
});

app.post('/api/backup/import', requireAdminAuth, (req, res) => {
  const ok = db.importAllData(req.body);
  if (!ok) {
    return res.status(400).json({ success: false, message: 'Dữ liệu sao lưu không hợp lệ.' });
  }
  ensureDevicesStateFromProfiles();
  broadcast('devices_updated', { devices: db.getAllDevicesProfiles() });
  res.json({ success: true, message: 'Đã khôi phục toàn bộ dữ liệu thành công.' });
});

app.delete('/api/devices/:deviceId', requireApiAuth, writeRateLimit, (req, res) => {
  const { deviceId } = req.params;
  const result = db.deleteDeviceProfile(deviceId);

  if (!result.success) {
    return res.status(400).json(result);
  }

  if (devicesState[deviceId]) {
    delete devicesState[deviceId];
  }

  console.log(`Da xoa thiet bi ${deviceId} (hien tai: ${result.activeDeviceId})`);
  broadcast('device_deleted', { deviceId, activeDeviceId: result.activeDeviceId });
  broadcast('devices_updated', { devices: result.remainingDevices, activeDeviceId: result.activeDeviceId });

  res.json({ success: true, message: `Đã xóa thiết bị ${deviceId} thành công.`, activeDeviceId: result.activeDeviceId });
});

app.get('/api/settings', requireReadApiAuth, (req, res) => {
  const deviceId = req.query.deviceId;
  res.json(db.getSettings(deviceId));
});

app.post('/api/settings', requireApiAuth, writeRateLimit, (req, res) => {
  const updated = db.updateSettings(sanitizeProfileInput(req.body), req.body.deviceId);
  syncDeviceConfigToWatch(updated.deviceId, updated);
  broadcast('device_profile_updated', { deviceId: updated.deviceId, profile: updated });
  broadcast('settings_updated', updated);
  res.json({ success: true, settings: updated });
});

app.get('/api/profile', requireReadApiAuth, (req, res) => {
  const deviceId = req.query.deviceId;
  res.json(db.getSettings(deviceId));
});

app.post('/api/profile', requireApiAuth, writeRateLimit, (req, res) => {
  const updated = db.updateSettings(sanitizeProfileInput(req.body), req.body.deviceId);
  syncDeviceConfigToWatch(updated.deviceId, updated);
  broadcast('device_profile_updated', { deviceId: updated.deviceId, profile: updated });
  broadcast('settings_updated', updated);
  res.json({ success: true, profile: updated, settings: updated });
});

app.post('/api/simulation/trigger-fall', requireApiAuth, alertRateLimit, (req, res) => {
  const deviceId = req.body.deviceId || "CARE_S3_01";
  const source = req.body.source || "SIMULATION";
  handleIncomingData(deviceId, 'alert', {
    type: 'FALL',
    gForce: 3.85,
    details: 'Mô phỏng thử nghiệm phát hiện ngã (Test Mode)'
  }, source);
  res.json({ success: true, message: "Đã kích hoạt mô phỏng Té ngã thành công." });
});

app.post('/api/simulation/trigger-sos', requireApiAuth, alertRateLimit, (req, res) => {
  const deviceId = req.body.deviceId || "CARE_S3_01";
  const source = req.body.source || "SIMULATION";
  handleIncomingData(deviceId, 'alert', {
    type: 'SOS',
    details: 'Mô phỏng bấm giữ nút SOS khẩn cấp (Test Mode)'
  }, source);
  res.json({ success: true, message: "Đã kích hoạt mô phỏng SOS thành công." });
});

app.post('/api/simulation/cancel-alert', requireApiAuth, alertRateLimit, (req, res) => {
  const deviceId = req.body.deviceId || "CARE_S3_01";
  const reason = req.body.reason || "Người thân bấm hủy trên Web Dashboard";
  cancelAlertForDevice(deviceId, reason);
  res.json({ success: true, message: "Đã đồng bộ hủy cảnh báo tới thiết bị IoT và điện thoại." });
});

app.post('/api/simulation/trigger-disconnect', requireApiAuth, alertRateLimit, (req, res) => {
  const deviceId = req.body.deviceId || "CARE_S3_01";
  markDeviceOffline(deviceId, "Mô phỏng ngắt kết nối Wi-Fi kiểm thử");
  res.json({ success: true, message: `Đã kích hoạt ngắt kết nối Wi-Fi cho thiết bị ${deviceId}.` });
});

app.post('/api/simulation/trigger-reconnect', requireApiAuth, alertRateLimit, (req, res) => {
  const deviceId = req.body.deviceId || "CARE_S3_01";
  handleIncomingData(deviceId, 'telemetry', {
    bpm: 76,
    spo2: 98,
    temp: 36.6,
    press: 1013,
    steps: 1250,
    calo: 52,
    act: "DI BO",
    battery: 92,
    finger: true
  }, 'WIFI_MQTT');
  res.json({ success: true, message: `Đã khôi phục kết nối Wi-Fi cho thiết bị ${deviceId}.` });
});

app.post('/api/simulation/telemetry', requireApiAuth, writeRateLimit, (req, res) => {
  const { deviceId = "CARE_S3_01", ...telemetry } = req.body;
  handleIncomingData(deviceId, 'telemetry', telemetry, 'SIMULATION');
  res.json({ success: true, message: `Đã cập nhật chỉ số kiểm thử thành công cho ${deviceId}.`, telemetry });
});

wss.on('connection', (ws, req) => {
  const requiredToken = process.env.API_AUTH_TOKEN;
  let wsAuthorized = !requiredToken;
  if (requiredToken && req && req.url) {
    try {
      const parsedUrl = new URL(req.url, 'http://localhost');
      const tokenParam = parsedUrl.searchParams.get('apiKey') || req.headers['x-api-key'] || '';
      wsAuthorized = (tokenParam === requiredToken);
    } catch (e) {}
  }
  ws.isAuthorized = wsAuthorized;
  if (process.env.PROTECT_READ_API === 'true' && requiredToken && !wsAuthorized) {
    ws.close(1008, 'Unauthorized');
    return;
  }
  ws.isAlive = true;
  ws.on('pong', () => {
    ws.isAlive = true;
  });
  console.log('WS: client moi ket noi');

  ws.send(JSON.stringify({
    event: 'init_state',
    data: {
      devices: db.getAllDevicesProfiles(),
      devicesState: devicesState,
      device: devicesState["CARE_S3_01"] || devicesState["UTDAU_S3_01"] || {},
      settings: db.getSettings(),
      incidents: db.getIncidents().slice(0, 10),
      history: db.getTelemetryHistory(30)
    }
  }));

  ws.on('message', (messageStr) => {
    try {
      const msg = JSON.parse(messageStr);
      if (msg.event === 'send_command') {
        if (!ws.isAuthorized) {
          ws.send(JSON.stringify({ event: 'error', data: { message: 'Unauthorized WebSocket command' } }));
          return;
        }
        publishCommand(msg.data.deviceId || 'CARE_S3_01', msg.data.command);
      } else if (msg.event === 'select_device') {
        const devId = String(msg.data?.deviceId || '').trim().toUpperCase();
        const profile = db.findDeviceProfile(devId);
        if (!profile) {
          ws.send(JSON.stringify({ event: 'error', data: { message: 'Device not found' } }));
          return;
        }
        ws.send(JSON.stringify({
          event: 'device_switched',
          data: {
            deviceId: devId,
            profile,
            device: devicesState[devId] || { deviceId: devId, connectionType: 'OFFLINE' },
            history: db.getTelemetryHistory(30, devId)
          }
        }));
      }
    } catch (e) {}
  });

  ws.on('close', () => {
    console.log('WS: client da thoat');
  });
});

setInterval(() => {
  wss.clients.forEach((client) => {
    if (client.isAlive === false) {
      return client.terminate();
    }
    client.isAlive = false;
    try {
      client.ping();
    } catch (e) {}
  });
}, 30000).unref();

if (fs.existsSync(webDistPath)) {
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api')) {
      return res.sendFile(path.join(webDistPath, 'index.html'));
    }
    next();
  });
}

const PORT = process.env.PORT || 5000;

Promise.resolve(db.ready)
  .catch(() => {})
  .finally(() => {
    ensureDevicesStateFromProfiles();
    server.listen(PORT, '0.0.0.0', () => {
      console.log(`Server dang chay o http://localhost:${PORT}`);
      console.log(`WebSocket: ws://localhost:${PORT} | MQTT local: ${MQTT_LOCAL_PORT}`);
    });
  });
