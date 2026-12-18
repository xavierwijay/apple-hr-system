import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { fileURLToPath } from 'node:url';

export const backendDirectory = fileURLToPath(new URL('../', import.meta.url));
const environmentFile = new URL('../.env', import.meta.url);

if (existsSync(environmentFile)) {
    loadEnvFile(fileURLToPath(environmentFile));
}

export const config = {
    mongoUri: process.env.MONGODB_URI ?? `mongodb://127.0.0.1:${process.env.MONGODB_PORT ?? 27018}/apple_hr_system`,
    mongoPort: Number(process.env.MONGODB_PORT ?? 27018),
    managedMongo: process.env.LOCAL_MONGODB !== 'false',
    port: Number(process.env.PORT ?? 5000),
    host: process.env.HOST ?? '127.0.0.1',
};
