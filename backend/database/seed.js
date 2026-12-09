import { config } from '../app/config.js';
import { connectDatabase } from '../app/database.js';
import { importEmployees } from './import-employees.js';

const sampleEmployees = [
    { employee_id: 'AAPL-101', nama: 'Jony Ive', role_title: 'Chief Industrial Designer', team_division: 'Hardware Design', location: 'Apple Park, Cupertino', salary: 150000 },
    { employee_id: 'AAPL-102', nama: 'Eddy Cue', role_title: 'Genius Bar Specialist', team_division: 'Retail Operations', location: 'Apple Store Orchard Road', salary: 45000 },
];

let connection;
try {
    connection = await connectDatabase(config.mongoUri);
    const inserted = await importEmployees(connection.database, sampleEmployees);
    console.log(`Added ${inserted} sample employees. Existing records were left unchanged.`);
} catch (error) {
    console.error(`Seed failed (${error.code ?? error.name}). Make sure MongoDB is running.`);
    process.exitCode = 1;
} finally {
    await connection?.client.close();
}
