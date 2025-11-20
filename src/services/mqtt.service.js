import Aedes from "aedes";
import { createServer } from "aedes-server-factory";
import { onAuthorizePublish } from "../utils/jwt.util.js";
import ChatService from "./chat.service.js";

export default class MqttService {
  constructor() {
    if (global.mqtt) this.mqtt = global.mqtt;
  }

  startMqttServer = () => {
    const onAuthenticate = (client, username, password, done) => {
      username = username?.toString();
      password = password?.toString();

      if (username === "rittikpradhan5" && password === "!Eiqpr88KSPS!wD") {
        done(null, true);
      } else {

        done(new Error("unauthorized"), false);
      }
    };

    const mqtt = new Aedes({
      authenticate: onAuthenticate,
      authorizePublish: onAuthorizePublish,
    });
    const wsServer = createServer(mqtt, { ws: true, tcp: true });
    const httpServer = createServer(mqtt);

    mqtt.on("publish", (packet) => {
      if (packet.topic === "new-message") {
        console.log(packet.topic, packet.payload);
        const chatService = new ChatService();
        chatService.sendMessage(JSON.parse(packet.payload));
      }
    });

    const WS_PORT = process.env.WS_PORT;
    const MQTT_PORT = process.env.MQTT_PORT;

    wsServer.listen(WS_PORT, function () {
      console.log("websocket server listening on port ", WS_PORT);
    });
    httpServer.listen(MQTT_PORT, function () {
      console.log("mqtt server listening on port ", MQTT_PORT);
    });

    this.mqtt = mqtt;
    global.mqtt = mqtt;
    
  };

  publishData = (topic, payload) => {

    console.log("Global.State ", global.mqttState);
    if (global.mqttState === "client") {
      console.log("topic", topic);
      this.mqtt?.publish(topic, JSON.stringify(payload));
      return;
    }

    // console.log(topic);

    this.mqtt.publish({
      topic,
      payload: JSON.stringify(payload),
    });
  };
}
