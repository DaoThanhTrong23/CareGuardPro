// Module: Man hinh huong dan su dung he thong

import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function GuideScreen() {
  const [activeSection, setActiveSection] = useState(0);

  const guides = [
    {
      title: '1. Đeo đồng hồ đúng cách',
      badge: 'Cơ bản',
      content: [
        'Mặt cảm biến MAX30102 phía dưới đáy đồng hồ phải tiếp xúc sát bề mặt da cổ tay (cách mắt cá tay khoảng 1 - 2 cm).',
        'Cài quai đeo vừa vặn: Không đeo quá lỏng (làm lọt ánh sáng môi trường khiến đo SpO2 và nhịp tim bị sai lệch), cũng không thắt quá chặt gây cấn cổ tay.',
        'Khi tháo đồng hồ ra bàn hoặc đi tắm, cảm biến quang tự nhận diện trạng thái không có ngón tay để tạm dừng tính toán nhịp tim, tránh báo động giả.'
      ]
    },
    {
      title: '2. Thao tác nút bấm điều khiển',
      badge: 'Thao tác',
      content: [
        'Đồng hồ hỗ trợ 2 nút điều khiển: Nút bấm ngoài (GPIO 14) hoặc nút BOOT (GPIO 0) tích hợp trên bo mạch.',
        'Nhấn nhanh (< 1.5 giây): Chuyển đổi tuần tự qua lại giữa 3 chế độ màn hình (Mode 0: Đồng hồ & Môi trường -> Mode 1: Nhịp tim & SpO2 -> Mode 2: Bước chân, Calo & La bàn số).',
        'Nhấn giữ (> 1.5 giây): Kích hoạt ngay báo động khẩn cấp SOS để gọi người thân và cấp cứu.',
        'Khi đang có còi báo té ngã: Nhấn nút một lần để HỦY cảnh báo ngay lập tức.'
      ]
    },
    {
      title: '3. Cơ chế cảnh báo té ngã thông minh',
      badge: 'An toàn',
      content: [
        'Thuật toán nhận diện té ngã 4 giai đoạn: Phát hiện hụt trọng lực rơi tự do (G < 0.55G) -> Va chạm tiếp đất mạnh (G >= 2.50G) -> Xác minh bất động trên sàn (0.80 giây) -> Kích hoạt cảnh báo.',
        'Đồng hồ chớp đỏ màn hình và phát còi hú âm thanh quét tần số (2400Hz - 3200Hz) đếm ngược trong 10 giây.',
        'Tự động phục hồi: Nếu người đeo tự đứng dậy và bước đi tiếp từ 2 bước trở lên, đồng hồ sẽ tự động nhận diện an toàn và tắt còi báo.',
        'Nếu sau 10 giây đếm ngược không có thao tác hủy, hệ thống tự động chuyển sang chế độ SOS Nguy Cấp, gửi cảnh báo toàn diện lên Cloud, Web và Điện thoại.'
      ]
    },
    {
      title: '4. Nút bấm khẩn cấp SOS',
      badge: 'Cứu hộ',
      content: [
        'Khi cảm thấy chóng mặt, khó thở, tức ngực hoặc cần cứu hộ: Nhấn giữ nút điều khiển trên đồng hồ trong hơn 1.5 giây.',
        'Đồng hồ lập tức phát còi báo động khẩn cấp, đồng thời gửi tín hiệu tức thì tới Web Dashboard và rung chuông trên điện thoại người thân.',
        'Người thân có thể bấm nút "Hủy báo động" từ xa trên Web Dashboard hoặc trên Mobile App khi xác nhận an toàn.'
      ]
    },
    {
      title: '5. Đi ra ngoài hoặc mất Wi-Fi (BLE Gateway)',
      badge: 'Kết nối',
      content: [
        'Khi ở nhà: Đồng hồ kết nối Wi-Fi gia đình và đẩy trực tiếp dữ liệu lên Cloud Broker và Backend.',
        'Khi đi ra ngoài (mất sóng Wi-Fi): Đồng hồ vẫn giữ đầy đủ chức năng cảnh báo té ngã, còi hú tại chỗ và phát sóng Bluetooth Low Energy (CareWatch_BLE).',
        'Người đi cùng chỉ cần bật tab "Cầu nối" trên điện thoại: Ứng dụng kết nối Bluetooth trực tiếp với đồng hồ và dùng 4G/5G chuyển tiếp dữ liệu sinh hiệu, cảnh báo té ngã lên Cloud theo thời gian thực.',
        'Độ trễ chuyển tiếp thực tế (ms) và số gói tin đã đồng bộ được hiển thị trực tiếp ngay trên màn hình Cầu nối.'
      ]
    },
    {
      title: '6. Bảng chuẩn chỉ số sinh hiệu',
      badge: 'Y tế',
      content: [
        'Nhịp tim (BPM): Người cao tuổi lúc nghỉ ngơi thường từ 60 - 90 lần/phút. Dưới 50 hoặc trên 115 là ngưỡng bất thường cần lưu ý.',
        'Nồng độ oxy trong máu (SpO2): Tối ưu từ 95% - 100%. Nếu dưới 92% kéo dài cần cho người đeo ngồi nghỉ và kiểm tra đường thở.',
        'Nhiệt độ môi trường và áp suất (BMP180): Đo nhiệt độ và áp suất khí quyển môi trường xung quanh nơi người đeo sinh hoạt (đơn vị hPa).'
      ]
    }
  ];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Hướng dẫn vận hành</Text>
        <Text style={styles.headerSubtitle}>
          Cẩm nang sử dụng thiết bị đeo và ứng dụng CareGuard Pro
        </Text>
      </View>

      <View style={styles.cardsList}>
        {guides.map((item, index) => {
          const isExpanded = activeSection === index;
          return (
            <View key={index} style={styles.card}>
              <TouchableOpacity
                style={styles.cardHeader}
                onPress={() => setActiveSection(isExpanded ? -1 : index)}
                activeOpacity={0.7}
              >
                <View style={styles.titleRow}>
                  <Text style={styles.cardTitle}>{item.title}</Text>
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{item.badge}</Text>
                  </View>
                </View>
                <Ionicons name={isExpanded ? 'chevron-up' : 'chevron-down'} size={16} color="#64748B" />
              </TouchableOpacity>

              {isExpanded && (
                <View style={styles.cardBody}>
                  {item.content.map((line, lineIdx) => (
                    <View key={lineIdx} style={styles.bulletRow}>
                      <View style={styles.bulletDot} />
                      <Text style={styles.bulletText}>{line}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          );
        })}
      </View>

      <View style={styles.supportBox}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
          <Ionicons name="headset-outline" size={16} color="#0284C7" />
          <Text style={styles.supportTitle}>Hỗ trợ kỹ thuật gia đình</Text>
        </View>
        <Text style={styles.supportText}>
          Tổng đài cấp cứu y tế khẩn cấp toàn quốc: 115
        </Text>
      </View>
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
    paddingBottom: 40
  },
  header: {
    marginBottom: 16
  },
  headerTitle: {
    color: '#0F172A',
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: 0.3
  },
  headerSubtitle: {
    color: '#64748B',
    fontSize: 13,
    marginTop: 4
  },
  cardsList: {
    gap: 10
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10
  },
  cardTitle: {
    color: '#0F172A',
    fontSize: 15,
    fontWeight: '600'
  },
  badge: {
    marginLeft: 8,
    backgroundColor: '#F0F9FF',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#BAE6FD'
  },
  badgeText: {
    color: '#0284C7',
    fontSize: 11,
    fontWeight: '700'
  },
  arrowIcon: {
    color: '#64748B',
    fontSize: 12
  },
  cardBody: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    backgroundColor: '#F8FAFC'
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 10
  },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#0284C7',
    marginTop: 6,
    marginRight: 10
  },
  bulletText: {
    flex: 1,
    color: '#334155',
    fontSize: 13,
    lineHeight: 20
  },
  supportBox: {
    marginTop: 20,
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center'
  },
  supportTitle: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5
  },
  supportText: {
    color: '#0F172A',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 4
  }
});
