import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { config, backendDirectory } from './app/config.js';

const frontendPort = Number(process.env.FRONTEND_PORT ?? 5173);
const children = [];
let mongo;
let stopping = false;

async function shutdown(code = 0) {
    if (stopping) {
        return;
    }
    stopping = true;
    await Promise.all(children.map(async (child) => {
        if (child.exitCode !== null || child.signalCode !== null) {
            return;
        }
        const exited = once(child, 'exit');
        child.kill('SIGTERM');
        const timer = setTimeout(() => child.kill('SIGKILL'), 6000);
        await exited;
        clearTimeout(timer);
    }));
    await mongo?.stop({ doCleanup: false });
    process.exit(code);
}

async function checkPort(port) {
    const probe = createServer();
    probe.listen(port, '127.0.0.1');
    try {
        await once(probe, 'listening');
        await new Promise((resolve) => probe.close(resolve));
    } catch {
        throw new Error(`Port ${port} is already in use. Stop the previous server with Ctrl+C before running npm run dev.`);
    }
}

function run(args, options = {}) {
    const child = spawn(process.execPath, args, { stdio: 'inherit', ...options });
    children.push(child);
    child.on('error', (error) => {
        console.error(error.message);
        shutdown(1);
    });
    child.on('exit', (code) => {
        if (!stopping) {
            shutdown(code ?? 1);
        }
    });
}

process.on('SIGINT', () => shutdown());
process.on('SIGTERM', () => shutdown());

try {
    await checkPort(config.port);
    await checkPort(frontendPort);
    if (config.managedMongo) {
        const prefix = `mongodb://127.0.0.1:${config.mongoPort}/`;
        if (![prefix + 'apple_hr_system', prefix + 'peopleflow'].includes(config.mongoUri)) {
            throw new Error('For an external MongoDB URI, set LOCAL_MONGODB=false in backend/.env.');
        }
        await checkPort(config.mongoPort);
        console.log('Starting persistent local MongoDB (first launch requires a binary download)…');
        const { startLocalMongo } = await import('./database/local-mongo.js');
        mongo = await startLocalMongo({ port: config.mongoPort });
        if (stopping) {
            await mongo.stop({ doCleanup: false });
            process.exit(0);
        }
        console.log('MongoDB ready. Data is stored in backend/.mongodb.');
    }

    run(['--watch', 'server.js'], { cwd: backendDirectory });
    const frontendRequire = createRequire(new URL('../frontend/package.json', import.meta.url));
    const viteEntry = join(dirname(frontendRequire.resolve('vite/package.json')), 'bin/vite.js');
    run([viteEntry, '--port', String(frontendPort)], {
        cwd: fileURLToPath(new URL('../frontend/', import.meta.url)),
        env: { ...process.env, API_PROXY_TARGET: `http://127.0.0.1:${config.port}` },
    });
} catch (error) {
    console.error(error.message);
    await shutdown(1);
}
