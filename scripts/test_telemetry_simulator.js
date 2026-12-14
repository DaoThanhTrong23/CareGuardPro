// Module: Script gui du lieu mo phong kiem thu cuc bo

const http = require('http');

const BACKEND_HOST = '127.0.0.1';
const BACKEND_PORT = 5000;

function sendPost(path, data) {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify(data);
    const req = http.request({
      hostname: BACKEND_HOST,
      port: BACKEND_PORT,
      path: path,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    }, (res) => {
      let body = '';
      res.on('data', (chunk) => body += chunk);
      res.on('end', () => resolve(body));
    });

    req.on('error', (err) => reject(err));
    req.write(postData);
    req.end();
  });
}

async function runSimulation() {
  console.log("==================================================================");
  console.log("  BẮT ĐẦU MÔ PHỎNG: CAREGUARD PRO - GIÁM SÁT SỨC KHỎE NGƯỜI CAO TUỔI");
  console.log("==================================================================");

  let steps = 1100;
  let calories = 48.0;

  console.log("\n[GIAI ĐOẠN 1] Cụ ra khỏi nhà đi dạo (Mất Wi-Fi -> Kết nối BLE Gateway 4G)...");

  for (let i = 1; i <= 5; i++) {
    steps += 18;
    calories += 0.8;
    const telemetry = {
      deviceId: "CARE_S3_01",
      bpm: Math.floor(75 + Math.random() * 8),
      spo2: 98,
      temp: +(36.5 + Math.random() * 0.2).toFixed(1),
      press: 1013,
      steps: steps,
      calo: +calories.toFixed(1),
      act: "DI BO",
      heading: Math.floor(Math.random() * 360),
      battery: 91
    };

    try {
      await sendPost('/api/gateway/ble-telemetry', telemetry);
      console.log(`[BLE GATEWAY 4G] Gói #${i}: BPM=${telemetry.bpm}, SpO2=${telemetry.spo2}%, Bước=${steps}`);
    } catch (e) {
      console.error(`[LỖI] Không thể gửi gói #${i}. Hãy chắc chắn Backend đang chạy!`, e.message);
      return;
    }
    await new Promise(r => setTimeout(r, 2000));
  }

  console.log("\n[GIAI ĐOẠN 2] CẢNH BÁO: Cụ bị vấp ngã trên vỉa hè (MPU6050 kích hoạt 3.85G)!");
  const fallAlert = {
    deviceId: "CARE_S3_01",
    type: "FALL",
    gForce: 3.85,
    details: "Rơi tự do + Xung chấn va đập sàn > 3.8G khi đang đi bộ ngoài trời",
    location: {
      lat: 10.7769,
      lng: 106.7009,
      address: "Công viên gần nhà / Cách nhà 350m"
    }
  };

  try {
    await sendPost('/api/gateway/ble-alert', fallAlert);
    console.log(">> ĐÃ PHÁT TÍN HIỆU CẢNH BÁO TÉ NGÃ KHẨN CẤP LÊN HỆ THỐNG!");
    console.log(">> Đang kích hoạt chuông báo động trên Web Dashboard & Mobile App người thân...");
  } catch (e) {
    console.error("[LỖI]", e.message);
  }

  console.log("\nChờ 8 giây quan sát chuông báo động trên giao diện Web/Mobile...");
  await new Promise(r => setTimeout(r, 8000));

  console.log("\n[GIAI ĐOẠN 3] Cụ tự vịn đứng dậy và bước tiếp 3 bước (Cơ chế Auto-Recovery)...");
  try {
    await sendPost('/api/gateway/ble-cancel', {
      deviceId: "CARE_S3_01",
      reason: "Cụ đã tự đứng dậy bước tiếp (Thuật toán Auto-Recovery nhận diện >= 2 bước)"
    });
    console.log(">> ĐÃ TỰ ĐỘNG HỦY BÁO ĐỘNG THÀNH CÔNG! Người thân nhận thông báo an toàn.");
  } catch (e) {
    console.error("[LỖI]", e.message);
  }

  console.log("\n==================================================================");
  console.log("  HOÀN THÀNH KỊCH BẢN KIỂM THỬ THÀNH CÔNG!                        ");
  console.log("==================================================================");
}

runSimulation();
