import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { once } from 'node:events';
import { MongoMemoryServer } from 'mongodb-memory-server-core';
import { ObjectId } from 'mongodb';
import { createApp } from '../app/app.js';
import { connectDatabase } from '../app/database.js';
import { mongoBinaryOptions } from '../database/local-mongo.js';
import { importEmployees } from '../database/import-employees.js';

let mongo;
let client;
let database;
let server;
let baseUrl;

const employee = (overrides = {}) => ({
    employee_id: 'AAPL-103',
    nama: 'Test Employee',
    role_title: 'Product Designer',
    team_division: 'Design',
    location: 'Cupertino',
    salary: 120000,
    ...overrides,
});

async function request(path = '', { method = 'GET', body } = {}) {
    const response = await fetch(`${baseUrl}/api/v1/employees${path}`, {
        method,
        headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const payload = response.status === 204 ? null : await response.json();
    return { status: response.status, payload };
}

before(async () => {
    mongo = await MongoMemoryServer.create({ binary: mongoBinaryOptions, instance: { launchTimeout: 30000 } });
    ({ client, database } = await connectDatabase(mongo.getUri('apple_hr_test')));
    server = createApp(database, { serveFrontend: false }).listen(0, '127.0.0.1');
    await once(server, 'listening');
    baseUrl = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(async () => {
    await database.collection('employees').deleteMany({});
});

after(async () => {
    if (server) {
        await new Promise((resolve) => server.close(resolve));
    }
    await client?.close();
    await mongo?.stop();
});

test('visitors can create, list, read, update and delete employees without authentication', async () => {
    const created = await request('', { method: 'POST', body: employee() });
    assert.equal(created.status, 201);
    const id = created.payload.data.id;
    assert.match(id, /^[a-f\d]{24}$/);
    assert.equal(created.payload.data.nama, 'Test Employee');
    const stored = await database.collection('employees').findOne({ _id: new ObjectId(id) });
    assert.equal(stored.salary, 120000);

    const listed = await request();
    assert.equal(listed.status, 200);
    assert.equal(listed.payload.data.length, 1);
    assert.equal(listed.payload.data[0].id, id);
    assert.deepEqual((await request(`/${id}`)).payload.data, created.payload.data);

    const updated = await request(`/${id}`, { method: 'PUT', body: employee({ nama: 'Updated Employee', salary: 0 }) });
    assert.equal(updated.status, 200);
    assert.equal(updated.payload.data.nama, 'Updated Employee');
    assert.equal(updated.payload.data.salary, 0);
    assert.equal(updated.payload.data.created_at, created.payload.data.created_at);
    assert.equal((await database.collection('employees').findOne({ _id: new ObjectId(id) })).nama, 'Updated Employee');

    assert.equal((await request(`/${id}`, { method: 'DELETE' })).status, 204);
    assert.equal(await database.collection('employees').countDocuments(), 0);
    assert.equal((await request(`/${id}`)).status, 404);
});

test('empty directory returns an empty data array', async () => {
    assert.deepEqual(await request(), { status: 200, payload: { data: [] } });
});

test('missing fields return field errors and do not create a document', async () => {
    const result = await request('', { method: 'POST', body: {} });
    assert.equal(result.status, 422);
    assert.deepEqual(Object.keys(result.payload.errors).sort(), ['employee_id', 'location', 'nama', 'role_title', 'salary', 'team_division']);
    assert.equal(await database.collection('employees').countDocuments(), 0);
});

test('invalid field types, blank text, long text and invalid salary are rejected', async (context) => {
    const cases = [
        ['blank name', { nama: '   ' }, 'nama'],
        ['long location', { location: 'x'.repeat(256) }, 'location'],
        ['operator object', { employee_id: { $ne: null } }, 'employee_id'],
        ['negative salary', { salary: -1 }, 'salary'],
        ['fractional salary', { salary: 1.5 }, 'salary'],
        ['text salary', { salary: '120000' }, 'salary'],
        ['null salary', { salary: null }, 'salary'],
        ['unsafe salary', { salary: Number.MAX_SAFE_INTEGER + 1 }, 'salary'],
    ];
    for (const [name, values, field] of cases) {
        await context.test(name, async () => {
            const result = await request('', { method: 'POST', body: employee(values) });
            assert.equal(result.status, 422);
            assert.equal(result.payload.errors[field].length, 1);
            assert.equal(await database.collection('employees').countDocuments(), 0);
        });
    }
});

test('invalid updates preserve the previous employee', async () => {
    const created = await request('', { method: 'POST', body: employee() });
    const id = created.payload.data.id;
    const update = await request(`/${id}`, { method: 'PUT', body: employee({ salary: -1 }) });
    assert.equal(update.status, 422);
    assert.deepEqual((await request(`/${id}`)).payload.data, created.payload.data);
});

test('duplicate employee IDs are rejected during create and update', async () => {
    const first = await request('', { method: 'POST', body: employee() });
    const second = await request('', { method: 'POST', body: employee({ employee_id: 'AAPL-104' }) });
    const duplicate = await request('', { method: 'POST', body: employee() });
    assert.equal(duplicate.status, 422);
    assert.equal(duplicate.payload.errors.employee_id[0], 'This employee ID is already in use.');
    const update = await request(`/${second.payload.data.id}`, { method: 'PUT', body: employee() });
    assert.equal(update.status, 422);
    assert.equal((await request(`/${second.payload.data.id}`)).payload.data.employee_id, 'AAPL-104');
    assert.equal((await request(`/${first.payload.data.id}`, { method: 'PUT', body: employee() })).status, 200);
    assert.equal(await database.collection('employees').countDocuments(), 2);
});

test('concurrent creates enforce the unique employee ID index', async () => {
    const results = await Promise.all([
        request('', { method: 'POST', body: employee() }),
        request('', { method: 'POST', body: employee() }),
    ]);
    assert.deepEqual(results.map((result) => result.status).sort(), [201, 422]);
    assert.equal(await database.collection('employees').countDocuments(), 1);
});

test('unknown and malformed document IDs return 404 for read, update and delete', async () => {
    for (const id of ['not-an-id', '0123456789abcdef01234567']) {
        for (const method of ['GET', 'PUT', 'DELETE']) {
            const result = await request(`/${id}`, { method, ...(method === 'PUT' ? { body: employee() } : {}) });
            assert.equal(result.status, 404);
        }
    }
});

test('only employee fields are stored, and text fields are trimmed', async () => {
    const result = await request('', { method: 'POST', body: employee({ nama: '  Test Employee  ', role: 'admin', _id: 'injected', $set: { salary: 1 } }) });
    assert.equal(result.status, 201);
    const stored = await database.collection('employees').findOne({ employee_id: 'AAPL-103' });
    assert.equal(stored.nama, 'Test Employee');
    assert.equal(stored.role, undefined);
    assert.equal(stored.$set, undefined);
    assert.equal(stored.salary, 120000);
});

test('malformed JSON gets a readable error and the server remains usable', async () => {
    const response = await fetch(`${baseUrl}/api/v1/employees`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{invalid' });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).message, 'Request body must be valid JSON.');
    assert.equal((await request()).status, 200);
});

test('login endpoints are absent and MongoDB health can be checked', async () => {
    assert.equal((await fetch(`${baseUrl}/api/v1/auth/login`, { method: 'POST' })).status, 404);
    const response = await fetch(`${baseUrl}/api/health`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: 'ok', database: 'mongodb' });
});

test('imports can be rerun without overwriting edits or duplicating employees', async () => {
    assert.equal(await importEmployees(database, [employee()]), 1);
    await database.collection('employees').updateOne({ employee_id: 'AAPL-103' }, { $set: { nama: 'Edited Employee' } });
    assert.equal(await importEmployees(database, [employee()]), 0);
    assert.equal((await database.collection('employees').findOne({ employee_id: 'AAPL-103' })).nama, 'Edited Employee');
    assert.equal(await database.collection('employees').countDocuments(), 1);
});

test('invalid import data is rejected before writing any records', async () => {
    await assert.rejects(importEmployees(database, [employee(), employee({ employee_id: 'AAPL-104', salary: -1 })]), /Invalid employee at row 2/);
    assert.equal(await database.collection('employees').countDocuments(), 0);
});
