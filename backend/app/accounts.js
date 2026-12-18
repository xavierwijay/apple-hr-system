import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const deriveKey = promisify(scrypt);
const options = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };

export function normalizeEmail(email) {
    const value = typeof email === 'string' ? email.trim().toLowerCase() : '';
    return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? value : '';
}

export function validPassword(password) {
    return typeof password === 'string' && password.length >= 12 && password.length <= 128 && Boolean(password.trim());
}

export async function passwordCredentials(password) {
    const salt = randomBytes(16).toString('hex');
    const key = await deriveKey(password, salt, 64, options);
    return { salt, passwordHash: key.toString('hex') };
}

export async function matchesPassword(user, password) {
    const candidate = await deriveKey(password, user?.salt ?? 'missing-account', 64, options);
    const expected = Buffer.from(user?.passwordHash ?? '', 'hex');
    return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

export async function createAccount(database, { name, email, role, password }) {
    email = normalizeEmail(email);
    if (!email || !name?.trim() || !['admin', 'user'].includes(role) || !validPassword(password)) {
        throw new Error('Invalid account details.');
    }

    const credentials = await passwordCredentials(password);
    const result = await database.collection('users').updateOne(
        { email },
        { $setOnInsert: { name: name.trim(), email, role, ...credentials, created_at: new Date() } },
        { upsert: true },
    );
    return result.upsertedCount === 1;
}

export async function replacePassword(database, user, password) {
    const credentials = await passwordCredentials(password);
    const result = await database.collection('users').updateOne(
        { _id: user._id, salt: user.salt },
        { $set: credentials },
    );
    if (result.modifiedCount) {
        await database.collection('sessions').deleteMany({ userId: user._id, credentialVersion: user.salt });
    }
    return result.modifiedCount === 1;
}
