# Vòng tay theo dõi sức khỏe cá nhân và cảnh báo té ngã (CareGuard Pro)

Đồ án môn Internet of Things - Hệ thống vòng tay thông minh ESP32-S3 kết hợp máy chủ đám mây, giao diện web và ứng dụng di động.

## Cấu trúc mã nguồn

- `SmartWatch/`: Firmware ESP32-S3 (LilyGo T-Display-S3) xây dựng bằng PlatformIO.
  - `src/main.cpp`: Đọc cảm biến MAX30102, MPU6050, HMC5883L, BMP180, phát hiện té ngã, đếm bước, tính calo, la bàn số, còi báo động, MQTT TLS 8883, HTTPS nền trên Core 0 và AP Mode.
  - `src/ble_gateway.h`: Dịch vụ BLE GATT (`CareWatch_BLE`) kết nối ứng dụng di động.
- `backend/`: Máy chủ Node.js Express, WebSocket thuần (`ws`), MQTT HiveMQ Cloud TLS 8883, Aedes cục bộ 1883, lưu trữ JSON kết hợp Upstash Redis và Expo Push Notification.
- `web/`: Giao diện giám sát React 18, Vite, Tailwind CSS, Recharts.
- `mobile/`: Ứng dụng di động React Native Expo tích hợp cầu nối Bluetooth `react-native-ble-plx` và Web Bluetooth.
- `docker-compose.yml`: Cấu hình chạy cục bộ với Mosquitto, Backend và Web Nginx.
- `scripts/test_telemetry_simulator.js`: Script gửi dữ liệu kiểm thử lên máy chủ cục bộ.

## Hướng dẫn chạy nhanh

### 1. Firmware (ESP32-S3)
Mở thư mục `SmartWatch/` bằng VS Code có cài PlatformIO, chỉnh thông tin Wi-Fi nếu cần rồi nạp xuống bo mạch LilyGo T-Display-S3.

### 2. Backend
```bash
cd backend
npm install
npm start
```

### 3. Web Dashboard
```bash
cd web
npm install
npm run dev
```

### 4. Mobile App
```bash
cd mobile
npm install
npx expo start
```
Đối với iOS build bằng Xcode (hỗ trợ BLE thật):
```bash
cd mobile/ios
pod install
```
