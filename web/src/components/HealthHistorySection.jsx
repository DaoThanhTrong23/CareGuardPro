// Module: Bang nhat ky suc khoe theo gio

import React, { useState } from 'react';
import {
  Clock,
  Heart,
  Droplet,
  Thermometer,
  Footprints,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Calendar,
  Stethoscope,
  PlusCircle,
  FileSpreadsheet
} from 'lucide-react';
import { triggerHourlySnapshot } from '../services/socket';

export default function HealthHistorySection({
  hourlyLogs = [],
  devicesList = [],
  activeDeviceId = "CARE_S3_01",
  onRefresh
}) {
  const [filterDevice, setFilterDevice] = useState("ALL");
  const [isSnapshotting, setIsSnapshotting] = useState(false);

  const deviceOptions = (() => {
    const map = new Map();
    devicesList.forEach((d) => {
      if (d?.deviceId) {
        map.set(d.deviceId, d.elderlyName || d.deviceId);
      }
    });
    hourlyLogs.forEach((log) => {
      if (log?.deviceId && !map.has(log.deviceId)) {
        map.set(log.deviceId, log.elderlyName || log.deviceId);
      }
    });
    return Array.from(map.entries()).map(([deviceId, elderlyName]) => ({ deviceId, elderlyName }));
  })();

  const filteredLogs = hourlyLogs.filter(log => {
    if (filterDevice === "ALL") return true;
    return log.deviceId === filterDevice;
  });

  const validBpmLogs = filteredLogs.filter((l) => Number(l.bpm) > 0);
  const validSpo2Logs = filteredLogs.filter((l) => Number(l.spo2) > 0);
  const validTempLogs = filteredLogs.filter((l) => Number(l.temp) > 0);

  const avgBpm = validBpmLogs.length > 0
    ? Math.round(validBpmLogs.reduce((acc, cur) => acc + Number(cur.bpm), 0) / validBpmLogs.length)
    : '--';

  const avgSpo2 = validSpo2Logs.length > 0
    ? Math.round(validSpo2Logs.reduce((acc, cur) => acc + Number(cur.spo2), 0) / validSpo2Logs.length)
    : '--';

  const avgTemp = validTempLogs.length > 0
    ? +(validTempLogs.reduce((acc, cur) => acc + Number(cur.temp), 0) / validTempLogs.length).toFixed(1)
    : '--';

  const totalSteps = filteredLogs.length > 0 ? (Number(filteredLogs[0]?.steps) || 0) : 0;

  const handleManualSnapshot = async () => {
    setIsSnapshotting(true);
    await triggerHourlySnapshot();
    if (onRefresh) onRefresh();
    setTimeout(() => setIsSnapshotting(false), 800);
  };

  return (
    <div className="space-y-6">

      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-sky-50 text-sky-700 flex items-center justify-center border border-sky-100 shadow-sm">
            <Stethoscope className="w-6 h-6 text-sky-600" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Nhật ký lịch sử đo sức khỏe định kỳ theo giờ
            </h2>
            <p className="text-xs text-slate-500">
              Hệ thống tự động ghi nhận mỗi giờ một lần phục vụ bác sĩ và gia đình theo dõi
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">

          <select
            value={filterDevice}
            onChange={(e) => setFilterDevice(e.target.value)}
            className="text-xs font-semibold px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            <option value="ALL">Tất cả người đeo trong nhà</option>
            {deviceOptions.map((opt) => (
              <option key={opt.deviceId} value={opt.deviceId}>
                {opt.elderlyName} ({opt.deviceId})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleManualSnapshot}
            disabled={isSnapshotting}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-sky-600 text-white hover:bg-sky-700 transition shadow-sm active:scale-95 disabled:opacity-50"
            title="Ghi nhận ngay 1 mốc đo kiểm tra lúc này"
          >
            <PlusCircle className="w-3.5 h-3.5" /> Ghi mốc giờ này
          </button>

          <button
            type="button"
            onClick={onRefresh}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 transition"
            title="Làm mới bảng"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Làm mới
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span className="font-semibold uppercase tracking-wider text-[11px]">Nhịp tim trung bình</span>
            <Heart className="w-4 h-4 text-rose-500" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl font-extrabold text-slate-900">{avgBpm}</span>
            <span className="text-xs font-bold text-rose-600">BPM</span>
          </div>
          <span className="text-[11px] text-slate-500 mt-1 block">
            Dải ổn định theo phác đồ theo dõi
          </span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span className="font-semibold uppercase tracking-wider text-[11px]">SpO2 trung bình</span>
            <Droplet className="w-4 h-4 text-sky-500" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl font-extrabold text-slate-900">{avgSpo2}</span>
            <span className="text-xs font-bold text-sky-600">%</span>
          </div>
          <span className="text-[11px] text-slate-500 mt-1 block">
            Nồng độ oxy hòa tan tối ưu
          </span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span className="font-semibold uppercase tracking-wider text-[11px]">Nhiệt độ môi trường / TB</span>
            <Thermometer className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl font-extrabold text-slate-900">{avgTemp}</span>
            <span className="text-xs font-bold text-emerald-600">°C</span>
          </div>
          <span className="text-[11px] text-slate-500 mt-1 block">
            Cảm biến môi trường BMP180 trên thiết bị
          </span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span className="font-semibold uppercase tracking-wider text-[11px]">Vận động ghi nhận</span>
            <Footprints className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl font-extrabold text-slate-900">{totalSteps.toLocaleString()}</span>
            <span className="text-xs font-bold text-indigo-600">bước</span>
          </div>
          <span className="text-[11px] text-slate-500 mt-1 block">
            Mức vận động nhẹ nhàng duy trì đều
          </span>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-sky-600" />
            <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Danh sách các mốc đo theo giờ (Ghi nhận định kỳ 60 phút / lần):
            </span>
          </div>
          <span className="text-xs text-slate-500 font-medium">
            Tổng cộng: <strong className="text-slate-800">{filteredLogs.length}</strong> mốc đo
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/50 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4">Thời gian</th>
                <th className="py-3 px-4">Người đeo</th>
                <th className="py-3 px-4 text-center">Nhịp tim (BPM)</th>
                <th className="py-3 px-4 text-center">SpO2 (%)</th>
                <th className="py-3 px-4 text-center">Nhiệt độ</th>
                <th className="py-3 px-4">Vận động</th>
                <th className="py-3 px-4">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredLogs.length > 0 ? (
                filteredLogs.map((log) => {
                  const isWarning = log.status === 'WARNING' || log.status === 'CRITICAL';
                  const isOfflineOrEmpty = log.status === 'OFFLINE' || log.status === 'NO_DATA';
                  return (
                    <tr
                      key={log.id}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        isWarning ? 'bg-rose-50/30' : isOfflineOrEmpty ? 'bg-slate-50/50' : ''
                      }`}
                    >
                      <td className="py-3 px-4 font-mono font-medium text-slate-900 whitespace-nowrap">
                        <span className="font-bold text-sky-700">{log.timeStr}</span>
                        <span className="text-[11px] text-slate-400 ml-1.5">{log.dateStr}</span>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <p className="font-semibold text-slate-900">{log.elderlyName || log.deviceId}</p>
                        <p className="text-[10px] text-slate-400 font-mono">ID: {log.deviceId}</p>
                      </td>

                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <span className="font-bold text-sm text-slate-900">{Number(log.bpm) || 0}</span>
                        <span className="text-[10px] text-slate-500 ml-0.5">BPM</span>
                      </td>

                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <span className={`font-bold text-sm ${(Number(log.spo2) > 0 && Number(log.spo2) < 92) ? 'text-rose-600' : 'text-sky-600'}`}>
                          {Number(log.spo2) || 0}%
                        </span>
                      </td>

                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <span className="font-medium text-slate-800">{Number(log.temp || 0).toFixed(1)}°C</span>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="font-medium text-slate-800">{Number(log.steps || 0).toLocaleString()} bước</span>
                        <span className="text-[11px] text-slate-400 ml-1">({log.activity || "Nghỉ ngơi"})</span>
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5">
                          {isWarning ? (
                            <>
                              <AlertTriangle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                              <span className="text-xs text-rose-700 font-semibold">{log.doctorEvaluation}</span>
                            </>
                          ) : isOfflineOrEmpty ? (
                            <span className="text-xs text-slate-500 font-medium">
                              {log.doctorEvaluation || (log.status === 'OFFLINE' ? 'Thiết bị ngoại tuyến' : 'Chưa có dữ liệu')}
                            </span>
                          ) : (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                              <span className="text-xs text-emerald-700 font-medium">Bình thường</span>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    Chưa có mốc đo lịch sử nào được ghi nhận cho người đeo này.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
