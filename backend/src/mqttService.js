// Module: Ket noi MQTT HiveMQ Cloud TLS va Aedes Broker cuc bo

const { Aedes } = require('aedes');
const net = require('net');
const mqtt = require('mqtt');

let aedesBroker = null;
let mqttNetServer = null;
let cloudMqttClient = null;
const localClientDeviceMap = new Map();

const CLOUD_BROKER_URL = process.env.MQTT_CLOUD_URL || 'mqtts://broker.hivemq.com:8883';
const TOPIC_PREFIX = process.env.MQTT_TOPIC_PREFIX || 'careguard_trong_v2';
const MQTT_USERNAME = process.env.MQTT_USERNAME || undefined;
const MQTT_PASSWORD = process.env.MQTT_PASSWORD || undefined;
const MQTT_TLS_REJECT_UNAUTHORIZED = process.env.MQTT_TLS_REJECT_UNAUTHORIZED === 'true';

async function initMQTT(port = 1883, onMessage) {

  try {
    console.log(`Dang ket noi HiveMQ: ${CLOUD_BROKER_URL}...`);
    const mqttOptions = {
      clientId: `careguard_backend_${Math.random().toString(16).substring(2, 8)}`,
      clean: true,
      connectTimeout: 8000,
      reconnectPeriod: 5000,
      rejectUnauthorized: MQTT_TLS_REJECT_UNAUTHORIZED
    };
    if (MQTT_USERNAME) mqttOptions.username = MQTT_USERNAME;
    if (MQTT_PASSWORD) mqttOptions.password = MQTT_PASSWORD;

    cloudMqttClient = mqtt.connect(CLOUD_BROKER_URL, mqttOptions);

    cloudMqttClient.on('connect', () => {
      console.log(`Ket noi HiveMQ ok (${CLOUD_BROKER_URL})`);

      cloudMqttClient.subscribe([
        `${TOPIC_PREFIX}/smartwatch/+/telemetry`,
        `${TOPIC_PREFIX}/smartwatch/+/alert`,
        `${TOPIC_PREFIX}/smartwatch/+/lwt`
      ], { qos: 1 }, (err) => {
        if (!err) {
          console.log(`Da sub topic: ${TOPIC_PREFIX}/smartwatch/+/(telemetry|alert|lwt)`);
        }
      });
    });

    cloudMqttClient.on('message', (topic, payload) => {
      handleIncomingPacket(topic, payload.toString(), null, onMessage, 'HIVEMQ_CLOUD');
    });

    cloudMqttClient.on('error', (err) => {
      console.warn(`Loi MQTT cloud :(`, err.message);
    });

    cloudMqttClient.on('offline', () => {
      console.log(`Mat ket noi HiveMQ, dang thu ket noi lai... :(`);
    });
  } catch (err) {
    console.error(`Khoi tao MQTT cloud that bai :(`, err.message);
  }

  try {
    aedesBroker = await Aedes.createBroker();
    mqttNetServer = net.createServer(aedesBroker.handle);

    mqttNetServer.listen(port, '0.0.0.0', () => {
      console.log(`MQTT local (Aedes) dang chay o cong ${port}`);
    });

    mqttNetServer.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.log(`Cong ${port} bi chiem roi, dung MQTT cloud thoi :(`);
      } else {
        console.error('Loi MQTT local server :(', err.message);
      }
    });

    aedesBroker.on('client', (client) => {
      console.log(`MQTT local: client vao (${client ? client.id : 'Unknown'})`);
    });

    aedesBroker.on('clientDisconnect', (client) => {
      const clientId = client ? client.id : 'Unknown';
      const mappedDeviceId = client && client.id ? localClientDeviceMap.get(client.id) : null;
      if (client && client.id) {
        localClientDeviceMap.delete(client.id);
      }
      const targetDevId = mappedDeviceId || clientId;
      console.log(`MQTT local: ${clientId} (${targetDevId}) ngat ket noi :(`);
      if (targetDevId && targetDevId !== 'Unknown' && onMessage) {
        onMessage(targetDevId, 'disconnect', { reason: 'MQTT_SOCKET_CLOSED' }, 'WIFI_MQTT');
      }
    });

    aedesBroker.on('publish', (packet, client) => {
      if (!packet || !packet.topic || packet.topic.startsWith('$SYS')) return;
      handleIncomingPacket(packet.topic, packet.payload.toString(), client, onMessage, 'LOCAL_AEDES');
    });

    return aedesBroker;
  } catch (err) {
    console.error('Khong bat duoc MQTT local :(', err.message);
  }
}

