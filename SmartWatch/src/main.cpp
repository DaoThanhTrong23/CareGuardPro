// Module: Firmware dong ho thong minh ESP32-S3 (CareGuard Pro)

#include <TFT_eSPI.h>
#include <Wire.h>
#include <WiFi.h>
#include <WebServer.h>
#include <DNSServer.h>
#include <ESPmDNS.h>
#include <Preferences.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include "time.h"

#if __has_include("secrets.h")
#include "secrets.h"
#endif

#ifndef SECRET_DEFAULT_WIFI_SSID
#define SECRET_DEFAULT_WIFI_SSID ""
#endif
#ifndef SECRET_DEFAULT_WIFI_PASS
#define SECRET_DEFAULT_WIFI_PASS ""
#endif
#ifndef SECRET_AP_PASSWORD
#define SECRET_AP_PASSWORD "CareWatch123"
#endif
#ifndef SECRET_MQTT_USERNAME
#define SECRET_MQTT_USERNAME ""
#endif
#ifndef SECRET_MQTT_PASSWORD
#define SECRET_MQTT_PASSWORD ""
#endif
#ifndef SECRET_API_AUTH_TOKEN
#define SECRET_API_AUTH_TOKEN ""
#endif

const char *CLOUD_SERVER_HOST = "https://carecuard-trong.onrender.com";
const char *DEVICE_ID = "CARE_S3_01";
const char *API_AUTH_TOKEN = SECRET_API_AUTH_TOKEN;
const char *AP_SSID = "SmartCare_Setup";
const char *AP_PASSWORD = SECRET_AP_PASSWORD;

WiFiClientSecure espMqttClient;
PubSubClient mqttClient(espMqttClient);
const char *MQTT_BROKER = "broker.hivemq.com";
const int MQTT_PORT = 8883;
const char *MQTT_USERNAME = SECRET_MQTT_USERNAME;
const char *MQTT_PASSWORD = SECRET_MQTT_PASSWORD;
const char *MQTT_TOPIC_PREFIX = "careguard_trong_v2";
unsigned long lastMqttTelemetry = 0;

struct HttpJob {
  char endpoint[48];
  char payload[320];
};
QueueHandle_t httpQueue = nullptr;
volatile bool httpCancelRequested = false;
volatile bool httpConfigUpdated = false;
char pendingHttpConfig[256] = {0};

#include "MAX30105.h"
#include <Adafruit_MPU6050.h>
#include <Adafruit_Sensor.h>
#include <Adafruit_BMP085.h>
#include <Adafruit_HMC5883_U.h>
#include "ble_gateway.h"

#define I2C_SDA 12
#define I2C_SCL 13
#define BUTTON_PIN 14
#define BUTTON_BOOT 0
#define TFT_BL_PIN 38
#define BUZZER_PIN 21
#define BUZZER_LEDC_CH 0

// Module: Dieu khien coi bao dong PWM
void buzzerInit() {
  pinMode(BUZZER_PIN, OUTPUT);
  digitalWrite(BUZZER_PIN, LOW);
  ledcSetup(BUZZER_LEDC_CH, 2700, 8);
  ledcAttachPin(BUZZER_PIN, BUZZER_LEDC_CH);
  ledcWrite(BUZZER_LEDC_CH, 0);
}

void buzzerTone(uint32_t freq) {
  if (freq == 0) {
    ledcWrite(BUZZER_LEDC_CH, 0);
  } else {
    ledcWriteTone(BUZZER_LEDC_CH, freq);
    ledcWrite(BUZZER_LEDC_CH, 128);
  }
}

void buzzerStop() {
  ledcWrite(BUZZER_LEDC_CH, 0);
  ledcWriteTone(BUZZER_LEDC_CH, 0);
  digitalWrite(BUZZER_PIN, LOW);
}

void buzzerDirectBeep(int durationMs) {
  ledcDetachPin(BUZZER_PIN);
  pinMode(BUZZER_PIN, OUTPUT);
  digitalWrite(BUZZER_PIN, HIGH);
  delay(durationMs);
  digitalWrite(BUZZER_PIN, LOW);
  ledcAttachPin(BUZZER_PIN, BUZZER_LEDC_CH);
}

void playChime() {
  buzzerTone(2048);
  delay(90);
  buzzerTone(2700);
  delay(120);
  buzzerTone(3100);
  delay(180);
  buzzerStop();
  buzzerDirectBeep(60);
}

#define SCREEN_WIDTH 320
#define SCREEN_HEIGHT 170

TFT_eSPI tft = TFT_eSPI();
MAX30105 particleSensor;
Adafruit_MPU6050 mpu;
Adafruit_BMP085 bmp;
Adafruit_HMC5883_Unified mag = Adafruit_HMC5883_Unified(12345);

BleGateway bleGateway;
unsigned long lastBleTelemetry = 0;
unsigned long lastHttpTelemetry = 0;

WebServer server(80);
DNSServer dnsServer;
Preferences preferences;
String savedSSID = "";
String savedPASS = "";
String savedServerIP = "";
bool isAPMode = false;
bool manualAPMode = false;
bool apAutoSuppressed = false;
bool webServerStarted = false;
bool mdnsStarted = false;
unsigned long wifiLostSince = 0;
unsigned long uiBannerUntil = 0;
int shortPressCount = 0;
unsigned long lastShortPressTime = 0;

const char *ntpServer = "pool.ntp.org";
const long gmtOffset_sec = 7 * 3600;
const int daylightOffset_sec = 0;

int currentMode = 0;
bool modeChanged = true;

bool sosScreenActive = false;
unsigned long sosStartTime = 0;

bool fallAlertActive = false;
unsigned long fallAlertStartTime = 0;
int fallCountdownSeconds = 10;
int fallCountdownRemaining = 10;
long initialStepsOnFall = 0;
String fallSensitivity = "Standard";

float fallFreeFallThreshold = 0.42;
float fallImpactThreshold = 3.50;
float fallDirectShockG = 7.00;
const unsigned long FALL_WINDOW_MIN_MS = 180;
const unsigned long FALL_WINDOW_MAX_MS = 1200;
const unsigned long FALL_REST_OBSERVE_MS = 800;
const float FALL_REST_MOTION_LIMIT = 0.85;

bool freeFallDetected = false;
unsigned long freeFallTime = 0;
bool fallCandidate = false;
unsigned long fallCandidateTime = 0;
float lastFallImpactG = 0.0;
String lastFallDetails = "FreeFall+GroundImpact";
float latestTotalG = 1.0;

const byte RATE_SIZE = 4;
byte rates[RATE_SIZE];
byte rateSpot = 0;
int beatAvg = 0;
int spo2 = 0;
bool fingerDetected = false;

const float SPO2_R_SCALE = 0.58f;
const float SPO2_OFFSET = 0.0f;

long stepCount = 0;
float stepThreshold = 1.55;
unsigned long lastStepTime = 0;
float caloriesBurned = 0.0;
String currentActivity = "NGHI NGOI";

float cachedTemp = 0.0;
int32_t cachedPress = 0;
float cachedHeadingDeg = 0.0;
unsigned long lastEnvUpdate = 0;

bool bmpFound = false;
bool mpuFound = false;
bool magFound = false;
bool maxFound = false;

unsigned long buttonPressStartTime = 0;
bool buttonIsPressed = false;

float oldHeadingDeg = -999.0;
int oldNeedleEndX = 242, oldNeedleEndY = 82;
int oldNeedleOppX = 242, oldNeedleOppY = 82;

// Module: Hien thi dong ho va cam bien moi truong (BMP180)
void displayClockEnv();
void displayHealth();
// Module: Hien thi van dong va la ban so (HMC5883L)
void displayFitness();
void displayFallAlert();
void displaySOS();
// Module: Phat hien te nga va dem buoc chan (MPU6050)
void updateMotion();
// Module: Do nhip tim va SpO2 (MAX30102 FIFO 50Hz)
void updateHealthSensors();
void updateEnvironment();
void cancelFallAlert(const char *reason, bool notifyRemote = true);
void stopSOSAlert(const char *reason, bool notifyRemote = true);
// Module: Xu ly canh bao te nga, dem nguoc va SOS
void triggerFallAlert(float impactG, const char *details);
// Module: Dong bo cau hinh nguong te nga va luu NVS
void applyFallConfig(const String &sensitivity, int countdownSec, bool saveToNvs);
void processRemoteConfigJson(const String &msg);
void httpWorkerTask(void *pvParameters);
void enqueueHttpPost(const char *endpoint, const char *jsonPayload, bool priority = false);
void sendHttpTelemetry();
void sendHttpAlert(const char *type, float gForce, const char *details);
void sendHttpCancel(const char *reason);
// Module: Truyen thong MQTT HiveMQ TLS va HTTPS nen (Core 0)
void reconnectMQTT();
void sendMqttTelemetry();
void sendMqttAlert(const char *type, float gForce, const char *details);
void sendMqttCancel(const char *reason);
void mqttCallback(char *topic, byte *payload, unsigned int length);
void startAP(bool manual = false);
void stopAP();
void setupWebServer();
void drawHeader(const char *title, uint16_t titleColor);
void drawFooter(const char *hint);

