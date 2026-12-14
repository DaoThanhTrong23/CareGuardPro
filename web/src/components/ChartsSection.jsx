// Module: Bieu do nhip tim va SpO2 theo thoi gian thuc

import React from 'react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { TrendingUp, Activity } from 'lucide-react';

export default function ChartsSection({ history = [] }) {

  const chartData = (history && history.length > 0 ? history : []).map((pt, idx) => {
    const timeStr = pt.timestamp
      ? new Date(pt.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      : `${idx}`;
    return {
      time: timeStr,
      bpm: (pt.fingerDetected && pt.bpm > 0) ? pt.bpm : null,
      spo2: (pt.fingerDetected && pt.spo2 > 0) ? pt.spo2 : null
    };
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

      <div className="rounded-2xl p-5 bg-white border border-slate-200 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
            <h3 className="text-sm font-bold text-slate-800">Xu hướng nhịp tim thời gian thực (BPM)</h3>
          </div>
          <span className="text-xs text-slate-500">Cập nhật liên tục</span>
        </div>
        <div className="h-56 w-full">
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis dataKey="time" stroke="#94A3B8" fontSize={10} tickLine={false} />
                <YAxis domain={[40, 140]} stroke="#94A3B8" fontSize={10} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#E2E8F0', borderRadius: '8px', color: '#0F172A', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}
                />
                <Line
                  type="monotone"
                  dataKey="bpm"
                  stroke="#E11D48"
                  strokeWidth={2.5}
                  dot={false}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-xs text-slate-400">
              Đang tích lũy chuỗi dữ liệu sinh hiệu...
            </div>
          )}
        </div>
      </div>

      <div className="rounded-2xl p-5 bg-white border border-slate-200 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-sky-500 animate-pulse" />
            <h3 className="text-sm font-bold text-slate-800">Độ bão hòa oxy trong máu (SpO2 %)</h3>
          </div>
          <span className="text-xs text-slate-500">Cập nhật liên tục</span>
        </div>
        <div className="h-56 w-full">
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis dataKey="time" stroke="#94A3B8" fontSize={10} tickLine={false} />
                <YAxis domain={[85, 100]} stroke="#94A3B8" fontSize={10} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#E2E8F0', borderRadius: '8px', color: '#0F172A', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}
                />
                <Line
                  type="monotone"
                  dataKey="spo2"
                  stroke="#0284C7"
                  strokeWidth={2.5}
                  dot={false}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-xs text-slate-400">
              Đang tích lũy chuỗi dữ liệu sinh hiệu...
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