function handleIncomingPacket(topic, payloadStr, client, onMessage, source) {
  try {
    const data = JSON.parse(payloadStr);
    const parts = topic.split('/');
    let deviceId = 'CARE_S3_01';
    let messageType = 'telemetry';

    if (topic.endsWith('/control') || topic.endsWith('/cmd')) {
      return;
    }

    if (topic.startsWith(`${TOPIC_PREFIX}/smartwatch/`)) {
      deviceId = parts[2] || (client ? client.id : 'CARE_S3_01');
      messageType = parts[3] || 'telemetry';
    } else if (source === 'LOCAL_AEDES' && topic.startsWith('careguard/device/')) {
      deviceId = parts[2] || (client ? client.id : 'CARE_S3_01');
      messageType = parts[3] || 'telemetry';
    } else {

      return;
    }

    if (messageType === 'lwt' && data.status === 'ONLINE') {
      return;
    }

    if (data.status === 'OFFLINE' || messageType === 'lwt') {
      if (onMessage) {
        onMessage(deviceId, 'disconnect', {
          reason: data.reason || 'MQTT_LWT_UNEXPECTED_DISCONNECT'
        }, `WIFI_MQTT_${source}`);
      }
      return;
    }

    if (deviceId.startsWith('smartwatch_') || deviceId === 'smartwatch' || deviceId.startsWith('sw-')) {
      deviceId = 'CARE_S3_01';
    }

    if (source === 'LOCAL_AEDES' && client && client.id && deviceId) {
      localClientDeviceMap.set(client.id, deviceId);
    }

    if (onMessage) {
      onMessage(deviceId, messageType, data, `WIFI_MQTT_${source}`);
    }
  } catch (e) {
    if (topic.includes('alert')) {
      if (onMessage) {
        onMessage(client ? client.id : 'CARE_S3_01', 'alert', {
          type: payloadStr.includes('SOS') ? 'SOS' : 'FALL',
          details: payloadStr
        }, `WIFI_MQTT_${source}`);
      }
    }
  }
}

function publishCommand(deviceId, command) {
  const payload = JSON.stringify(command);

  if (cloudMqttClient && cloudMqttClient.connected) {
    const cloudTopic = `${TOPIC_PREFIX}/smartwatch/${deviceId}/control`;
    cloudMqttClient.publish(cloudTopic, payload, { qos: 1, retain: false }, (err) => {
      if (err) console.error(`Gui lenh MQTT cloud that bai :(`, err.message);
      else console.log(`Da gui lenh xuong ${deviceId} (${cloudTopic}):`, payload);
    });
  }

  if (aedesBroker) {
    const localTopics = [
      `${TOPIC_PREFIX}/smartwatch/${deviceId}/control`,
      `careguard/device/${deviceId}/cmd`
    ];
    localTopics.forEach((localTopic) => {
      aedesBroker.publish({
        cmd: 'publish',
        qos: 1,
        dup: false,
        retain: false,
        topic: localTopic,
        payload: Buffer.from(payload)
      }, (err) => {
        if (!err) console.log(`Da gui lenh MQTT local xuong ${deviceId} (${localTopic})`);
      });
    });
  }

  return true;
}

module.exports = {
  initMQTT,
  publishCommand,
  TOPIC_PREFIX,
  CLOUD_BROKER_URL
};