// Module: Khoi tao phan cung, cam bien va mang
void setup()
{
  Serial.begin(115200);
  Serial.println("\n==========================================");
  Serial.println("     KHOI DONG SMARTCARE PRO S3 SYSTEM      ");
  Serial.println("        Tich hop Canh bao te nga          ");
  Serial.println("==========================================");

  pinMode(BUTTON_PIN, INPUT_PULLUP);
  pinMode(BUTTON_BOOT, INPUT_PULLUP);
  buzzerInit();
  playChime();

  pinMode(TFT_BL_PIN, OUTPUT);
  digitalWrite(TFT_BL_PIN, HIGH);

  tft.init();
  tft.setRotation(1);
  tft.fillScreen(TFT_BLACK);

  tft.drawRoundRect(10, 10, 300, 150, 8, TFT_BLUE);
  tft.setTextColor(TFT_CYAN, TFT_BLACK);
  tft.drawCentreString("SMARTCARE PRO S3", 160, 35, 4);
  tft.setTextColor(TFT_YELLOW, TFT_BLACK);
  tft.drawCentreString("Dang khoi dong he thong...", 160, 75, 2);
  tft.setTextColor(TFT_LIGHTGREY, TFT_BLACK);
  tft.drawCentreString("Health Monitor & Fall Detection", 160, 105, 2);
  delay(1200);

  Wire.begin(I2C_SDA, I2C_SCL);
  Wire.setTimeOut(100);

  maxFound = particleSensor.begin(Wire, I2C_SPEED_FAST);
  if (maxFound)
  {

    particleSensor.setup(55, 4, 2, 200, 411, 4096);
    particleSensor.setPulseAmplitudeRed(65);
    particleSensor.setPulseAmplitudeIR(50);
    particleSensor.clearFIFO();
    Serial.println("[OK] MAX30102 khoi tao thanh cong (Che do Red+IR 50Hz RMS SpO2).");
  }
  else
  {
    Serial.println("[LOI] Khong tim thay MAX30102!");
  }

  mpuFound = mpu.begin();
  if (mpuFound)
  {

    mpu.setAccelerometerRange(MPU6050_RANGE_8_G);
    mpu.setFilterBandwidth(MPU6050_BAND_21_HZ);

    mpu.setI2CBypass(true);
    Wire.beginTransmission(0x68);
    Wire.write(0x37);
    Wire.write(0x02);
    Wire.endTransmission();
    Serial.println("[OK] MPU6050 khoi tao thanh cong (+/-8G, DLPF 21Hz) & bat I2C Bypass.");
  }
  else
  {
    Serial.println("[LOI] Khong tim thay MPU6050!");
  }

  delay(50);

  magFound = mag.begin();
  if (magFound)
  {
    Serial.println("[OK] HMC5883L khoi tao thanh cong.");
  }
  else
  {
    Serial.println("[LOI] Khong tim thay HMC5883L!");
  }

  bmpFound = bmp.begin();
  if (bmpFound)
  {
    Serial.println("[OK] BMP180 khoi tao thanh cong.");
  }
  else
  {
    Serial.println("[LOI] Khong tim thay BMP180!");
  }

  tft.fillScreen(TFT_BLACK);

  preferences.begin("care_wifi", false);
  savedSSID = preferences.getString("ssid", "");
  savedPASS = preferences.getString("pass", "");
  savedServerIP = preferences.getString("server", CLOUD_SERVER_HOST);
  String savedSens = preferences.getString("fall_sens", "Standard");
  int savedCountdown = preferences.getInt("alert_cd", 10);
  if (savedSSID == "")
  {
    preferences.end();
    preferences.begin("wifi", false);
    savedSSID = preferences.getString("ssid", "");
    savedPASS = preferences.getString("pass", "");
    preferences.end();
    preferences.begin("care_wifi", false);
  }

  applyFallConfig(savedSens, savedCountdown, false);

  if (savedSSID == "" && String(SECRET_DEFAULT_WIFI_SSID).length() > 0)
  {
    savedSSID = SECRET_DEFAULT_WIFI_SSID;
    savedPASS = SECRET_DEFAULT_WIFI_PASS;
    preferences.putString("ssid", savedSSID);
    preferences.putString("pass", savedPASS);
  }

  Serial.printf("[WIFI] Bat dau ket noi WiFi: '%s'...\n", savedSSID.c_str());

  tft.drawRoundRect(10, 20, 300, 130, 8, TFT_DARKGREY);
  tft.setTextColor(TFT_WHITE, TFT_BLACK);
  tft.drawCentreString("Connecting Wi-Fi...", 160, 45, 4);
  tft.setTextColor(TFT_CYAN, TFT_BLACK);
  tft.drawCentreString(savedSSID, 160, 85, 2);

  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.persistent(false);
  WiFi.setTxPower(WIFI_POWER_8_5dBm);
  WiFi.begin(savedSSID.c_str(), savedPASS.c_str());

  int wifiAttempts = 0;
  while (WiFi.status() != WL_CONNECTED && wifiAttempts < 20)
  {
    delay(500);
    wifiAttempts++;
  }

  if (WiFi.status() == WL_CONNECTED)
  {
    configTime(gmtOffset_sec, daylightOffset_sec, ntpServer);
    if (MDNS.begin("carewatch"))
    {
      MDNS.addService("http", "tcp", 80);
      mdnsStarted = true;
      Serial.println("[MDNS] Da khoi chay http://carewatch.local");
    }
    setupWebServer();
    tft.fillScreen(TFT_BLACK);
    tft.drawRoundRect(10, 20, 300, 130, 8, TFT_GREEN);
    tft.setTextColor(TFT_GREEN, TFT_BLACK);
    tft.drawCentreString("WI-FI CONNECTED!", 160, 40, 4);
    tft.setTextColor(TFT_WHITE, TFT_BLACK);
    tft.drawCentreString("IP: " + WiFi.localIP().toString(), 160, 85, 2);
    delay(1500);
  }
  else
  {
    Serial.println("[WIFI] Ket noi that bai, bat AP Mode song song (van giu toan bo chuc nang dong ho & BLE).");
    startAP();
  }

  updateEnvironment();

  httpQueue = xQueueCreate(6, sizeof(HttpJob));
  if (httpQueue != nullptr)
  {
    xTaskCreatePinnedToCore(httpWorkerTask, "HttpWorker", 8192, nullptr, 1, nullptr, 0);
  }

  espMqttClient.setInsecure();
  mqttClient.setServer(MQTT_BROKER, MQTT_PORT);
  mqttClient.setCallback(mqttCallback);
  mqttClient.setBufferSize(512);
  mqttClient.setKeepAlive(15);
  if (WiFi.status() == WL_CONNECTED)
  {
    reconnectMQTT();
  }

  bleGateway.begin(DEVICE_ID, "CareWatch_BLE");
}

