// Module: Cong cu mo phong kiem thu tren di dong

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  ScrollView,
  TouchableOpacity,
  Alert
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getAuthHeaders } from '../services/socketService';

export default function TestStudioModal({
  visible,
  onClose,
  serverUrl,
  activeDeviceId,
  device,
  devicesList = [],
  onSelectDevice
}) {
  const [selectedDevice, setSelectedDevice] = useState(activeDeviceId || 'CARE_S3_01');
  const [bpm, setBpm] = useState(76);
  const [spo2, setSpo2] = useState(98);
  const [temp, setTemp] = useState(36.6);
  const [steps, setSteps] = useState(1280);
  const [activity, setActivity] = useState('DI BO');
  const [heading, setHeading] = useState(90);
  const [battery, setBattery] = useState(92);
  const [fingerDetected, setFingerDetected] = useState(true);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    if (activeDeviceId) {
      setSelectedDevice(activeDeviceId);
    }
  }, [activeDeviceId, visible]);

  useEffect(() => {
    if (visible && device) {
      if (device.bpm) setBpm(Number(device.bpm));
      if (device.spo2) setSpo2(Number(device.spo2));
      if (device.temp) setTemp(Number(device.temp));
      if (device.steps) setSteps(Number(device.steps));
      if (device.activity) setActivity(device.activity);
      if (device.headingDeg !== undefined) setHeading(Number(device.headingDeg));
      if (device.battery) setBattery(Number(device.battery));
      if (device.fingerDetected !== undefined) setFingerDetected(Boolean(device.fingerDetected));
    }
  }, [visible]);

  const calories = +(steps * 0.04).toFixed(1);

  const getCompassDirection = (deg) => {
    const val = ((deg % 360) + 360) % 360;
    if (val >= 337.5 || val < 22.5) return 'Bắc (0°)';
    if (val >= 22.5 && val < 67.5) return 'Đông Bắc (45°)';
    if (val >= 67.5 && val < 112.5) return 'Đông (90°)';
    if (val >= 112.5 && val < 157.5) return 'Đông Nam (135°)';
    if (val >= 157.5 && val < 202.5) return 'Nam (180°)';
    if (val >= 202.5 && val < 247.5) return 'Tây Nam (225°)';
    if (val >= 247.5 && val < 292.5) return 'Tây (270°)';
    return 'Tây Bắc (315°)';
  };

  const showNotice = (msg) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 3000);
  };

  const handleSendTelemetry = async (overrideData = {}) => {
    try {
      const finalSteps = overrideData.steps !== undefined ? overrideData.steps : steps;
      const payload = {
        deviceId: selectedDevice,
        bpm: overrideData.bpm !== undefined ? overrideData.bpm : bpm,
        spo2: overrideData.spo2 !== undefined ? overrideData.spo2 : spo2,
        temp: overrideData.temp !== undefined ? overrideData.temp : temp,
        press: 1013,
        steps: finalSteps,
        calo: +(finalSteps * 0.04).toFixed(1),
        act: overrideData.activity !== undefined ? overrideData.activity : activity,
        heading: overrideData.heading !== undefined ? overrideData.heading : heading,
        battery: overrideData.battery !== undefined ? overrideData.battery : battery,
        finger: overrideData.fingerDetected !== undefined ? overrideData.fingerDetected : fingerDetected
      };

      const res = await fetch(`${serverUrl}/api/simulation/telemetry`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success) {
        showNotice(`Đã gửi dữ liệu kiểm thử tới ${selectedDevice}!`);
      } else {
        showNotice(`Gặp sự cố: ${data.error || 'Server error'}`);
      }
    } catch (e) {
      showNotice(`Lỗi mạng: Không kết nối được ${serverUrl}`);
    }
  };

  const applyPreset = (type) => {
    let newBpm = bpm;
    let newSpo2 = spo2;
    let newTemp = temp;
    let newAct = activity;
    let newSteps = steps;
    let newFinger = true;

    if (type === 'healthy') {
      newBpm = 75;
      newSpo2 = 98;
      newTemp = 36.6;
      newAct = 'DI BO';
      showNotice('Đã áp dụng mẫu: Khỏe mạnh bình thường');
    } else if (type === 'exercise') {
      newBpm = 138;
      newSpo2 = 97;
      newTemp = 37.3;
      newAct = 'CHAY BO';
      newSteps = steps + 50;
      showNotice('Đã áp dụng mẫu: Vận động cường độ cao');
    } else if (type === 'bradycardia') {
      newBpm = 44;
      newSpo2 = 94;
      newTemp = 36.2;
      newAct = 'DUNG YEN';
      showNotice('Đã áp dụng mẫu: Nhịp tim chậm (<50 BPM)');
    } else if (type === 'low_spo2') {
      newBpm = 112;
      newSpo2 = 85;
      newTemp = 37.0;
      newAct = 'DUNG YEN';
      showNotice('Đã áp dụng mẫu: Thiếu oxy máu (SpO2 85%)');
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

  const handleTriggerFall = async () => {
    try {
      await fetch(`${serverUrl}/api/simulation/trigger-fall`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ deviceId: selectedDevice, source: 'MOBILE_TEST_STUDIO' })
      });
      showNotice('Đã kích hoạt mô phỏng té ngã!');
    } catch (e) {
      showNotice('Lỗi kích hoạt té ngã');
    }
  };

  const handleTriggerSOS = async () => {
    try {
      await fetch(`${serverUrl}/api/simulation/trigger-sos`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ deviceId: selectedDevice, source: 'MOBILE_TEST_STUDIO' })
      });
      showNotice('Đã kích hoạt mô phỏng SOS!');
    } catch (e) {
      showNotice('Lỗi kích hoạt SOS');
    }
  };

  const handleCancelAlert = async () => {
    try {
      await fetch(`${serverUrl}/api/alerts/cancel`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ deviceId: selectedDevice, reason: 'Người thân hủy trên điện thoại' })
      });
      showNotice('Đã gửi lệnh hủy cảnh báo!');
    } catch (e) {
      showNotice('Lỗi hủy cảnh báo');
    }
  };

  const handleDisconnect = async () => {
    try {
      await fetch(`${serverUrl}/api/simulation/trigger-disconnect`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ deviceId: selectedDevice })
      });
      showNotice('Đã ngắt Wi-Fi thiết bị (Offline)');
    } catch (e) {
      showNotice('Lỗi ngắt kết nối');
    }
  };

  const handleReconnect = async () => {
    try {
      await fetch(`${serverUrl}/api/simulation/trigger-reconnect`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ deviceId: selectedDevice })
      });
      showNotice('Đã khôi phục Wi-Fi thiết bị');
    } catch (e) {
      showNotice('Lỗi khôi phục Wi-Fi');
    }
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>

          <View style={styles.modalHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={styles.headerIconBox}>
                <Ionicons name="options" size={18} color="#0284C7" />
              </View>
              <View>
                <Text style={styles.modalTitle}>Trung tâm kiểm thử chỉ số</Text>
                <Text style={styles.modalSub}>Tùy chỉnh la bàn, nhịp tim, oxy, bước chân, sự cố</Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color="#64748B" />
            </TouchableOpacity>
          </View>

          {statusMsg !== '' && (
            <View style={styles.statusToast}>
              <Ionicons name="checkmark-circle" size={16} color="#FFFFFF" />
              <Text style={styles.statusToastText}>{statusMsg}</Text>
            </View>
          )}

          <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>

            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Kịch bản mẫu kiểm thử nhanh (1 chạm)</Text>
              <View style={styles.presetRow}>
                <TouchableOpacity style={styles.presetBtnGreen} onPress={() => applyPreset('healthy')}>
                  <Text style={styles.presetTextGreen}>Bình thường</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.presetBtnAmber} onPress={() => applyPreset('exercise')}>
                  <Text style={styles.presetTextAmber}>Vận động</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.presetBtnRose} onPress={() => applyPreset('bradycardia')}>
                  <Text style={styles.presetTextRose}>Tim chậm</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.presetBtnPurple} onPress={() => applyPreset('low_spo2')}>
                  <Text style={styles.presetTextPurple}>SpO2 thấp</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.sectionCard}>
              <View style={styles.rowBetween}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Ionicons name="compass" size={16} color="#10B981" />
                  <Text style={styles.sectionTitle}>La bàn số (Compass)</Text>
                </View>
                <Text style={styles.badgeGreen}>{getCompassDirection(heading)}</Text>
              </View>
              <View style={styles.btnGroupRow}>
                <TouchableOpacity style={styles.stepBtn} onPress={() => setHeading(0)}>
                  <Text style={styles.stepBtnText}>Bắc (0°)</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.stepBtn} onPress={() => setHeading(90)}>
                  <Text style={styles.stepBtnText}>Đông (90°)</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.stepBtn} onPress={() => setHeading(180)}>
                  <Text style={styles.stepBtnText}>Nam (180°)</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.stepBtn} onPress={() => setHeading(270)}>
                  <Text style={styles.stepBtnText}>Tây (270°)</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.sectionCard}>

              <View style={styles.rowBetween}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Ionicons name="heart" size={16} color="#E11D48" />
                  <Text style={styles.sectionTitle}>Nhịp tim (BPM)</Text>
                </View>
                <Text style={styles.badgeValRose}>{bpm} BPM</Text>
              </View>
              <View style={styles.btnGroupRow}>
                <TouchableOpacity style={styles.stepBtn} onPress={() => setBpm(45)}>
                  <Text style={styles.stepBtnText}>45 (Chậm)</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.stepBtn} onPress={() => setBpm(75)}>
                  <Text style={styles.stepBtnText}>75 (Chuẩn)</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.stepBtn} onPress={() => setBpm(120)}>
                  <Text style={styles.stepBtnText}>120 (Nhanh)</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.stepBtn} onPress={() => setBpm(160)}>
                  <Text style={styles.stepBtnText}>160 (Nguy cấp)</Text>
                </TouchableOpacity>
              </View>

              <View style={[styles.rowBetween, { marginTop: 14 }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Ionicons name="water" size={16} color="#0284C7" />
                  <Text style={styles.sectionTitle}>Oxy máu (SpO2)</Text>
                </View>
                <Text style={styles.badgeValSky}>{spo2}%</Text>
              </View>
              <View style={styles.btnGroupRow}>
                <TouchableOpacity style={styles.stepBtn} onPress={() => setSpo2(82)}>
                  <Text style={styles.stepBtnText}>82% (Nguy)</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.stepBtn} onPress={() => setSpo2(91)}>
                  <Text style={styles.stepBtnText}>91% (Cảnh báo)</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.stepBtn} onPress={() => setSpo2(95)}>
                  <Text style={styles.stepBtnText}>95% (An toàn)</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.stepBtn} onPress={() => setSpo2(99)}>
                  <Text style={styles.stepBtnText}>99% (Tối ưu)</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.sectionCard}>
              <View style={styles.rowBetween}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Ionicons name="footsteps" size={16} color="#4F46E5" />
                  <Text style={styles.sectionTitle}>Đếm bước chân</Text>
                </View>
                <Text style={styles.badgeValIndigo}>{steps} bước ({calories} kcal)</Text>
              </View>
              <View style={styles.btnGroupRow}>
                <TouchableOpacity style={styles.stepBtn} onPress={() => setSteps(s => s + 10)}>
                  <Text style={styles.stepBtnText}>+10</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.stepBtn} onPress={() => setSteps(s => s + 50)}>
                  <Text style={styles.stepBtnText}>+50</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.stepBtn} onPress={() => setSteps(s => s + 100)}>
                  <Text style={styles.stepBtnText}>+100</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.stepBtn} onPress={() => setSteps(s => s + 500)}>
                  <Text style={styles.stepBtnText}>+500</Text>
                </TouchableOpacity>
              </View>

              <Text style={[styles.subLabel, { marginTop: 12 }]}>Trạng thái vận động (Activity):</Text>
              <View style={styles.btnGroupRow}>
                {[
                  { label: 'Đứng yên', val: 'DUNG YEN' },
                  { label: 'Đi bộ', val: 'DI BO' },
                  { label: 'Chạy bộ', val: 'CHAY BO' },
                  { label: 'Bất động', val: 'BAT DONG' }
                ].map(item => (
                  <TouchableOpacity
                    key={item.val}
                    style={[styles.activityBtn, activity === item.val && styles.activityBtnActive]}
                    onPress={() => setActivity(item.val)}
                  >
                    <Text style={[styles.activityBtnText, activity === item.val && styles.activityBtnTextActive]}>
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={[styles.sectionCard, styles.alertCardBg]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <Ionicons name="alert-circle" size={16} color="#DC2626" />
                <Text style={styles.alertCardTitle}>Thử nghiệm sự cố và kết nối</Text>
              </View>

              <View style={styles.emergencyBtnRow}>
                <TouchableOpacity style={styles.emFallBtn} onPress={handleTriggerFall}>
                  <Text style={styles.emFallText}>Mô phỏng té ngã</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.emSosBtn} onPress={handleTriggerSOS}>
                  <Text style={styles.emSosText}>Mô phỏng SOS</Text>
                </TouchableOpacity>
              </View>

              <View style={[styles.emergencyBtnRow, { marginTop: 6 }]}>
                <TouchableOpacity style={styles.emCancelBtn} onPress={handleCancelAlert}>
                  <Text style={styles.emCancelText}>Hủy báo động an toàn</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.emWifiBtn} onPress={handleDisconnect}>
                  <Text style={styles.emWifiText}>Ngắt Wi-Fi</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.emWifiGreenBtn} onPress={handleReconnect}>
                  <Text style={styles.emWifiGreenText}>Khôi phục Wi-Fi</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={{ height: 20 }} />
          </ScrollView>

          <View style={styles.modalFooter}>
            <TouchableOpacity style={styles.footerCancelBtn} onPress={onClose}>
              <Text style={styles.footerCancelText}>Đóng</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.footerSendBtn} onPress={() => handleSendTelemetry()}>
              <Ionicons name="send" size={14} color="#FFFFFF" style={{ marginRight: 6 }} />
              <Text style={styles.footerSendText}>Gửi chỉ số ngay</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'flex-end'
  },
  modalContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
    paddingBottom: 20
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    backgroundColor: '#F8FAFC',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24
  },
  headerIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#E0F2FE',
    alignItems: 'center',
    justifyContent: 'center'
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A'
  },
  modalSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2
  },
  closeBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#E2E8F0'
  },
  statusToast: {
    backgroundColor: '#0284C7',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 6
  },
  statusToastText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600'
  },
  scrollView: {
    paddingHorizontal: 16,
    paddingTop: 14
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B'
  },
  subLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B'
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  presetRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 8
  },
  presetBtnGreen: {
    flex: 1,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center'
  },
  presetTextGreen: {
    color: '#065F46',
    fontSize: 11,
    fontWeight: '700'
  },
  presetBtnAmber: {
    flex: 1,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center'
  },
  presetTextAmber: {
    color: '#92400E',
    fontSize: 11,
    fontWeight: '700'
  },
  presetBtnRose: {
    flex: 1,
    backgroundColor: '#FFF1F2',
    borderWidth: 1,
    borderColor: '#FECDD3',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center'
  },
  presetTextRose: {
    color: '#9F1239',
    fontSize: 11,
    fontWeight: '700'
  },
  presetBtnPurple: {
    flex: 1,
    backgroundColor: '#FAF5FF',
    borderWidth: 1,
    borderColor: '#E9D5FF',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center'
  },
  presetTextPurple: {
    color: '#6B21A8',
    fontSize: 11,
    fontWeight: '700'
  },
  btnGroupRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 8
  },
  stepBtn: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    paddingVertical: 7,
    borderRadius: 8,
    alignItems: 'center'
  },
  stepBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#334155'
  },
  badgeGreen: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6
  },
  badgeValRose: {
    fontSize: 13,
    fontWeight: '800',
    color: '#E11D48'
  },
  badgeValSky: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0284C7'
  },
  badgeValIndigo: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4F46E5'
  },
  activityBtn: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingVertical: 7,
    borderRadius: 8,
    alignItems: 'center'
  },
  activityBtnActive: {
    backgroundColor: '#4F46E5',
    borderColor: '#4F46E5'
  },
  activityBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569'
  },
  activityBtnTextActive: {
    color: '#FFFFFF',
    fontWeight: '700'
  },
  alertCardBg: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECDD3'
  },
  alertCardTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#991B1B',
    textTransform: 'uppercase'
  },
  emergencyBtnRow: {
    flexDirection: 'row',
    gap: 6
  },
  emFallBtn: {
    flex: 1,
    backgroundColor: '#DC2626',
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center'
  },
  emFallText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700'
  },
  emSosBtn: {
    flex: 1,
    backgroundColor: '#D97706',
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center'
  },
  emSosText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700'
  },
  emCancelBtn: {
    flex: 1.2,
    backgroundColor: '#1E293B',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center'
  },
  emCancelText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700'
  },
  emWifiBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center'
  },
  emWifiText: {
    color: '#DC2626',
    fontSize: 11,
    fontWeight: '600'
  },
  emWifiGreenBtn: {
    flex: 1.1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#86EFAC',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center'
  },
  emWifiGreenText: {
    color: '#16A34A',
    fontSize: 11,
    fontWeight: '600'
  },
  modalFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9'
  },
  footerCancelBtn: {
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: '#F1F5F9'
  },
  footerCancelText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569'
  },
  footerSendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 20,
    borderRadius: 10,
    backgroundColor: '#0284C7',
    shadowColor: '#0284C7',
    shadowOpacity: 0.3,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 2
  },
  footerSendText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF'
  }
});
