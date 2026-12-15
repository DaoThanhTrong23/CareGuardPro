// Module: Luu tru JSON cuc bo va dong bo Upstash Redis Cloud

const fs = require('fs');
const path = require('path');

const DB_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, '../data');
const TELEMETRY_FILE = path.join(DB_DIR, 'telemetry.json');
const INCIDENTS_FILE = path.join(DB_DIR, 'incidents.json');
const SETTINGS_FILE = path.join(DB_DIR, 'settings.json');
const DEVICES_FILE = path.join(DB_DIR, 'devices.json');
const PUSH_TOKENS_FILE = path.join(DB_DIR, 'push_tokens.json');
const HOURLY_LOGS_FILE = path.join(DB_DIR, 'hourly_health_logs.json');

const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL ? process.env.UPSTASH_REDIS_REST_URL.replace(/\/$/, '') : null;
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || null;
const CLOUD_STATE_KEY = process.env.CLOUD_STATE_KEY || 'careguard_pro_db_state_v1';

if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}

let telemetryList = [];
let incidentsList = [];
let pushTokens = [];
let hourlyLogsList = [];

let telemetryFlushTimer = null;
let cloudSyncTimer = null;
let cloudRestoreDone = !UPSTASH_URL || !UPSTASH_TOKEN;

const writeQueues = new Map();

function atomicWriteJson(filePath, data) {
  const payload = JSON.stringify(data, null, 2);
  const prev = writeQueues.get(filePath) || Promise.resolve();
  const next = prev.then(async () => {
    const tmpPath = `${filePath}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`;
    try {
      await fs.promises.writeFile(tmpPath, payload, 'utf8');
      await fs.promises.rename(tmpPath, filePath);
    } catch (e) {
      try { await fs.promises.unlink(tmpPath); } catch (_) {}
      console.error(`Loi ghi file ${path.basename(filePath)} :(`, e.message);
    }
  });
  writeQueues.set(filePath, next);
  return next;
}

function scheduleCloudSync() {
  if (!UPSTASH_URL || !UPSTASH_TOKEN || !cloudRestoreDone) return;
  if (cloudSyncTimer) clearTimeout(cloudSyncTimer);
  cloudSyncTimer = setTimeout(async () => {
    try {
      const snapshot = exportAllData();
      const res = await fetch(UPSTASH_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${UPSTASH_TOKEN}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(['SET', CLOUD_STATE_KEY, JSON.stringify(snapshot)])
      });
      if (!res.ok) {
        console.warn(`Upstash sync loi ${res.status} :(`);
      } else {
        console.log('Sync du lieu len Upstash ok');
      }
    } catch (e) {
      console.warn('Khong sync duoc len Upstash :(', e.message);
    }
  }, 3000);
}

