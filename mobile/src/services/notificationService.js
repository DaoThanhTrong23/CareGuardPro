// Module: Dang ky va xu ly thong bao day Expo Notifications

import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform, Vibration } from 'react-native';
import { getAuthHeaders } from './socketService';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    priority: Notifications.AndroidNotificationPriority.MAX,
  }),
});

export async function triggerLocalEmergencyNotification(title, body, data = {}) {
  try {

    Vibration.vibrate([0, 600, 300, 600, 300, 600], true);

    await Notifications.scheduleNotificationAsync({
      content: {
        title: title || '🚨 CẢNH BÁO TÉ NGÃ KHẨN CẤP!',
        body: body || 'Phát hiện sự cố từ đồng hồ thông minh! Nhấn vào để kiểm tra ngay!',
        data,
        sound: 'default',
        priority: Notifications.AndroidNotificationPriority.MAX,
      },
      trigger: null,
    });
  } catch (err) {
    console.warn('[NOTIF] Lỗi kích hoạt thông báo cục bộ:', err.message);
  }
}

export async function cancelLocalEmergencyNotifications() {
  try {
    Vibration.cancel();
    await Notifications.dismissAllNotificationsAsync();
  } catch (err) {
    console.warn('[NOTIF] Lỗi hủy thông báo cục bộ:', err.message);
  }
}

export async function registerForPushNotificationsAsync(serverUrl) {
  let token = null;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('emergency-alerts', {
      name: 'Cảnh báo khẩn cấp (Té ngã & SOS & Mất kết nối)',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 500, 250, 500, 250, 500],
      lightColor: '#E11D48',
      sound: 'default',
      enableVibrate: true,
      enableLights: true,
      showBadge: true,
    });
  }

  if (Device.isDevice) {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      console.warn('Người dùng chưa cấp quyền nhận thông báo đẩy!');
      return null;
    }

    try {
      const projectId = Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
      const pushTokenData = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
      token = pushTokenData.data;
      console.log('[PUSH] Expo Push Token nhận được:', token);

      if (serverUrl && token) {
        await fetch(`${serverUrl}/api/notifications/register-token`, {
          method: 'POST',
          headers: getAuthHeaders(),
          body: JSON.stringify({
            token,
            deviceInfo: {
              brand: Device.brand,
              modelName: Device.modelName,
              osName: Device.osName,
              osVersion: Device.osVersion,
              platform: Platform.OS
            }
          })
        });
      }
    } catch (e) {
      console.warn('Lỗi lấy push token:', e.message);
    }
  } else {
    console.log('[PUSH] Đang chạy trên môi trường giả lập (Simulator/Web). Cần máy thật để nhận Push Token từ APNs/FCM.');
  }

  return token;
}
