import { MongoClient } from 'mongodb';

export async function connectDatabase(uri) {
    const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
    try {
        await client.connect();
        const database = client.db();
        await database.collection('employees').createIndex({ employee_id: 1 }, { unique: true });
        return { client, database };
    } catch (error) {
        await client.close();
        throw error;
    }
}
