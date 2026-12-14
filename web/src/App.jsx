// Module: Trang chinh Web Dashboard va quan ly trang thai thiet bi

import React, { useState, useEffect, useRef } from 'react';
import { WifiOff, Activity, Clock } from 'lucide-react';
import Navbar from './components/Navbar';
import VitalCards from './components/VitalCards';
import ChartsSection from './components/ChartsSection';
import EmergencyModal from './components/EmergencyModal';
import IncidentLog from './components/IncidentLog';
import HealthHistorySection from './components/HealthHistorySection';

import TestStudioModal from './components/TestStudioModal';
import SettingsModal from './components/SettingsModal';
import {
  socket,
  fetchHistory,
  fetchIncidents,
  fetchHealthHistory,
  cancelRemoteAlert,
  fetchDevicesList,
  fetchDeviceProfile,
  saveDeviceProfile,
  createDevice,
  deleteDevice
} from './services/socket';

export default function App() {
  const [activeDeviceId, setActiveDeviceId] = useState("CARE_S3_01");
  const [devicesList, setDevicesList] = useState([]);
  const [device, setDevice] = useState({
    deviceId: "CARE_S3_01",
    connectionType: 'OFFLINE',
    bpm: null,
    spo2: null,
    temp: null,
    pressure: null,
    steps: 0,
    calories: 0,
    activity: "CHỜ THIẾT BỊ...",
    headingDeg: 0,
    battery: null,
    fingerDetected: false
  });

  const [isServerConnected, setIsServerConnected] = useState(false);
  const [activeAlert, setActiveAlert] = useState(null);
  const [connectionAlert, setConnectionAlert] = useState(null);
  const [history, setHistory] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [settings, setSettings] = useState({
    deviceId: "CARE_S3_01",
    elderlyName: "Người đeo thiết bị",
    elderlyAge: 75,
    elderlyGender: "Nam",
    emergencyPhone: "0912345678",
    bpmMin: 50,
    bpmMax: 115,
    spo2Min: 92
  });
  const [showSettings, setShowSettings] = useState(false);
  const [showTestStudio, setShowTestStudio] = useState(() => {
    return window.location.search.includes('test') || window.location.search.includes('studio');
  });
  const [mainTab, setMainTab] = useState('overview');
  const [hourlyLogs, setHourlyLogs] = useState([]);
  const activeDeviceIdRef = useRef(activeDeviceId);
  const devicesListRef = useRef(devicesList);

  useEffect(() => {
    activeDeviceIdRef.current = activeDeviceId;
  }, [activeDeviceId]);

  useEffect(() => {
    devicesListRef.current = devicesList;
  }, [devicesList]);

  const loadDevicesList = async () => {
    try {
      const list = await fetchDevicesList();
      if (Array.isArray(list)) {
        setDevicesList(list);
      }
    } catch (e) {}
  };

  const loadHourlyLogs = async () => {
    try {
      const logs = await fetchHealthHistory();
      if (Array.isArray(logs)) {
        setHourlyLogs(logs);
      }
    } catch (e) {}
  };

  useEffect(() => {
    loadDevicesList();
    loadHourlyLogs();

    fetchHistory(40, activeDeviceIdRef.current).then((data) => {
      if (Array.isArray(data)) setHistory(data);
    });
    fetchIncidents(activeDeviceIdRef.current).then((data) => {
      if (Array.isArray(data)) setIncidents(data);
    });

    socket.on('ws_status', (status) => {
      setIsServerConnected(status);
    });

    socket.on('init_state', (payload) => {
      setIsServerConnected(true);
      const currentId = activeDeviceIdRef.current;
      const targetDevice = payload.devicesState?.[currentId] || payload.device;
      if (targetDevice) {
        setDevice(targetDevice);
        if (targetDevice.activeAlert) {
          setActiveAlert(targetDevice.activeAlert);
        }
        if (targetDevice.connectionType && targetDevice.connectionType !== 'OFFLINE') {
          setConnectionAlert(null);
        }
      }
      if (payload.devices?.[currentId]) {
        setSettings(payload.devices[currentId]);
      } else if (payload.settings) {
        setSettings(payload.settings);
      }
      if (payload.devices) {
        setDevicesList(Object.values(payload.devices));
      }
    });

    socket.on('telemetry_update', (telemetry) => {
      const currentId = activeDeviceIdRef.current;

      if (!telemetry.deviceId || telemetry.deviceId === currentId) {
        setDevice((prev) => ({ ...prev, ...telemetry }));
        setHistory((prev) => [...prev.slice(-39), telemetry]);
        if (telemetry.connectionType && telemetry.connectionType !== 'OFFLINE') {
          setConnectionAlert(null);
        }
      }

      if (telemetry.deviceId) {
        setDevicesList((prev) =>
          prev.map((d) =>
            d.deviceId === telemetry.deviceId
              ? { ...d, liveState: { ...(d.liveState || {}), ...telemetry } }
              : d
          )
        );
      }
    });

    socket.on('emergency_alert', (payload) => {
      const currentId = activeDeviceIdRef.current;
      const incident = payload?.incident || payload;
      const alertObj = payload?.activeAlert
        ? {
            ...payload.activeAlert,
            deviceId: payload.deviceId || incident?.deviceId || currentId,
            gForce: incident?.gForce ?? payload.activeAlert.gForce,
            details: incident?.details ?? payload.activeAlert.details
          }
        : incident;
      setActiveAlert(alertObj);
      if (incident && (!incident.deviceId || incident.deviceId === currentId)) {
        setIncidents((prev) => [incident, ...prev.filter((i) => i.id !== incident.id).slice(0, 19)]);
      }
    });

    socket.on('alert_cancelled', () => {
      setActiveAlert(null);
    });

    socket.on('connection_alert', (alert) => {
      const currentId = activeDeviceIdRef.current;
      if (!alert.deviceId || alert.deviceId === currentId) {
        setConnectionAlert(alert);
        setDevice((prev) => ({ ...prev, connectionType: 'OFFLINE' }));
      }
      loadDevicesList();
    });

    socket.on('connection_restored', (data) => {
      const currentId = activeDeviceIdRef.current;
      if (!data.deviceId || data.deviceId === currentId) {
        setConnectionAlert(null);
        setDevice((prev) => ({ ...prev, connectionType: data.connectionType || 'WIFI' }));
      }
      loadDevicesList();
    });

    socket.on('device_status', (data) => {
      const currentId = activeDeviceIdRef.current;
      if (data.deviceId === currentId) {
        setDevice((prev) => ({ ...prev, connectionType: data.connectionType }));
        if (data.connectionType !== 'OFFLINE') {
          setConnectionAlert(null);
        }
      }
      loadDevicesList();
    });

    socket.on('device_profile_updated', ({ deviceId, profile }) => {
      if (deviceId === activeDeviceIdRef.current) {
        setSettings(profile);
      }
      loadDevicesList();
    });

    socket.on('settings_updated', (newSettings) => {
      if (!newSettings?.deviceId || newSettings.deviceId === activeDeviceIdRef.current) {
        setSettings((prev) => ({ ...prev, ...newSettings }));
      }
      loadDevicesList();
    });

    socket.on('devices_updated', (data) => {
      loadDevicesList();
      const currentId = activeDeviceIdRef.current;
      if (data?.activeDeviceId && data.activeDeviceId !== currentId && !devicesListRef.current.some(d => d.deviceId === currentId)) {
        handleSelectDevice(data.activeDeviceId);
      }
    });

    socket.on('device_deleted', ({ deviceId, activeDeviceId: nextId }) => {
      loadDevicesList();
      if (activeDeviceIdRef.current === deviceId && nextId) {
        handleSelectDevice(nextId);
      }
    });

    socket.on('new_hourly_log', (logEntry) => {
      setHourlyLogs((prev) => [logEntry, ...prev]);
    });

    return () => {
      socket.off('ws_status');
      socket.off('init_state');
      socket.off('telemetry_update');
      socket.off('emergency_alert');
      socket.off('alert_cancelled');
      socket.off('connection_alert');
      socket.off('connection_restored');
      socket.off('device_status');
      socket.off('device_profile_updated');
      socket.off('settings_updated');
      socket.off('devices_updated');
      socket.off('device_deleted');
      socket.off('new_hourly_log');
    };
  }, []);

  const handleSelectDevice = async (newDeviceId) => {
    setActiveDeviceId(newDeviceId);
    setConnectionAlert(null);
    try {
      const [profileData, devHistory, devIncidents] = await Promise.all([
        fetchDeviceProfile(newDeviceId),
        fetchHistory(40, newDeviceId),
        fetchIncidents(newDeviceId)
      ]);
      if (profileData) {
        setSettings(profileData);
        if (profileData.liveState) setDevice(profileData.liveState);
      }
      if (Array.isArray(devHistory)) setHistory(devHistory);
      if (Array.isArray(devIncidents)) setIncidents(devIncidents);
    } catch (e) {}
  };

  const handleAddNewDevice = async ({ deviceId, elderlyName }) => {
    try {
      const res = await createDevice({ deviceId, elderlyName });
      if (res && res.success) {
        await loadDevicesList();
        await handleSelectDevice(deviceId);
      }
    } catch (e) {
      console.error("Lỗi thêm thiết bị:", e);
    }
  };

  const handleDeleteDevice = async (deviceId) => {
    try {
      const res = await deleteDevice(deviceId);
      if (res && res.success) {
        const nextActiveId = res.activeDeviceId || 'CARE_S3_01';
        await loadDevicesList();
        if (activeDeviceId === deviceId) {
          await handleSelectDevice(nextActiveId);
        }
      } else {
        alert(res?.message || "Không thể xóa thiết bị.");
      }
    } catch (e) {
      console.error("Lỗi xóa thiết bị:", e);
    }
  };

  const handleCancelAlert = async () => {
    const targetId = activeAlert?.deviceId || activeDeviceId;
    await cancelRemoteAlert(targetId);
    setActiveAlert(null);
  };

  const handleSaveSettings = async (newSettings) => {
    try {
      const payload = { ...newSettings, deviceId: activeDeviceId };
      const data = await saveDeviceProfile(activeDeviceId, payload);
      if (data && data.success && data.profile) {
        setSettings(data.profile);
      }
    } catch (err) {
      console.error("Lỗi lưu cấu hình:", err);
    }
  };

  const alertTargetSettings = activeAlert?.deviceId
    ? (devicesList.find((d) => d.deviceId === activeAlert.deviceId) || settings)
    : settings;

  return (
    <div className="min-h-screen bg-[#F0F6FC] text-slate-900 flex flex-col font-sans selection:bg-sky-500 selection:text-white">

      <Navbar
        device={device}
        isServerConnected={isServerConnected}
        settings={settings}
        activeDeviceId={activeDeviceId}
        devicesList={devicesList}
        onSelectDevice={handleSelectDevice}
        onAddDevice={handleAddNewDevice}
        onDeleteDevice={handleDeleteDevice}
        activeAlert={activeAlert}
        onOpenSettings={() => setShowSettings(true)}
        onOpenTestStudio={() => setShowTestStudio(true)}
      />

      <EmergencyModal
        activeAlert={activeAlert}
        settings={alertTargetSettings}
        onClose={handleCancelAlert}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 lg:p-8 space-y-6">

        <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
          <button
            type="button"
            onClick={() => setMainTab('overview')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              mainTab === 'overview'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <Activity className="w-4 h-4" /> Giám sát thời gian thực
          </button>

          <button
            type="button"
            onClick={() => setMainTab('history')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              mainTab === 'history'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <Clock className="w-4 h-4" /> Lịch sử đo theo giờ (Bác sĩ)
          </button>
        </div>

        {(device.connectionType === 'OFFLINE' || connectionAlert) && (
          <div className="bg-amber-50 border-2 border-amber-400 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-sm animate-pulse-slow">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                <WifiOff className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-amber-950 flex items-center gap-2">
                  <span>Cảnh báo mất kết nối Wi-Fi</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-200 text-amber-900">Ngoại tuyến</span>
                </h4>
                <p className="text-xs text-amber-800 mt-0.5">
                  {connectionAlert?.message || `Thiết bị của ${settings?.elderlyName || "người đeo"} (${activeDeviceId}) không còn kết nối Wi-Fi. Hãy kiểm tra khoảng cách router hoặc pin đồng hồ!`}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-semibold text-amber-800 bg-amber-100/80 px-3 py-1.5 rounded-xl border border-amber-300">
                Gợi ý: Bật "Cầu nối BLE" trên điện thoại nếu đi ra ngoài
              </span>
            </div>
          </div>
        )}

        {mainTab === 'overview' ? (
          <>

            <VitalCards device={device} settings={settings} />

            <ChartsSection history={history} />

            <IncidentLog incidents={incidents} />
          </>
        ) : (
          <HealthHistorySection
            hourlyLogs={hourlyLogs}
            devicesList={devicesList}
            activeDeviceId={activeDeviceId}
            onRefresh={loadHourlyLogs}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
        CareGuard Pro IoT • Hệ thống giám sát sức khỏe và cứu hộ đa thiết bị gia đình
      </footer>

      {showSettings && (
        <SettingsModal
          settings={settings}
          onClose={() => setShowSettings(false)}
          onSave={handleSaveSettings}
        />
      )}

      <TestStudioModal
        isOpen={showTestStudio}
        onClose={() => setShowTestStudio(false)}
        activeDeviceId={activeDeviceId}
        devices={devicesList}
        currentDevice={device}
      />
    </div>
  );
}
