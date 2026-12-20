import { io } from "socket.io-client";
import { CONFIGURED_SOCKET_URL } from "./api";

const socket = CONFIGURED_SOCKET_URL
  ? io(CONFIGURED_SOCKET_URL, {
      autoConnect: false,
      transports: ["websocket", "polling"],
      reconnectionAttempts: 5,
      reconnectionDelay: 1500,
    })
  : {
      connected: false,
      connect() {},
      disconnect() {},
      emit() {},
      on() {},
      off() {},
    };

export default socket;
