import { config } from '../app/config.js';
import { startLocalMongo } from './local-mongo.js';

try {
    console.log('Starting local MongoDB. The first launch downloads the MongoDB binary.');
    const mongo = await startLocalMongo({ port: config.mongoPort });
    console.log(`MongoDB ready on 127.0.0.1:${config.mongoPort}. Data is stored in backend/.mongodb.`);
    let stopping = false;
    async function shutdown() {
        if (stopping) {
            return;
        }
        stopping = true;
        await mongo.stop({ doCleanup: false });
        process.exit(0);
    }
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
} catch (error) {
    console.error(`Unable to start local MongoDB: ${error.message}`);
    process.exitCode = 1;
}
