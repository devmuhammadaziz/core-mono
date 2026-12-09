const path = require("path");

const root = path.resolve(__dirname, "..");

/**
 * PM2 process file for Ubuntu VPS.
 *
 * Usage (from repo root, after `pnpm build` + Python venv):
 *   pm2 start deploy/ecosystem.config.cjs
 *   pm2 save
 *   pm2 startup
 */
module.exports = {
  apps: [
    {
      name: "api-main",
      cwd: path.join(root, "apps/api-main"),
      script: "dist/index.js",
      interpreter: "bun",
      env: {
        NODE_ENV: "production",
        PORT: 8000,
      },
      instances: 1,
      autorestart: true,
      max_memory_restart: "512M",
    },
    {
      name: "user",
      cwd: path.join(root, "apps/user"),
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3000",
      interpreter: "node",
      env: {
        NODE_ENV: "production",
        PORT: 3000,
      },
      instances: 1,
      autorestart: true,
      max_memory_restart: "512M",
    },
    {
      name: "console",
      cwd: path.join(root, "apps/console"),
      script: "node_modules/next/dist/bin/next",
      args: "start -p 4000",
      interpreter: "node",
      env: {
        NODE_ENV: "production",
        PORT: 4000,
      },
      instances: 1,
      autorestart: true,
      max_memory_restart: "512M",
    },
    {
      name: "telegram-bot",
      cwd: path.join(root, "apps/telegram-bot"),
      script: "start.py",
      interpreter: path.join(root, "apps/telegram-bot/.venv/bin/python"),
      env: {
        PYTHONUNBUFFERED: "1",
      },
      instances: 1,
      autorestart: true,
      max_memory_restart: "256M",
    },
  ],
};
