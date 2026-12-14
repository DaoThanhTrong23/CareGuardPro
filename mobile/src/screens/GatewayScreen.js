// Module: Man hinh cau noi Bluetooth BLE chuyen tiep 4G

import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Switch } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { connectRealBLE, disconnectBLE } from '../services/bleService';
import { forwardBleTelemetry, forwardBleAlert, forwardBleCancel } from '../services/socketService';

export default function GatewayScreen({ serverUrl = 'https://carecuard-trong.onrender.com', activeDeviceId = 'CARE_S3_01' }) {
  const [isGatewayActive, setIsGatewayActive] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [gatewayStatus, setGatewayStatus] = useState('Chưa kích hoạt');
  const [errorMessage, setErrorMessage] = useState(null);
  const [connectedDeviceName, setConnectedDeviceName] = useState(null);
  const [forwardedCount, setForwardedCount] = useState(0);
  const [realLatencyMs, setRealLatencyMs] = useState(null);

  useEffect(() => {
    return () => {
      disconnectBLE();
    };
  }, []);

  const handleBleTelemetry = async (telemetry) => {
    const start = Date.now();
    const payload = {
      deviceId: telemetry.deviceId || activeDeviceId,
      ...telemetry
    };
    const res = await forwardBleTelemetry(serverUrl, payload);
    const elapsed = Date.now() - start;
    if (res && res.success) {
      setForwardedCount((prev) => prev + 1);
      setRealLatencyMs(elapsed);
    }
  };

  const handleBleAlert = async (alertData) => {
    const targetDeviceId = alertData.deviceId || activeDeviceId;
    if (alertData.type === 'CANCEL') {
      await forwardBleCancel(serverUrl, targetDeviceId, alertData.reason || 'Hủy từ vòng tay qua BLE');
      return;
    }
    const start = Date.now();
    await forwardBleAlert(serverUrl, {
      deviceId: targetDeviceId,
      ...alertData
    });
    setRealLatencyMs(Date.now() - start);
  };

  const toggleGateway = async () => {
    if (isConnecting) return;

    if (isGatewayActive) {
      disconnectBLE();
      setIsGatewayActive(false);
      setConnectedDeviceName(null);
      setRealLatencyMs(null);
      setErrorMessage(null);
      setGatewayStatus('Đã dừng kết nối BLE');
      return;
    }

    setIsConnecting(true);
    setErrorMessage(null);
    setGatewayStatus('Đang tìm kiếm vòng tay CareWatch_BLE...');

    try {
      const result = await connectRealBLE(
        handleBleTelemetry,
        handleBleAlert,
        (statusText) => setGatewayStatus(statusText),
        () => {
          setIsGatewayActive(false);
          setConnectedDeviceName(null);
          setRealLatencyMs(null);
        }
      );
      setIsGatewayActive(true);
      setConnectedDeviceName(result?.deviceName || 'CareWatch_BLE');
    } catch (err) {

      disconnectBLE();
      setIsGatewayActive(false);
      setConnectedDeviceName(null);
      setRealLatencyMs(null);
      setGatewayStatus('Kết nối BLE thất bại');
      setErrorMessage(err?.message || 'Không thể kết nối Bluetooth với đồng hồ.');
    } finally {
      setIsConnecting(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.introCard}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Ionicons name="bluetooth" size={20} color="#0284C7" />
          <Text style={styles.title}>Cầu nối di động 4G (BLE thật)</Text>
        </View>
        {connectedDeviceName && (
          <Text style={styles.connectedTag}>Thiết bị đang ghép nối: {connectedDeviceName}</Text>
        )}
      </View>

      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={styles.cardHeader}>Trạng thái kết nối Bluetooth</Text>
            <Text style={styles.cardSub}>{gatewayStatus}</Text>
          </View>
          <Switch
            value={isGatewayActive}
            disabled={isConnecting}
            onValueChange={toggleGateway}
            trackColor={{ false: '#CBD5E1', true: '#0284C7' }}
            thumbColor={isGatewayActive ? '#FFFFFF' : '#64748B'}
          />
        </View>

        {errorMessage && (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle" size={16} color="#DC2626" style={{ marginTop: 1 }} />
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
        )}

        <TouchableOpacity
          style={[
            styles.actionBtn,
            isGatewayActive ? styles.btnActive : styles.btnInactive,
            isConnecting && { opacity: 0.6 }
          ]}
          onPress={toggleGateway}
          disabled={isConnecting}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
            <Ionicons name={isGatewayActive ? 'stop-circle-outline' : 'play-circle-outline'} size={16} color="#FFFFFF" />
            <Text style={styles.btnText}>
              {isConnecting
                ? 'Đang quét thiết bị BLE...'
                : isGatewayActive
                  ? 'Ngắt kết nối BLE'
                  : 'Quét và kết nối CareWatch_BLE'}
            </Text>
          </View>
        </TouchableOpacity>
      </View>

      <View style={styles.metricsGrid}>
        <View style={styles.metricBox}>
          <Text style={styles.metricVal}>{forwardedCount}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, marginTop: 4 }}>
            <Ionicons name="sync-outline" size={12} color="#64748B" />
            <Text style={styles.metricLabel}>Gói tin thật đã chuyển tiếp</Text>
          </View>
        </View>

        <View style={styles.metricBox}>
          <Text style={styles.metricVal}>
            {realLatencyMs !== null ? `${realLatencyMs} ms` : '--'}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, marginTop: 4 }}>
            <Ionicons name="speedometer-outline" size={12} color="#10B981" />
            <Text style={styles.metricLabel}>Độ trễ thực tế lên Cloud</Text>
          </View>
        </View>
      </View>

      <View style={styles.infoBox}>
        <Text style={styles.infoTitle}>Quy trình hoạt động:</Text>
        <Text style={styles.infoItem}>1. Đồng hồ ESP32-S3 phát sóng BLE GATT Server tên CareWatch_BLE.</Text>
        <Text style={styles.infoItem}>2. Ứng dụng kết nối trực tiếp Bluetooth với đồng hồ và nhận gói tin thực qua Notify.</Text>
        <Text style={styles.infoItem}>3. Điện thoại chuyển tiếp dữ liệu sinh hiệu và cảnh báo té ngã/SOS qua 4G/5G lên Cloud Backend.</Text>
      </View>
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
  introCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 2,
  },
  connectedTag: {
    marginTop: 6,
    fontSize: 12,
    fontWeight: '600',
    color: '#059669',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 2,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  cardHeader: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
  },
  cardSub: {
    fontSize: 12,
    color: '#0284C7',
    marginTop: 2,
    fontWeight: '500',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    color: '#B91C1C',
    lineHeight: 17,
    fontWeight: '500',
  },
  actionBtn: {
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  btnActive: {
    backgroundColor: '#DC2626',
  },
  btnInactive: {
    backgroundColor: '#0284C7',
  },
  btnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  metricsGrid: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  metricBox: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 2,
  },
  metricVal: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0284C7',
  },
  metricLabel: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 4,
    textAlign: 'center',
    fontWeight: '500',
  },
  infoBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  infoTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 6,
  },
  infoItem: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 18,
  },
});
