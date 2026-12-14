// Module: Ung dung di dong CareGuard Pro (React Native Expo)

import React, { useState, useEffect, useRef, Component } from 'react';
import { StyleSheet, View, Text, SafeAreaView, TouchableOpacity, StatusBar, ScrollView, Modal, TextInput, Alert, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import HomeScreen from './src/screens/HomeScreen';
import GatewayScreen from './src/screens/GatewayScreen';
import ContactsScreen from './src/screens/ContactsScreen';
import GuideScreen from './src/screens/GuideScreen';
import HealthHistoryScreen from './src/screens/HealthHistoryScreen';
import CriticalAlertBanner from './src/components/CriticalAlertBanner';
import TestStudioModal from './src/components/TestStudioModal';
import { connectSocket, disconnectSocket, cancelAlertRemotely, getAuthHeaders } from './src/services/socketService';
import { sendBleCancelCommand } from './src/services/bleService';
import { registerForPushNotificationsAsync, triggerLocalEmergencyNotification, cancelLocalEmergencyNotifications } from './src/services/notificationService';

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('[App Crash Error]:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <SafeAreaView style={{ flex: 1, backgroundColor: '#090D16', padding: 20, justifyContent: 'center' }}>
          <Text style={{ color: '#FB7185', fontSize: 16, fontWeight: 'bold', marginBottom: 10 }}>
            Đã phát hiện lỗi ứng dụng:
          </Text>
          <Text style={{ color: '#94A3B8', fontSize: 12, marginBottom: 16 }}>
            {this.state.error?.toString()}
          </Text>
          <TouchableOpacity
            style={{ backgroundColor: '#0284C7', padding: 10, borderRadius: 8, alignItems: 'center' }}
            onPress={() => this.setState({ hasError: false, error: null })}
          >
            <Text style={{ color: '#FFFFFF', fontWeight: 'bold' }}>Tải lại</Text>
          </TouchableOpacity>
        </SafeAreaView>
      );
    }
    return this.props.children;
  }
}

