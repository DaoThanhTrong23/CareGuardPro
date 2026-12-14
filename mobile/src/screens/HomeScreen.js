// Module: Man hinh chinh theo doi sinh hieu va la ban

import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal, TextInput, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function HomeScreen({ device, settings, connectionAlert, onNavigateTab, onUpdateSettings, onSimulateFall, onSimulateSOS, onRefresh, refreshing }) {
  const [isEditModalVisible, setIsEditModalVisible] = useState(false);

  const [nameInput, setNameInput] = useState(settings?.elderlyName || "Người đeo thiết bị");
  const [ageInput, setAgeInput] = useState(String(settings?.elderlyAge || 75));
  const [genderInput, setGenderInput] = useState(settings?.elderlyGender || "Nam");
  const [bloodInput, setBloodInput] = useState(settings?.bloodType || "O+");
  const [phoneInput, setPhoneInput] = useState(settings?.emergencyPhone || "0912345678");
  const [relativeNameInput, setRelativeNameInput] = useState(settings?.relativeName || "Người thân");
  const [relationshipInput, setRelationshipInput] = useState(settings?.relativeRelationship || "Con trai");
  const [addressInput, setAddressInput] = useState(settings?.homeAddress || "");
  const [notesInput, setNotesInput] = useState(settings?.medicalNotes || "");
  const [bpmMinInput, setBpmMinInput] = useState(String(settings?.bpmMin || 50));
  const [bpmMaxInput, setBpmMaxInput] = useState(String(settings?.bpmMax || 115));
  const [spo2MinInput, setSpo2MinInput] = useState(String(settings?.spo2Min || 92));

  const isOnline = device?.connectionType && device.connectionType !== 'OFFLINE';
  const hasFinger = isOnline && Boolean(device?.fingerDetected) && Number(device?.bpm) > 0;

  const bpm = hasFinger ? Number(device.bpm) : null;
  const spo2 = hasFinger && Number(device?.spo2) > 0 ? Number(device.spo2) : null;
  const steps = Number(device?.steps || 0);
  const calories = Number(device?.calories || 0);
  const temp = (isOnline && device?.temp !== null && device?.temp !== undefined) ? Number(device.temp) : null;
  const activity = isOnline ? (device?.activity || 'Nghỉ ngơi') : 'Chờ thiết bị';
  const battery = (isOnline && device?.battery !== null && device?.battery !== undefined) ? `${device.battery}%` : '--%';
  const connType = device?.connectionType || 'OFFLINE';
  const rawHeading = (device?.headingDeg !== null && device?.headingDeg !== undefined) ? Number(device.headingDeg) : null;
  const heading = isOnline
    ? (rawHeading !== null && rawHeading >= 0 ? Math.round(rawHeading) % 360 : 0)
    : null;

  const isBpmBad = bpm !== null && (bpm < (settings?.bpmMin || 50) || bpm > (settings?.bpmMax || 115));
  const isSpo2Low = spo2 !== null && spo2 < (settings?.spo2Min || 92);

  const handleOpenEdit = () => {
    setNameInput(settings?.elderlyName || "Người đeo thiết bị");
    setAgeInput(String(settings?.elderlyAge || 75));
    setGenderInput(settings?.elderlyGender || "Nam");
    setBloodInput(settings?.bloodType || "O+");
    setPhoneInput(settings?.emergencyPhone || "0912345678");
    setRelativeNameInput(settings?.relativeName || "Người thân");
    setRelationshipInput(settings?.relativeRelationship || "Con trai");
    setAddressInput(settings?.homeAddress || "");
    setNotesInput(settings?.medicalNotes || "");
    setBpmMinInput(String(settings?.bpmMin || 50));
    setBpmMaxInput(String(settings?.bpmMax || 115));
    setSpo2MinInput(String(settings?.spo2Min || 92));
    setIsEditModalVisible(true);
  };

  const handleSaveSettings = () => {
    if (onUpdateSettings) {
      onUpdateSettings({
        ...settings,
        elderlyName: nameInput.trim() || "Người đeo thiết bị",
        elderlyAge: parseInt(ageInput, 10) || 75,
        elderlyGender: genderInput,
        bloodType: bloodInput,
        emergencyPhone: phoneInput.trim() || "0912345678",
        relativeName: relativeNameInput.trim() || "Người thân",
        relativeRelationship: relationshipInput.trim() || "Con trai",
        homeAddress: addressInput.trim(),
        medicalNotes: notesInput.trim(),
        bpmMin: parseInt(bpmMinInput, 10) || 50,
        bpmMax: parseInt(bpmMaxInput, 10) || 115,
        spo2Min: parseInt(spo2MinInput, 10) || 92
      });
    }
    setIsEditModalVisible(false);
  };

  const getConnectionLabel = () => {
    if (connType === 'WIFI') return 'Wi-Fi trực tiếp';
    if (connType === 'BLE_GATEWAY') return 'Cầu nối 4G';
    return 'Chưa kết nối';
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        onRefresh ? (
          <RefreshControl refreshing={Boolean(refreshing)} onRefresh={onRefresh} colors={['#0284C7']} />
        ) : undefined
      }
    >

      <View style={styles.headerCard}>
        <View style={styles.profileLeft}>
          <View style={styles.nameRow}>
            <Text style={styles.elderlyName}>{settings?.elderlyName || "Người đeo thiết bị"}</Text>
            <TouchableOpacity onPress={handleOpenEdit} style={styles.editBtn}>
              <Text style={styles.editBtnText}>Chỉnh sửa</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.elderlyMeta}>
            {settings?.elderlyAge || 75} tuổi • {settings?.elderlyGender || "Nam"} • Nhóm máu {settings?.bloodType || "O+"}
          </Text>
          {Boolean(settings?.medicalNotes) && (
            <Text style={styles.medicalTag} numberOfLines={1}>
              Lưu ý: {settings.medicalNotes}
            </Text>
          )}
        </View>

        <View style={styles.statusGroup}>
          <View style={styles.connRow}>
            <View style={[
              styles.statusDot,
              connType === 'WIFI' ? styles.dotGreen : connType === 'BLE_GATEWAY' ? styles.dotCyan : styles.dotGray
            ]} />
            <Text style={styles.connText}>{getConnectionLabel()}</Text>
          </View>
          <Text style={styles.batteryText}>Pin {battery}</Text>
        </View>
      </View>

      {(!isOnline || connectionAlert) && (
        <View style={styles.wifiAlertCard}>
          <View style={styles.wifiAlertHeader}>
            <View style={styles.wifiAlertBadge}>
              <Ionicons name="wifi-outline" size={13} color="#D97706" style={{ marginRight: 4 }} />
              <Text style={styles.wifiAlertBadgeText}>Mất Wi-Fi</Text>
            </View>
            <Text style={styles.wifiAlertTitle}>Đồng hồ đang ngoại tuyến</Text>
          </View>
          <Text style={styles.wifiAlertDesc}>
            {connectionAlert?.message || `Thiết bị của ${settings?.elderlyName || "người đeo"} (${device?.deviceId || settings?.deviceId}) không còn kết nối Wi-Fi. Vui lòng kiểm tra router hoặc pin đồng hồ!`}
          </Text>
          <View style={styles.wifiAlertActionRow}>
            {onNavigateTab && (
              <TouchableOpacity
                style={styles.wifiAlertBtn}
                onPress={() => onNavigateTab('gateway')}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Text style={styles.wifiAlertBtnText}>Chuyển sang cầu nối BLE 4G</Text>
                  <Ionicons name="arrow-forward" size={13} color="#0284C7" />
                </View>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      <View style={styles.grid}>

        <View style={[styles.card, isBpmBad ? styles.cardAlert : null]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
            <Ionicons name="heart" size={15} color="#E11D48" />
            <Text style={styles.cardLabel}>Nhịp tim</Text>
          </View>
          <View style={styles.valRow}>
            <Text style={styles.bigVal}>{bpm !== null ? bpm : '--'}</Text>
            <Text style={styles.unit}>BPM</Text>
          </View>
          <Text style={isBpmBad ? styles.statusBad : styles.statusGood}>
            {!isOnline ? 'Chờ tín hiệu' : !hasFinger ? 'Chưa áp ngón tay' : isBpmBad ? 'Bất thường' : 'Ổn định'}
          </Text>
        </View>

        <View style={[styles.card, isSpo2Low ? styles.cardAlert : null]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
            <Ionicons name="water" size={15} color="#0284C7" />
            <Text style={styles.cardLabel}>Oxy trong máu</Text>
          </View>
          <View style={styles.valRow}>
            <Text style={styles.bigVal}>{spo2 !== null ? spo2 : '--'}</Text>
            <Text style={styles.unit}>%</Text>
          </View>
          <Text style={isSpo2Low ? styles.statusBad : styles.statusGood}>
            {!isOnline ? 'Chờ tín hiệu' : !hasFinger ? 'Chưa tiếp xúc da' : isSpo2Low ? 'Thấp' : 'Tối ưu'}
          </Text>
        </View>

        <View style={styles.card}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
            <Ionicons name="footsteps" size={15} color="#4F46E5" />
            <Text style={styles.cardLabel}>Vận động hôm nay</Text>
          </View>
          <View style={styles.valRow}>
            <Text style={styles.bigVal}>{steps}</Text>
            <Text style={styles.unit}>bước</Text>
          </View>
          <Text style={styles.subInfo}>{calories.toFixed(1)} kcal • {activity}</Text>
        </View>

        <View style={styles.card}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
            <Ionicons name="thermometer" size={15} color="#10B981" />
            <Text style={styles.cardLabel}>Nhiệt độ thiết bị / Môi trường</Text>
          </View>
          <View style={styles.valRow}>
            <Text style={styles.bigVal}>{temp !== null ? temp.toFixed(1) : '--'}</Text>
            <Text style={styles.unit}>°C</Text>
          </View>
          <Text style={styles.subInfo}>Cảm biến BMP180 • La bàn {heading !== null ? `${heading}°` : '--'}</Text>
        </View>
      </View>

      <View style={styles.emergencyCard}>
        <View style={styles.emergencyLeft}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
            <Ionicons name="call" size={14} color="#E11D48" />
            <Text style={styles.emergencyLabel}>Liên hệ khẩn cấp</Text>
          </View>
          <Text style={styles.emergencyName}>
            {settings?.relativeName || "Người thân"} ({settings?.relativeRelationship || "Con trai"})
          </Text>
          <Text style={styles.emergencyPhone}>{settings?.emergencyPhone || "0912345678"}</Text>
        </View>
        <TouchableOpacity style={styles.changePhoneBtn} onPress={handleOpenEdit}>
          <Text style={styles.changePhoneText}>Đổi số</Text>
        </TouchableOpacity>
      </View>

      <Modal
        visible={isEditModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsEditModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Hồ sơ người đeo và liên hệ</Text>
              <TouchableOpacity onPress={() => setIsEditModalVisible(false)}>
                <Text style={styles.closeText}>Đóng</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalScroll} showsVerticalScrollIndicator={false}>
              <Text style={styles.groupTitle}>Thông tin người cao tuổi</Text>

              <Text style={styles.inputLabel}>Họ và tên</Text>
              <TextInput
                style={styles.input}
                value={nameInput}
                onChangeText={setNameInput}
                placeholder="Nhập họ và tên..."
                placeholderTextColor="#64748B"
              />

              <View style={styles.rowInputs}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Tuổi</Text>
                  <TextInput
                    style={styles.input}
                    value={ageInput}
                    onChangeText={setAgeInput}
                    keyboardType="numeric"
                    placeholder="75"
                    placeholderTextColor="#64748B"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Giới tính</Text>
                  <TextInput
                    style={styles.input}
                    value={genderInput}
                    onChangeText={setGenderInput}
                    placeholder="Nam / Nữ"
                    placeholderTextColor="#64748B"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Nhóm máu</Text>
                  <TextInput
                    style={[styles.input, { color: '#F43F5E', fontWeight: 'bold' }]}
                    value={bloodInput}
                    onChangeText={setBloodInput}
                    placeholder="O+"
                    placeholderTextColor="#64748B"
                  />
                </View>
              </View>

              <Text style={styles.inputLabel}>Địa chỉ cư trú</Text>
              <TextInput
                style={styles.input}
                value={addressInput}
                onChangeText={setAddressInput}
                placeholder="Số nhà, đường, quận/huyện..."
                placeholderTextColor="#64748B"
              />

              <Text style={styles.inputLabel}>Tiền sử bệnh lý hoặc lưu ý</Text>
              <TextInput
                style={[styles.input, { height: 50, textAlignVertical: 'top' }]}
                value={notesInput}
                onChangeText={setNotesInput}
                multiline={true}
                placeholder="Ví dụ: Cao huyết áp nhẹ..."
                placeholderTextColor="#64748B"
              />

              <Text style={[styles.groupTitle, { marginTop: 14 }]}>Người thân giám sát</Text>

              <Text style={styles.inputLabel}>Họ và tên</Text>
              <TextInput
                style={styles.input}
                value={relativeNameInput}
                onChangeText={setRelativeNameInput}
                placeholder="Họ tên người thân..."
                placeholderTextColor="#64748B"
              />

              <View style={styles.rowInputs}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Mối quan hệ</Text>
                  <TextInput
                    style={styles.input}
                    value={relationshipInput}
                    onChangeText={setRelationshipInput}
                    placeholder="Con trai..."
                    placeholderTextColor="#64748B"
                  />
                </View>
                <View style={{ flex: 1.4 }}>
                  <Text style={styles.inputLabel}>Số điện thoại khẩn cấp</Text>
                  <TextInput
                    style={[styles.input, { color: '#38BDF8', fontWeight: 'bold' }]}
                    value={phoneInput}
                    onChangeText={setPhoneInput}
                    keyboardType="phone-pad"
                    placeholder="0912345678"
                    placeholderTextColor="#64748B"
                  />
                </View>
              </View>

              <Text style={[styles.groupTitle, { marginTop: 14 }]}>Ngưỡng an toàn y tế</Text>
              <View style={styles.rowInputs}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Tim tối thiểu</Text>
                  <TextInput
                    style={[styles.input, { color: '#E11D48', fontWeight: 'bold' }]}
                    value={bpmMinInput}
                    onChangeText={setBpmMinInput}
                    keyboardType="numeric"
                    placeholder="50"
                    placeholderTextColor="#64748B"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Tim tối đa</Text>
                  <TextInput
                    style={[styles.input, { color: '#E11D48', fontWeight: 'bold' }]}
                    value={bpmMaxInput}
                    onChangeText={setBpmMaxInput}
                    keyboardType="numeric"
                    placeholder="115"
                    placeholderTextColor="#64748B"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>SpO2 tối thiểu</Text>
                  <TextInput
                    style={[styles.input, { color: '#0284C7', fontWeight: 'bold' }]}
                    value={spo2MinInput}
                    onChangeText={setSpo2MinInput}
                    keyboardType="numeric"
                    placeholder="92"
                    placeholderTextColor="#64748B"
                  />
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.btnCancel}
                onPress={() => setIsEditModalVisible(false)}
              >
                <Text style={styles.btnCancelText}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.btnSave}
                onPress={handleSaveSettings}
              >
                <Text style={styles.btnSaveText}>Lưu hồ sơ</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F0F6FC',
  },
  content: {
    padding: 16,
    paddingBottom: 36,
  },
  headerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  profileLeft: {
    flex: 1,
    paddingRight: 10,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  elderlyName: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
  },
  editBtn: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    backgroundColor: '#F0F9FF',
  },
  editBtnText: {
    fontSize: 12,
    color: '#0284C7',
    fontWeight: '600',
  },
  elderlyMeta: {
    fontSize: 13,
    color: '#475569',
    marginTop: 4,
  },
  medicalTag: {
    fontSize: 12,
    color: '#E11D48',
    marginTop: 4,
    fontWeight: '500',
  },
  statusGroup: {
    alignItems: 'flex-end',
    gap: 4,
  },
  connRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dotGreen: {
    backgroundColor: '#10B981',
  },
  dotCyan: {
    backgroundColor: '#0284C7',
  },
  dotGray: {
    backgroundColor: '#94A3B8',
  },
  connText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  batteryText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  card: {
    flexBasis: '48%',
    flexGrow: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 2,
  },
  cardAlert: {
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
  },
  cardLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.5,
  },
  valRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 4,
    marginBottom: 4,
    gap: 4,
  },
  bigVal: {
    fontSize: 32,
    fontWeight: '800',
    color: '#0F172A',
  },
  unit: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0284C7',
  },
  statusGood: {
    fontSize: 12,
    color: '#059669',
    fontWeight: '600',
  },
  statusBad: {
    fontSize: 12,
    color: '#DC2626',
    fontWeight: '700',
  },
  subInfo: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '500',
  },
  emergencyCard: {
    marginTop: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 2,
  },
  emergencyLeft: {
    flex: 1,
  },
  emergencyLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.5,
  },
  emergencyName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
    marginTop: 2,
  },
  emergencyPhone: {
    fontSize: 15,
    color: '#0284C7',
    fontWeight: '700',
    marginTop: 2,
  },
  changePhoneBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    backgroundColor: '#F0F9FF',
  },
  changePhoneText: {
    color: '#0284C7',
    fontSize: 12,
    fontWeight: '600',
  },
  simContainer: {
    marginTop: 14,
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  simLabel: {
    fontSize: 12,
    color: '#475569',
    marginBottom: 8,
    fontWeight: '500',
  },
  simButtonsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  simBtnFall: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
  },
  simBtnSos: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    alignItems: 'center',
  },
  simBtnText: {
    color: '#0F172A',
    fontWeight: '600',
    fontSize: 12,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalBox: {
    width: '100%',
    maxHeight: '82%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingBottom: 8,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  closeText: {
    color: '#64748B',
    fontSize: 13,
    padding: 4,
  },
  modalScroll: {
    maxHeight: 340,
  },
  groupTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0284C7',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  rowInputs: {
    flexDirection: 'row',
    gap: 8,
  },
  inputLabel: {
    fontSize: 12,
    color: '#475569',
    marginBottom: 3,
    marginTop: 6,
    fontWeight: '500',
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: '#0F172A',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    fontSize: 13,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10,
  },
  btnCancel: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  btnCancelText: {
    color: '#475569',
    fontSize: 13,
    fontWeight: '500',
  },
  btnSave: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: '#0284C7',
  },
  btnSaveText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  wifiAlertCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1.5,
    borderColor: '#FDE68A',
  },
  wifiAlertHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  wifiAlertBadge: {
    backgroundColor: '#D97706',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  wifiAlertBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  wifiAlertTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#92400E',
  },
  wifiAlertDesc: {
    fontSize: 12,
    color: '#B45309',
    lineHeight: 18,
    marginBottom: 10,
  },
  wifiAlertActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  wifiAlertBtn: {
    backgroundColor: '#F59E0B',
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  wifiAlertBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
});
