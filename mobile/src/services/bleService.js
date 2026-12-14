// Module: Ket noi Bluetooth BLE GATT (react-native-ble-plx & Web Bluetooth)

import { Platform, PermissionsAndroid } from 'react-native';

export const CARE_SERVICE_UUID = "19b10000-e8f2-537e-4f6c-d104768a1214";
export const CARE_CHAR_TELEMETRY_UUID = "19b10001-e8f2-537e-4f6c-d104768a1214";
export const CARE_CHAR_ALERT_UUID = "19b10002-e8f2-537e-4f6c-d104768a1214";
export const CARE_CHAR_CONTROL_UUID = "19b10003-e8f2-537e-4f6c-d104768a1214";

export const UTDAU_SERVICE_UUID = CARE_SERVICE_UUID;
export const UTDAU_CHAR_TELEMETRY_UUID = CARE_CHAR_TELEMETRY_UUID;
export const UTDAU_CHAR_ALERT_UUID = CARE_CHAR_ALERT_UUID;
export const UTDAU_CHAR_CONTROL_UUID = CARE_CHAR_CONTROL_UUID;

const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';

function base64ToUtf8(base64) {
  if (!base64) return '';
  const clean = base64.replace(/[^A-Za-z0-9+/=]/g, '');
  let bytes = [];
  for (let i = 0; i < clean.length; i += 4) {
    const enc1 = B64_CHARS.indexOf(clean[i]);
    const enc2 = B64_CHARS.indexOf(clean[i + 1]);
    const enc3 = B64_CHARS.indexOf(clean[i + 2]);
    const enc4 = B64_CHARS.indexOf(clean[i + 3]);
    const chr1 = (enc1 << 2) | (enc2 >> 4);
    const chr2 = ((enc2 & 15) << 4) | (enc3 >> 2);
    const chr3 = ((enc3 & 3) << 6) | enc4;
    bytes.push(chr1);
    if (enc3 !== 64 && enc3 !== -1) bytes.push(chr2);
    if (enc4 !== 64 && enc4 !== -1) bytes.push(chr3);
  }
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += String.fromCharCode(bytes[i]);
  }
  try {
    return decodeURIComponent(escape(out));
  } catch (e) {
    return out;
  }
}

function utf8ToBase64(str) {
  let utf8;
  try {
    utf8 = unescape(encodeURIComponent(str));
  } catch (e) {
    utf8 = str;
  }
  let output = '';
  for (let i = 0; i < utf8.length; i += 3) {
    const c1 = utf8.charCodeAt(i);
    const c2 = i + 1 < utf8.length ? utf8.charCodeAt(i + 1) : NaN;
    const c3 = i + 2 < utf8.length ? utf8.charCodeAt(i + 2) : NaN;
    const e1 = c1 >> 2;
    const e2 = ((c1 & 3) << 4) | (isNaN(c2) ? 0 : (c2 >> 4));
    const e3 = isNaN(c2) ? 64 : (((c2 & 15) << 2) | (isNaN(c3) ? 0 : (c3 >> 6)));
    const e4 = isNaN(c3) ? 64 : (c3 & 63);
    output += B64_CHARS[e1] + B64_CHARS[e2] + B64_CHARS[e3] + B64_CHARS[e4];
  }
  return output;
}

let webBleDevice = null;
let webTelemetryChar = null;
let webAlertChar = null;
let webControlChar = null;

let nativeBleManager = null;
let nativeBleDevice = null;
let nativeSubscriptions = [];

function getNativeBleManager() {
  if (Platform.OS === 'web') return null;
  if (nativeBleManager) return nativeBleManager;
  try {

    const { BleManager } = require('react-native-ble-plx');
    if (BleManager) {
      nativeBleManager = new BleManager();
      return nativeBleManager;
    }
  } catch (e) {
    console.warn('[BLE Native] Không thể khởi tạo BleManager:', e?.message || e);
    return null;
  }
  return null;
}