function MainApp() {
  const [currentTab, setCurrentTab] = useState('home');
  const [activeDeviceId, setActiveDeviceId] = useState('CARE_S3_01');
  const [devicesList, setDevicesList] = useState([]);
  const [isDeviceSwitcherVisible, setIsDeviceSwitcherVisible] = useState(false);
  const [isAddDeviceModalVisible, setIsAddDeviceModalVisible] = useState(false);
  const [newEspIdInput, setNewEspIdInput] = useState('');
  const [newElderlyNameInput, setNewElderlyNameInput] = useState('');
  const [isTestStudioVisible, setIsTestStudioVisible] = useState(false);

  const [device, setDevice] = useState({
    deviceId: 'CARE_S3_01',
    connectionType: 'OFFLINE',
    bpm: null,
    spo2: null,
    temp: null,
    pressure: null,
    steps: 0,
    calories: 0,
    activity: 'Chờ thiết bị',
    headingDeg: 0,
    battery: null,
    fingerDetected: false
  });

  const [settings, setSettings] = useState({
    deviceId: 'CARE_S3_01',
    elderlyName: 'Người đeo thiết bị',
    elderlyAge: 75,
    emergencyPhone: '',
    doctorPhone: '',
    relativeName: 'Người thân giám sát',
    bpmMin: 50,
    bpmMax: 115,
    spo2Min: 92,
    fallSensitivity: 'Standard',
    alertCountdownSec: 10
  });

  const activeDeviceIdRef = useRef(activeDeviceId);
  const settingsRef = useRef(settings);
  const devicesListRef = useRef(devicesList);
  useEffect(() => {
    activeDeviceIdRef.current = activeDeviceId;
  }, [activeDeviceId]);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);
  useEffect(() => {
    devicesListRef.current = devicesList;
  }, [devicesList]);

  const [activeAlert, setActiveAlert] = useState(null);
  const [connectionAlert, setConnectionAlert] = useState(null);

  const DEFAULT_SERVER_URL = process.env.EXPO_PUBLIC_SERVER_URL || 'https://carecuard-trong.onrender.com';
  const [serverUrl, setServerUrl] = useState(DEFAULT_SERVER_URL);
  const [serverUrlInput, setServerUrlInput] = useState(DEFAULT_SERVER_URL);
  const [isServerModalVisible, setIsServerModalVisible] = useState(false);
  const [serverPingStatus, setServerPingStatus] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadDevicesFromBackend = async () => {
    try {
      const res = await fetch(`${serverUrl}/api/devices`, { headers: getAuthHeaders(false) });
      const data = await res.json();
      if (Array.isArray(data)) {
        setDevicesList(data);
      }
    } catch (e) {}
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await loadDevicesFromBackend();
      const res = await fetch(`${serverUrl}/api/devices/${activeDeviceId}`, { headers: getAuthHeaders(false) });
      const data = await res.json();
      if (data) {
        setSettings(data);
        if (data.liveState) {
          setDevice(data.liveState);
          if (data.liveState.connectionType && data.liveState.connectionType !== 'OFFLINE') {
            setConnectionAlert(null);
          }
        }
      }
    } catch (e) {
      console.warn('Lỗi làm mới dữ liệu:', e);
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    loadDevicesFromBackend();
    registerForPushNotificationsAsync(serverUrl);

    let cleanupSocket = null;
    try {
      cleanupSocket = connectSocket(serverUrl, (eventType, data) => {
        if (!data) return;
        const currentDevId = activeDeviceIdRef.current;

        if (eventType === 'init_state') {
          const targetState = data.devicesState?.[currentDevId] || data.device;
          if (targetState) {
            setDevice(targetState);
            if (targetState.connectionType && targetState.connectionType !== 'OFFLINE') {
              setConnectionAlert(null);
            }
            if (targetState.activeAlert) setActiveAlert(targetState.activeAlert);
          }
          if (data.devices?.[currentDevId]) {
            setSettings(data.devices[currentDevId]);
          } else if (data.settings) {
            setSettings(data.settings);
          }
          if (data.devices) {
            setDevicesList(Object.values(data.devices));
          }
        } else if (eventType === 'telemetry_update') {
          if (!data.deviceId || data.deviceId === currentDevId) {
            setDevice((prev) => ({ ...prev, ...data }));
            if (data.connectionType && data.connectionType !== 'OFFLINE') {
              setConnectionAlert(null);
            }
          }
        } else if (eventType === 'emergency_alert') {
          const incident = data.incident || data;
          const alertObj = data.activeAlert
            ? {
                ...data.activeAlert,
                deviceId: data.deviceId || incident?.deviceId || currentDevId,
                gForce: incident?.gForce ?? data.activeAlert.gForce,
                details: incident?.details ?? data.activeAlert.details
              }
            : incident;
          setActiveAlert(alertObj);
          const isFall = alertObj?.type === 'FALL';
          const alertOwner = devicesListRef.current.find((d) => d.deviceId === alertObj?.deviceId);
          const pName = alertOwner?.elderlyName || settingsRef.current?.elderlyName || alertObj?.deviceId || 'Người đeo';
          triggerLocalEmergencyNotification(
            isFall ? '🚨 CẢNH BÁO TÉ NGÃ KHẨN CẤP!' : '🆘 BÁO ĐỘNG SOS KHẨN CẤP!',
            isFall
              ? `Phát hiện ${pName} vừa bị té ngã${alertObj?.gForce > 0 ? ` (${Number(alertObj.gForce).toFixed(2)}G)` : ''}! Nhấn vào để kiểm tra ngay!`
              : `${pName} vừa nhấn nút cấp cứu SOS! Nhấn vào để kiểm tra ngay!`,
            alertObj
          );
        } else if (eventType === 'connection_alert') {
          if (!data.deviceId || data.deviceId === currentDevId) {
            setConnectionAlert(data);
            setDevice((prev) => ({ ...prev, connectionType: 'OFFLINE' }));
          }
          loadDevicesFromBackend();
        } else if (eventType === 'connection_restored') {
          if (!data.deviceId || data.deviceId === currentDevId) {
            setConnectionAlert(null);
            setDevice((prev) => ({ ...prev, connectionType: data.connectionType || 'WIFI' }));
          }
          loadDevicesFromBackend();
        } else if (eventType === 'device_status') {
          if (data.deviceId === currentDevId) {
            setDevice((prev) => ({ ...prev, connectionType: data.connectionType }));
            if (data.connectionType !== 'OFFLINE') {
              setConnectionAlert(null);
            }
          }
          loadDevicesFromBackend();
        } else if (eventType === 'device_profile_updated') {
          if (data.deviceId === currentDevId) {
            setSettings(data.profile);
          }
          loadDevicesFromBackend();
        } else if (eventType === 'settings_updated') {
          if (!data.deviceId || data.deviceId === currentDevId) {
            setSettings(data);
          }
          loadDevicesFromBackend();
        } else if (eventType === 'alert_cancelled') {
          setActiveAlert(null);
          cancelLocalEmergencyNotifications();
        } else if (eventType === 'devices_updated') {
          loadDevicesFromBackend();
          if (data?.activeDeviceId && data.activeDeviceId !== currentDevId) {
            handleSelectDevice(data.activeDeviceId);
          }
        } else if (eventType === 'device_deleted') {
          loadDevicesFromBackend();
          if (data?.deviceId === currentDevId && data.activeDeviceId) {
            handleSelectDevice(data.activeDeviceId);
          }
        }
      });
    } catch (err) {
      console.warn('Socket connect catch:', err);
    }

    return () => {
      if (typeof cleanupSocket === 'function') cleanupSocket();
      else disconnectSocket();
    };
  }, [serverUrl]);

  const handleSelectDevice = async (devId) => {
    setActiveDeviceId(devId);
    setIsDeviceSwitcherVisible(false);
    try {
      const res = await fetch(`${serverUrl}/api/devices/${devId}`, { headers: getAuthHeaders(false) });
      const data = await res.json();
      if (data) {
        setSettings(data);
        if (data.liveState) setDevice(data.liveState);
      }
    } catch (e) {}
  };

  const handleAddNewDevice = async () => {
    if (!newEspIdInput.trim()) return;
    const cleanId = newEspIdInput.trim().toUpperCase();
    const elderlyName = newElderlyNameInput.trim() || `Người đeo (${cleanId})`;

    try {
      const res = await fetch(`${serverUrl}/api/devices`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          deviceId: cleanId,
          elderlyName: elderlyName,
          elderlyAge: 70
        })
      });
      const data = await res.json();
      if (data && data.success) {
        await loadDevicesFromBackend();
        await handleSelectDevice(cleanId);
      }
    } catch (e) {
      console.warn('Lỗi khi thêm thiết bị:', e);
    }

    setIsAddDeviceModalVisible(false);
    setNewEspIdInput('');
    setNewElderlyNameInput('');
  };

  const handleDeleteDevice = (devId, devName) => {
    if (devicesList.length <= 1) {
      Alert.alert('Không thể xóa', 'Hệ thống cần duy trì ít nhất 1 thiết bị.');
      return;
    }

    Alert.alert(
      'Xác nhận xóa thiết bị',
      `Bạn có chắc chắn muốn xóa đồng hồ của "${devName || devId}" (${devId}) không?`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xóa',
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await fetch(`${serverUrl}/api/devices/${devId}`, {
                method: 'DELETE',
                headers: getAuthHeaders(false)
              });
              const data = await res.json();
              if (data && data.success) {
                await loadDevicesFromBackend();
                if (activeDeviceId === devId) {
                  await handleSelectDevice(data.activeDeviceId || 'CARE_S3_01');
                }
              } else {
                Alert.alert('Lỗi', data?.message || 'Không thể xóa thiết bị.');
              }
            } catch (e) {
              console.warn('Lỗi khi xóa thiết bị:', e);
            }
          }
        }
      ]
    );
  };

  const handleSimulateFall = async () => {
    try {
      await fetch(`${serverUrl}/api/simulation/trigger-fall`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ deviceId: activeDeviceId, source: 'MOBILE_APP_TEST' })
      });
    } catch (e) {}
  };

  const handleSimulateSOS = async () => {
    try {
      await fetch(`${serverUrl}/api/simulation/trigger-sos`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ deviceId: activeDeviceId, source: 'MOBILE_APP_TEST' })
      });
    } catch (e) {}
  };

  const handleCancelAlert = async () => {
    const targetDeviceId = activeAlert?.deviceId || activeDeviceId;
    try {
      await Promise.all([
        cancelAlertRemotely(serverUrl, targetDeviceId),
        sendBleCancelCommand()
      ]);
    } catch (e) {}
    setActiveAlert(null);
    cancelLocalEmergencyNotifications();
  };

  const handleUpdateSettings = async (newSettings) => {
    try {
      const payload = { ...newSettings, deviceId: activeDeviceId };
      const res = await fetch(`${serverUrl}/api/devices/${activeDeviceId}/profile`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success && data.profile) {
        setSettings(data.profile);
      }
    } catch (e) {
      console.warn('Loi cap nhat settings:', e);
    }
  };

  const handleTestServerPing = async () => {
    setServerPingStatus('Đang kiểm tra kết nối...');
    try {
      const cleanUrl = serverUrlInput.trim().replace(/\/$/, '');
      const res = await fetch(`${cleanUrl}/api/devices`, { headers: getAuthHeaders(false) });
      if (res.ok) {
        setServerPingStatus('Kết nối máy chủ thành công!');
      } else {
        setServerPingStatus(`Máy chủ phản hồi mã lỗi ${res.status}`);
      }
    } catch (e) {
      setServerPingStatus('Không thể kết nối tới máy chủ! Vui lòng kiểm tra lại địa chỉ hoặc mạng.');
    }
  };

  const handleSaveServerUrl = () => {
    if (!serverUrlInput.trim()) return;
    const cleanUrl = serverUrlInput.trim().replace(/\/$/, '');
    setServerUrl(cleanUrl);
    setIsServerModalVisible(false);
  };

  const alertTargetSettings = activeAlert?.deviceId
    ? (devicesList.find((d) => d.deviceId === activeAlert.deviceId) || settings)
    : settings;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      <View style={styles.topHeader}>
        <View style={styles.brandContainer}>
          <Image
            source={require('./assets/icon.png')}
            style={styles.logoImage}
            resizeMode="contain"
          />
          <View>
            <Text style={styles.brandTitle}>CareGuard Pro</Text>
          </View>
        </View>

        <View style={styles.headerActions}>

          <TouchableOpacity
            style={styles.devicePickerBtn}
            onPress={() => setIsDeviceSwitcherVisible(true)}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Ionicons name="person-circle-outline" size={15} color="#0284C7" />
              <Text style={styles.devicePickerName}>
                {settings?.elderlyName || activeDeviceId}
              </Text>
              <Ionicons name="chevron-down" size={12} color="#64748B" />
            </View>
            <Text style={styles.devicePickerId}>ID: {activeDeviceId}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.serverSettingBtn}
            onPress={() => {
              setServerUrlInput(serverUrl);
              setServerPingStatus(null);
              setIsServerModalVisible(true);
            }}
            title="Cấu hình địa chỉ máy chủ Host"
          >
            <Ionicons name="settings-outline" size={18} color="#0369A1" />
          </TouchableOpacity>
        </View>
      </View>

      <CriticalAlertBanner
        activeAlert={activeAlert}
        settings={alertTargetSettings}
        onCancel={handleCancelAlert}
        onCall={() => {
          const phone = alertTargetSettings?.emergencyPhone || '115';
          import('react-native').then(({ Linking }) => {
            Linking.openURL(`tel:${phone}`).catch(() => setCurrentTab('contacts'));
          });
        }}
      />

      <View style={styles.body}>
        {currentTab === 'home' && (
          <HomeScreen
            device={device}
            settings={settings}
            connectionAlert={connectionAlert}
            onNavigateTab={setCurrentTab}
            onUpdateSettings={handleUpdateSettings}
            onSimulateFall={handleSimulateFall}
            onSimulateSOS={handleSimulateSOS}
            onRefresh={handleRefresh}
            refreshing={isRefreshing}
          />
        )}
        {currentTab === 'history' && (
          <HealthHistoryScreen
            serverUrl={serverUrl}
            activeDeviceId={activeDeviceId}
            settings={settings}
          />
        )}

        <View style={{ flex: 1, display: currentTab === 'gateway' ? 'flex' : 'none' }}>
          <GatewayScreen
            serverUrl={serverUrl}
            activeDeviceId={activeDeviceId}
          />
        </View>
        {currentTab === 'contacts' && (
          <ContactsScreen
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
          />
        )}
        {currentTab === 'guide' && <GuideScreen />}
      </View>

      <View style={styles.bottomNav}>
        <TouchableOpacity
          style={[styles.tabItem, currentTab === 'home' && styles.tabActive]}
          onPress={() => setCurrentTab('home')}
        >
          <Ionicons
            name={currentTab === 'home' ? 'pulse' : 'pulse-outline'}
            size={18}
            color={currentTab === 'home' ? '#0284C7' : '#64748B'}
          />
          <Text style={[styles.tabText, currentTab === 'home' && styles.tabTextActive]}>
            Giám sát
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabItem, currentTab === 'history' && styles.tabActive]}
          onPress={() => setCurrentTab('history')}
        >
          <Ionicons
            name={currentTab === 'history' ? 'clipboard' : 'clipboard-outline'}
            size={18}
            color={currentTab === 'history' ? '#0284C7' : '#64748B'}
          />
          <Text style={[styles.tabText, currentTab === 'history' && styles.tabTextActive]}>
            Lịch sử
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabItem, currentTab === 'contacts' && styles.tabActive]}
          onPress={() => setCurrentTab('contacts')}
        >
          <Ionicons
            name={currentTab === 'contacts' ? 'call' : 'call-outline'}
            size={18}
            color={currentTab === 'contacts' ? '#0284C7' : '#64748B'}
          />
          <Text style={[styles.tabText, currentTab === 'contacts' && styles.tabTextActive]}>
            Khẩn cấp
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabItem, currentTab === 'gateway' && styles.tabActive]}
          onPress={() => setCurrentTab('gateway')}
        >
          <Ionicons
            name={currentTab === 'gateway' ? 'bluetooth' : 'bluetooth-outline'}
            size={18}
            color={currentTab === 'gateway' ? '#0284C7' : '#64748B'}
          />
          <Text style={[styles.tabText, currentTab === 'gateway' && styles.tabTextActive]}>
            Cầu nối
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabItem, currentTab === 'guide' && styles.tabActive]}
          onPress={() => setCurrentTab('guide')}
        >
          <Ionicons
            name={currentTab === 'guide' ? 'book' : 'book-outline'}
            size={18}
            color={currentTab === 'guide' ? '#0284C7' : '#64748B'}
          />
          <Text style={[styles.tabText, currentTab === 'guide' && styles.tabTextActive]}>
            Hướng dẫn
          </Text>
        </TouchableOpacity>
      </View>

      <Modal
        visible={isDeviceSwitcherVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsDeviceSwitcherVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Chọn người thân theo dõi</Text>
              <TouchableOpacity onPress={() => setIsDeviceSwitcherVisible(false)}>
                <Text style={styles.closeText}>Đóng</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 280 }}>
              {devicesList.map((d) => {
                const isSelected = d.deviceId === activeDeviceId;
                return (
                  <View
                    key={d.deviceId}
                    style={[styles.deviceItem, isSelected && styles.deviceItemActive]}
                  >
                    <TouchableOpacity
                      style={{ flex: 1 }}
                      onPress={() => handleSelectDevice(d.deviceId)}
                    >
                      <Text style={[styles.deviceNameText, isSelected && styles.deviceTextActive]}>
                        {d.elderlyName || d.deviceId}
                      </Text>
                      <Text style={styles.deviceIdText}>
                        Mã chip: {d.deviceId} • {d.elderlyAge || 70} tuổi
                      </Text>
                    </TouchableOpacity>

                    <View style={styles.deviceActionsRow}>
                      {isSelected && <Ionicons name="checkmark-circle" size={18} color="#0284C7" />}
                      {devicesList.length > 1 && (
                        <TouchableOpacity
                          style={styles.deleteDeviceBtn}
                          onPress={() => handleDeleteDevice(d.deviceId, d.elderlyName)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <Ionicons name="trash-outline" size={15} color="#E11D48" />
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                );
              })}
            </ScrollView>

            <TouchableOpacity
              style={styles.addDeviceBtn}
              onPress={() => {
                setIsDeviceSwitcherVisible(false);
                setIsAddDeviceModalVisible(true);
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <Ionicons name="add-circle" size={18} color="#0369A1" />
                <Text style={styles.addDeviceText}>Thêm đồng hồ ESP32 mới</Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal
        visible={isAddDeviceModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsAddDeviceModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Thêm đồng hồ ESP32 mới</Text>
            <Text style={styles.modalSub}>
              Nhập mã ID in trên màn hình hoặc tem mạch ESP32:
            </Text>

            <Text style={styles.inputLabel}>Mã ID thiết bị (VD: CARE_S3_03)</Text>
            <TextInput
              style={styles.textInput}
              value={newEspIdInput}
              onChangeText={setNewEspIdInput}
              placeholder="CARE_S3_03..."
              placeholderTextColor="#64748B"
              autoCapitalize="characters"
            />

            <Text style={styles.inputLabel}>Tên người cao tuổi đeo đồng hồ này</Text>
            <TextInput
              style={styles.textInput}
              value={newElderlyNameInput}
              onChangeText={setNewElderlyNameInput}
              placeholder="VD: Cụ Bác..."
              placeholderTextColor="#64748B"
            />

            <View style={styles.modalBtnRow}>
              <TouchableOpacity
                style={styles.btnCancel}
                onPress={() => setIsAddDeviceModalVisible(false)}
              >
                <Text style={styles.btnCancelText}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.btnSave}
                onPress={handleAddNewDevice}
              >
                <Text style={styles.btnSaveText}>Thêm thiết bị</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={isServerModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsServerModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Cấu hình máy chủ host</Text>
              <TouchableOpacity onPress={() => setIsServerModalVisible(false)}>
                <Text style={styles.closeText}>Đóng</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.inputLabel}>Địa chỉ máy chủ (Server URL)</Text>
            <TextInput
              style={styles.textInput}
              value={serverUrlInput}
              onChangeText={setServerUrlInput}
              placeholder="VD: https://carecuard-trong.onrender.com"
              placeholderTextColor="#64748B"
              autoCapitalize="none"
              autoCorrect={false}
            />

            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, marginBottom: 4 }}>
              <TouchableOpacity
                style={{
                  flex: 1,
                  backgroundColor: '#F0F9FF',
                  borderColor: '#BAE6FD',
                  borderWidth: 1,
                  paddingVertical: 8,
                  paddingHorizontal: 8,
                  borderRadius: 8,
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
                onPress={() => {
                  setServerUrlInput('https://carecuard-trong.onrender.com');
                  setServerPingStatus(null);
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Ionicons name="cloud-outline" size={13} color="#0284C7" />
                  <Text style={{ color: '#0284C7', fontSize: 11, fontWeight: '700' }}>Cloud Render</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={{
                  flex: 1,
                  backgroundColor: '#F8FAFC',
                  borderColor: '#E2E8F0',
                  borderWidth: 1,
                  paddingVertical: 8,
                  paddingHorizontal: 8,
                  borderRadius: 8,
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
                onPress={() => {
                  setServerUrlInput('http://localhost:5000');
                  setServerPingStatus(null);
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Ionicons name="home-outline" size={13} color="#475569" />
                  <Text style={{ color: '#475569', fontSize: 11, fontWeight: '700' }}>Localhost (Dev)</Text>
                </View>
              </TouchableOpacity>
            </View>

            {serverPingStatus && (
              <Text style={[styles.pingStatusText, serverPingStatus.includes('thành công') ? styles.pingSuccess : styles.pingError]}>
                {serverPingStatus}
              </Text>
            )}

            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              <TouchableOpacity
                style={styles.btnTestPing}
                onPress={handleTestServerPing}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Ionicons name="search" size={14} color="#0284C7" />
                  <Text style={styles.btnTestPingText}>Kiểm tra kết nối</Text>
                </View>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.btnResetServer}
                onPress={() => {
                  setServerUrlInput(DEFAULT_SERVER_URL);
                  setServerPingStatus(null);
                }}
              >
                <Text style={styles.btnResetServerText}>Mặc định</Text>
              </TouchableOpacity>
            </View>

            <View style={{ marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#E2E8F0' }}>
              <Text style={styles.inputLabel}>Độ nhạy phát hiện té ngã (đồng bộ đồng hồ)</Text>
              <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
                {[
                  { value: 'High', label: 'Cao' },
                  { value: 'Standard', label: 'Tiêu chuẩn' },
                  { value: 'Low', label: 'Thấp' }
                ].map((opt) => {
                  const isActive = (settings?.fallSensitivity || 'Standard') === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      style={{
                        flex: 1,
                        paddingVertical: 8,
                        borderRadius: 8,
                        borderWidth: 1,
                        borderColor: isActive ? '#0284C7' : '#CBD5E1',
                        backgroundColor: isActive ? '#0284C7' : '#F8FAFC',
                        alignItems: 'center'
                      }}
                      onPress={() => handleUpdateSettings({ ...settings, fallSensitivity: opt.value })}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: isActive ? '#FFFFFF' : '#334155' }}>
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View style={styles.modalBtnRow}>
              <TouchableOpacity
                style={styles.btnCancel}
                onPress={() => setIsServerModalVisible(false)}
              >
                <Text style={styles.btnCancelText}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.btnSave}
                onPress={handleSaveServerUrl}
              >
                <Text style={styles.btnSaveText}>Lưu và kết nối</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <TestStudioModal
        visible={isTestStudioVisible}
        onClose={() => setIsTestStudioVisible(false)}
        serverUrl={serverUrl}
        activeDeviceId={activeDeviceId}
        device={device}
        devicesList={devicesList}
        onSelectDevice={setActiveDeviceId}
      />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F0F6FC',
  },
  topHeader: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  brandContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logoImage: {
    width: 36,
    height: 36,
    borderRadius: 9,
  },
  logoBadge: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoHeart: {
    fontSize: 16,
  },
  brandTitle: {
    color: '#0F172A',
    fontWeight: '800',
    fontSize: 16,
    letterSpacing: 0.5,
  },
  modeIndicator: {
    color: '#0284C7',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  devicePickerBtn: {
    paddingVertical: 2,
    paddingHorizontal: 4,
    alignItems: 'flex-end',
  },
  devicePickerName: {
    color: '#0369A1',
    fontWeight: '700',
    fontSize: 13,
  },
  devicePickerId: {
    color: '#64748B',
    fontSize: 10,
    marginTop: 1,
    fontFamily: 'monospace',
  },
  body: {
    flex: 1,
    backgroundColor: '#F0F6FC',
  },
  bottomNav: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingVertical: 10,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 6,
  },
  tabActive: {
    borderTopWidth: 2,
    borderTopColor: '#0284C7',
    marginTop: -10,
    paddingTop: 8,
  },
  tabText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  tabTextActive: {
    color: '#0284C7',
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
    shadowRadius: 12,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingBottom: 8,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  modalSub: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 10,
  },
  closeText: {
    color: '#64748B',
    fontSize: 13,
    padding: 4,
    fontWeight: '500',
  },
  deviceItem: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
    marginBottom: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  deviceItemActive: {
    borderColor: '#0284C7',
    backgroundColor: '#F0F9FF',
  },
  deviceNameText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
  },
  deviceTextActive: {
    color: '#0284C7',
    fontWeight: '700',
  },
  deviceIdText: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
    fontFamily: 'monospace',
  },
  checkIcon: {
    color: '#0284C7',
    fontWeight: 'bold',
    fontSize: 15,
  },
  deviceActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  deleteDeviceBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  deleteDeviceIcon: {
    fontSize: 12,
  },
  addDeviceBtn: {
    marginTop: 10,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#E0F2FE',
    alignItems: 'center',
  },
  addDeviceText: {
    color: '#0369A1',
    fontSize: 13,
    fontWeight: '700',
  },
  inputLabel: {
    fontSize: 12,
    color: '#475569',
    marginBottom: 4,
    marginTop: 8,
    fontWeight: '500',
  },
  textInput: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#0F172A',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    fontSize: 14,
  },
  modalBtnRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 16,
  },
  btnCancel: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  btnCancelText: {
    color: '#475569',
    fontSize: 13,
    fontWeight: '600',
  },
  btnSave: {
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 8,
    backgroundColor: '#0284C7',
  },
  btnSaveText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  serverSettingBtn: {
    padding: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  serverSettingIcon: {
    fontSize: 16,
  },
  pingStatusText: {
    fontSize: 12,
    marginTop: 8,
    fontWeight: '600',
    padding: 8,
    borderRadius: 8,
  },
  pingSuccess: {
    color: '#059669',
    backgroundColor: '#ECFDF5',
  },
  pingError: {
    color: '#DC2626',
    backgroundColor: '#FEF2F2',
  },
  btnTestPing: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#E0F2FE',
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  btnTestPingText: {
    color: '#0284C7',
    fontSize: 12,
    fontWeight: '700',
  },
  btnResetServer: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  btnResetServerText: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '600',
  },
});