// Module: Vong lap dieu phoi chinh
void loop()
{
  server.handleClient();

  if (isAPMode)
  {
    dnsServer.processNextRequest();
  }

  updateMotion();

  updateHealthSensors();

  static unsigned long lastWifiRetry = 0;
  static bool ntpConfigured = false;
  if (WiFi.status() == WL_CONNECTED)
  {
    wifiLostSince = 0;
    apAutoSuppressed = false;
    if (isAPMode && !manualAPMode && WiFi.softAPgetStationNum() == 0)
    {
      stopAP();
      Serial.println("[WIFI] Da tu dong ket noi lai Wi-Fi gia dinh & tat AP Mode!");
    }
    if (!ntpConfigured)
    {
      configTime(gmtOffset_sec, daylightOffset_sec, ntpServer);
      ntpConfigured = true;
    }
    if (!mdnsStarted && MDNS.begin("carewatch"))
    {
      MDNS.addService("http", "tcp", 80);
      mdnsStarted = true;
      Serial.println("[MDNS] Da khoi chay http://carewatch.local");
    }

    if (!mqttClient.connected())
    {
      static unsigned long lastMqttRetry = 0;
      if (millis() - lastMqttRetry > 5000)
      {
        lastMqttRetry = millis();
        reconnectMQTT();
      }
    }
    else
    {
      mqttClient.loop();
    }
  }
  else
  {
    if (wifiLostSince == 0)
    {
      wifiLostSince = millis();
    }
    else if (!isAPMode && !apAutoSuppressed && (millis() - wifiLostSince >= 15000))
    {
      Serial.println("[WIFI] Mat ket noi Wi-Fi > 15s, tu dong bat AP Mode SmartCare_Setup.");
      startAP(false);
    }

    bool clientConfiguringAP = (isAPMode && WiFi.softAPgetStationNum() > 0);
    if (!clientConfiguringAP && savedSSID.length() > 0 && millis() - lastWifiRetry > 30000)
    {
      lastWifiRetry = millis();
      Serial.printf("[WIFI] Mat ket noi Wi-Fi, dang thu ket noi lai '%s'...\n", savedSSID.c_str());
      WiFi.begin(savedSSID.c_str(), savedPASS.c_str());
    }
  }

  if (millis() - lastEnvUpdate > 3000)
  {
    updateEnvironment();
    lastEnvUpdate = millis();
  }

  if (millis() - lastBleTelemetry > 3000)
  {
    bleGateway.sendTelemetry(fingerDetected ? beatAvg : 0, fingerDetected ? spo2 : 0, cachedTemp, cachedPress, stepCount, caloriesBurned, currentActivity.c_str(), cachedHeadingDeg, 100);
    lastBleTelemetry = millis();
  }

  if (millis() - lastMqttTelemetry > 2500)
  {
    sendMqttTelemetry();
    lastMqttTelemetry = millis();
  }

  if (millis() - lastHttpTelemetry > 8000)
  {
    sendHttpTelemetry();
    lastHttpTelemetry = millis();
  }

  if (httpCancelRequested)
  {
    httpCancelRequested = false;
    if (fallAlertActive)
    {
      cancelFallAlert("Nguoi than huy tren Web", false);
    }
    else if (sosScreenActive)
    {
      stopSOSAlert("Nguoi than huy SOS tren Web", false);
    }
  }
  if (httpConfigUpdated)
  {
    httpConfigUpdated = false;
    processRemoteConfigJson(String(pendingHttpConfig));
  }

  bool btnState = (digitalRead(BUTTON_PIN) == LOW || digitalRead(BUTTON_BOOT) == LOW);
  if (btnState && !buttonIsPressed)
  {
    buttonIsPressed = true;
    buttonPressStartTime = millis();
  }
  else if (!btnState && buttonIsPressed)
  {
    unsigned long duration = millis() - buttonPressStartTime;
    buttonIsPressed = false;

    if (fallAlertActive)
    {

      cancelFallAlert("Nguoi dung nhan nut huy");
    }
    else if (sosScreenActive)
    {

      stopSOSAlert("Nguoi dung nhan nut tat SOS", true);
    }
    else if (duration >= 1500)
    {

      sosScreenActive = true;
      sosStartTime = millis();
      bleGateway.sendAlert("SOS", 0.0, "Nut bam SOS khan cap");
      sendMqttAlert("SOS", 0.0, "Nut bam SOS khan cap");
      sendHttpAlert("SOS", 0.0, "Nut bam SOS khan cap");
      Serial.println("[SOS] Kich hoat SOS khan cap bang nut bam!");
    }
    else if (duration > 50)
    {
      unsigned long nowMs = millis();
      if (nowMs - lastShortPressTime <= 1200)
      {
        shortPressCount++;
      }
      else
      {
        shortPressCount = 1;
      }
      lastShortPressTime = nowMs;

      if (shortPressCount >= 3)
      {
        shortPressCount = 0;
        if (isAPMode)
        {
          apAutoSuppressed = true;
          stopAP();
          Serial.println("[AP] Nguoi dung tat AP Mode thu cong (nhan 3 lan).");
        }
        else
        {
          apAutoSuppressed = false;
          Serial.println("[AP] Nguoi dung bat AP Mode thu cong (nhan 3 lan).");
          startAP(true);
        }
      }
      else
      {
        currentMode++;
        if (currentMode > 2)
          currentMode = 0;
        modeChanged = true;
      }
    }
  }

  if (bleGateway.hasCancelRequest())
  {
    if (fallAlertActive)
    {
      cancelFallAlert("Huy tu dien thoai qua BLE");
    }
    else if (sosScreenActive)
    {
      stopSOSAlert("Huy SOS tu dien thoai qua BLE", true);
    }
  }

  if (fallAlertActive)
  {
    server.handleClient();
    if (WiFi.status() == WL_CONNECTED && mqttClient.connected())
    {
      mqttClient.loop();
    }
    displayFallAlert();
    return;
  }

  if (sosScreenActive)
  {
    server.handleClient();
    if (WiFi.status() == WL_CONNECTED && mqttClient.connected())
    {
      mqttClient.loop();
    }
    displaySOS();
    return;
  }

  if (uiBannerUntil > 0)
  {
    if ((long)(millis() - uiBannerUntil) < 0)
    {
      return;
    }
    uiBannerUntil = 0;
    modeChanged = true;
  }

  if (modeChanged)
  {
    tft.fillScreen(TFT_BLACK);
    modeChanged = false;
    oldHeadingDeg = -999.0;
  }

  switch (currentMode)
  {
  case 0:
    displayClockEnv();
    break;
  case 1:
    displayHealth();
    break;
  case 2:
    displayFitness();
    break;
  }
}

void updateMotion()
{
  if (!mpuFound)
    return;

  sensors_event_t a, g, temp_mpu;
  mpu.getEvent(&a, &g, &temp_mpu);

  float totalG = sqrt(a.acceleration.x * a.acceleration.x + a.acceleration.y * a.acceleration.y + a.acceleration.z * a.acceleration.z) / 9.81;
  latestTotalG = totalG;

  if (!fallAlertActive && !sosScreenActive)
  {

    if (fallCandidate)
    {
      unsigned long timeSinceImpact = millis() - fallCandidateTime;
      float devFrom1G = abs(totalG - 1.0);

      if (timeSinceImpact <= 150 && totalG > lastFallImpactG)
      {
        lastFallImpactG = totalG;
      }

      if (timeSinceImpact > 150)
      {
        if (devFrom1G > FALL_REST_MOTION_LIMIT || totalG > 2.10)
        {
          Serial.printf("[FALL] Phat hien dang lac thiet bi lien tuc (dev=%.2fG, G=%.2fG) -> HUY BO (khong phai te nga)!\n", devFrom1G, totalG);
          fallCandidate = false;
          freeFallDetected = false;
          return;
        }
      }

      if (timeSinceImpact >= FALL_REST_OBSERVE_MS)
      {
        Serial.printf("[FALL] >> XAC NHAN TE NGA THAT SU (dinh va dap %.2fG, nam bat dong) -> KICH HOAT! <<\n", lastFallImpactG);
        fallCandidate = false;
        freeFallDetected = false;
        triggerFallAlert(lastFallImpactG, lastFallDetails.c_str());
        return;
      }
    }
    else
    {

      if (totalG < fallFreeFallThreshold)
      {
        if (!freeFallDetected)
        {
          freeFallDetected = true;
          freeFallTime = millis();
          Serial.printf("[FALL] Phat hien bat dau roi: %.2fG\n", totalG);
        }
      }

      float currentImpactThreshold = (currentActivity == "CHAY BO") ? max(3.50f, fallImpactThreshold + 0.80f) : fallImpactThreshold;
      float currentDirectShockG    = (currentActivity == "CHAY BO") ? max(4.50f, fallDirectShockG) : fallDirectShockG;

      if (freeFallDetected)
      {
        unsigned long timeSinceDrop = millis() - freeFallTime;
        if (timeSinceDrop >= FALL_WINDOW_MIN_MS && timeSinceDrop <= FALL_WINDOW_MAX_MS)
        {
          if (totalG >= currentImpactThreshold)
          {
            freeFallDetected = false;
            fallCandidate = true;
            fallCandidateTime = millis();
            lastFallImpactG = totalG;
            lastFallDetails = "FreeFall+GroundImpact";
            Serial.printf("[FALL] Phat hien va cham: %.2fG (nguong %.2fG, sau roi %lums) -> Xac minh bat dong...\n", totalG, currentImpactThreshold, timeSinceDrop);
          }
        }
        else if (timeSinceDrop > FALL_WINDOW_MAX_MS)
        {
          freeFallDetected = false;
        }
      }

      if (!fallCandidate && totalG >= currentDirectShockG)
      {
        freeFallDetected = false;
        fallCandidate = true;
        fallCandidateTime = millis();
        lastFallImpactG = totalG;
        lastFallDetails = "DirectHighImpact";
        Serial.printf("[FALL] Phat hien va dap truc tiep: %.2fG (nguong %.2fG) -> Xac minh bat dong...\n", totalG, currentDirectShockG);
      }
    }
  }

  static int consecutiveFastSteps = 0;
  static int walkCandidateSteps = 0;

  if (fallAlertActive)
  {
    if (totalG > 1.30 && totalG < 2.60 && (millis() - lastStepTime) > 380)
    {
      unsigned long interval = millis() - lastStepTime;
      lastStepTime = millis();
      stepCount++;
      long stepsTaken = stepCount - initialStepsOnFall;
      Serial.printf("[FALL] Phat hien buoc di khi dang canh bao: buoc %ld (can 2, dt=%lums)\n", stepsTaken, interval);

      if (stepsTaken >= 2)
      {
        cancelFallAlert("Tu dong phuc hoi (da dung day di bo)");
      }
    }
  }

  else if (!fallCandidate && totalG > stepThreshold)
  {
    unsigned long interval = millis() - lastStepTime;

    if (interval >= 240)
    {
      if (interval <= 2000)
      {
        walkCandidateSteps++;
      }
      else
      {

        walkCandidateSteps = 1;
        consecutiveFastSteps = 0;
      }

      lastStepTime = millis();

      if (walkCandidateSteps >= 3)
      {
        stepCount++;

        if (interval < 390 && totalG >= 2.20)
        {
          consecutiveFastSteps++;
          if (consecutiveFastSteps >= 4)
          {
            currentActivity = "CHAY BO";
            caloriesBurned += 0.06;
          }
          else
          {
            currentActivity = "DI BO";
            caloriesBurned += 0.05;
          }
        }
        else
        {
          consecutiveFastSteps = 0;
          currentActivity = "DI BO";
          caloriesBurned += 0.05;
        }
      }
    }
  }

  if (millis() - lastStepTime > 2500)
  {
    currentActivity = "NGHI NGOI";
    consecutiveFastSteps = 0;
    walkCandidateSteps = 0;
  }
}

