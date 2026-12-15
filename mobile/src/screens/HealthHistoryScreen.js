// Module: Man hinh lich su suc khoe theo gio

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getAuthHeaders } from '../services/socketService';

export default function HealthHistoryScreen({ serverUrl, activeDeviceId, settings }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isSnapshotting, setIsSnapshotting] = useState(false);

  const fetchLogs = async () => {
    try {
      const url = activeDeviceId
        ? `${serverUrl}/api/health-history?deviceId=${activeDeviceId}`
        : `${serverUrl}/api/health-history`;
      const res = await fetch(url, { headers: getAuthHeaders(false) });
      const data = await res.json();
      if (Array.isArray(data)) {
        setLogs(data);
      }
    } catch (e) {
      console.log('Loi tai lich su do :(', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [serverUrl, activeDeviceId]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchLogs();
  };

  const handleManualSnapshot = async () => {
    try {
      setIsSnapshotting(true);
      await fetch(`${serverUrl}/api/health-history/snapshot`, {
        method: 'POST',
        headers: getAuthHeaders(false)
      });
      await fetchLogs();
    } catch (e) {
      console.log('Loi ghi moc do :(', e);
    } finally {
      setIsSnapshotting(false);
    }
  };

  const validBpmLogs = logs.filter((l) => Number(l.bpm) > 0);
  const validSpo2Logs = logs.filter((l) => Number(l.spo2) > 0);
  const validTempLogs = logs.filter((l) => Number(l.temp) > 0);

  const avgBpm = validBpmLogs.length > 0
    ? Math.round(validBpmLogs.reduce((acc, cur) => acc + Number(cur.bpm), 0) / validBpmLogs.length)
    : '--';

  const avgSpo2 = validSpo2Logs.length > 0
    ? Math.round(validSpo2Logs.reduce((acc, cur) => acc + Number(cur.spo2), 0) / validSpo2Logs.length)
    : '--';

  const avgTemp = validTempLogs.length > 0
    ? +(validTempLogs.reduce((acc, cur) => acc + Number(cur.temp), 0) / validTempLogs.length).toFixed(1)
    : '--';

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#0284C7']} />
      }
    >

      <View style={styles.headerBox}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={styles.iconCircle}>
            <Ionicons name="clipboard" size={18} color="#0284C7" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.screenTitle}>Lịch sử đo sức khỏe theo giờ</Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.manualBtn}
          onPress={handleManualSnapshot}
          disabled={isSnapshotting}
        >
          <Ionicons name="add-circle" size={15} color="#FFFFFF" />
          <Text style={styles.manualBtnText}>
            {isSnapshotting ? 'Đang ghi...' : 'Ghi mốc giờ này'}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.kpiRow}>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Tim trung bình</Text>
          <View style={styles.kpiValRow}>
            <Text style={styles.kpiValRose}>{avgBpm}</Text>
            <Text style={styles.kpiUnit}>BPM</Text>
          </View>
        </View>

        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>SpO2 trung bình</Text>
          <View style={styles.kpiValRow}>
            <Text style={styles.kpiValSky}>{avgSpo2}</Text>
            <Text style={styles.kpiUnit}>%</Text>
          </View>
        </View>

        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Nhiệt độ TB</Text>
          <View style={styles.kpiValRow}>
            <Text style={styles.kpiValGreen}>{avgTemp}</Text>
            <Text style={styles.kpiUnit}>°C</Text>
          </View>
        </View>
      </View>

      <View style={styles.listHeaderRow}>
        <Text style={styles.listTitle}>Danh sách các mốc đo ({logs.length} mốc):</Text>
        <TouchableOpacity onPress={onRefresh} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Ionicons name="refresh" size={13} color="#0284C7" />
          <Text style={styles.refreshText}>Cập nhật</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="small" color="#0284C7" />
          <Text style={styles.loadingText}>Đang tải lịch sử đo y tế...</Text>
        </View>
      ) : logs.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="document-text-outline" size={32} color="#94A3B8" />
          <Text style={styles.emptyText}>Chưa có bản ghi mốc đo nào được lưu.</Text>
        </View>
      ) : (
        logs.map((item) => {
          const isWarning = item.status === 'WARNING' || item.status === 'CRITICAL';
          const isOfflineOrEmpty = item.status === 'OFFLINE' || item.status === 'NO_DATA';
          return (
            <View key={item.id} style={[styles.logCard, isWarning && styles.logCardWarning]}>

              <View style={styles.cardHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Ionicons name="time" size={16} color="#0284C7" />
                  <Text style={styles.cardTime}>{item.timeStr}</Text>
                  <Text style={styles.cardDate}>{item.dateStr}</Text>
                </View>
                <View style={styles.statusBadge}>
                  <Text style={[
                    styles.statusBadgeText,
                    isWarning ? styles.badgeTextWarning : isOfflineOrEmpty ? { color: '#64748B' } : styles.badgeTextNormal
                  ]}>
                    {isWarning ? 'Cần chú ý' : item.status === 'OFFLINE' ? 'Ngoại tuyến' : item.status === 'NO_DATA' ? 'Chưa đo' : 'Ổn định'}
                  </Text>
                </View>
              </View>

              <View style={styles.metricRow}>
                <View style={styles.metricItem}>
                  <Text style={styles.metricLabel}>Nhịp tim</Text>
                  <Text style={styles.metricValRose}>{Number(item.bpm) || 0} BPM</Text>
                </View>
                <View style={styles.metricItem}>
                  <Text style={styles.metricLabel}>Oxy SpO2</Text>
                  <Text style={(Number(item.spo2) > 0 && Number(item.spo2) < 92) ? styles.metricValRose : styles.metricValSky}>
                    {Number(item.spo2) || 0}%
                  </Text>
                </View>
                <View style={styles.metricItem}>
                  <Text style={styles.metricLabel}>Nhiệt độ</Text>
                  <Text style={styles.metricValGreen}>{Number(item.temp || 0).toFixed(1)}°C</Text>
                </View>
                <View style={styles.metricItem}>
                  <Text style={styles.metricLabel}>Vận động</Text>
                  <Text style={styles.metricValSlate}>{Number(item.steps || 0).toLocaleString()} b</Text>
                </View>
              </View>
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F0F6FC'
  },
  content: {
    padding: 16,
    paddingBottom: 30
  },
  headerBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#E0F2FE',
    alignItems: 'center',
    justifyContent: 'center'
  },
  screenTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A'
  },
  screenSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2
  },
  manualBtn: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#0284C7',
    paddingVertical: 9,
    borderRadius: 10
  },
  manualBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700'
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16
  },
  kpiCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0'
  },
  kpiLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748B',
    marginBottom: 4
  },
  kpiValRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 3
  },
  kpiValRose: {
    fontSize: 18,
    fontWeight: '800',
    color: '#E11D48'
  },
  kpiValSky: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0284C7'
  },
  kpiValGreen: {
    fontSize: 18,
    fontWeight: '800',
    color: '#10B981'
  },
  kpiUnit: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B'
  },
  listHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10
  },
  listTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B'
  },
  refreshText: {
    fontSize: 12,
    color: '#0284C7',
    fontWeight: '600'
  },
  logCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 10
  },
  logCardWarning: {
    borderColor: '#FECDD3',
    backgroundColor: '#FFF1F2'
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingBottom: 8,
    marginBottom: 10
  },
  cardTime: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0284C7',
    fontFamily: 'monospace'
  },
  cardDate: {
    fontSize: 11,
    color: '#64748B'
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: '#F1F5F9'
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '700'
  },
  badgeTextNormal: {
    color: '#059669'
  },
  badgeTextWarning: {
    color: '#E11D48'
  },
  metricRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10
  },
  metricItem: {
    flex: 1
  },
  metricLabel: {
    fontSize: 10,
    color: '#64748B',
    marginBottom: 2
  },
  metricValRose: {
    fontSize: 13,
    fontWeight: '800',
    color: '#E11D48'
  },
  metricValSky: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0284C7'
  },
  metricValGreen: {
    fontSize: 13,
    fontWeight: '800',
    color: '#10B981'
  },
  metricValSlate: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155'
  },
  evalBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 8
  },
  evalText: {
    fontSize: 11,
    color: '#334155',
    flex: 1,
    lineHeight: 16
  },
  evalTextWarning: {
    color: '#BE123C',
    fontWeight: '600'
  },
  loadingBox: {
    padding: 30,
    alignItems: 'center'
  },
  loadingText: {
    marginTop: 8,
    fontSize: 12,
    color: '#64748B'
  },
  emptyBox: {
    padding: 40,
    alignItems: 'center'
  },
  emptyText: {
    marginTop: 8,
    fontSize: 12,
    color: '#94A3B8'
  }
});
