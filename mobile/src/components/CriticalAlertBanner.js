// Module: Thanh canh bao khan cap toan cuc tren di dong

import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function CriticalAlertBanner({ activeAlert, settings, onCancel, onCall }) {
  const initialSec = Number(activeAlert?.countdown || settings?.alertCountdownSec || 10);
  const [countdown, setCountdown] = useState(initialSec);

  useEffect(() => {
    if (!activeAlert) return;
    const startSec = Number(activeAlert?.countdown || settings?.alertCountdownSec || 10);
    setCountdown(startSec);
    const timer = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [activeAlert, settings?.alertCountdownSec]);

  if (!activeAlert) return null;

  const isFall = activeAlert.type === 'FALL';
  const realGForce = Number(activeAlert.gForce);
  const hasRealGForce = isFall && Number.isFinite(realGForce) && realGForce > 0;

  return (
    <View style={styles.bannerContainer}>
      <View style={styles.topRow}>
        <Ionicons name="alert-circle" size={20} color="#DC2626" />
        <Text style={styles.bannerTitle}>
          {isFall ? 'Cảnh báo phát hiện té ngã' : 'Báo động SOS khẩn cấp'}
        </Text>
      </View>

      <Text style={styles.bannerSubtitle}>
        {isFall
          ? `Gia tốc kế phát hiện va chạm mạnh${hasRealGForce ? ` (${realGForce.toFixed(2)}G)` : ''}. Đang đếm ngược để liên lạc người thân:`
          : 'Nút báo động SOS trên vòng tay đang được kích hoạt khẩn cấp:'}
      </Text>

      <View style={styles.countdownBox}>
        <Text style={styles.countdownText}>
          00:{countdown < 10 ? `0${countdown}` : countdown}
        </Text>
      </View>

      <View style={styles.btnRow}>
        <TouchableOpacity style={[styles.btn, styles.callBtn]} onPress={onCall}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="call" size={15} color="#FFFFFF" />
            <Text style={styles.callBtnText}>Gọi khẩn cấp</Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.btn, styles.cancelBtn]} onPress={onCancel}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="close-circle-outline" size={15} color="#475569" />
            <Text style={styles.cancelBtnText}>Hủy báo động</Text>
          </View>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bannerContainer: {
    backgroundColor: '#FEF2F2',
    borderColor: '#EF4444',
    borderWidth: 2,
    borderRadius: 16,
    padding: 16,
    marginHorizontal: 16,
    marginTop: 10,
    marginBottom: 8,
    alignItems: 'center',
    shadowColor: '#EF4444',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  dotIndicator: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#DC2626',
  },
  bannerTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#DC2626',
    letterSpacing: 0.5,
  },
  bannerSubtitle: {
    fontSize: 12,
    color: '#7F1D1D',
    textAlign: 'center',
    marginBottom: 10,
    lineHeight: 18,
    fontWeight: '500',
  },
  countdownBox: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 20,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    marginBottom: 12,
  },
  countdownText: {
    fontSize: 28,
    fontWeight: '800',
    color: '#DC2626',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    letterSpacing: 2,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  btn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  callBtn: {
    backgroundColor: '#DC2626',
  },
  callBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  cancelBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  cancelBtnText: {
    color: '#475569',
    fontWeight: '700',
    fontSize: 13,
  },
});