void applyFallConfig(const String &sensitivity, int countdownSec, bool saveToNvs)
{
  if (sensitivity == "High")
  {
    fallSensitivity = "High";
    fallFreeFallThreshold = 0.52;
    fallImpactThreshold = 2.90;
    fallDirectShockG = 5.80;
  }
  else if (sensitivity == "Low")
  {
    fallSensitivity = "Low";
    fallFreeFallThreshold = 0.35;
    fallImpactThreshold = 4.20;
    fallDirectShockG = 8.00;
  }
  else
  {
    fallSensitivity = "Standard";
    fallFreeFallThreshold = 0.42;
    fallImpactThreshold = 3.50;
    fallDirectShockG = 7.00;
  }

  if (countdownSec >= 5 && countdownSec <= 60)
  {
    fallCountdownSeconds = countdownSec;
  }

  if (saveToNvs)
  {
    preferences.putString("fall_sens", fallSensitivity);
    preferences.putInt("alert_cd", fallCountdownSeconds);
  }

  Serial.printf("[CONFIG] Cap nhat nguong te nga: %s (FF<%.2fG, Impact>=%.2fG, Shock>=%.2fG, Countdown=%ds)\n",
                fallSensitivity.c_str(), fallFreeFallThreshold, fallImpactThreshold, fallDirectShockG, fallCountdownSeconds);
}

void processRemoteConfigJson(const String &msg)
{
  String nextSens = fallSensitivity;
  int nextCd = fallCountdownSeconds;

  if (msg.indexOf("\"High\"") >= 0)
    nextSens = "High";
  else if (msg.indexOf("\"Low\"") >= 0)
    nextSens = "Low";
  else if (msg.indexOf("\"Standard\"") >= 0)
    nextSens = "Standard";

  int cdIdx = msg.indexOf("\"alertCountdownSec\"");
  if (cdIdx >= 0)
  {
    int colonIdx = msg.indexOf(':', cdIdx);
    if (colonIdx > 0)
    {
      int parsed = msg.substring(colonIdx + 1).toInt();
      if (parsed >= 5 && parsed <= 60)
      {
        nextCd = parsed;
      }
    }
  }

  applyFallConfig(nextSens, nextCd, true);
}

void triggerFallAlert(float impactG, const char *details)
{
  fallAlertActive = true;
  fallAlertStartTime = millis();
  initialStepsOnFall = stepCount;
  fallCountdownRemaining = fallCountdownSeconds;
  tft.fillScreen(TFT_RED);

  bleGateway.sendAlert("FALL", impactG, details);
  sendMqttAlert("FALL", impactG, details);
  sendHttpAlert("FALL", impactG, details);
}

void cancelFallAlert(const char *reason, bool notifyRemote)
{
  fallAlertActive = false;
  buzzerStop();
  Serial.printf("[FALL] Da huy canh bao te nga: %s\n", reason);

  if (notifyRemote)
  {

    bleGateway.sendCancelAlert(reason);
    sendMqttCancel(reason);
    sendHttpCancel(reason);
  }

  tft.fillScreen(TFT_BLACK);
  tft.drawRoundRect(10, 25, 300, 120, 8, TFT_GREEN);
  tft.setTextColor(TFT_GREEN, TFT_BLACK);
  tft.drawCentreString("DA HUY CANH BAO", 160, 50, 4);
  tft.setTextColor(TFT_WHITE, TFT_BLACK);
  tft.drawCentreString(reason, 160, 95, 2);
  uiBannerUntil = millis() + 800;
  oldHeadingDeg = -999.0;
}

void stopSOSAlert(const char *reason, bool notifyRemote)
{
  sosScreenActive = false;
  buzzerStop();
  Serial.printf("[SOS] Da tat SOS & coi bao dong: %s\n", reason);

  if (notifyRemote)
  {
    bleGateway.sendCancelAlert(reason);
    sendMqttCancel(reason);
    sendHttpCancel(reason);
  }

  tft.fillScreen(TFT_BLACK);
  modeChanged = true;
  oldHeadingDeg = -999.0;
}

void updateEnvironment()
{
  if (bmpFound)
  {
    cachedTemp = bmp.readTemperature();
    cachedPress = bmp.readPressure();
  }
  if (magFound)
  {
    sensors_event_t event;
    mag.getEvent(&event);
    float heading = atan2(-event.magnetic.y, -event.magnetic.x);
    if (heading < 0)
      heading += 2 * PI;
    float headingDegrees = heading * 180.0 / PI;

    const float COMPASS_OFFSET_DEG = 45.0;
    headingDegrees += COMPASS_OFFSET_DEG;
    if (headingDegrees < 0)
      headingDegrees += 360.0;
    if (headingDegrees >= 360.0)
      headingDegrees -= 360.0;

    cachedHeadingDeg = headingDegrees;
  }
}

String extractJsonStringField(const String &json, const char *key)
{
  String pattern = "\"" + String(key) + "\"";
  int keyIdx = json.indexOf(pattern);
  if (keyIdx < 0) return "";
  int colonIdx = json.indexOf(':', keyIdx + pattern.length());
  if (colonIdx < 0) return "";
  int q1 = json.indexOf('"', colonIdx + 1);
  if (q1 < 0) return "";
  int q2 = json.indexOf('"', q1 + 1);
  if (q2 < 0) return "";
  return json.substring(q1 + 1, q2);
}

String normalizeServerBaseUrl(const String &rawHost)
{
  String host = rawHost;
  host.trim();
  if (host.length() == 0)
  {
    host = String(CLOUD_SERVER_HOST);
  }
  else if (!host.startsWith("http://") && !host.startsWith("https://"))
  {
    host = "http://" + host;
    if (host.indexOf(':', 7) < 0 && host.indexOf('/', 7) < 0)
    {
      host += ":5000";
    }
  }
  while (host.endsWith("/"))
  {
    host.remove(host.length() - 1);
  }
  return host;
}

void mqttCallback(char *topic, byte *payload, unsigned int length)
{
  String msg = "";
  msg.reserve(length + 1);
  for (unsigned int i = 0; i < length; i++)
  {
    msg += (char)payload[i];
  }
  Serial.printf("[MQTT] Nhan lenh tren topic [%s]: %s\n", topic, msg.c_str());

  String action = extractJsonStringField(msg, "action");
  if (action == "UPDATE_CONFIG")
  {
    processRemoteConfigJson(msg);
    return;
  }

  if (action == "CANCEL_ALERT" || action == "cancel_sos" || action == "CANCEL")
  {
    if (fallAlertActive)
    {
      cancelFallAlert("Nguoi than huy tren Web qua MQTT", false);
    }
    else if (sosScreenActive)
    {
      stopSOSAlert("Nguoi than huy SOS qua MQTT", false);
    }
  }
}

void reconnectMQTT()
{
  if (WiFi.status() != WL_CONNECTED) return;
  if (!mqttClient.connected())
  {
    String clientId = "CareWatch_" + String((uint32_t)ESP.getEfuseMac(), HEX);
    String lwtTopic = String(MQTT_TOPIC_PREFIX) + "/smartwatch/" + String(DEVICE_ID) + "/lwt";
    String lwtPayload = "{\"deviceId\":\"" + String(DEVICE_ID) + "\",\"status\":\"OFFLINE\",\"reason\":\"MQTT_LWT_UNEXPECTED_DISCONNECT\"}";

    Serial.printf("[MQTT] Dang ket noi HiveMQ TLS (%s:%d)...\n", MQTT_BROKER, MQTT_PORT);

    const char *mqttUser = (MQTT_USERNAME[0] != '\0') ? MQTT_USERNAME : nullptr;
    const char *mqttPass = (MQTT_PASSWORD[0] != '\0') ? MQTT_PASSWORD : nullptr;

    if (mqttClient.connect(clientId.c_str(), mqttUser, mqttPass, lwtTopic.c_str(), 1, true, lwtPayload.c_str()))
    {
      Serial.println("[MQTT] >> DA KET NOI HIVEMQ TLS 8883 + LWT THANH CONG! <<");

      String birthPayload = "{\"deviceId\":\"" + String(DEVICE_ID) + "\",\"status\":\"ONLINE\"}";
      mqttClient.publish(lwtTopic.c_str(), birthPayload.c_str(), true);

      String ctrlTopic = String(MQTT_TOPIC_PREFIX) + "/smartwatch/" + String(DEVICE_ID) + "/control";
      mqttClient.subscribe(ctrlTopic.c_str(), 1);
    }
    else
    {
      Serial.printf("[MQTT] Ket noi HiveMQ TLS that bai, rc=%d. Thu lai sau.\n", mqttClient.state());
    }
  }
}

