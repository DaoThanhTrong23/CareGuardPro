// Module: The hien thi cac chi so sinh hieu va moi truong

import React from 'react';
import { Heart, Droplet, Thermometer, Footprints, Flame, Compass, Gauge, AlertTriangle } from 'lucide-react';

export default function VitalCards({ device, settings }) {
  const isOnline = device?.connectionType && device.connectionType !== 'OFFLINE';
  const hasFinger = isOnline && Boolean(device?.fingerDetected) && Number(device?.bpm) > 0;

  const bpm = hasFinger ? Number(device.bpm) : null;
  const spo2 = hasFinger && Number(device?.spo2) > 0 ? Number(device.spo2) : null;
  const temp = (isOnline && device?.temp !== null && device?.temp !== undefined) ? Number(device.temp) : null;
  const rawPress = (isOnline && device?.pressure !== null && device?.pressure !== undefined) ? Number(device.pressure) : null;
  const pressure = rawPress ? Math.round(rawPress > 2000 ? rawPress / 100 : rawPress) : null;
  const steps = Number(device?.steps || 0);
  const calories = Number(device?.calories || 0);
  const activity = isOnline ? (device?.activity || "Nghỉ ngơi") : "Chưa kết nối";
  const rawHeading = (device?.headingDeg !== null && device?.headingDeg !== undefined) ? Number(device.headingDeg) : null;
  const heading = isOnline
    ? (rawHeading !== null && rawHeading >= 0 ? Math.round(rawHeading) % 360 : 0)
    : null;

  const isBpmAbnormal = bpm !== null && (bpm < (settings?.bpmMin || 50) || bpm > (settings?.bpmMax || 115));
  const isSpo2Low = spo2 !== null && spo2 < (settings?.spo2Min || 92);

  const getCompassDirection = (deg) => {
    if (deg === null || deg < 0) return "--";
    const val = (deg % 360 + 360) % 360;
    if (val >= 315 || val < 45) return "BẮC (N)";
    if (val >= 45 && val < 135) return "ĐÔNG (E)";
    if (val >= 135 && val < 225) return "NAM (S)";
    return "TÂY (W)";
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">

      <div className={`rounded-2xl p-5 border transition-all relative overflow-hidden ${
        isBpmAbnormal
          ? 'bg-rose-50/60 border-rose-300 shadow-md shadow-rose-100'
          : 'bg-white border-slate-200 hover:border-sky-300 shadow-sm'
      }`}>
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Nhịp tim thực tế (PPG)</span>
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
            hasFinger ? 'bg-rose-100 text-rose-600' : 'bg-rose-50 text-rose-500 border border-rose-100'
          }`}>
            <Heart className={`w-5 h-5 fill-rose-500 text-rose-600 ${hasFinger ? 'animate-pulse' : ''}`} />
          </div>
        </div>
        <div className="flex items-baseline gap-2 mb-2">
          <span className="text-4xl font-extrabold text-slate-900 tracking-tight">
            {bpm !== null ? bpm : '--'}
          </span>
          <span className="text-sm font-bold text-rose-600">BPM</span>
        </div>
        <div className="flex items-center gap-2">
          {!isOnline ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400">
              Chờ đồng hồ kết nối
            </span>
          ) : !hasFinger ? (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" /> Chưa áp ngón tay
            </span>
          ) : isBpmAbnormal ? (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
              <AlertTriangle className="w-3.5 h-3.5 text-rose-600" /> Nhịp tim bất thường
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
              ● Nhịp tim ổn định
            </span>
          )}
        </div>
      </div>

      <div className={`rounded-2xl p-5 border transition-all relative overflow-hidden ${
        isSpo2Low
          ? 'bg-amber-50/60 border-amber-300 shadow-md shadow-amber-100'
          : 'bg-white border-slate-200 hover:border-sky-300 shadow-sm'
      }`}>
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Oxy bão hòa (SpO2)</span>
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
            hasFinger ? 'bg-sky-100 text-sky-600' : 'bg-slate-100 text-slate-400'
          }`}>
            <Droplet className="w-5 h-5" />
          </div>
        </div>
        <div className="flex items-baseline gap-2 mb-2">
          <span className="text-4xl font-extrabold text-slate-900 tracking-tight">
            {spo2 !== null ? `${spo2}%` : '--'}
          </span>
          {spo2 === null && <span className="text-sm font-bold text-sky-600">%</span>}
        </div>
        <div className="flex items-center gap-2">
          {!isOnline ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400">
              Thiết bị chưa gửi dữ liệu
            </span>
          ) : !hasFinger ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
              Chờ tiếp xúc cảm biến
            </span>
          ) : isSpo2Low ? (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" /> SpO2 thấp cần chú ý
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
              ● Nồng độ oxy tối ưu
            </span>
          )}
        </div>
      </div>

      <div className="rounded-2xl p-5 border bg-white border-slate-200 hover:border-sky-300 shadow-sm transition-all">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Vận động (MPU6050)</span>
          <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center">
            <Footprints className="w-5 h-5" />
          </div>
        </div>
        <div className="flex items-baseline gap-2 mb-2">
          <span className="text-4xl font-extrabold text-slate-900 tracking-tight">
            {isOnline ? steps.toLocaleString() : '--'}
          </span>
          <span className="text-sm font-bold text-indigo-600">bước</span>
        </div>
        <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
          <span className="inline-flex items-center gap-1 text-amber-600 font-semibold">
            <Flame className="w-3.5 h-3.5" /> {isOnline ? `${calories.toFixed(1)} kcal` : '--'}
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold text-[11px]">
            {activity}
          </span>
        </div>
      </div>

      <div className="rounded-2xl p-5 border bg-white border-slate-200 hover:border-sky-300 shadow-sm transition-all">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Môi trường và phương vị</span>
          <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
            <Compass className="w-5 h-5" />
          </div>
        </div>
        <div className="flex items-baseline justify-between mb-2">
          <div>
            <span className="text-3xl font-extrabold text-slate-900">
              {temp !== null ? temp.toFixed(1) : '--'}
            </span>
            <span className="text-xs text-emerald-600 font-bold ml-1">°C</span>
          </div>
          <div className="text-right">
            <span className="text-xl font-bold text-slate-700">
              {pressure !== null ? pressure : '--'}
            </span>
            <span className="text-xs text-slate-500 font-medium ml-1">hPa</span>
          </div>
        </div>
        <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
          <span className="text-slate-700 font-medium">
            La bàn: {heading !== null ? `${heading}°` : '--'}
          </span>
          <span className="font-bold text-emerald-600">{getCompassDirection(heading)}</span>
        </div>
      </div>
    </div>
  );
}
