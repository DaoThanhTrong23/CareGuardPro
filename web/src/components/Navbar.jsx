// Module: Thanh dieu huong va chon thiet bi theo doi

import React, { useState } from 'react';
import { Heart, Activity, Wifi, Bluetooth, WifiOff, Battery, User, Bell, ChevronDown, Check, Plus, Trash2, SlidersHorizontal } from 'lucide-react';

export default function Navbar({
  device,
  isServerConnected,
  settings,
  activeDeviceId,
  devicesList = [],
  onSelectDevice,
  onOpenSettings,
  onOpenTestStudio,
  onAddDevice,
  onDeleteDevice
}) {
  const [showDeviceDropdown, setShowDeviceDropdown] = useState(false);
  const [showAddDeviceModal, setShowAddDeviceModal] = useState(false);
  const [newEspId, setNewEspId] = useState("");
  const [newElderlyName, setNewElderlyName] = useState("");

  const getDeviceBadge = () => {
    const type = device?.connectionType || 'OFFLINE';
    if (type === 'WIFI') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
          <Wifi className="w-3.5 h-3.5 animate-pulse text-emerald-600" />
          Wi-Fi
        </span>
      );
    }
    if (type === 'BLE_GATEWAY') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700">
          <Bluetooth className="w-3.5 h-3.5 animate-pulse text-sky-600" />
          4G Gateway
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
        <WifiOff className="w-3.5 h-3.5 text-slate-400" />
        Chờ tín hiệu
      </span>
    );
  };

  const getServerBadge = () => {
    if (isServerConnected) {
      return (
        <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
          <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
          Máy chủ: Sẵn sàng
        </span>
      );
    }
    return (
      <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-rose-700">
        <span className="w-2 h-2 rounded-full bg-rose-500"></span>
        Máy chủ: Ngắt kết nối
      </span>
    );
  };

  const handleAddNewDevice = (e) => {
    e.preventDefault();
    if (!newEspId.trim()) return;
    const cleanId = newEspId.trim().toUpperCase();
    const elderlyName = newElderlyName.trim() || `Người đeo (${cleanId})`;

    if (onAddDevice) {
      onAddDevice({ deviceId: cleanId, elderlyName });
    } else if (onSelectDevice) {
      onSelectDevice(cleanId);
    }
    setShowAddDeviceModal(false);
    setNewEspId("");
    setNewElderlyName("");
  };

  return (
    <header className="bg-white/95 backdrop-blur border-b border-slate-200 sticky top-0 z-40 px-4 lg:px-8 py-3 shadow-sm">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">

        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center shadow-sm">
            <Heart className="w-5 h-5 text-rose-600 fill-rose-600 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold tracking-tight text-slate-900">CareGuard Pro</h1>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">IoT Multi</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4 sm:gap-5 relative">

          <div className="relative">
            <button
              onClick={() => setShowDeviceDropdown(!showDeviceDropdown)}
              className="flex items-center gap-2 py-1 text-slate-800 hover:text-sky-600 transition cursor-pointer text-left"
            >
              <User className="w-4 h-4 text-sky-600" />
              <div>
                <p className="text-xs font-bold text-slate-900 flex items-center gap-1 hover:text-sky-600 transition">
                  {settings?.elderlyName || "Người đeo thiết bị"}
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </p>
                <p className="text-[10px] text-slate-500">
                  ID: <span className="font-mono text-sky-600 font-semibold">{activeDeviceId}</span>
                </p>
              </div>
            </button>

            {showDeviceDropdown && (
              <div className="absolute top-full left-0 mt-2 w-72 bg-white border border-slate-200 rounded-2xl shadow-xl py-2 z-50">
                <div className="px-3 py-1.5 border-b border-slate-100 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  Chọn người đeo hoặc thiết bị ESP32:
                </div>

                <div className="max-h-60 overflow-y-auto py-1 divide-y divide-slate-50">
                  {devicesList.map((dev) => {
                    const isSelected = dev.deviceId === activeDeviceId;
                    const isOnline = dev.liveState?.connectionType && dev.liveState.connectionType !== 'OFFLINE';
                    return (
                      <div
                        key={dev.deviceId}
                        onClick={() => {
                          onSelectDevice(dev.deviceId);
                          setShowDeviceDropdown(false);
                        }}
                        className={`w-full px-3 py-2 text-left flex items-center justify-between text-xs transition-colors hover:bg-slate-50 cursor-pointer ${
                          isSelected ? 'bg-sky-50/70 text-sky-800 font-semibold' : 'text-slate-800'
                        }`}
                      >
                        <div className="flex-1 min-w-0 pr-2">
                          <p className="font-medium truncate">{dev.elderlyName || dev.deviceId}</p>
                          <p className="text-[10px] text-slate-500 font-mono">
                            ID: {dev.deviceId} • {dev.elderlyAge || 70} tuổi
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            title={isOnline ? 'Đang kết nối' : 'Ngoại tuyến'}
                            className={`w-2 h-2 rounded-full ${
                              isOnline ? 'bg-emerald-500 ring-2 ring-emerald-200' : 'bg-slate-300'
                            }`}
                          />
                          {isSelected && <Check className="w-3.5 h-3.5 text-sky-600" />}
                          {devicesList.length > 1 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (window.confirm(`Bạn có chắc muốn xóa đồng hồ của "${dev.elderlyName || dev.deviceId}" (${dev.deviceId}) khỏi hệ thống?`)) {
                                  if (onDeleteDevice) onDeleteDevice(dev.deviceId);
                                }
                              }}
                              className="p-1 rounded hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition"
                              title="Xóa thiết bị này"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="border-t border-slate-100 pt-1.5 px-2">
                  <button
                    onClick={() => {
                      setShowDeviceDropdown(false);
                      setShowAddDeviceModal(true);
                    }}
                    className="w-full py-1.5 px-2 rounded-lg text-sky-700 hover:bg-sky-50 text-xs font-semibold flex items-center justify-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Thêm thiết bị ESP32 mới
                  </button>
                </div>
              </div>
            )}
          </div>

          {getServerBadge()}
          {getDeviceBadge()}

          <div className="flex items-center gap-1.5 text-xs text-slate-700">
            <Battery className="w-3.5 h-3.5 text-emerald-600" />
            <span className="font-semibold">{device?.battery !== null && device?.battery !== undefined ? `${device.battery}%` : '--%'}</span>
          </div>

          <button
            onClick={onOpenSettings}
            className="flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 transition cursor-pointer"
            title="Cấu hình hồ sơ người đeo này"
          >
            <Bell className="w-3.5 h-3.5 text-slate-500" />
            <span className="hidden md:inline">Hồ sơ</span>
          </button>
        </div>
      </div>

      {showAddDeviceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-white border border-slate-200 rounded-3xl p-6 shadow-2xl">
            <h3 className="text-sm font-bold text-slate-900 mb-2">Thêm đồng hồ ESP32 mới</h3>
            <p className="text-xs text-slate-500 mb-4">
              Nhập mã định danh (Device ID hoặc MAC Address) in trên thiết bị ESP32:
            </p>
            <form onSubmit={handleAddNewDevice} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 mb-1 font-semibold">Mã ID ESP32 (VD: CARE_S3_03)</label>
                <input
                  type="text"
                  value={newEspId}
                  onChange={(e) => setNewEspId(e.target.value)}
                  placeholder="CARE_S3_03..."
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-mono uppercase text-sm focus:border-sky-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-700 mb-1 font-semibold">Tên người cao tuổi đeo đồng hồ này</label>
                <input
                  type="text"
                  value={newElderlyName}
                  onChange={(e) => setNewElderlyName(e.target.value)}
                  placeholder="VD: Cụ Bác..."
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 text-sm focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAddDeviceModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold"
                >
                  Thêm thiết bị
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </header>
  );
}