void sendMqttTelemetry()
{
  if (!mqttClient.connected()) return;

  char json[300];
  char topic[96];
  IPAddress ip = WiFi.localIP();
  snprintf(json, sizeof(json),
           "{\"deviceId\":\"%s\",\"ip\":\"%u.%u.%u.%u\",\"bpm\":%d,\"spo2\":%d,\"finger\":%s,\"temp\":%.1f,\"press\":%ld,\"steps\":%ld,\"calo\":%.1f,\"act\":\"%s\",\"heading\":%.1f,\"battery\":100}",
           DEVICE_ID, ip[0], ip[1], ip[2], ip[3],
           fingerDetected ? beatAvg : 0, fingerDetected ? spo2 : 0,
           fingerDetected ? "true" : "false", cachedTemp, (long)cachedPress,
           stepCount, caloriesBurned, currentActivity.c_str(), cachedHeadingDeg);
  snprintf(topic, sizeof(topic), "%s/smartwatch/%s/telemetry", MQTT_TOPIC_PREFIX, DEVICE_ID);
  mqttClient.publish(topic, json);
  Serial.printf("[MQTT] Telemetry OK | BPM: %d | SpO2: %d%% | Temp: %.1f C\n", fingerDetected ? beatAvg : 0, fingerDetected ? spo2 : 0, cachedTemp);
}

void sendMqttAlert(const char *type, float gForce, const char *details)
{
  if (!mqttClient.connected()) return;

  char json[240];
  char topic[96];
  snprintf(json, sizeof(json),
           "{\"deviceId\":\"%s\",\"type\":\"%s\",\"gForce\":%.2f,\"details\":\"%s\"}",
           DEVICE_ID, type, gForce, details);
  snprintf(topic, sizeof(topic), "%s/smartwatch/%s/alert", MQTT_TOPIC_PREFIX, DEVICE_ID);
  mqttClient.publish(topic, json);
  Serial.printf("[MQTT] Phat canh bao %s (%.2fG) thanh cong qua HiveMQ TLS!\n", type, gForce);
}

void sendMqttCancel(const char *reason)
{
  if (!mqttClient.connected()) return;

  char json[200];
  char topic[96];
  snprintf(json, sizeof(json),
           "{\"deviceId\":\"%s\",\"type\":\"CANCEL\",\"reason\":\"%s\"}",
           DEVICE_ID, reason);
  snprintf(topic, sizeof(topic), "%s/smartwatch/%s/alert", MQTT_TOPIC_PREFIX, DEVICE_ID);
  mqttClient.publish(topic, json);
  Serial.println("[MQTT] Phat tin hieu huy canh bao thanh cong qua HiveMQ TLS!");
}

void enqueueHttpPost(const char *endpoint, const char *jsonPayload, bool priority)
{
  if (WiFi.status() != WL_CONNECTED || httpQueue == nullptr || !jsonPayload) return;

  HttpJob job;
  strncpy(job.endpoint, endpoint, sizeof(job.endpoint) - 1);
  job.endpoint[sizeof(job.endpoint) - 1] = '\0';
  strncpy(job.payload, jsonPayload, sizeof(job.payload) - 1);
  job.payload[sizeof(job.payload) - 1] = '\0';

  if (priority)
  {
    if (xQueueSendToFront(httpQueue, &job, 0) != pdTRUE)
    {
      HttpJob dropped;
      xQueueReceive(httpQueue, &dropped, 0);
      xQueueSendToFront(httpQueue, &job, 0);
    }
  }
  else
  {
    xQueueSend(httpQueue, &job, 0);
  }
}

void httpWorkerTask(void *pvParameters)
{
  HttpJob job;
  for (;;)
  {
    if (xQueueReceive(httpQueue, &job, portMAX_DELAY) == pdTRUE)
    {
      if (WiFi.status() != WL_CONNECTED)
      {
        continue;
      }

      String baseHost = normalizeServerBaseUrl(savedServerIP);
      String url = baseHost + String(job.endpoint);

      HTTPClient http;
      http.setTimeout(3500);
      bool started = false;
      WiFiClientSecure secureClient;
      WiFiClient plainClient;

      if (url.startsWith("https://"))
      {
        secureClient.setInsecure();
        started = http.begin(secureClient, url);
      }
      else
      {
        started = http.begin(plainClient, url);
      }

      if (started)
      {
        http.addHeader("Content-Type", "application/json");
        if (API_AUTH_TOKEN[0] != '\0')
        {
          http.addHeader("X-API-Key", API_AUTH_TOKEN);
        }
        int httpCode = http.POST(String(job.payload));
        if (httpCode == 200)
        {
          String response = http.getString();
          String cmdAction = extractJsonStringField(response, "action");
          if (cmdAction == "CANCEL_ALERT")
          {
            httpCancelRequested = true;
          }
          else if (cmdAction == "UPDATE_CONFIG")
          {
            strncpy(pendingHttpConfig, response.c_str(), sizeof(pendingHttpConfig) - 1);
            pendingHttpConfig[sizeof(pendingHttpConfig) - 1] = '\0';
            httpConfigUpdated = true;
          }
        }
        http.end();
        secureClient.stop();
        plainClient.stop();
      }
    }
    vTaskDelay(pdMS_TO_TICKS(10));
  }
}

void sendHttpTelemetry()
{
  if (WiFi.status() != WL_CONNECTED) return;

  char json[300];
  IPAddress ip = WiFi.localIP();
  snprintf(json, sizeof(json),
           "{\"deviceId\":\"%s\",\"ip\":\"%u.%u.%u.%u\",\"bpm\":%d,\"spo2\":%d,\"finger\":%s,\"temp\":%.1f,\"press\":%ld,\"steps\":%ld,\"calo\":%.1f,\"act\":\"%s\",\"heading\":%.1f,\"battery\":100}",
           DEVICE_ID, ip[0], ip[1], ip[2], ip[3],
           fingerDetected ? beatAvg : 0, fingerDetected ? spo2 : 0,
           fingerDetected ? "true" : "false", cachedTemp, (long)cachedPress,
           stepCount, caloriesBurned, currentActivity.c_str(), cachedHeadingDeg);
  enqueueHttpPost("/api/telemetry", json, false);
}

void sendHttpAlert(const char *type, float gForce, const char *details)
{
  if (WiFi.status() != WL_CONNECTED) return;

  char json[240];
  snprintf(json, sizeof(json),
           "{\"deviceId\":\"%s\",\"type\":\"%s\",\"gForce\":%.2f,\"details\":\"%s\"}",
           DEVICE_ID, type, gForce, details);
  enqueueHttpPost("/api/alerts", json, true);
}

void sendHttpCancel(const char *reason)
{
  if (WiFi.status() != WL_CONNECTED) return;

  char json[200];
  snprintf(json, sizeof(json),
           "{\"deviceId\":\"%s\",\"reason\":\"%s\"}",
           DEVICE_ID, reason);
  enqueueHttpPost("/api/alerts/cancel", json, true);
}

void displayFallAlert()
{
  int elapsed = (millis() - fallAlertStartTime) / 1000;
  fallCountdownRemaining = fallCountdownSeconds - elapsed;

  if (fallCountdownRemaining <= 0)
  {
    fallAlertActive = false;
    sosScreenActive = true;
    sosStartTime = millis();
    buzzerStop();
    tft.fillScreen(TFT_BLACK);
    Serial.println("[FALL] >> HET GIO DEM NGUOC! KICH HOAT SOS NGUY CAP! <<");
    return;
  }

  if ((millis() / 200) % 2 == 0) {
    buzzerTone(2400);
  } else {
    buzzerTone(3200);
  }

  static unsigned long lastBlink = 0;
  static bool blinkState = false;
  static int lastDrawnCountdown = -1;
  bool needsRedraw = false;

  if (millis() - lastBlink > 300)
  {
    lastBlink = millis();
    blinkState = !blinkState;
    tft.fillScreen(blinkState ? TFT_RED : TFT_MAROON);
    needsRedraw = true;
  }
  else if (fallCountdownRemaining != lastDrawnCountdown)
  {

    uint16_t bg = blinkState ? TFT_RED : TFT_MAROON;
    tft.fillRect(90, 48, 140, 52, bg);
    needsRedraw = true;
  }

  if (needsRedraw)
  {
    lastDrawnCountdown = fallCountdownRemaining;
    uint16_t currentBg = blinkState ? TFT_RED : TFT_MAROON;

    tft.setTextColor(TFT_WHITE, currentBg);
    tft.drawCentreString("! PHAT HIEN TE NGA !", 160, 15, 4);

    char buf[32];
    sprintf(buf, "%d", fallCountdownRemaining > 0 ? fallCountdownRemaining : 0);
    tft.setTextColor(TFT_YELLOW, currentBg);
    tft.drawCentreString(buf, 160, 50, 7);

    tft.setTextColor(TFT_WHITE, currentBg);
    tft.drawCentreString("giay truoc khi gui SOS", 160, 102, 2);

    tft.drawFastHLine(20, 126, 280, TFT_YELLOW);
    tft.setTextColor(TFT_WHITE, currentBg);
    tft.drawCentreString("Nhan nut de HUY | Di tiep de bo qua", 160, 136, 2);
  }
}

