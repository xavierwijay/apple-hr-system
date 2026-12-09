import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { config } from '../app/config.js';
import { connectDatabase } from '../app/database.js';
import { importEmployees } from './import-employees.js';

let connection;
try {
    const input = process.argv[2] ? resolve(process.argv[2]) : new URL('./employees-import.json', import.meta.url);
    const records = JSON.parse(await readFile(input, 'utf8'));
    connection = await connectDatabase(config.mongoUri);
    const inserted = await importEmployees(connection.database, records);
    console.log(`Imported ${inserted} employees. Existing employee IDs were left unchanged.`);
} catch (error) {
    console.error(`Import failed (${error.code ?? error.name}). Check the file, employee fields, and MongoDB connection.`);
    process.exitCode = 1;
} finally {
    await connection?.client.close();
}