async function waitForBluetoothPoweredOn(manager, timeoutMs = 4000) {
  const currentState = await manager.state();
  if (currentState === 'PoweredOn') return 'PoweredOn';
  if (currentState === 'PoweredOff') {
    throw new Error('Bluetooth trên điện thoại đang tắt. Vui lòng bật Bluetooth trong Cài đặt rồi thử lại.');
  }
  if (currentState === 'Unauthorized') {
    throw new Error('Ứng dụng chưa được cấp quyền Bluetooth. Hãy vào Cài đặt → CareGuard Pro → bật Bluetooth.');
  }
  if (currentState === 'Unsupported') {
    throw new Error('Thiết bị này không hỗ trợ Bluetooth Low Energy (BLE).');
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    let subscription = null;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try { subscription?.remove?.(); } catch (e) {}
      reject(new Error('Bluetooth chưa sẵn sàng. Vui lòng kiểm tra Bluetooth đã bật rồi thử lại.'));
    }, timeoutMs);

    subscription = manager.onStateChange((state) => {
      if (settled) return;
      if (state === 'PoweredOn') {
        settled = true;
        clearTimeout(timer);
        try { subscription?.remove?.(); } catch (e) {}
        resolve('PoweredOn');
      } else if (state === 'PoweredOff') {
        settled = true;
        clearTimeout(timer);
        try { subscription?.remove?.(); } catch (e) {}
        reject(new Error('Bluetooth trên điện thoại đang tắt. Vui lòng bật Bluetooth rồi thử lại.'));
      } else if (state === 'Unauthorized') {
        settled = true;
        clearTimeout(timer);
        try { subscription?.remove?.(); } catch (e) {}
        reject(new Error('Ứng dụng chưa được cấp quyền Bluetooth. Hãy vào Cài đặt → CareGuard Pro → bật Bluetooth.'));
      } else if (state === 'Unsupported') {
        settled = true;
        clearTimeout(timer);
        try { subscription?.remove?.(); } catch (e) {}
        reject(new Error('Thiết bị này không hỗ trợ Bluetooth Low Energy (BLE).'));
      }
    }, true);
  });
}

async function requestAndroidBlePermissions() {
  if (Platform.OS !== 'android') return true;
  if (Platform.Version >= 31) {
    const granted = await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
      PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
    ]);
    return (
      granted[PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN] === PermissionsAndroid.RESULTS.GRANTED &&
      granted[PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT] === PermissionsAndroid.RESULTS.GRANTED
    );
  }
  const loc = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
  return loc === PermissionsAndroid.RESULTS.GRANTED;
}

export const isBleConnected = () => {
  if (webBleDevice && webBleDevice.gatt && webBleDevice.gatt.connected) return true;
  if (nativeBleDevice) return true;
  return false;
};

