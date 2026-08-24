module.exports = {
  apps: [
    {
      name: "server-monitoring",
      script: "dist/server.cjs",
      cwd: "/home/server-monitoring-and-db-sync",
      autorestart: true,
      watch: false,
      max_restarts: 100,
      restart_delay: 2000,
      env: {
        NODE_ENV: "production",
        PORT: "3000",
        JWT_SECRET: "serverguard-super-secret-key-change-in-production-2024",
        API_KEY: "your-secure-api-key-change-in-production",
        GEMINI_API_KEY: "your-gemini-api-key"
      }
    }
  ]
};