void displaySOS()
{

  if ((millis() / 150) % 2 == 0) {
    buzzerTone(1200);
  } else {
    buzzerTone(1800);
  }

  static unsigned long lastStrobe = 0;
  static bool strobe = false;
  if (millis() - lastStrobe > 400)
  {
    lastStrobe = millis();
    strobe = !strobe;
    uint16_t fgColor = strobe ? TFT_WHITE : TFT_RED;
    uint16_t bgColor = strobe ? TFT_RED : TFT_BLACK;
    tft.fillScreen(bgColor);

    tft.setTextColor(fgColor, bgColor);
    tft.drawCentreString("! BAO DONG SOS !", 160, 20, 4);
    tft.drawCentreString("CANH BAO KHAN CAP", 160, 60, 4);

    tft.setTextColor(TFT_YELLOW, bgColor);
    tft.drawCentreString("Da phat tin hieu tro giup", 160, 105, 2);

    tft.setTextColor(TFT_WHITE, bgColor);
    tft.drawCentreString("Nhan nut de RESET he thong", 160, 135, 2);
  }
}

void drawHeader(const char *title, uint16_t titleColor)
{
  tft.setTextDatum(TL_DATUM);
  tft.setTextColor(titleColor, TFT_BLACK);
  tft.drawString(title, 10, 5, 2);

  tft.fillRect(240, 2, 76, 20, TFT_BLACK);
  if (isAPMode && WiFi.status() == WL_CONNECTED)
  {
    tft.setTextColor(TFT_YELLOW, TFT_BLACK);
    tft.drawString("AP+WIFI", 248, 5, 2);
  }
  else if (WiFi.status() == WL_CONNECTED)
  {
    tft.setTextColor(TFT_GREEN, TFT_BLACK);
    tft.drawString("WIFI", 270, 5, 2);
  }
  else if (isAPMode)
  {
    tft.setTextColor(TFT_YELLOW, TFT_BLACK);
    tft.drawString("AP MODE", 248, 5, 2);
  }
  else if (bleGateway.isConnected())
  {
    tft.setTextColor(TFT_CYAN, TFT_BLACK);
    tft.drawString("BLE 4G", 255, 5, 2);
  }
  else
  {
    tft.setTextColor(TFT_DARKGREY, TFT_BLACK);
    tft.drawString("OFFLINE", 250, 5, 2);
  }

  tft.drawFastHLine(10, 25, 300, TFT_DARKGREY);
}

void drawFooter(const char *hint)
{
  tft.drawFastHLine(10, 148, 300, TFT_NAVY);
  tft.setTextColor(TFT_LIGHTGREY, TFT_BLACK);
  tft.drawCentreString(hint, 160, 152, 1);
}

void displayClockEnv()
{
  static unsigned long lastClockDraw = 0;
  if (millis() - lastClockDraw < 250) return;
  lastClockDraw = millis();

  drawHeader("CAREWATCH | DONG HO", TFT_CYAN);

  struct tm timeinfo;
  char timeBuf[16] = "--:--";
  char dateBuf[32] = "Dang cap nhat gio...";

  if (getLocalTime(&timeinfo, 50))
  {
    strftime(timeBuf, sizeof(timeBuf), "%H:%M", &timeinfo);
    strftime(dateBuf, sizeof(dateBuf), "%A, %d/%m/%Y", &timeinfo);
  }

  tft.fillRect(40, 30, 240, 65, TFT_BLACK);
  tft.setTextColor(TFT_WHITE, TFT_BLACK);
  tft.drawCentreString(timeBuf, 160, 30, 7);
  tft.setTextColor(TFT_LIGHTGREY, TFT_BLACK);
  tft.drawCentreString(dateBuf, 160, 80, 2);

  tft.drawFastHLine(20, 100, 280, TFT_DARKGREY);

  tft.fillRect(10, 105, 145, 40, TFT_BLACK);
  tft.drawRoundRect(10, 105, 145, 40, 4, TFT_NAVY);

  char envBuf[32];
  tft.setTextColor(TFT_ORANGE, TFT_BLACK);
  sprintf(envBuf, "Nhiet: %.1f C", cachedTemp);
  tft.drawString(envBuf, 18, 110, 2);

  tft.setTextColor(TFT_CYAN, TFT_BLACK);
  sprintf(envBuf, "Ap suat: %d hPa", (int)(cachedPress / 100));
  tft.drawString(envBuf, 18, 126, 2);

  tft.fillRect(165, 105, 145, 40, TFT_BLACK);
  tft.drawRoundRect(165, 105, 145, 40, 4, TFT_NAVY);

  uint16_t actColor = (currentActivity == "CHAY BO") ? TFT_RED : ((currentActivity == "DI BO") ? TFT_GREEN : TFT_LIGHTGREY);
  tft.setTextColor(actColor, TFT_BLACK);
  sprintf(envBuf, "HD: %s", currentActivity.c_str());
  tft.drawString(envBuf, 173, 110, 2);

  tft.setTextColor(TFT_YELLOW, TFT_BLACK);
  sprintf(envBuf, "Calo: %.1f kcal", caloriesBurned);
  tft.drawString(envBuf, 173, 126, 2);

  drawFooter("Nhan: Chuyen trang | Giu >1.5s: SOS");
}

void updateHealthSensors()
{
  if (!maxFound)
    return;

  particleSensor.check();

  static float dcIR = 0.0f;
  static float dcRed = 0.0f;
  static float acIRSmooth = 0.0f;
  static float acRedSmooth = 0.0f;
  static float acEnv = 40.0f;
  static float sumSqIR = 0.0f;
  static float sumSqRed = 0.0f;
  static int sampleCountInBeat = 0;
  static bool beatState = false;
  static unsigned long lastBeatCustom = 0;
  static unsigned long fingerStartTime = 0;
  static byte rateCount = 0;

  int processed = 0;
  while (particleSensor.available() && processed < 8)
  {
    uint32_t irValue = particleSensor.getFIFOIR();
    uint32_t redValue = particleSensor.getFIFORed();
    particleSensor.nextSample();
    processed++;

    fingerDetected = (irValue > 10000);

    if (!fingerDetected)
    {
      dcIR = 0.0f;
      dcRed = 0.0f;
      acIRSmooth = 0.0f;
      acRedSmooth = 0.0f;
      acEnv = 40.0f;
      sumSqIR = 0.0f;
      sumSqRed = 0.0f;
      sampleCountInBeat = 0;
      beatState = false;
      fingerStartTime = 0;
      beatAvg = 0;
      spo2 = 0;
      rateSpot = 0;
      rateCount = 0;
      for (byte x = 0; x < RATE_SIZE; x++)
        rates[x] = 0;
      continue;
    }

    if (dcIR <= 0.0f || dcRed <= 0.0f)
    {
      dcIR = (float)irValue;
      dcRed = (float)redValue;
      acIRSmooth = 0.0f;
      acRedSmooth = 0.0f;
      acEnv = 40.0f;
      sumSqIR = 0.0f;
      sumSqRed = 0.0f;
      sampleCountInBeat = 0;
      fingerStartTime = millis();
      lastBeatCustom = millis();
      continue;
    }

    dcIR = dcIR * 0.985f + (float)irValue * 0.015f;
    dcRed = dcRed * 0.985f + (float)redValue * 0.015f;

    float acIR = (float)irValue - dcIR;
    float acRed = (float)redValue - dcRed;

    acIRSmooth = acIRSmooth * 0.70f + acIR * 0.30f;
    acRedSmooth = acRedSmooth * 0.70f + acRed * 0.30f;

    float absAc = fabsf(acIRSmooth);
    if (absAc > acEnv)
      acEnv = absAc;
    else
      acEnv = acEnv * 0.985f;
    if (acEnv < 30.0f)
      acEnv = 30.0f;

    sumSqIR += acIRSmooth * acIRSmooth;
    sumSqRed += acRedSmooth * acRedSmooth;
    sampleCountInBeat++;

    if (sampleCountInBeat > 150)
    {
      sumSqIR = 0.0f;
      sumSqRed = 0.0f;
      sampleCountInBeat = 0;
    }

    float highThresh = max(25.0f, acEnv * 0.35f);
    float lowThresh = -max(15.0f, acEnv * 0.20f);

    if (acIRSmooth > highThresh && !beatState)
    {
      beatState = true;
      unsigned long nowMs = millis();
      long delta = nowMs - lastBeatCustom;
      lastBeatCustom = nowMs;

      if (delta > 320 && delta < 1350)
      {
        float bpm = 60000.0f / (float)delta;
        rates[rateSpot++] = (byte)bpm;
        rateSpot %= RATE_SIZE;
        if (rateCount < RATE_SIZE)
          rateCount++;
        beatAvg = 0;
        for (byte x = 0; x < rateCount; x++)
          beatAvg += rates[x];
        beatAvg /= rateCount;

        if ((nowMs - fingerStartTime > 1500) && sampleCountInBeat >= 6 && dcIR > 10000.0f && dcRed > 10000.0f)
        {
          float rmsIR = sqrtf(sumSqIR / (float)sampleCountInBeat);
          float rmsRed = sqrtf(sumSqRed / (float)sampleCountInBeat);

          if (rmsIR > 5.0f && rmsRed > 2.0f)
          {

            float R_raw = (rmsRed / dcRed) / (rmsIR / dcIR);

            float R_cal = R_raw * SPO2_R_SCALE;

            if (R_cal > 0.15f && R_cal < 1.50f)
            {

              float rawSpO2 = -45.060f * R_cal * R_cal + 30.354f * R_cal + 94.845f + SPO2_OFFSET;
              int calculatedSpO2 = constrain((int)roundf(rawSpO2), 50, 100);

              if (spo2 <= 0)
                spo2 = calculatedSpO2;
              else
                spo2 = (spo2 * 3 + calculatedSpO2) / 4;

              Serial.printf("[PPG] BPM=%d | R_raw=%.3f | R_cal=%.3f | SpO2=%d%%\n",
                            beatAvg, R_raw, R_cal, spo2);
            }
          }
        }
      }

      sumSqIR = 0.0f;
      sumSqRed = 0.0f;
      sampleCountInBeat = 0;
    }
    else if (acIRSmooth < lowThresh)
    {
      beatState = false;
    }
  }
}

