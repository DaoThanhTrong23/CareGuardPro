// Module: Man hinh danh ba goi khan cap

import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Linking, Modal, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function ContactsScreen({ settings, onUpdateSettings }) {
  const [isEditModalVisible, setIsEditModalVisible] = useState(false);
  const [relativeName, setRelativeName] = useState(settings?.relativeName || "Người thân giám sát");
  const [relationship, setRelationship] = useState(settings?.relativeRelationship || "Con trai");
  const [primaryPhone, setPrimaryPhone] = useState(settings?.emergencyPhone || "");
  const [secondaryPhone, setSecondaryPhone] = useState(settings?.secondaryPhone || "");
  const [doctorPhone, setDoctorPhone] = useState(settings?.doctorPhone || "");

  const handleOpenEdit = () => {
    setRelativeName(settings?.relativeName || "Người thân giám sát");
    setRelationship(settings?.relativeRelationship || "Con trai");
    setPrimaryPhone(settings?.emergencyPhone || "");
    setSecondaryPhone(settings?.secondaryPhone || "");
    setDoctorPhone(settings?.doctorPhone || "");
    setIsEditModalVisible(true);
  };

  const handleSaveEmergencySettings = () => {
    if (onUpdateSettings) {
      onUpdateSettings({
        ...settings,
        relativeName: relativeName.trim() || "Người thân giám sát",
        relativeRelationship: relationship.trim() || "Con trai",
        emergencyPhone: primaryPhone.trim(),
        secondaryPhone: secondaryPhone.trim(),
        doctorPhone: doctorPhone.trim()
      });
    }
    setIsEditModalVisible(false);
  };

  const handleCall = (phone) => {
    if (!phone) return;
    Linking.openURL(`tel:${phone}`).catch((err) => console.log('Khong goi dien duoc :(', err));
  };

  const emergencyContacts = [
    {
      name: 'Cấp cứu y tế toàn quốc (115)',
      phone: '115',
      role: 'Cứu hộ khẩn cấp 24/7',
      desc: 'Điều xe cứu thương và sơ cấp cứu y tế'
    },
    ...(settings?.doctorPhone
      ? [{
          name: 'Bác sĩ phụ trách',
          phone: settings.doctorPhone,
          role: 'Bác sĩ theo dõi',
          desc: 'Tư vấn phác đồ và xử trí khi sinh hiệu bất thường'
        }]
      : []),
    ...(settings?.secondaryPhone
      ? [{
          name: settings?.elderlyName ? `Số dự phòng (${settings.elderlyName})` : 'Liên hệ dự phòng',
          phone: settings.secondaryPhone,
          role: 'Số điện thoại phụ',
          desc: 'Liên hệ dự phòng thứ 2 của gia đình'
        }]
      : [])
  ];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.headerBox}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons name="call" size={20} color="#E11D48" />
          <Text style={styles.screenTitle}>Liên hệ khẩn cấp</Text>
        </View>
      </View>

      <View style={styles.primaryCard}>
        <View style={styles.badgeRow}>
          <Text style={styles.tagLabel}>Đầu số nhận cảnh báo chính</Text>
          <TouchableOpacity style={styles.editBtn} onPress={handleOpenEdit}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
              <Ionicons name="create-outline" size={12} color="#0284C7" />
              <Text style={styles.editBtnText}>Thay đổi</Text>
            </View>
          </TouchableOpacity>
        </View>

        <View style={styles.cardMain}>
          <Text style={styles.mainName}>
            {settings?.relativeName || "Người thân giám sát"} ({settings?.relativeRelationship || "Con trai"})
          </Text>
          <Text style={styles.mainPhone}>{settings?.emergencyPhone || "Chưa thiết lập"}</Text>
        </View>

        <TouchableOpacity
          style={styles.bigCallBtn}
          onPress={() => settings?.emergencyPhone ? handleCall(settings.emergencyPhone) : handleOpenEdit()}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
            <Ionicons name="call" size={15} color="#FFFFFF" />
            <Text style={styles.bigCallBtnText}>
              {settings?.emergencyPhone ? "Gọi thử số này" : "Thiết lập số ngay"}
            </Text>
          </View>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>Đầu số cứu trợ y tế:</Text>
      <View style={styles.list}>
        {emergencyContacts.map((c, i) => (
          <View key={i} style={styles.contactCard}>
            <View style={styles.infoCol}>
              <Text style={styles.contactName}>{c.name}</Text>
              <Text style={styles.contactRole}>{c.role} • {c.phone}</Text>
            </View>
            <TouchableOpacity style={styles.callBadge} onPress={() => handleCall(c.phone)}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                <Ionicons name="call" size={11} color="#0284C7" />
                <Text style={styles.callBadgeText}>Gọi</Text>
              </View>
            </TouchableOpacity>
          </View>
        ))}
      </View>

      <Modal
        visible={isEditModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsEditModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Thiết lập số khẩn cấp</Text>
            <Text style={styles.modalDesc}>
              Số điện thoại người nhà trực tiếp chăm sóc để nhận cuộc gọi báo động:
            </Text>

            <Text style={styles.inputLabel}>Tên người phụ trách</Text>
            <TextInput
              style={styles.textInput}
              value={relativeName}
              onChangeText={setRelativeName}
              placeholder="Họ tên người thân..."
              placeholderTextColor="#64748B"
            />

            <Text style={styles.inputLabel}>Mối quan hệ</Text>
            <TextInput
              style={styles.textInput}
              value={relationship}
              onChangeText={setRelationship}
              placeholder="Con trai, con gái, vợ/chồng..."
              placeholderTextColor="#64748B"
            />

            <Text style={styles.inputLabel}>Số điện thoại chính (Nhận chuông báo)</Text>
            <TextInput
              style={[styles.textInput, styles.phoneInput]}
              value={primaryPhone}
              onChangeText={setPrimaryPhone}
              keyboardType="phone-pad"
              placeholder="0912345678"
              placeholderTextColor="#64748B"
            />

            <Text style={styles.inputLabel}>Số điện thoại dự phòng</Text>
            <TextInput
              style={styles.textInput}
              value={secondaryPhone}
              onChangeText={setSecondaryPhone}
              keyboardType="phone-pad"
              placeholder="Nhập số điện thoại dự phòng..."
              placeholderTextColor="#64748B"
            />

            <Text style={styles.inputLabel}>Số điện thoại bác sĩ phụ trách (tùy chọn)</Text>
            <TextInput
              style={styles.textInput}
              value={doctorPhone}
              onChangeText={setDoctorPhone}
              keyboardType="phone-pad"
              placeholder="Nhập số điện thoại bác sĩ..."
              placeholderTextColor="#64748B"
            />

            <View style={styles.modalBtnRow}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setIsEditModalVisible(false)}
              >
                <Text style={styles.modalCancelText}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalSaveBtn}
                onPress={handleSaveEmergencySettings}
              >
                <Text style={styles.modalSaveText}>Lưu thiết lập</Text>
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
  headerBox: {
    marginBottom: 16,
  },
  screenTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
  },
  screenSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 4,
    lineHeight: 18,
  },
  primaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1.5,
    borderColor: '#BAE6FD',
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 3,
  },
  badgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  tagLabel: {
    color: '#0284C7',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  editBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    backgroundColor: '#F0F9FF',
  },
  editBtnText: {
    color: '#0284C7',
    fontSize: 12,
    fontWeight: '600',
  },
  cardMain: {
    marginBottom: 14,
  },
  mainName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
  },
  mainPhone: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0284C7',
    letterSpacing: 0.5,
    marginTop: 4,
  },
  mainDesc: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 4,
  },
  bigCallBtn: {
    backgroundColor: '#0284C7',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  bigCallBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
    marginBottom: 10,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  list: {
    gap: 8,
  },
  contactCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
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
  infoCol: {
    flex: 1,
    paddingRight: 10,
  },
  contactName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
  },
  contactRole: {
    fontSize: 12,
    color: '#0284C7',
    marginTop: 2,
    fontWeight: '500',
  },
  contactDesc: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  callBadge: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  callBadgeText: {
    color: '#059669',
    fontSize: 13,
    fontWeight: '700',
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
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 8,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  modalDesc: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 10,
    lineHeight: 16,
  },
  inputLabel: {
    fontSize: 12,
    color: '#475569',
    marginBottom: 4,
    marginTop: 6,
    fontWeight: '500',
  },
  textInput: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: '#0F172A',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    fontSize: 14,
  },
  phoneInput: {
    color: '#0284C7',
    fontWeight: '700',
    fontSize: 16,
  },
  modalBtnRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 12,
  },
  modalCancelBtn: {
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  modalCancelText: {
    color: '#475569',
    fontSize: 13,
    fontWeight: '500',
  },
  modalSaveBtn: {
    paddingVertical: 9,
    paddingHorizontal: 18,
    borderRadius: 8,
    backgroundColor: '#0284C7',
  },
  modalSaveText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
});
