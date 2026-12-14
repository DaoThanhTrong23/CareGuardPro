// Module: BLE GATT Server (CareWatch_BLE) cho dong ho ESP32-S3

#ifndef BLE_GATEWAY_H
#define BLE_GATEWAY_H

#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLEUtils.h>
#include <BLE2902.h>

#define CARE_SERVICE_UUID        "19b10000-e8f2-537e-4f6c-d104768a1214"
#define CARE_CHAR_TELEMETRY_UUID "19b10001-e8f2-537e-4f6c-d104768a1214"
#define CARE_CHAR_ALERT_UUID     "19b10002-e8f2-537e-4f6c-d104768a1214"
#define CARE_CHAR_CONTROL_UUID   "19b10003-e8f2-537e-4f6c-d104768a1214"

class BleGateway {
private:
  BLEServer* pServer = nullptr;
  BLECharacteristic* pTelemetryChar = nullptr;
  BLECharacteristic* pAlertChar = nullptr;
  BLECharacteristic* pControlChar = nullptr;
  bool deviceConnected = false;
  bool oldDeviceConnected = false;
  bool cancelRequested = false;
  String deviceId = "CARE_S3_01";

  class ServerCallbacks : public BLEServerCallbacks {
    BleGateway* gateway;
  public:
    ServerCallbacks(BleGateway* gw) : gateway(gw) {}
    void onConnect(BLEServer* pServer) {
      gateway->deviceConnected = true;
      Serial.println("[BLE] Da co dien thoai (Companion Gateway) ket noi!");
    }
    void onDisconnect(BLEServer* pServer) {
      gateway->deviceConnected = false;
      Serial.println("[BLE] Dien thoai da ngat ket noi. Phat quang ba tiep tuc...");
      pServer->startAdvertising();
    }
  };

  class ControlCallbacks : public BLECharacteristicCallbacks {
    BleGateway* gateway;
  public:
    ControlCallbacks(BleGateway* gw) : gateway(gw) {}
    void onWrite(BLECharacteristic *pCharacteristic) {
      std::string rxValue = pCharacteristic->getValue();
      if (rxValue.length() > 0) {
        Serial.print("[BLE] Nhan lenh tu dien thoai: ");
        Serial.println(rxValue.c_str());
        if (rxValue.find("CANCEL") != std::string::npos || rxValue.find("cancel") != std::string::npos) {
          gateway->cancelRequested = true;
          Serial.println("[BLE] >> DA NHAN LENH HUY CANH BAO TU DIEN THOAI! <<");
        }
      }
    }
  };

public:
  void begin(const char* devId = "CARE_S3_01", const char* bleName = "CareWatch_BLE") {
    if (devId && devId[0] != '\0') {
      deviceId = String(devId);
    }
    const char* nameToUse = (bleName && bleName[0] != '\0') ? bleName : "CareWatch_BLE";
    Serial.printf("[BLE] Khoi tao BLE GATT Server: %s (ID: %s)...\n", nameToUse, deviceId.c_str());
    BLEDevice::init(nameToUse);
    BLEDevice::setMTU(256);

    pServer = BLEDevice::createServer();
    pServer->setCallbacks(new ServerCallbacks(this));

    BLEService *pService = pServer->createService(CARE_SERVICE_UUID);

    pTelemetryChar = pService->createCharacteristic(
      CARE_CHAR_TELEMETRY_UUID,
      BLECharacteristic::PROPERTY_READ | BLECharacteristic::PROPERTY_NOTIFY
    );
    pTelemetryChar->addDescriptor(new BLE2902());

    pAlertChar = pService->createCharacteristic(
      CARE_CHAR_ALERT_UUID,
      BLECharacteristic::PROPERTY_READ | BLECharacteristic::PROPERTY_NOTIFY | BLECharacteristic::PROPERTY_WRITE
    );
    pAlertChar->addDescriptor(new BLE2902());

    pControlChar = pService->createCharacteristic(
      CARE_CHAR_CONTROL_UUID,
      BLECharacteristic::PROPERTY_WRITE
    );
    pControlChar->setCallbacks(new ControlCallbacks(this));

    pService->start();

    BLEAdvertising *pAdvertising = BLEDevice::getAdvertising();
    pAdvertising->addServiceUUID(CARE_SERVICE_UUID);
    pAdvertising->setScanResponse(true);
    pAdvertising->setMinPreferred(0x06);
    pAdvertising->setMinPreferred(0x12);
    BLEDevice::startAdvertising();
    Serial.println("[BLE] Vong tay dang phat song BLE thanh cong.");
  }

  bool isConnected() const {
    return deviceConnected;
  }

  bool hasCancelRequest() {
    if (cancelRequested) {
      cancelRequested = false;
      return true;
    }
    return false;
  }

  void sendTelemetry(int bpm, int spo2, float temp, int32_t press, long steps, float calo, const char* act, float heading, int batt) {
    if (!deviceConnected || !pTelemetryChar) return;

    char buffer[250];
    snprintf(buffer, sizeof(buffer),
      "{\"deviceId\":\"%s\",\"finger\":%s,\"bpm\":%d,\"spo2\":%d,\"temp\":%.1f,\"press\":%ld,\"steps\":%ld,\"calo\":%.1f,\"act\":\"%s\",\"heading\":%.1f,\"batt\":%d}",
      deviceId.c_str(), bpm > 0 ? "true" : "false", bpm, spo2, temp, (long)press, steps, calo, act, heading, batt
    );

    pTelemetryChar->setValue(buffer);
    pTelemetryChar->notify();
  }

  void sendAlert(const char* type, float gForce, const char* details) {
    if (!pAlertChar) return;

    char buffer[220];
    snprintf(buffer, sizeof(buffer),
      "{\"deviceId\":\"%s\",\"type\":\"%s\",\"gForce\":%.2f,\"details\":\"%s\"}",
      deviceId.c_str(), type, gForce, details
    );

    pAlertChar->setValue(buffer);
    pAlertChar->notify();
    Serial.print("[BLE] Da ban tin canh bao khan cap sang dien thoai: ");
    Serial.println(buffer);
  }

  void sendCancelAlert(const char* reason) {
    if (!pAlertChar) return;

    char buffer[180];
    snprintf(buffer, sizeof(buffer),
      "{\"deviceId\":\"%s\",\"type\":\"CANCEL\",\"reason\":\"%s\"}",
      deviceId.c_str(), reason
    );

    pAlertChar->setValue(buffer);
    pAlertChar->notify();
    Serial.println("[BLE] Da ban tin huy canh bao sang dien thoai.");
  }
};

#endif
