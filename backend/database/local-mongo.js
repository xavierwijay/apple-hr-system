import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { MongoMemoryServer } from 'mongodb-memory-server-core';

export const mongoBinaryOptions = {
    version: '8.0.17',
    downloadDir: fileURLToPath(new URL('../.mongodb-binaries/', import.meta.url)),
};

export async function startLocalMongo({ port = 27018, dbPath = fileURLToPath(new URL('../.mongodb/', import.meta.url)) } = {}) {
    await mkdir(dbPath, { recursive: true });
    const server = new MongoMemoryServer({
        binary: mongoBinaryOptions,
        instance: { ip: '127.0.0.1', port, dbPath, storageEngine: 'wiredTiger', launchTimeout: 30000 },
    });
    // Fixed port and disk path ensure every launch opens the same database.
    await server.start(port !== 0);
    return server;
}
