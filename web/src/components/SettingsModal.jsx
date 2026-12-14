// Module: Cau hinh ho so nguoi deo va nguong canh bao

import React, { useState, useEffect } from 'react';
import { X, Save, User, Phone, ShieldAlert, Heart, MapPin, FileText, CheckCircle2 } from 'lucide-react';

export default function SettingsModal({ settings, onClose, onSave }) {
  const [activeTab, setActiveTab] = useState('elderly');
  const buildFormState = (s) => ({

    elderlyName: s?.elderlyName || "Người đeo thiết bị",
    elderlyAge: s?.elderlyAge || 75,
    elderlyGender: s?.elderlyGender || "Nam",
    bloodType: s?.bloodType || "O+",
    weightKg: s?.weightKg || 62,
    heightCm: s?.heightCm || 165,
    homeAddress: s?.homeAddress || "",
    medicalNotes: s?.medicalNotes || "",

    relativeName: s?.relativeName || "Người thân giám sát",
    relativeRelationship: s?.relativeRelationship || "Con trai",
    emergencyPhone: s?.emergencyPhone || "",
    secondaryPhone: s?.secondaryPhone || "",
    doctorPhone: s?.doctorPhone || "",
    relativeEmail: s?.relativeEmail || "",

    bpmMin: s?.bpmMin || 50,
    bpmMax: s?.bpmMax || 115,
    spo2Min: s?.spo2Min || 92,
    tempMin: s?.tempMin || 35.5,
    tempMax: s?.tempMax || 38.0,
    fallSensitivity: s?.fallSensitivity || "Standard",
    alertCountdownSec: s?.alertCountdownSec || 10
  });

  const [formData, setFormData] = useState(() => buildFormState(settings));

  useEffect(() => {
    setFormData(buildFormState(settings));
  }, [settings]);

  const [savedSuccess, setSavedSuccess] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(formData);
    setSavedSuccess(true);
    setTimeout(() => {
      setSavedSuccess(false);
      onClose();
    }, 600);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-md">
      <div className="w-full max-w-xl bg-white border border-slate-200 rounded-3xl shadow-2xl relative overflow-hidden flex flex-col max-h-[90vh]">

        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center font-bold">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Hồ sơ người đeo và người giám sát</h3>
              <p className="text-xs text-slate-500">Lưu vào cơ sở dữ liệu để cảnh báo và liên hệ khẩn cấp</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex border-b border-slate-200 px-6 bg-slate-50/60">
          <button
            type="button"
            onClick={() => setActiveTab('elderly')}
            className={`py-3 px-4 text-xs font-bold border-b-2 flex items-center gap-2 transition-colors ${
              activeTab === 'elderly'
                ? 'border-sky-600 text-sky-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <User className="w-4 h-4" /> 1. Người đeo vòng
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('relative')}
            className={`py-3 px-4 text-xs font-bold border-b-2 flex items-center gap-2 transition-colors ${
              activeTab === 'relative'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Phone className="w-4 h-4" /> 2. Người thân liên hệ
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('vitals')}
            className={`py-3 px-4 text-xs font-bold border-b-2 flex items-center gap-2 transition-colors ${
              activeTab === 'vitals'
                ? 'border-amber-600 text-amber-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <ShieldAlert className="w-4 h-4" /> 3. Ngưỡng an toàn
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">

          {activeTab === 'elderly' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div>
                <label className="block text-slate-700 mb-1 font-semibold">
                  Họ và tên người cao tuổi đeo đồng hồ <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.elderlyName}
                  onChange={(e) => setFormData({ ...formData, elderlyName: e.target.value })}
                  placeholder="VD: Cụ Ông Nguyễn Văn An..."
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-slate-900 focus:outline-none focus:border-sky-500 text-sm font-medium"
                  required
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-600 mb-1 font-medium">Tuổi</label>
                  <input
                    type="number"
                    value={formData.elderlyAge}
                    onChange={(e) => setFormData({ ...formData, elderlyAge: parseInt(e.target.value) || 0 })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-sky-500 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1 font-medium">Giới tính</label>
                  <select
                    value={formData.elderlyGender}
                    onChange={(e) => setFormData({ ...formData, elderlyGender: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-sky-500 text-sm"
                  >
                    <option value="Nam">Nam</option>
                    <option value="Nữ">Nữ</option>
                    <option value="Khác">Khác</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 mb-1 font-medium">Nhóm máu</label>
                  <select
                    value={formData.bloodType}
                    onChange={(e) => setFormData({ ...formData, bloodType: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-rose-600 focus:outline-none focus:border-sky-500 text-sm font-bold"
                  >
                    <option value="O+">O+</option>
                    <option value="A+">A+</option>
                    <option value="B+">B+</option>
                    <option value="AB+">AB+</option>
                    <option value="O-">O-</option>
                    <option value="A-">A-</option>
                    <option value="B-">B-</option>
                    <option value="AB-">AB-</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 mb-1 font-medium">Cân nặng (kg)</label>
                  <input
                    type="number"
                    value={formData.weightKg}
                    onChange={(e) => setFormData({ ...formData, weightKg: parseFloat(e.target.value) || 0 })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-sky-500 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1 font-medium">Chiều cao (cm)</label>
                  <input
                    type="number"
                    value={formData.heightCm}
                    onChange={(e) => setFormData({ ...formData, heightCm: parseFloat(e.target.value) || 0 })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-sky-500 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-600 mb-1 font-medium flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-sky-600" /> Địa chỉ cư trú (cấp cứu tìm kiếm khi có định vị)
                </label>
                <input
                  type="text"
                  value={formData.homeAddress}
                  onChange={(e) => setFormData({ ...formData, homeAddress: e.target.value })}
                  placeholder="Số nhà, tên đường, phường/xã, quận/huyện..."
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-sky-500 text-sm"
                />
              </div>

              <div>
                <label className="block text-slate-600 mb-1 font-medium flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-rose-500" /> Tiền sử bệnh án và ghi chú y tế đặc biệt
                </label>
                <textarea
                  rows={2}
                  value={formData.medicalNotes}
                  onChange={(e) => setFormData({ ...formData, medicalNotes: e.target.value })}
                  placeholder="VD: Tiền sử tai biến nhẹ năm 2022, dị ứng thuốc Paracetamol..."
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-3 text-slate-900 focus:outline-none focus:border-sky-500 text-xs leading-relaxed"
                />
              </div>
            </div>
          )}

          {activeTab === 'relative' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Tên người thân phụ trách</label>
                  <input
                    type="text"
                    value={formData.relativeName}
                    onChange={(e) => setFormData({ ...formData, relativeName: e.target.value })}
                    placeholder="VD: Anh Minh..."
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-emerald-500 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Mối quan hệ</label>
                  <input
                    type="text"
                    value={formData.relativeRelationship}
                    onChange={(e) => setFormData({ ...formData, relativeRelationship: e.target.value })}
                    placeholder="VD: Con trai, Con gái, Vợ..."
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-emerald-500 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 mb-1 font-semibold">
                  Số điện thoại khẩn cấp chính (nhận SMS hoặc cuộc gọi khi té ngã) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="tel"
                  value={formData.emergencyPhone}
                  onChange={(e) => setFormData({ ...formData, emergencyPhone: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-emerald-700 font-mono font-bold focus:outline-none focus:border-emerald-500 text-sm"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-600 mb-1 font-medium">Số điện thoại phụ (dự phòng)</label>
                <input
                  type="tel"
                  value={formData.secondaryPhone}
                  onChange={(e) => setFormData({ ...formData, secondaryPhone: e.target.value })}
                  placeholder="09..."
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-mono focus:outline-none focus:border-emerald-500 text-sm"
                />
              </div>

              <div>
                <label className="block text-slate-600 mb-1 font-medium">Email nhận báo cáo sinh hiệu định kỳ</label>
                <input
                  type="email"
                  value={formData.relativeEmail}
                  onChange={(e) => setFormData({ ...formData, relativeEmail: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-emerald-500 text-sm"
                />
              </div>
            </div>
          )}

          {activeTab === 'vitals' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
                <span className="block font-bold text-amber-600 text-xs uppercase tracking-wider">Ngưỡng nhịp tim và oxy máu</span>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-slate-600 mb-1 text-[11px] font-medium">Nhịp tim tối thiểu (BPM)</label>
                    <input
                      type="number"
                      value={formData.bpmMin}
                      onChange={(e) => setFormData({ ...formData, bpmMin: parseInt(e.target.value) || 50 })}
                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 text-center font-bold text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1 text-[11px] font-medium">Nhịp tim tối đa (BPM)</label>
                    <input
                      type="number"
                      value={formData.bpmMax}
                      onChange={(e) => setFormData({ ...formData, bpmMax: parseInt(e.target.value) || 115 })}
                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 text-center font-bold text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1 text-[11px] font-medium">SpO2 tối thiểu (%)</label>
                    <input
                      type="number"
                      value={formData.spo2Min}
                      onChange={(e) => setFormData({ ...formData, spo2Min: parseInt(e.target.value) || 92 })}
                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sky-600 text-center font-bold text-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 mb-1 font-medium">Độ nhạy cảm biến phát hiện té ngã</label>
                  <select
                    value={formData.fallSensitivity}
                    onChange={(e) => setFormData({ ...formData, fallSensitivity: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-medium text-sm"
                  >
                    <option value="High">Cao (nhạy, người gầy hoặc yếu)</option>
                    <option value="Standard">Tiêu chuẩn (khuyên dùng)</option>
                    <option value="Low">Thấp (chỉ ngã rất mạnh)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 mb-1 font-medium">Thời gian đếm ngược trên đồng hồ (giây)</label>
                  <input
                    type="number"
                    min={5}
                    max={60}
                    value={formData.alertCountdownSec}
                    onChange={(e) => setFormData({ ...formData, alertCountdownSec: parseInt(e.target.value, 10) || 10 })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-bold text-sm"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-slate-200 flex items-center justify-between">
            <span className="text-[11px] text-slate-500">
              {savedSuccess ? (
                <span className="text-emerald-600 font-bold flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" /> Đã lưu thành công vào cơ sở dữ liệu!
                </span>
              ) : (
                "Dữ liệu được lưu trữ trên máy chủ"
              )}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition-colors"
              >
                Hủy bỏ
              </button>
              <button
                type="submit"
                className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold transition-colors shadow-md shadow-sky-600/20"
              >
                <Save className="w-4 h-4" /> Lưu hồ sơ
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
