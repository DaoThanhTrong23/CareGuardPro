// Module: Cua so canh bao khan cap va huy chuong tu xa

import React, { useEffect, useState, useRef } from 'react';
import { AlertOctagon, PhoneCall, XCircle } from 'lucide-react';

export default function EmergencyModal({ activeAlert, settings, onClose }) {
  const initialCountdown = Number(activeAlert?.countdown || settings?.alertCountdownSec || 10);
  const [countdown, setCountdown] = useState(initialCountdown);
  const audioCtxRef = useRef(null);
  const oscillatorRef = useRef(null);

  useEffect(() => {
    if (!activeAlert) return;

    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) {
        const ctx = new AudioContext();
        audioCtxRef.current = ctx;

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(800, ctx.currentTime);

        const now = ctx.currentTime;
        for (let i = 0; i < 30; i++) {
          osc.frequency.linearRampToValueAtTime(1100, now + i * 0.8 + 0.4);
          osc.frequency.linearRampToValueAtTime(700, now + i * 0.8 + 0.8);
        }

        gain.gain.setValueAtTime(0.15, ctx.currentTime);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        oscillatorRef.current = osc;
      }
    } catch (e) {
      console.warn("Không thể phát âm thanh tự động (chờ tương tác người dùng):", e);
    }

    return () => {
      try {
        if (oscillatorRef.current) {
          oscillatorRef.current.stop();
          oscillatorRef.current.disconnect();
        }
        if (audioCtxRef.current) {
          audioCtxRef.current.close();
        }
      } catch (err) {}
    };
  }, [activeAlert]);

  useEffect(() => {
    if (!activeAlert) return;
    const startSec = Number(activeAlert?.countdown || settings?.alertCountdownSec || 10);
    setCountdown(startSec);
    const interval = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [activeAlert, settings?.alertCountdownSec]);

  if (!activeAlert) return null;

  const isFall = activeAlert.type === 'FALL';
  const alertTitle = isFall ? "Cảnh báo té ngã khẩn cấp!" : "Báo động SOS khẩn cấp!";
  const alertSubtitle = activeAlert.details
    || (isFall
      ? "Thuật toán MPU6050 phát hiện: Rơi tự do và va đập sàn mạnh"
      : "Người cao tuổi đã bấm giữ nút SOS trên vòng tay thông minh");

  const realGForce = Number(activeAlert.gForce);
  const hasRealGForce = isFall && Number.isFinite(realGForce) && realGForce > 0;

  const handleCancel = () => {
    if (onClose) onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in">
      <div className="relative w-full max-w-lg rounded-3xl bg-white border-2 border-rose-500 shadow-2xl p-6 sm:p-8 text-center overflow-hidden">

        <div className="absolute inset-0 bg-rose-500/5 animate-pulse pointer-events-none" />

        <div className="mx-auto w-20 h-20 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mb-4 ring-8 ring-rose-50 animate-bounce">
          <AlertOctagon className="w-12 h-12" />
        </div>

        <h2 className="text-2xl sm:text-3xl font-black text-rose-600 tracking-tight mb-2">
          {alertTitle}
        </h2>
        <p className="text-sm text-slate-600 mb-6 font-medium">
          {alertSubtitle}
        </p>

        <div className="inline-flex flex-col items-center justify-center bg-rose-50 border border-rose-200 rounded-2xl px-6 py-3 mb-6">
          <span className="text-xs uppercase tracking-wider text-rose-700 font-bold mb-1">
            Thời gian tự động liên lạc cứu hộ
          </span>
          <span className="text-5xl font-black text-rose-600 font-mono">
            00:{countdown < 10 ? `0${countdown}` : countdown}
          </span>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 mb-6 text-left text-xs text-slate-700 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Đối tượng:</span>
            <span className="font-bold text-slate-900">
              {settings?.elderlyName || activeAlert.deviceId || "Người đeo"} ({settings?.elderlyAge || "--"} tuổi)
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Mã thiết bị:</span>
            <span className="font-mono font-bold text-sky-700">
              {activeAlert.deviceId || settings?.deviceId || "--"}
            </span>
          </div>
          {isFall && (
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Gia tốc va chạm đo được:</span>
              <span className="font-bold text-rose-600">
                {hasRealGForce ? `${realGForce.toFixed(2)}G` : "Đang ghi nhận"}
              </span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <a
            href={`tel:${settings?.emergencyPhone || "0912345678"}`}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold transition shadow-md shadow-rose-200"
          >
            <PhoneCall className="w-5 h-5" />
            Gọi khẩn cấp
          </a>

          <button
            onClick={handleCancel}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 font-bold transition"
          >
            <XCircle className="w-5 h-5" />
            Hủy báo động (đã ổn)
          </button>
        </div>
      </div>
    </div>
  );
}
