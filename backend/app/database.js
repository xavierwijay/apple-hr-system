import { MongoClient } from 'mongodb';

export async function connectDatabase(uri) {
    const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
    try {
        await client.connect();
        const database = client.db();
        await database.collection('employees').createIndex({ employee_id: 1 }, { unique: true });
        await database.collection('users').createIndex({ email: 1 }, { unique: true });
        await database.collection('sessions').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
        await database.collection('sessions').createIndex({ userId: 1 });
        await database.collection('loginAttempts').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
        return { client, database };
    } catch (error) {
        await client.close();
        throw error;
    }
}
