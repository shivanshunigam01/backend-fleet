import { env } from "./env.js";

const socketOrigins = [
  env.socketCorsOrigin,
  env.frontendUrl,
  "https://fleet.zentroverse.com",
  "http://fleet.zentroverse.com",
].filter(Boolean);

/** Socket.io bootstrap options (structure only — wired in `src/sockets`) */
export const socketConfig = {
  cors: {
    origin: socketOrigins,
    credentials: true,
  },
  path: "/socket.io",
} as const;
