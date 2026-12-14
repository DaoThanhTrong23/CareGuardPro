// Module: Nhat ky su co te nga, SOS va mat ket noi

import React from 'react';
import { ShieldAlert, AlertTriangle, CheckCircle2, Clock } from 'lucide-react';

export default function IncidentLog({ incidents = [] }) {
  return (
    <div className="rounded-2xl p-5 bg-white border border-slate-200 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-5 h-5 text-amber-500" />
          <h3 className="text-sm font-bold text-slate-900">Nhật ký biến cố và sự cố khẩn cấp (Audit Log)</h3>
        </div>
        <span className="text-xs text-slate-500">{incidents.length} sự kiện gần nhất</span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-700">
          <thead className="bg-slate-50 uppercase text-[10px] text-slate-500 border-b border-slate-200">
            <tr>
              <th className="py-2.5 px-3">Thời điểm</th>
              <th className="py-2.5 px-3">Loại biến cố</th>
              <th className="py-2.5 px-3">Nguồn gửi</th>
              <th className="py-2.5 px-3">Lực va chấn hoặc chi tiết</th>
              <th className="py-2.5 px-3 text-right">Trạng thái</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {incidents.length === 0 ? (
              <tr>
                <td colSpan="5" className="py-6 text-center text-slate-400">
                  Chưa ghi nhận biến cố té ngã hoặc báo động nào. Người dùng an toàn.
                </td>
              </tr>
            ) : (
              incidents.slice(0, 8).map((item, index) => {
                const isFall = item.type === 'FALL';
                const timeStr = item.timestamp
                  ? new Date(item.timestamp).toLocaleString('vi-VN')
                  : 'Vừa xong';
                return (
                  <tr key={item.id || index} className="hover:bg-slate-50 transition">
                    <td className="py-3 px-3 flex items-center gap-1.5 font-mono text-slate-600">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      {timeStr}
                    </td>
                    <td className="py-3 px-3 font-semibold">
                      {isFall ? (
                        <span className="inline-flex items-center gap-1 text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                          <AlertTriangle className="w-3.5 h-3.5 text-rose-600" /> Té ngã (Fall)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                          <ShieldAlert className="w-3.5 h-3.5 text-amber-600" /> Báo động SOS
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-slate-100 text-slate-600 border border-slate-200">
                        {item.source || 'WIFI_MQTT'}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-600">
                      {item.details || (item.gForce ? `Xung lực ${item.gForce}G` : 'N/A')}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Đã ghi nhận
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
