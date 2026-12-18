import { once } from 'node:events';
import { config } from './app/config.js';
import { connectDatabase } from './app/database.js';
import { createApp } from './app/app.js';

let connection;
try {
    connection = await connectDatabase(config.mongoUri);
    const server = createApp(connection.database).listen(config.port, config.host);
    await once(server, 'listening');
    console.log(`PeopleFlow API: http://${config.host}:${config.port}`);

    let stopping = false;
    async function shutdown() {
        if (stopping) {
            return;
        }
        stopping = true;
        server.close(async () => {
            await connection.client.close();
            process.exit(0);
        });
        setTimeout(() => process.exit(1), 5000).unref();
    }
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
} catch (error) {
    await connection?.client.close();
    console.error(`Unable to start API (${error.code ?? error.name}). Check MongoDB and the API port. Use npm run dev from the project root to start the local stack.`);
    process.exitCode = 1;
}
