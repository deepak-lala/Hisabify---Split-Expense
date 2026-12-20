import { io } from "socket.io-client";

const socketUrl = import.meta.env.VITE_SOCKET_URL || "";

const socket = socketUrl
  ? io(socketUrl, { autoConnect: false, reconnectionAttempts: 2 })
  : {
      connected: false,
      connect() {},
      disconnect() {},
      emit() {},
      on() {},
      off() {},
    };

export default socket;
