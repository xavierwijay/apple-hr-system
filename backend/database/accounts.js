import { audit } from '../app/reporting.js';
import { randomBytes } from 'node:crypto';
import { config } from '../app/config.js';
import { connectDatabase } from '../app/database.js';
import { createAccount, normalizeEmail, replacePassword } from '../app/accounts.js';

const [action, address, ...name] = process.argv.slice(2);
const email = normalizeEmail(address);
const accounts = action ? [{ role: action, email, name: name.join(' ') }] : [
    { role: 'admin', email: 'admin@peopleflow.example', name: 'Amara Lin' },
    { role: 'user', email: 'user@peopleflow.example', name: 'Luca Hart' },
];

if (action && !(email && (action === 'reset' || (['admin', 'user'].includes(action) && name.length)))) {
    console.error('Usage: npm run accounts [-- admin|user email "Full name"] or npm run accounts -- reset email');
    process.exit(1);
}

let connection;
try {
    connection = await connectDatabase(config.mongoUri);
    const { database } = connection;
    for (const account of accounts) {
        const password = randomBytes(18).toString('base64url');
        if (action === 'reset') {
            const user = await database.collection('users').findOne({ email });
            if (!user || !await replacePassword(database, user, password)) {
                console.error('Account not found or already changed.');
                process.exitCode = 1;
                break;
            }
            await audit(database, 'auth.reset', null, user._id);
        } else if (!await createAccount(database, { ...account, password })) {
            console.log(`${account.email} already exists. Left unchanged.`);
            continue;
        }
        console.log(`${account.email} (${account.role}) — password shown once: ${password}`);
    }
} catch (error) {
    console.error(`Account setup failed (${error.code ?? error.name}). Check the database connection.`);
    process.exitCode = 1;
} finally {
    await connection?.client.close();
}
