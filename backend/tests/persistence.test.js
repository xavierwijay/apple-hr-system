import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { connectDatabase } from '../app/database.js';
import { startLocalMongo } from '../database/local-mongo.js';

test('local MongoDB preserves employee changes and deletions after a restart', async () => {
    const dbPath = await mkdtemp(join(tmpdir(), 'apple-hr-persistence-'));
    let mongo;
    let connection;
    try {
        mongo = await startLocalMongo({ port: 0, dbPath });
        connection = await connectDatabase(mongo.getUri('apple_hr_test'));
        const employees = connection.database.collection('employees');
        await employees.insertMany([{ employee_id: 'KEEP', nama: 'Original' }, { employee_id: 'DELETE' }]);
        await employees.updateOne({ employee_id: 'KEEP' }, { $set: { nama: 'Edited' } });
        await employees.deleteOne({ employee_id: 'DELETE' });
        await connection.client.close();
        await mongo.stop({ doCleanup: false });

        mongo = await startLocalMongo({ port: 0, dbPath });
        connection = await connectDatabase(mongo.getUri('apple_hr_test'));
        assert.equal((await connection.database.collection('employees').findOne({ employee_id: 'KEEP' })).nama, 'Edited');
        assert.equal(await connection.database.collection('employees').countDocuments(), 1);
    } finally {
        await connection?.client.close();
        await mongo?.stop({ doCleanup: false });
        await rm(dbPath, { recursive: true, force: true });
    }
});
