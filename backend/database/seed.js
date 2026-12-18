import { config } from '../app/config.js';
import { connectDatabase } from '../app/database.js';
import { importEmployees } from './import-employees.js';

const departments = [
    ['Engineering', 'Software Engineer', 125000],
    ['Design', 'Product Designer', 98000],
    ['People', 'Talent Partner', 76000],
    ['Operations', 'Operations Analyst', 82000],
    ['Marketing', 'Content Strategist', 79000],
    ['Finance', 'Financial Analyst', 92000],
];
const names = [
    'Maya Hartono', 'Noah Patel', 'Sofia Chen', 'Raka Pranata', 'Ava Brooks', 'Eli Tan',
    'Nadia Rossi', 'Arjun Malik', 'Zoe Bennett', 'Omar Reyes', 'Kayla Kusuma', 'Sam Lee',
    'Ivy Nguyen', 'Jonas Klein', 'Fiona Park', 'Rafi Salim', 'Hana Sato', 'Theo Morgan',
    'Elena Brooks', 'Sari Putri', 'Felix Grant', 'Jade Chandra', 'Aria Lin', 'Leo Rahman',
    'Mira Costa', 'Niko Lim', 'Sara Davis', 'Gabriel Ong', 'Zara Blake', 'Tara Wijaya',
    'Ruben Cole', 'Lily Novak', 'Bima Saputra', 'Isabel Moon', 'Olive Park', 'Tomas Reed',
];
const sampleEmployees = names.map((nama, index) => {
    const [team_division, role_title, salary] = departments[[0, 1, 2, 0, 3, 4, 0, 5, 1, 3, 0, 4, 0][index % 13]];
    const joined = new Date();
    joined.setUTCDate(1);
    joined.setUTCMonth(joined.getUTCMonth() - Math.floor((index / 36) ** 1.6 * 15));
    if (index > 6) joined.setUTCDate(1 + index * 7 % 26);
    return {
        employee_id: 'PF-' + (1001 + index), nama, team_division, role_title,
        salary: salary + index % 9 * 1500,
        location: ['Jakarta', 'Singapore', 'Remote', 'Jakarta', 'London', 'Singapore', 'Sydney'][index % 7],
        status: index % 15 === 9 ? 'On leave' : index === 35 ? 'Inactive' : 'Active',
        joining_date: joined.toISOString().slice(0, 10),
    };
});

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
