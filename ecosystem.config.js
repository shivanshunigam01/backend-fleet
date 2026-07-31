module.exports = {
  apps: [
    {
      name: "zentro-fleet-api",
      script: "dist/src/server.js",
      instances: "max",
      exec_mode: "cluster",
      env: {
        NODE_ENV: "production",
      },
    },
  ],
};
