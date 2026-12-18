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
        await database.collection('employees').createIndexes([
            { key: { created_at: -1, _id: -1 } },
            { key: { nama: 1, _id: 1 } },
            { key: { team_division: 1, created_at: -1, _id: -1 } },
            { key: { location: 1, created_at: -1, _id: -1 } },
            { key: { status: 1, joining_date: 1, _id: 1 } },
        ]);
        await database.collection('auditLogs').createIndex({ occurredAt: -1, _id: -1 });
        return { client, database };
    } catch (error) {
        await client.close();
        throw error;
    }
}