void displayHealth()
{
  drawHeader("CAREWATCH | SINH HIEU", TFT_MAGENTA);

  if (!maxFound)
  {
    tft.fillRect(10, 35, 300, 110, TFT_BLACK);
    tft.setTextColor(TFT_RED, TFT_BLACK);
    tft.drawCentreString("LOI CAM BIEN MAX30102", 160, 75, 4);
    drawFooter("Kiem tra day noi I2C (0x57)");
    return;
  }

  static unsigned long lastHealthDraw = 0;
  if (millis() - lastHealthDraw > 300)
  {
    lastHealthDraw = millis();

    if (!fingerDetected)
    {

      tft.fillRect(10, 30, 300, 115, TFT_BLACK);
      tft.drawRoundRect(20, 45, 280, 85, 6, TFT_NAVY);
      tft.setTextColor(TFT_YELLOW, TFT_BLACK);
      tft.drawCentreString("CHUA CO NGON TAY", 160, 60, 4);
      tft.setTextColor(TFT_LIGHTGREY, TFT_BLACK);
      tft.drawCentreString("Vui long dat ngon tay len cam bien", 160, 95, 2);
    }
    else
    {

      tft.fillRect(10, 32, 145, 112, TFT_BLACK);
      tft.drawRoundRect(10, 32, 145, 112, 6, TFT_MAROON);
      tft.setTextColor(TFT_PINK, TFT_BLACK);
      tft.drawCentreString("NHIP TIM", 82, 38, 2);

      char valBuf[16];
      if (beatAvg > 0)
        sprintf(valBuf, "%d", beatAvg);
      else
        sprintf(valBuf, "--");
      tft.setTextColor(TFT_WHITE, TFT_BLACK);
      tft.drawCentreString(valBuf, 82, 58, 7);
      tft.setTextColor(TFT_LIGHTGREY, TFT_BLACK);
      tft.drawCentreString("BPM", 82, 112, 2);

      tft.fillRect(165, 32, 145, 112, TFT_BLACK);
      tft.drawRoundRect(165, 32, 145, 112, 6, TFT_DARKCYAN);
      tft.setTextColor(TFT_CYAN, TFT_BLACK);
      tft.drawCentreString("OXY MAU", 237, 38, 2);

      if (spo2 > 0)
        sprintf(valBuf, "%d%%", spo2);
      else
        sprintf(valBuf, "--%%");
      tft.setTextColor(TFT_WHITE, TFT_BLACK);
      tft.drawCentreString(valBuf, 237, 58, 7);
      tft.setTextColor(TFT_LIGHTGREY, TFT_BLACK);
      tft.drawCentreString("SpO2", 237, 112, 2);
    }

    drawFooter("Nhan: Chuyen trang | Giu >1.5s: SOS");
  }
}

void displayFitness()
{
  static unsigned long lastFitnessDraw = 0;
  if (millis() - lastFitnessDraw < 100) return;
  lastFitnessDraw = millis();

  drawHeader("CAREWATCH | VAN DONG", TFT_ORANGE);

  char buf[32];

  tft.fillRect(10, 32, 150, 32, TFT_BLACK);
  tft.drawRoundRect(10, 32, 150, 32, 4, TFT_NAVY);
  tft.setTextColor(TFT_CYAN, TFT_BLACK);
  tft.drawString("BUOC:", 16, 40, 2);
  sprintf(buf, "%ld", stepCount);
  tft.setTextColor(TFT_WHITE, TFT_BLACK);
  tft.drawString(buf, 75, 40, 2);

  tft.fillRect(10, 68, 150, 32, TFT_BLACK);
  tft.drawRoundRect(10, 68, 150, 32, 4, TFT_NAVY);
  tft.setTextColor(TFT_GREEN, TFT_BLACK);
  tft.drawString("CALO:", 16, 76, 2);
  sprintf(buf, "%.1f kcal", caloriesBurned);
  tft.setTextColor(TFT_WHITE, TFT_BLACK);
  tft.drawString(buf, 75, 76, 2);

  tft.fillRect(10, 104, 150, 38, TFT_BLACK);
  tft.drawRoundRect(10, 104, 150, 38, 4, TFT_NAVY);
  uint16_t actColor = (currentActivity == "CHAY BO") ? TFT_RED : ((currentActivity == "DI BO") ? TFT_GREEN : TFT_LIGHTGREY);
  tft.setTextColor(actColor, TFT_BLACK);
  sprintf(buf, "TT: %s", currentActivity.c_str());
  tft.drawString(buf, 16, 114, 2);

  const int cx = 240;
  const int cy = 84;
  const int radius = 34;

  if (magFound)
  {
    sensors_event_t event;
    mag.getEvent(&event);

    float heading = atan2(-event.magnetic.y, -event.magnetic.x);
    if (heading < 0)
      heading += 2 * PI;
    float headingDegrees = heading * 180 / PI;

    const float COMPASS_OFFSER_DEG = 45.0;

    headingDegrees += COMPASS_OFFSER_DEG;
    if(headingDegrees <0)
    {
      headingDegrees += 360.0;
    }
    if(headingDegrees >= 360.0 )
    {
      headingDegrees -= 360.0;
    };

    heading = headingDegrees * PI /180.0;
    cachedHeadingDeg = headingDegrees;

    if (abs(headingDegrees - oldHeadingDeg) > 2.0 || oldHeadingDeg < 0)
    {

      tft.fillCircle(cx, cy, radius - 2, TFT_BLACK);

      tft.drawCircle(cx, cy, radius, TFT_DARKGREY);
      tft.drawCircle(cx, cy, radius + 1, TFT_NAVY);

      tft.setTextColor(TFT_RED, TFT_BLACK);
      tft.drawCentreString("B", cx, cy - radius - 14, 2);
      tft.setTextColor(TFT_LIGHTGREY, TFT_BLACK);
      tft.drawCentreString("N", cx, cy + radius + 2, 1);
      tft.drawString("D", cx + radius + 4, cy - 4, 1);
      tft.drawString("T", cx - radius - 12, cy - 4, 1);

      float needleAngle = -heading;
      int needleLen = radius - 6;
      int endX = cx + sin(needleAngle) * needleLen;
      int endY = cy - cos(needleAngle) * needleLen;
      int oppX = cx + sin(needleAngle + PI) * (needleLen - 6);
      int oppY = cy - cos(needleAngle + PI) * (needleLen - 6);

      tft.drawLine(cx, cy, endX, endY, TFT_RED);
      tft.drawLine(cx + 1, cy, endX + 1, endY, TFT_RED);

      tft.drawLine(cx, cy, oppX, oppY, TFT_WHITE);
      tft.drawLine(cx + 1, cy, oppX + 1, oppY, TFT_WHITE);

      tft.fillCircle(cx, cy, 3, TFT_YELLOW);

      tft.fillRect(cx - 30, cy + radius + 14, 60, 14, TFT_BLACK);
      char degBuf[16];
      sprintf(degBuf, "%d deg", (int)headingDegrees);
      tft.setTextColor(TFT_CYAN, TFT_BLACK);
      tft.drawCentreString(degBuf, cx, cy + radius + 14, 1);

      oldHeadingDeg = headingDegrees;
    }
  }
  else
  {
    tft.fillRect(170, 32, 140, 110, TFT_BLACK);
    tft.setTextColor(TFT_DARKGREY, TFT_BLACK);
    tft.drawCentreString("La ban", 240, 70, 2);
    tft.drawCentreString("Chua ket noi", 240, 95, 2);
  }

  drawFooter("Nhan: Chuyen trang | Giu >1.5s: SOS");
}

