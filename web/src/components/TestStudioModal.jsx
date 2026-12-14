// Module: Cong cu mo phong kiem thu he thong

import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Compass,
  Heart,
  Droplet,
  Footprints,
  Flame,
  Thermometer,
  Battery,
  AlertTriangle,
  ShieldAlert,
  CheckCircle2,
  RefreshCw,
  Play,
  Pause,
  Wifi,
  WifiOff,
  Send,
  SlidersHorizontal,
  Navigation
} from 'lucide-react';
import {
  sendCustomTelemetry,
  triggerRemoteFall,
  triggerRemoteSOS,
  cancelRemoteAlert,
  triggerRemoteDisconnect,
  triggerRemoteReconnect
} from '../services/socket';

export default function TestStudioModal({
  isOpen,
  onClose,
  activeDeviceId = "CARE_S3_01",
  devices = [],
  currentDevice = {}
}) {
  const [selectedDevice, setSelectedDevice] = useState(activeDeviceId);

  const [bpm, setBpm] = useState(76);
  const [spo2, setSpo2] = useState(98);
  const [temp, setTemp] = useState(36.6);
  const [pressure, setPressure] = useState(1013);
  const [steps, setSteps] = useState(1280);
  const [activity, setActivity] = useState("DI BO");
  const [heading, setHeading] = useState(90);
  const [battery, setBattery] = useState(92);
  const [fingerDetected, setFingerDetected] = useState(true);

  const [isAutoStreaming, setIsAutoStreaming] = useState(false);
  const [streamIntervalMs, setStreamIntervalMs] = useState(2000);
  const [statusMessage, setStatusMessage] = useState("");
  const autoStreamRef = useRef(null);

  useEffect(() => {
    if (activeDeviceId) {
      setSelectedDevice(activeDeviceId);
    }
  }, [activeDeviceId, isOpen]);

  useEffect(() => {
    if (isOpen && currentDevice) {
      if (currentDevice.bpm) setBpm(Number(currentDevice.bpm));
      if (currentDevice.spo2) setSpo2(Number(currentDevice.spo2));
      if (currentDevice.temp) setTemp(Number(currentDevice.temp));
      if (currentDevice.steps) setSteps(Number(currentDevice.steps));
      if (currentDevice.activity) setActivity(currentDevice.activity);
      if (currentDevice.headingDeg !== undefined) setHeading(Number(currentDevice.headingDeg));
      if (currentDevice.battery) setBattery(Number(currentDevice.battery));
      if (currentDevice.fingerDetected !== undefined) setFingerDetected(Boolean(currentDevice.fingerDetected));
    }
  }, [isOpen]);

  const calories = +(steps * 0.04).toFixed(1);

  const getCompassDirection = (deg) => {
    const val = ((deg % 360) + 360) % 360;
    if (val >= 337.5 || val < 22.5) return "Bắc (N)";
    if (val >= 22.5 && val < 67.5) return "Đông Bắc (NE)";
    if (val >= 67.5 && val < 112.5) return "Đông (E)";
    if (val >= 112.5 && val < 157.5) return "Đông Nam (SE)";
    if (val >= 157.5 && val < 202.5) return "Nam (S)";
    if (val >= 202.5 && val < 247.5) return "Tây Nam (SW)";
    if (val >= 247.5 && val < 292.5) return "Tây (W)";
    return "Tây Bắc (NW)";
  };

  const handleSendTelemetry = async (overrideData = {}) => {
    const payload = {
      deviceId: selectedDevice,
      bpm: overrideData.bpm !== undefined ? overrideData.bpm : bpm,
      spo2: overrideData.spo2 !== undefined ? overrideData.spo2 : spo2,
      temp: overrideData.temp !== undefined ? overrideData.temp : temp,
      press: overrideData.pressure !== undefined ? overrideData.pressure : pressure,
      steps: overrideData.steps !== undefined ? overrideData.steps : steps,
      calo: overrideData.calo !== undefined ? overrideData.calo : calories,
      act: overrideData.activity !== undefined ? overrideData.activity : activity,
      heading: overrideData.heading !== undefined ? overrideData.heading : heading,
      battery: overrideData.battery !== undefined ? overrideData.battery : battery,
      finger: overrideData.fingerDetected !== undefined ? overrideData.fingerDetected : fingerDetected
    };

    const res = await sendCustomTelemetry(payload);
    if (res.success) {
      showFeedback(`Đã cập nhật chỉ số tới ${selectedDevice} thành công!`);
    } else {
      showFeedback(`Gặp lỗi khi gửi dữ liệu: ${res.error || 'Mất kết nối server'}`);
    }
  };

  const showFeedback = (msg) => {
    setStatusMessage(msg);
    setTimeout(() => {
      setStatusMessage("");
    }, 3500);
  };

  const applyPreset = (presetName) => {
    let newBpm = bpm;
    let newSpo2 = spo2;
    let newTemp = temp;
    let newAct = activity;
    let newSteps = steps;
    let newFinger = true;

    if (presetName === 'healthy') {
      newBpm = 75;
      newSpo2 = 99;
      newTemp = 36.6;
      newAct = "DI BO";
      newFinger = true;
      showFeedback("Đã áp dụng mẫu: Khỏe mạnh bình thường");
    } else if (presetName === 'exercise') {
      newBpm = 138;
      newSpo2 = 97;
      newTemp = 37.3;
      newAct = "CHAY BO";
      newSteps = steps + 50;
      newFinger = true;
      showFeedback("Đã áp dụng mẫu: Vận động cường độ cao");
    } else if (presetName === 'bradycardia') {
      newBpm = 44;
      newSpo2 = 94;
      newTemp = 36.2;
      newAct = "DUNG YEN";
      newFinger = true;
      showFeedback("Đã áp dụng mẫu: Nhịp tim chậm nguy hiểm (<50 BPM)");
    } else if (presetName === 'low_spo2') {
      newBpm = 112;
      newSpo2 = 85;
      newTemp = 37.0;
      newAct = "DUNG YEN";
      newFinger = true;
      showFeedback("Đã áp dụng mẫu: Thiếu oxy cấp tính (SpO2 85%)");
    } else if (presetName === 'unworn') {
      newFinger = false;
      showFeedback("Đã áp dụng mẫu: Tháo đồng hồ (Không áp ngón tay)");
    }

    setBpm(newBpm);
    setSpo2(newSpo2);
    setTemp(newTemp);
    setActivity(newAct);
    setSteps(newSteps);
    setFingerDetected(newFinger);

    handleSendTelemetry({
      bpm: newBpm,
      spo2: newSpo2,
      temp: newTemp,
      activity: newAct,
      steps: newSteps,
      fingerDetected: newFinger
    });
  };

  const streamStateRef = useRef({ selectedDevice, activity, heading, battery, fingerDetected });
  useEffect(() => {
    streamStateRef.current = { selectedDevice, activity, heading, battery, fingerDetected };
  }, [selectedDevice, activity, heading, battery, fingerDetected]);

  useEffect(() => {
    if (isAutoStreaming) {
      autoStreamRef.current = setInterval(() => {
        const cur = streamStateRef.current;
        const nextHeading = (cur.heading + Math.floor(Math.random() * 10) - 5 + 360) % 360;
        streamStateRef.current.heading = nextHeading;
        setHeading(nextHeading);

        setSteps(prevSteps => {
          const nextSteps = prevSteps + Math.floor(Math.random() * 3) + 1;
          const nextBpm = Math.floor(72 + Math.random() * 8);

          sendCustomTelemetry({
            deviceId: cur.selectedDevice,
            bpm: nextBpm,
            spo2: 98,
            temp: 36.6,
            press: 1013,
            steps: nextSteps,
            calo: +(nextSteps * 0.04).toFixed(1),
            act: cur.activity,
            heading: nextHeading,
            battery: cur.battery,
            finger: cur.fingerDetected
          });

          return nextSteps;
        });
      }, streamIntervalMs);
    } else if (autoStreamRef.current) {
      clearInterval(autoStreamRef.current);
      autoStreamRef.current = null;
    }

    return () => {
      if (autoStreamRef.current) {
        clearInterval(autoStreamRef.current);
        autoStreamRef.current = null;
      }
    };
  }, [isAutoStreaming, streamIntervalMs]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-4xl max-h-[92vh] flex flex-col bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">

        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50/70">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shadow-sm">
              <SlidersHorizontal className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-800">
                Trung tâm kiểm thử và hiệu chuẩn chỉ số
              </h2>
              <p className="text-xs text-slate-500">
                Tùy chỉnh trực tiếp la bàn, nhịp tim, oxy, bước chân, chuyển động và thử nghiệm sự cố
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">

            <select
              value={selectedDevice}
              onChange={(e) => setSelectedDevice(e.target.value)}
              className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              {devices && devices.length > 0 ? (
                devices.map(d => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.elderlyName || d.deviceId} ({d.deviceId})
                  </option>
                ))
              ) : (
                <option value="CARE_S3_01">Thiết bị mặc định (CARE_S3_01)</option>
              )}
            </select>

            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/60 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {statusMessage && (
          <div className="bg-sky-500 text-white text-xs font-medium px-6 py-2 flex items-center justify-between">
            <span>{statusMessage}</span>
            <CheckCircle2 className="w-4 h-4" />
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-6 space-y-6">

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Kịch bản mẫu kiểm thử nhanh (1 chạm):
              </span>

              <div className="flex items-center gap-2 bg-white px-3 py-1 rounded-lg border border-slate-200 shadow-sm">
                <span className="text-xs font-semibold text-slate-600">Tự động phát liên tục:</span>
                <button
                  type="button"
                  onClick={() => setIsAutoStreaming(!isAutoStreaming)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold transition-all ${
                    isAutoStreaming
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {isAutoStreaming ? (
                    <>
                      <Pause className="w-3.5 h-3.5 animate-pulse" /> Đang phát (2s/lần)
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" /> Bật phát tự động
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              <button
                onClick={() => applyPreset('healthy')}
                className="px-2.5 py-2 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-colors"
              >
                🟢 Bình thường (75 bpm)
              </button>
              <button
                onClick={() => applyPreset('exercise')}
                className="px-2.5 py-2 rounded-lg text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 transition-colors"
              >
                🟡 Chạy bộ (138 bpm)
              </button>
              <button
                onClick={() => applyPreset('bradycardia')}
                className="px-2.5 py-2 rounded-lg text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 transition-colors"
              >
                🔴 Tim chậm (44 bpm)
              </button>
              <button
                onClick={() => applyPreset('low_spo2')}
                className="px-2.5 py-2 rounded-lg text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100 transition-colors"
              >
                🟣 SpO2 thấp (85%)
              </button>
              <button
                onClick={() => applyPreset('unworn')}
                className="px-2.5 py-2 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-300 hover:bg-slate-200 transition-colors"
              >
                ⚪ Tháo đồng hồ
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

            <div className="p-4 rounded-xl border border-slate-200 bg-white shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Compass className="w-4 h-4 text-emerald-600" />
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    La bàn số (Compass)
                  </span>
                </div>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  {heading}° • {getCompassDirection(heading)}
                </span>
              </div>

              <div className="flex items-center justify-center py-2">
                <div className="relative w-24 h-24 rounded-full border-2 border-dashed border-slate-300 flex items-center justify-center bg-slate-50 shadow-inner">
                  <span className="absolute top-1 text-[10px] font-bold text-rose-600">N</span>
                  <span className="absolute right-1 text-[10px] font-bold text-slate-500">E</span>
                  <span className="absolute bottom-1 text-[10px] font-bold text-slate-500">S</span>
                  <span className="absolute left-1 text-[10px] font-bold text-slate-500">W</span>
                  <div
                    className="w-10 h-10 flex items-center justify-center transition-transform duration-300"
                    style={{ transform: `rotate(${heading}deg)` }}
                  >
                    <Navigation className="w-7 h-7 text-rose-500 fill-rose-500" />
                  </div>
                </div>
              </div>

              <input
                type="range"
                min="0"
                max="359"
                value={heading}
                onChange={(e) => setHeading(Number(e.target.value))}
                className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-emerald-600"
              />

              <div className="flex items-center justify-between gap-1 text-[11px]">
                <button
                  onClick={() => setHeading(0)}
                  className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 font-semibold text-slate-700"
                >
                  Bắc 0°
                </button>
                <button
                  onClick={() => setHeading(90)}
                  className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 font-semibold text-slate-700"
                >
                  Đông 90°
                </button>
                <button
                  onClick={() => setHeading(180)}
                  className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 font-semibold text-slate-700"
                >
                  Nam 180°
                </button>
                <button
                  onClick={() => setHeading(270)}
                  className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 font-semibold text-slate-700"
                >
                  Tây 270°
                </button>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-white shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Footprints className="w-4 h-4 text-indigo-600" />
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Đếm bước chân và nhận diện chuyển động
                  </span>
                </div>
                <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                  {activity}
                </span>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-500 mb-1 block">
                  Trạng thái vận động (Activity):
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { label: "Đứng yên", val: "DUNG YEN" },
                    { label: "Đi bộ", val: "DI BO" },
                    { label: "Chạy bộ", val: "CHAY BO" },
                    { label: "Nghỉ ngơi", val: "NGHI NGOI" },
                    { label: "Bất động", val: "BAT DONG" }
                  ].map(item => (
                    <button
                      key={item.val}
                      type="button"
                      onClick={() => setActivity(item.val)}
                      className={`px-2 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                        activity === item.val
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[11px] font-semibold text-slate-500">Tổng số bước chân:</span>
                  <span className="text-xs font-bold text-slate-800">{steps.toLocaleString()} bước (~{calories} kcal)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setSteps(s => Math.max(0, s - 100))}
                    className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
                  >
                    -100
                  </button>
                  <button
                    onClick={() => setSteps(s => s + 10)}
                    className="px-2.5 py-1 rounded bg-indigo-50 hover:bg-indigo-100 text-xs font-bold text-indigo-700 border border-indigo-200"
                  >
                    +10
                  </button>
                  <button
                    onClick={() => setSteps(s => s + 50)}
                    className="px-2.5 py-1 rounded bg-indigo-50 hover:bg-indigo-100 text-xs font-bold text-indigo-700 border border-indigo-200"
                  >
                    +50
                  </button>
                  <button
                    onClick={() => setSteps(s => s + 100)}
                    className="px-2.5 py-1 rounded bg-indigo-50 hover:bg-indigo-100 text-xs font-bold text-indigo-700 border border-indigo-200"
                  >
                    +100
                  </button>
                  <button
                    onClick={() => setSteps(s => s + 500)}
                    className="px-2.5 py-1 rounded bg-indigo-100 hover:bg-indigo-200 text-xs font-bold text-indigo-800"
                  >
                    +500
                  </button>
                </div>
              </div>
            </div>

          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

            <div className="p-4 rounded-xl border border-slate-200 bg-white shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Heart className="w-4 h-4 text-rose-600" />
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Nhịp tim (BPM)
                  </span>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="text-2xl font-black text-rose-600">{bpm}</span>
                  <span className="text-xs font-bold text-slate-500">BPM</span>
                </div>
              </div>

              <input
                type="range"
                min="40"
                max="180"
                value={bpm}
                onChange={(e) => setBpm(Number(e.target.value))}
                className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-rose-600"
              />

              <div className="flex items-center justify-between text-[11px] gap-1">
                <button onClick={() => setBpm(45)} className="px-2 py-1 rounded bg-rose-50 text-rose-700 font-semibold hover:bg-rose-100">
                  45 (Chậm)
                </button>
                <button onClick={() => setBpm(75)} className="px-2 py-1 rounded bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200">
                  75 (Chuẩn)
                </button>
                <button onClick={() => setBpm(120)} className="px-2 py-1 rounded bg-amber-50 text-amber-700 font-semibold hover:bg-amber-100">
                  120 (Vận động)
                </button>
                <button onClick={() => setBpm(160)} className="px-2 py-1 rounded bg-rose-100 text-rose-800 font-bold hover:bg-rose-200">
                  160 (Nhanh)
                </button>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-white shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Droplet className="w-4 h-4 text-sky-600" />
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Oxy bão hòa (SpO2)
                  </span>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className={`text-2xl font-black ${spo2 < 90 ? 'text-rose-600' : spo2 < 95 ? 'text-amber-600' : 'text-sky-600'}`}>
                    {spo2}
                  </span>
                  <span className="text-xs font-bold text-slate-500">%</span>
                </div>
              </div>

              <input
                type="range"
                min="70"
                max="100"
                value={spo2}
                onChange={(e) => setSpo2(Number(e.target.value))}
                className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-sky-600"
              />

              <div className="flex items-center justify-between text-[11px] gap-1">
                <button onClick={() => setSpo2(82)} className="px-2 py-1 rounded bg-rose-50 text-rose-700 font-semibold hover:bg-rose-100">
                  82% (Nguy cấp)
                </button>
                <button onClick={() => setSpo2(91)} className="px-2 py-1 rounded bg-amber-50 text-amber-700 font-semibold hover:bg-amber-100">
                  91% (Cảnh báo)
                </button>
                <button onClick={() => setSpo2(95)} className="px-2 py-1 rounded bg-sky-50 text-sky-700 font-semibold hover:bg-sky-100">
                  95% (An toàn)
                </button>
                <button onClick={() => setSpo2(99)} className="px-2 py-1 rounded bg-emerald-50 text-emerald-700 font-bold hover:bg-emerald-100">
                  99% (Tối ưu)
                </button>
              </div>
            </div>

          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">

            <div className="p-4 rounded-xl border border-slate-200 bg-white shadow-sm space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-600">Nhiệt độ MT / thiết bị:</span>
                <span className="text-sm font-bold text-emerald-600">{temp.toFixed(1)}°C</span>
              </div>
              <input
                type="range"
                min="35"
                max="41"
                step="0.1"
                value={temp}
                onChange={(e) => setTemp(Number(e.target.value))}
                className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-emerald-600"
              />
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-white shadow-sm space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-600">Dung lượng pin:</span>
                <span className="text-sm font-bold text-slate-700">{battery}%</span>
              </div>
              <input
                type="range"
                min="5"
                max="100"
                value={battery}
                onChange={(e) => setBattery(Number(e.target.value))}
                className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-slate-600"
              />
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-white shadow-sm flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-slate-700 block">Cảm biến tiếp xúc da:</span>
                <span className="text-[11px] text-slate-400">
                  {fingerDetected ? "Đang áp ngón tay (Có BPM)" : "Không áp ngón tay (--)"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setFingerDetected(!fingerDetected)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  fingerDetected
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                {fingerDetected ? "Đã đeo" : "Tháo ra"}
              </button>
            </div>

          </div>

          <div className="p-4 rounded-xl border border-rose-200 bg-rose-50/40 space-y-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-600" />
              <span className="text-xs font-bold uppercase tracking-wider text-rose-800">
                Thử nghiệm sự cố khẩn cấp và kết nối:
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              <button
                onClick={async () => {
                  await triggerRemoteFall(selectedDevice);
                  showFeedback(`Đã kích hoạt sự cố Té ngã cho ${selectedDevice}`);
                }}
                className="px-3 py-2 rounded-lg text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 shadow-sm transition-all"
              >
                💥 Mô phỏng té ngã
              </button>

              <button
                onClick={async () => {
                  await triggerRemoteSOS(selectedDevice);
                  showFeedback(`Đã kích hoạt còi báo SOS cho ${selectedDevice}`);
                }}
                className="px-3 py-2 rounded-lg text-xs font-bold bg-amber-600 text-white hover:bg-amber-700 shadow-sm transition-all"
              >
                🚨 Mô phỏng bấm SOS
              </button>

              <button
                onClick={async () => {
                  await cancelRemoteAlert(selectedDevice);
                  showFeedback(`Đã gửi lệnh hủy báo động cho ${selectedDevice}`);
                }}
                className="px-3 py-2 rounded-lg text-xs font-bold bg-slate-800 text-white hover:bg-slate-900 shadow-sm transition-all"
              >
                🛡️ Hủy cảnh báo an toàn
              </button>

              <button
                onClick={async () => {
                  await triggerRemoteDisconnect(selectedDevice);
                  showFeedback(`Đã ngắt Wi-Fi thiết bị ${selectedDevice}`);
                }}
                className="px-3 py-2 rounded-lg text-xs font-bold bg-white text-rose-700 border border-rose-300 hover:bg-rose-50 shadow-sm transition-all"
              >
                📡 Ngắt Wi-Fi (Offline)
              </button>

              <button
                onClick={async () => {
                  await triggerRemoteReconnect(selectedDevice);
                  showFeedback(`Đã khôi phục kết nối Wi-Fi cho ${selectedDevice}`);
                }}
                className="px-3 py-2 rounded-lg text-xs font-bold bg-white text-emerald-700 border border-emerald-300 hover:bg-emerald-50 shadow-sm transition-all"
              >
                📶 Khôi phục Wi-Fi
              </button>
            </div>
          </div>

        </div>

        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
          <span className="text-xs text-slate-500">
            Dữ liệu sẽ gửi tức thời tới Web Dashboard và Mobile App của người thân.
          </span>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200/60 transition-colors"
            >
              Đóng bảng
            </button>
            <button
              type="button"
              onClick={() => handleSendTelemetry()}
              className="flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold bg-sky-600 text-white hover:bg-sky-700 shadow-md shadow-sky-200 transition-all active:scale-95"
            >
              <Send className="w-3.5 h-3.5" /> Gửi chỉ số ngay
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
