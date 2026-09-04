module.exports = {
  apps: [
    {
      name: "server-monitoring",
      script: "server.ts",
      interpreter: "node",
      interpreter_args: "--import tsx",
      cwd: __dirname,
      autorestart: true,
      watch: false,
      max_restarts: 100,
      restart_delay: 2000,
      env: {
        NODE_ENV: "production",
        PORT: "3000"
      }
    }
  ]
};