async function restoreFromCloudIfAvailable() {
  if (!UPSTASH_URL || !UPSTASH_TOKEN) {
    cloudRestoreDone = true;
    return;
  }
  try {
    const res = await fetch(`${UPSTASH_URL}/get/${encodeURIComponent(CLOUD_STATE_KEY)}`, {
      headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` }
    });
    if (res.ok) {
      const body = await res.json();
      if (body && body.result) {
        const snapshot = typeof body.result === 'string' ? JSON.parse(body.result) : body.result;
        importAllData(snapshot, false);
        console.log('Da tai lai du lieu tu Upstash ok');
      } else {
        console.log('Upstash chua co data cu, doi luu lan dau...');
      }
    } else {
      console.warn(`Doc Upstash loi ${res.status} :(`);
    }
  } catch (e) {
    console.warn('Khong doc duoc Upstash :(', e.message);
  } finally {
    cloudRestoreDone = true;
  }
}

let devicesProfile = {
  "CARE_S3_01": {
    deviceId: "CARE_S3_01",
    chipMac: "AC:27:6E:A8:3F:AC",
    elderlyName: "Cụ Ông (Thiết bị 01)",
    elderlyAge: 78,
    elderlyGender: "Nam",
    bloodType: "O+",
    weightKg: 64,
    heightCm: 168,
    homeAddress: "Phòng 101, Tầng 1 - Nhà chính",
    medicalNotes: "Tiền sử cao huyết áp nhẹ, dễ choáng khi đứng dậy",
    relativeName: "Con trai Minh",
    relativeRelationship: "Con trai",
    emergencyPhone: "0912345678",
    secondaryPhone: "0987654321",
    doctorPhone: "",
    bpmMin: 50,
    bpmMax: 115,
    spo2Min: 92,
    fallSensitivity: "Standard",
    alertCountdownSec: 10,
    createdAt: Date.now()
  },
  "CARE_S3_02": {
    deviceId: "CARE_S3_02",
    chipMac: "BC:38:7F:B9:4E:BD",
    elderlyName: "Cụ Bà (Thiết bị 02)",
    elderlyAge: 74,
    elderlyGender: "Nữ",
    bloodType: "A+",
    weightKg: 55,
    heightCm: 156,
    homeAddress: "Phòng 102, Tầng 1 - Nhà chính",
    medicalNotes: "Thoái hóa khớp gối, đi lại chậm",
    relativeName: "Con gái Lan",
    relativeRelationship: "Con gái",
    emergencyPhone: "0988776655",
    secondaryPhone: "0912345678",
    doctorPhone: "",
    bpmMin: 55,
    bpmMax: 120,
    spo2Min: 92,
    fallSensitivity: "Standard",
    alertCountdownSec: 10,
    createdAt: Date.now()
  }
};

let globalSettings = {
  familyHomeName: "Gia đình Hạnh Phúc",
  defaultEmergencyPhone: "0912345678",
  activeDeviceId: "CARE_S3_01"
};

function loadData() {
  try {
    if (fs.existsSync(TELEMETRY_FILE)) {
      telemetryList = JSON.parse(fs.readFileSync(TELEMETRY_FILE, 'utf8'));
    }
    if (fs.existsSync(INCIDENTS_FILE)) {
      incidentsList = JSON.parse(fs.readFileSync(INCIDENTS_FILE, 'utf8'));
    }
    if (fs.existsSync(DEVICES_FILE)) {
      devicesProfile = JSON.parse(fs.readFileSync(DEVICES_FILE, 'utf8'));
    } else {
      fs.writeFileSync(DEVICES_FILE, JSON.stringify(devicesProfile, null, 2), 'utf8');
    }
    if (fs.existsSync(SETTINGS_FILE)) {
      globalSettings = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8'));
    } else {
      fs.writeFileSync(SETTINGS_FILE, JSON.stringify(globalSettings, null, 2), 'utf8');
    }
    if (fs.existsSync(PUSH_TOKENS_FILE)) {
      pushTokens = JSON.parse(fs.readFileSync(PUSH_TOKENS_FILE, 'utf8'));
    }
    if (fs.existsSync(HOURLY_LOGS_FILE)) {
      hourlyLogsList = JSON.parse(fs.readFileSync(HOURLY_LOGS_FILE, 'utf8'));
    } else {

      hourlyLogsList = [];
      fs.writeFileSync(HOURLY_LOGS_FILE, JSON.stringify(hourlyLogsList, null, 2), 'utf8');
    }
    console.log(`Load DB xong (${Object.keys(devicesProfile).length} thiet bi, ${telemetryList.length} diem do, ${hourlyLogsList.length} moc gio, ${incidentsList.length} su co)`);
  } catch (err) {
    console.error("Loi load DB :(", err.message);
  }
}

function saveHourlyLog(entry) {
  hourlyLogsList.unshift(entry);
  if (hourlyLogsList.length > 2000) {
    hourlyLogsList = hourlyLogsList.slice(0, 2000);
  }
  atomicWriteJson(HOURLY_LOGS_FILE, hourlyLogsList);
  scheduleCloudSync();
  return entry;
}

function getHourlyLogs(deviceId = null, limit = 100) {
  if (deviceId) {
    return hourlyLogsList.filter(item => item.deviceId === deviceId).slice(0, limit);
  }
  return hourlyLogsList.slice(0, limit);
}

function saveTelemetry(point) {
  telemetryList.push(point);
  if (telemetryList.length > 5000) {
    telemetryList = telemetryList.slice(-5000);
  }

  if (!telemetryFlushTimer) {
    telemetryFlushTimer = setTimeout(() => {
      telemetryFlushTimer = null;
      atomicWriteJson(TELEMETRY_FILE, telemetryList);
    }, 10000);
  }
}

function saveIncident(incident) {
  incidentsList.unshift(incident);
  if (incidentsList.length > 500) {
    incidentsList = incidentsList.slice(0, 500);
  }
  atomicWriteJson(INCIDENTS_FILE, incidentsList);
  scheduleCloudSync();
}

function getAllDevicesProfiles() {
  return devicesProfile;
}

function findDeviceProfile(deviceId) {
  if (!deviceId || typeof deviceId !== 'string') return null;
  if (Object.prototype.hasOwnProperty.call(devicesProfile, deviceId)) {
    return devicesProfile[deviceId];
  }
  return null;
}

function getDeviceProfile(deviceId = "CARE_S3_01") {
  if (Object.prototype.hasOwnProperty.call(devicesProfile, deviceId)) {
    return devicesProfile[deviceId];
  }

  const newProfile = {
    deviceId: deviceId,
    chipMac: deviceId,
    elderlyName: `Người đeo (${deviceId})`,
    elderlyAge: 70,
    elderlyGender: "Nam",
    bloodType: "O+",
    homeAddress: "Nhà riêng",
    medicalNotes: "Chưa có ghi chú",
    relativeName: "Người thân",
    relativeRelationship: "Người nhà",
    emergencyPhone: globalSettings.defaultEmergencyPhone || "0912345678",
    doctorPhone: "",
    bpmMin: 50,
    bpmMax: 115,
    spo2Min: 92,
    fallSensitivity: "Standard",
    alertCountdownSec: 10,
    createdAt: Date.now()
  };
  devicesProfile[deviceId] = newProfile;
  saveDevicesToDisk();
  return newProfile;
}

function updateDeviceProfile(deviceId, newProfile) {
  const current = getDeviceProfile(deviceId);
  devicesProfile[deviceId] = {
    ...current,
    ...newProfile,
    deviceId: deviceId
  };
  saveDevicesToDisk();
  return devicesProfile[deviceId];
}

function createDeviceProfile(data) {
  const deviceId = (data.deviceId || `CARE_S3_${Date.now()}`).trim().toUpperCase();
  const profile = {
    deviceId: deviceId,
    chipMac: data.chipMac || deviceId,
    elderlyName: data.elderlyName?.trim() || `Người đeo (${deviceId})`,
    elderlyAge: parseInt(data.elderlyAge, 10) || 75,
    elderlyGender: data.elderlyGender || "Nam",
    bloodType: data.bloodType || "O+",
    weightKg: parseFloat(data.weightKg) || 60,
    heightCm: parseFloat(data.heightCm) || 165,
    homeAddress: data.homeAddress || "Nhà riêng",
    medicalNotes: data.medicalNotes || "Chưa có ghi chú",
    relativeName: data.relativeName || "Người thân",
    relativeRelationship: data.relativeRelationship || "Con",
    emergencyPhone: data.emergencyPhone || globalSettings.defaultEmergencyPhone || "0912345678",
    secondaryPhone: data.secondaryPhone || "0987654321",
    doctorPhone: data.doctorPhone || "",
    bpmMin: parseInt(data.bpmMin, 10) || 50,
    bpmMax: parseInt(data.bpmMax, 10) || 115,
    spo2Min: parseInt(data.spo2Min, 10) || 92,
    fallSensitivity: data.fallSensitivity || "Standard",
    alertCountdownSec: parseInt(data.alertCountdownSec, 10) || 10,
    createdAt: Date.now()
  };
  devicesProfile[deviceId] = profile;
  saveDevicesToDisk();
  return profile;
}

function deleteDeviceProfile(deviceId) {
  if (!devicesProfile[deviceId]) {
    return { success: false, message: "Không tìm thấy thiết bị để xóa." };
  }

  const keys = Object.keys(devicesProfile);
  if (keys.length <= 1) {
    return { success: false, message: "Hệ thống cần tối thiểu 1 thiết bị, không thể xóa thiết bị duy nhất còn lại." };
  }

  delete devicesProfile[deviceId];
  saveDevicesToDisk();

  if (globalSettings.activeDeviceId === deviceId) {
    globalSettings.activeDeviceId = Object.keys(devicesProfile)[0];
    updateGlobalSettings(globalSettings);
  }

  return { success: true, remainingDevices: devicesProfile, activeDeviceId: globalSettings.activeDeviceId };
}

function saveDevicesToDisk() {
  atomicWriteJson(DEVICES_FILE, devicesProfile);
  scheduleCloudSync();
}

function updateGlobalSettings(newSettings) {
  globalSettings = { ...globalSettings, ...newSettings };
  atomicWriteJson(SETTINGS_FILE, globalSettings);
  scheduleCloudSync();
  return globalSettings;
}

function registerPushToken(token, deviceInfo = {}) {
  if (!token || typeof token !== 'string') return false;
  const existingIndex = pushTokens.findIndex(item => item.token === token);
  const record = {
    token,
    deviceInfo,
    updatedAt: Date.now()
  };

  if (existingIndex >= 0) {
    pushTokens[existingIndex] = record;
  } else {
    pushTokens.push(record);
  }

  atomicWriteJson(PUSH_TOKENS_FILE, pushTokens);
  scheduleCloudSync();
  return true;
}

function getPushTokens() {
  return pushTokens.map(item => item.token);
}

function exportAllData() {
  return {
    exportedAt: Date.now(),
    devicesProfile,
    globalSettings,
    hourlyLogsList,
    incidentsList,
    pushTokens,
    telemetryList: telemetryList.slice(-500)
  };
}

function importAllData(snapshot, persistCloud = true) {
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) return false;
  let hasValidSection = false;
  if (snapshot.devicesProfile && typeof snapshot.devicesProfile === 'object' && Object.keys(snapshot.devicesProfile).length > 0) {
    devicesProfile = snapshot.devicesProfile;
    atomicWriteJson(DEVICES_FILE, devicesProfile);
    hasValidSection = true;
  }
  if (snapshot.globalSettings && typeof snapshot.globalSettings === 'object') {
    globalSettings = snapshot.globalSettings;
    atomicWriteJson(SETTINGS_FILE, globalSettings);
    hasValidSection = true;
  }
  if (Array.isArray(snapshot.hourlyLogsList)) {
    hourlyLogsList = snapshot.hourlyLogsList.slice(0, 2000);
    atomicWriteJson(HOURLY_LOGS_FILE, hourlyLogsList);
    hasValidSection = true;
  }
  if (Array.isArray(snapshot.incidentsList)) {
    incidentsList = snapshot.incidentsList.slice(0, 500);
    atomicWriteJson(INCIDENTS_FILE, incidentsList);
    hasValidSection = true;
  }
  if (Array.isArray(snapshot.pushTokens)) {
    pushTokens = snapshot.pushTokens;
    atomicWriteJson(PUSH_TOKENS_FILE, pushTokens);
    hasValidSection = true;
  }
  if (Array.isArray(snapshot.telemetryList)) {
    telemetryList = snapshot.telemetryList.slice(-5000);
    atomicWriteJson(TELEMETRY_FILE, telemetryList);
    hasValidSection = true;
  }
  if (!hasValidSection) return false;
  if (persistCloud) scheduleCloudSync();
  return true;
}

loadData();
const ready = restoreFromCloudIfAvailable();

module.exports = {
  ready,
  saveTelemetry,
  getTelemetryHistory: (limit = 100, deviceId = null) => {
    if (deviceId) {
      return telemetryList.filter(t => t.deviceId === deviceId).slice(-limit);
    }
    return telemetryList.slice(-limit);
  },
  saveIncident,
  getIncidents: (deviceId = null) => {
    if (deviceId) {
      return incidentsList.filter(i => i.deviceId === deviceId);
    }
    return incidentsList;
  },
  getAllDevicesProfiles,
  findDeviceProfile,
  getDeviceProfile,
  createDeviceProfile,
  updateDeviceProfile,
  deleteDeviceProfile,
  registerPushToken,
  getPushTokens,
  saveHourlyLog,
  getHourlyLogs,
  exportAllData,
  importAllData,
  getSettings: (deviceId = null) => {
    if (deviceId && devicesProfile[deviceId]) {
      return devicesProfile[deviceId];
    }
    const activeId = globalSettings.activeDeviceId || "CARE_S3_01";
    return devicesProfile[activeId] || Object.values(devicesProfile)[0];
  },
  updateSettings: (newSettings, deviceId = null) => {
    const targetId = deviceId || newSettings.deviceId || globalSettings.activeDeviceId || "CARE_S3_01";
    return updateDeviceProfile(targetId, newSettings);
  },
  getGlobalSettings: () => globalSettings,
  updateGlobalSettings
};
