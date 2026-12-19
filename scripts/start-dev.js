#!/usr/bin/env node

/**
 * Development server launcher
 * Starts the HTTP servers and optionally the local Trigger.dev worker.
 */

import { spawn } from 'child_process';
import { readFileSync } from 'node:fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.join(__dirname, '..');

// Colors for output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
};

function colorLog(color, ...args) {
  console.log(`${colors[color]}${args.join(' ')}${colors.reset}`);
}

// Services configuration
const services = [
  {
    name: 'Main Server',
    color: 'blue',
    command: 'tsx',
    args: ['watch', 'server/index.ts'],
    env: { ...process.env, NODE_ENV: 'development', PORT: process.env.PORT || '5002' },
    cwd: projectRoot,
  },
  {
    name: 'Webhook Server',
    color: 'magenta',
    command: 'tsx',
    args: ['watch', 'index.ts'],
    env: { ...process.env, NODE_ENV: 'development', WEBHOOK_PORT: '3505' },
    cwd: path.join(projectRoot, 'server-hook'),
  },
  {
    name: 'Bounce Webhook Server',
    color: 'cyan',
    command: 'tsx',
    args: ['watch', 'index.ts'],
    env: { ...process.env, NODE_ENV: 'development', BOUNCE_WEBHOOK_PORT: '5003' },
    cwd: path.join(projectRoot, 'webhook-bounces'),
  },
];

// Read the worker settings without injecting the main server's .env into the webhook servers.
const local = dotenv.config({ path: path.join(projectRoot, '.env'), processEnv: {}, quiet: true }).parsed;
const developmentKey = (process.env.TRIGGER_SECRET_KEY ?? local?.TRIGGER_SECRET_KEY)?.startsWith('tr_dev_');
const startWorker = (process.env.START_TRIGGER_DEV ?? local?.START_TRIGGER_DEV) === 'true';
// The CLI replaces the worker in dev.lock. Leave a separately started worker alone.
function hasRunningWorker() {
  try {
    const pid = Number(readFileSync(path.join(projectRoot, '.trigger/dev.lock'), 'utf8'));
    if (!Number.isSafeInteger(pid) || pid <= 0) return false;
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
}

if (startWorker && developmentKey && hasRunningWorker()) {
  colorLog('yellow', 'Using the existing Trigger.dev worker. Keep it running for queued emails.');
} else if (startWorker && developmentKey) {
  services.push({
    name: 'Trigger.dev',
    color: 'yellow',
    command: 'npm',
    args: ['run', 'dev:trigger'],
    cwd: projectRoot,
    env: process.env,
  });
}

// Track child processes
const children = [];

// Handle cleanup on exit
function cleanup() {
  colorLog('yellow', '\n🛑 Shutting down all services...');
  children.forEach(child => {
    if (child && !child.killed) {
      child.kill('SIGTERM');
    }
  });
  setTimeout(() => {
    colorLog('green', '✅ All services stopped');
    process.exit(0);
  }, 2000);
}

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);

// Start services
async function startServices() {
  colorLog('bright', '🚀 Starting Authentik Development Services');
  colorLog('bright', '='.repeat(50));

  // Build email CSS first
  colorLog('blue', '🎨 Building email CSS...');
  try {
    const { spawn } = await import('child_process');
    await new Promise((resolve, reject) => {
      const cssProcess = spawn('npm', ['run', 'build:email-css'], {
        cwd: projectRoot,
        stdio: 'pipe'
      });

      cssProcess.on('error', (err) => {
        colorLog('yellow', '⚠️ Could not spawn npm for email CSS build, continuing... ' + String(err.message || err));
        resolve();
      });

      cssProcess.on('close', (code) => {
        if (code === 0) {
          colorLog('green', '✅ Email CSS built');
          resolve();
        } else {
          colorLog('yellow', '⚠️  Email CSS build failed, continuing...');
          resolve();
        }
      });
    });
  } catch (err) {
    colorLog('yellow', '⚠️  Could not build email CSS, continuing...');
  }

  // Start each service
  for (const service of services) {
    await new Promise((resolve) => {
      colorLog(service.color, `🔧 Starting ${service.name}...`);

      const child = spawn(service.command, service.args, {
        cwd: service.cwd,
        env: service.env,
        stdio: ['inherit', 'pipe', 'pipe'],
        shell: false,
      });

      children.push(child);

      let started = false;

      child.stdout.on('data', (data) => {
        const output = data.toString();
        if (!started) {
          colorLog('green', `✅ ${service.name} started`);
          started = true;
          resolve();
        }
        // Prefix output with service name
        process.stdout.write(`[${colors[service.color]}${service.name}${colors.reset}] ${output}`);
      });

      child.stderr.on('data', (data) => {
        const output = data.toString();
        if (!started) {
          colorLog('yellow', `⚠️  ${service.name} started with warnings`);
          started = true;
          resolve();
        }
        // Prefix output with service name
        process.stderr.write(`[${colors[service.color]}${service.name}${colors.reset}] ${output}`);
      });

      child.on('error', (error) => {
        colorLog('red', `❌ Failed to start ${service.name}:`, error.message);
        resolve(); // Continue with other services
      });

      child.on('close', (code) => {
        if (service.name === 'Trigger.dev' && !child.killed) {
          colorLog('red', 'Trigger.dev worker stopped. Queued emails may expire. Run npm run dev:trigger to reconnect.');
        }
        if (!started) {
          if (code !== 0) {
            colorLog('red', `❌ ${service.name} exited before startup output with code ${code}`);
          } else {
            colorLog('yellow', `⚠️ ${service.name} exited cleanly before emitting startup output`);
          }
          started = true;
          resolve();
        } else if (code !== 0) {
          colorLog('red', `❌ ${service.name} exited with code ${code}`);
        }
      });

      // Timeout after 5 seconds
      setTimeout(() => {
        if (!started) {
          colorLog('yellow', `⏰ ${service.name} startup timeout, assuming it started`);
          started = true;
          resolve();
        }
      }, 5000);
    });
  }

  colorLog('bright', '='.repeat(50));
  colorLog('green', 'Development services launched');
  if (developmentKey && !startWorker) {
    colorLog('yellow', 'Queued emails need a Trigger.dev worker. Run npm run dev:trigger separately or set START_TRIGGER_DEV=true in .env.');
  } else if (startWorker && !developmentKey) {
    colorLog('yellow', 'Skipped Trigger.dev worker. START_TRIGGER_DEV requires a development key (tr_dev_).');
  }
  colorLog('bright', '📍 Services:');
  colorLog('blue', `   • Main Server:     http://localhost:${process.env.PORT || '5002'}`);
  colorLog('magenta', '   • Webhook Server:  http://localhost:3505');
  colorLog('cyan', '   • Bounce Server:   http://localhost:5003');
  colorLog('bright', '\n🔄 Press Ctrl+C to stop all services\n');
}

// Start everything
startServices().catch(error => {
  colorLog('red', '❌ Failed to start services:', error);
  process.exit(1);
});