String getDashboardHTML()
{
  String html = R"rawliteral(
<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>CareGuard Pro Dashboard</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0f172a; color: #f8fafc; padding: 20px; text-align: center; }
    .container { max-width: 600px; margin: auto; }
    h1 { color: #38bdf8; font-size: 24px; margin-bottom: 8px; }
    .badge { display: inline-block; padding: 4px 12px; border-radius: 999px; font-size: 12px; font-weight: bold; margin-bottom: 20px; }
    .badge-ok { background: #065f46; color: #34d399; }
    .badge-alert { background: #7f1d1d; color: #f87171; animation: pulse 1s infinite; }
    @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 20px; }
    .card { background: #1e293b; border-radius: 12px; padding: 16px; border: 1px solid #334155; text-align: left; }
    .card-title { font-size: 13px; color: #94a3b8; text-transform: uppercase; margin-bottom: 6px; }
    .card-value { font-size: 26px; font-weight: bold; color: #ffffff; }
    .card-unit { font-size: 13px; color: #64748b; font-weight: normal; }
    .btn-group { display: flex; gap: 10px; margin-top: 20px; }
    button { flex: 1; padding: 14px; border-radius: 8px; border: none; font-size: 15px; font-weight: bold; cursor: pointer; transition: 0.2s; }
    .btn-primary { background: #0284c7; color: white; }
    .btn-primary:hover { background: #0369a1; }
    .btn-danger { background: #dc2626; color: white; }
    .btn-danger:hover { background: #b91c1c; }
  </style>
</head>
<body>
  <div class="container">
    <h1>CAREGUARD PRO</h1>
    <p style="color: #94a3b8; font-size: 14px; margin-bottom: 12px;">He thong giam sat suc khoe & Canh bao te nga IoT</p>
)rawliteral";

  if (fallAlertActive)
  {
    html += "<div class='badge badge-alert'>! CANH BAO TE NGA DANG KICH HOAT !</div>";
  }
  else if (sosScreenActive)
  {
    html += "<div class='badge badge-alert'>! TIN HIEU SOS KHAN CAP !</div>";
  }
  else
  {
    html += "<div class='badge badge-ok'>HE THONG HOAT DONG ON DINH</div>";
  }

  html += "<div class='grid'>";

  html += "<div class='card'><div class='card-title'>Nhip Tim (PPG)</div><div class='card-value'>" + String(beatAvg) + " <span class='card-unit'>BPM</span></div></div>";

  html += "<div class='card'><div class='card-title'>Nong do Oxy (SpO2)</div><div class='card-value'>" + String(spo2) + " <span class='card-unit'>%</span></div></div>";

  html += "<div class='card'><div class='card-title'>Dem buoc chan</div><div class='card-value'>" + String(stepCount) + " <span class='card-unit'>buoc</span></div></div>";

  html += "<div class='card'><div class='card-title'>Nang luong tieu hao</div><div class='card-value'>" + String(caloriesBurned, 1) + " <span class='card-unit'>kcal</span></div></div>";

  html += "<div class='card'><div class='card-title'>Nhiet do moi truong</div><div class='card-value'>" + String(cachedTemp, 1) + " <span class='card-unit'>&deg;C</span></div></div>";

  html += "<div class='card'><div class='card-title'>Ap suat khi quyen</div><div class='card-value'>" + String((int)(cachedPress / 100)) + " <span class='card-unit'>hPa</span></div></div>";
  html += "</div>";

  html += R"rawliteral(
    <div class="btn-group">
      <form action="/switch_mode" method="POST" style="flex:1;margin:0;"><button type="submit" class="btn-primary" style="width:100%;">Chuyen Man Hinh</button></form>
      <form action="/trigger_fall" method="POST" style="flex:1;margin:0;"><button type="submit" class="btn-danger" style="width:100%;">Test Canh Bao Te Nga</button></form>
    </div>
    <div style="margin-top: 15px;">
      <a href="/setup" style="color: #38bdf8; font-size: 13px; text-decoration: none;">Wi-Fi Setup</a>
    </div>
  </div>
</body>
</html>
)rawliteral";

  return html;
}

const char *htmlSetup = R"rawliteral(
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>CareGuard Pro - Wi-Fi Setup</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; text-align: center; margin: 0; padding: 25px 15px; background: #0f172a; color: #f8fafc; }
    .card { max-width: 360px; margin: auto; background: #1e293b; padding: 24px 20px; border-radius: 12px; border: 1px solid #334155; }
    h2 { color: #38bdf8; font-size: 22px; margin-bottom: 6px; }
    p { color: #94a3b8; font-size: 13px; margin-bottom: 20px; }
    label { display: block; text-align: left; font-size: 12px; font-weight: 600; color: #cbd5e1; margin-bottom: 4px; }
    input { width: 100%; padding: 12px; margin-bottom: 14px; border-radius: 6px; border: 1px solid #334155; background: #0f172a; color: white; font-size: 14px; }
    button { width: 100%; padding: 14px; background: #0284c7; color: white; border: none; border-radius: 6px; font-size: 15px; cursor: pointer; font-weight: bold; margin-top: 8px; }
    button:hover { background: #0369a1; }
    .hint { font-size: 11px; color: #64748b; margin-top: 15px; }
  </style>
</head>
<body>
  <div class="card">
    <h2>CareGuard Pro Setup</h2>
    <p>Configure Wi-Fi Connection</p>
    <form action="/save" method="POST">
      <label>Wi-Fi Network Name (SSID)</label>
      <input type="text" name="ssid" placeholder="Enter Wi-Fi SSID" required>
      <label>Wi-Fi Password</label>
      <input type="password" name="pass" placeholder="Enter Wi-Fi Password">
      <label>Server Host / IP</label>
      <input type="text" name="server" placeholder="Cloud URL or Local IP" value="https://carecuard-trong.onrender.com">
      <button type="submit">Save &amp; Connect</button>
    </form>
    <div class="hint">Device will restart and connect automatically.</div>
  </div>
</body>
</html>
)rawliteral";

// Module: Web server cau hinh Wi-Fi (AP Mode)
void setupWebServer()
{
  if (webServerStarted)
    return;
  webServerStarted = true;

  server.on("/", HTTP_GET, []()
            { server.send(200, "text/html", isAPMode ? htmlSetup : getDashboardHTML()); });

  server.on("/setup", HTTP_GET, []()
            { server.send(200, "text/html", htmlSetup); });

  server.on("/dashboard", HTTP_GET, []()
            { server.send(200, "text/html", getDashboardHTML()); });

  server.on("/switch_mode", HTTP_POST, []()
            {
    currentMode++;
    if (currentMode > 2) currentMode = 0;
    modeChanged = true;
    server.sendHeader("Location", "/");
    server.send(303); });

  server.on("/trigger_fall", HTTP_POST, []()
            {
    triggerFallAlert(latestTotalG, "ManualTestTrigger");
    server.sendHeader("Location", "/");
    server.send(303); });

  server.on("/cancel_alert", HTTP_POST, []()
            {
    Serial.println("[HTTP] >> NHAN LENH HUY CANH BAO TU WEB/APP! <<");
    if (fallAlertActive)
    {
      cancelFallAlert("Nguoi than huy tu xa", false);
    }
    else if (sosScreenActive)
    {
      stopSOSAlert("Nguoi than huy SOS tu xa", false);
    }
    server.send(200, "application/json", "{\"success\":true,\"cancelled\":true}");
  });

  server.on("/save", HTTP_POST, []()
            {
    String qSSID = server.arg("ssid");
    String qPASS = server.arg("pass");
    String qSERVER = server.arg("server");
    qSSID.trim();
    if (qSSID.length() == 0)
    {
      server.send(400, "text/html", "<h3 style='font-family:sans-serif;color:#ef4444;text-align:center;margin-top:40px;'>SSID khong duoc de trong!</h3>");
      return;
    }
    preferences.putString("ssid", qSSID);
    preferences.putString("pass", qPASS);
    if (qSERVER.length() > 0)
    {
      preferences.putString("server", qSERVER);
    }

    server.send(200, "text/html", "<h2 style='font-family:sans-serif;color:#34d399;text-align:center;margin-top:40px;'>Wi-Fi Configuration Saved!<br>Device is rebooting and connecting...</h2>");
    delay(1000);
    ESP.restart(); });

  server.onNotFound([]()
                    { server.send(200, "text/html", isAPMode ? htmlSetup : getDashboardHTML()); });

  server.begin();
  Serial.println("[HTTP] Web Server da khoi chay.");
}

void stopAP()
{
  dnsServer.stop();
  WiFi.softAPdisconnect(true);
  WiFi.mode(WIFI_STA);
  isAPMode = false;
  manualAPMode = false;
  modeChanged = true;
}

void startAP(bool manual)
{
  isAPMode = true;
  manualAPMode = manual;

  WiFi.mode(WIFI_AP_STA);
  WiFi.softAP(AP_SSID, AP_PASSWORD);
  dnsServer.start(53, "*", WiFi.softAPIP());

  tft.fillScreen(TFT_BLACK);
  tft.drawRoundRect(10, 10, 300, 150, 8, TFT_YELLOW);
  tft.setTextColor(TFT_YELLOW, TFT_BLACK);
  tft.drawCentreString("WI-FI SETUP (AP)", 160, 18, 4);

  tft.setTextColor(TFT_WHITE, TFT_BLACK);
  tft.drawCentreString(String("Wi-Fi: ") + AP_SSID, 160, 54, 2);
  tft.drawCentreString(String("Pass: ") + AP_PASSWORD, 160, 76, 2);
  tft.drawCentreString("Open: 192.168.4.1", 160, 98, 2);

  tft.setTextColor(TFT_CYAN, TFT_BLACK);
  tft.drawCentreString("Nhan 3 lan BOOT de tat/mo AP", 160, 126, 2);

  setupWebServer();
  Serial.printf("[AP] Phat SoftAP bao mat WPA2: %s / Pass: %s (192.168.4.1)\n", AP_SSID, AP_PASSWORD);
  uiBannerUntil = millis() + 2200;
}