export const connectRealBLE = async (onTelemetry, onAlert, onStatusChange, onDisconnected) => {

  if (Platform.OS === 'web') {
    if (typeof navigator === 'undefined' || !navigator.bluetooth) {
      throw new Error('Trình duyệt hiện tại không hỗ trợ Web Bluetooth API. Vui lòng dùng Chrome/Edge có bật Bluetooth.');
    }

    if (onStatusChange) onStatusChange('Đang quét tìm vòng tay CareWatch_BLE...');
    const device = await navigator.bluetooth.requestDevice({
      filters: [{ namePrefix: 'Care' }, { namePrefix: 'UTDAU' }],
      optionalServices: [CARE_SERVICE_UUID]
    });

    webBleDevice = device;
    if (onStatusChange) onStatusChange(`Đang kết nối GATT tới ${device.name || 'CareWatch_BLE'}...`);

    const server = await device.gatt.connect();
    const service = await server.getPrimaryService(CARE_SERVICE_UUID);

    webTelemetryChar = await service.getCharacteristic(CARE_CHAR_TELEMETRY_UUID);
    await webTelemetryChar.startNotifications();
    webTelemetryChar.addEventListener('characteristicvaluechanged', (event) => {
      const decoder = new TextDecoder('utf-8');
      const jsonStr = decoder.decode(event.target.value);
      try {
        const data = JSON.parse(jsonStr);
        if (onTelemetry) onTelemetry(data);
      } catch (e) {
        console.warn('[BLE] Lỗi giải mã Telemetry:', e);
      }
    });

    webAlertChar = await service.getCharacteristic(CARE_CHAR_ALERT_UUID);
    await webAlertChar.startNotifications();
    webAlertChar.addEventListener('characteristicvaluechanged', (event) => {
      const decoder = new TextDecoder('utf-8');
      const jsonStr = decoder.decode(event.target.value);
      try {
        const data = JSON.parse(jsonStr);
        if (onAlert) onAlert(data);
      } catch (e) {
        console.warn('[BLE] Lỗi giải mã Alert:', e);
      }
    });

    try {
      webControlChar = await service.getCharacteristic(CARE_CHAR_CONTROL_UUID);
    } catch (e) {
      webControlChar = null;
    }

    device.addEventListener('gattserverdisconnected', () => {
      webBleDevice = null;
      webTelemetryChar = null;
      webAlertChar = null;
      webControlChar = null;
      if (onStatusChange) onStatusChange('Vòng tay đã ngắt kết nối BLE');
      if (onDisconnected) onDisconnected();
    });

    const devName = device.name || 'CareWatch_BLE';
    if (onStatusChange) onStatusChange(`Đã kết nối BLE thật với ${devName}`);
    return { deviceName: devName };
  }

  const manager = getNativeBleManager();
  if (!manager) {
    throw new Error(
      'Chưa liên kết thư viện BLE Native (react-native-ble-plx). Hãy chạy npm install, cd ios && pod install rồi build lại trong Xcode.'
    );
  }

  const hasPerm = await requestAndroidBlePermissions();
  if (!hasPerm) {
    throw new Error('Ứng dụng chưa được cấp quyền Bluetooth. Vui lòng bật quyền Bluetooth trong Cài đặt.');
  }

  if (onStatusChange) onStatusChange('Đang kiểm tra trạng thái Bluetooth...');
  await waitForBluetoothPoweredOn(manager, 4000);

  if (onStatusChange) onStatusChange('Đang quét tìm đồng hồ CareWatch_BLE...');

  try { manager.stopDeviceScan(); } catch (e) {}

  const foundDevice = await new Promise((resolve, reject) => {
    const scanTimeout = setTimeout(() => {
      try { manager.stopDeviceScan(); } catch (e) {}
      reject(new Error('Không tìm thấy đồng hồ CareWatch_BLE trong 12 giây. Hãy kiểm tra đồng hồ đang bật và ở gần điện thoại.'));
    }, 12000);

    manager.startDeviceScan([CARE_SERVICE_UUID], null, (error, scannedDevice) => {
      if (error) {
        clearTimeout(scanTimeout);
        try { manager.stopDeviceScan(); } catch (e) {}
        reject(error);
        return;
      }
      if (
        scannedDevice &&
        (scannedDevice.name?.startsWith('Care') ||
          scannedDevice.localName?.startsWith('Care') ||
          scannedDevice.serviceUUIDs?.some((u) => u.toLowerCase() === CARE_SERVICE_UUID))
      ) {
        clearTimeout(scanTimeout);
        try { manager.stopDeviceScan(); } catch (e) {}
        resolve(scannedDevice);
      }
    });
  });

  if (onStatusChange) onStatusChange(`Đang kết nối tới ${foundDevice.name || 'CareWatch_BLE'}...`);

  let connected = await foundDevice.connect();
  if (Platform.OS === 'android' && typeof connected.requestMTU === 'function') {
    try {
      connected = await connected.requestMTU(256);
    } catch (e) {}
  }
  await connected.discoverAllServicesAndCharacteristics();
  nativeBleDevice = connected;

  const subTelemetry = connected.monitorCharacteristicForService(
    CARE_SERVICE_UUID,
    CARE_CHAR_TELEMETRY_UUID,
    (err, char) => {
      if (err || !char?.value) return;
      try {
        const jsonStr = base64ToUtf8(char.value);
        const data = JSON.parse(jsonStr);
        if (onTelemetry) onTelemetry(data);
      } catch (e) {
        console.warn('[BLE Native] Lỗi giải mã Telemetry:', e);
      }
    }
  );

  const subAlert = connected.monitorCharacteristicForService(
    CARE_SERVICE_UUID,
    CARE_CHAR_ALERT_UUID,
    (err, char) => {
      if (err || !char?.value) return;
      try {
        const jsonStr = base64ToUtf8(char.value);
        const data = JSON.parse(jsonStr);
        if (onAlert) onAlert(data);
      } catch (e) {
        console.warn('[BLE Native] Lỗi giải mã Alert:', e);
      }
    }
  );

  const subDisconnect = manager.onDeviceDisconnected(connected.id, () => {
    disconnectBLE();
    if (onStatusChange) onStatusChange('Vòng tay đã ngắt kết nối BLE');
    if (onDisconnected) onDisconnected();
  });

  nativeSubscriptions = [subTelemetry, subAlert, subDisconnect];

  const devName = connected.name || 'CareWatch_BLE';
  if (onStatusChange) onStatusChange(`Đã kết nối BLE thật với ${devName}`);
  return { deviceName: devName };
};

export const connectWebBluetooth = connectRealBLE;

export const sendBleCancelCommand = async () => {
  try {
    if (webControlChar) {
      const encoder = new TextEncoder();
      await webControlChar.writeValue(encoder.encode('CANCEL'));
      return true;
    }
    if (nativeBleDevice) {
      await nativeBleDevice.writeCharacteristicWithResponseForService(
        CARE_SERVICE_UUID,
        CARE_CHAR_CONTROL_UUID,
        utf8ToBase64('CANCEL')
      );
      return true;
    }
  } catch (e) {
    console.warn('[BLE] Không thể gửi lệnh CANCEL qua BLE:', e?.message);
  }
  return false;
};

export const disconnectBLE = () => {
  if (webBleDevice && webBleDevice.gatt && webBleDevice.gatt.connected) {
    try { webBleDevice.gatt.disconnect(); } catch (e) {}
  }
  webBleDevice = null;
  webTelemetryChar = null;
  webAlertChar = null;
  webControlChar = null;

  if (nativeBleManager) {
    try { nativeBleManager.stopDeviceScan(); } catch (e) {}
  }

  nativeSubscriptions.forEach((sub) => {
    try { sub?.remove?.(); } catch (e) {}
  });
  nativeSubscriptions = [];

  if (nativeBleDevice) {
    try { nativeBleDevice.cancelConnection(); } catch (e) {}
    nativeBleDevice = null;
  }
};
