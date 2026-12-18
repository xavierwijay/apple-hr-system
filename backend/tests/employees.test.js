import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { once } from 'node:events';
import { MongoMemoryServer } from 'mongodb-memory-server-core';
import { ObjectId } from 'mongodb';
import { createAccount } from '../app/accounts.js';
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

const admin = { name: 'HR Admin', email: 'admin@example.test', password: 'Admin test password', role: 'admin' };
const staff = { name: 'Staff Member', email: 'staff@example.test', password: 'Staff test password', role: 'user' };
let adminCookie;

async function auth(path, { method = 'POST', cookie, body = {}, headers } = {}) {
    return fetch(`${baseUrl}/api/v1/auth/${path}`, {
        method,
        headers: { 'Content-Type': 'application/json', ...(cookie && { Cookie: cookie }), ...headers },
        ...(method !== 'GET' && { body: JSON.stringify(body) }),
    });
}

async function login(account) {
    const response = await auth('login', { body: { email: account.email, password: account.password } });
    assert.equal(response.status, 200);
    return response.headers.get('set-cookie').split(';')[0];
}

async function request(path = '', { method = 'GET', body, cookie = adminCookie } = {}) {
    const response = await fetch(`${baseUrl}/api/v1/employees${path}`, {
        method,
        headers: { ...(cookie && { Cookie: cookie }), ...(body !== undefined && { 'Content-Type': 'application/json' }) },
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
    await Promise.all(['users', 'sessions', 'employees', 'loginAttempts', 'auditLogs'].map((name) => database.collection(name).deleteMany({})));
    await createAccount(database, admin);
    adminCookie = await login(admin);
});

after(async () => {
    if (server) {
        await new Promise((resolve) => server.close(resolve));
    }
    await client?.close();
    await mongo?.stop();
});

test('HR administrators can create, list, read, update and delete employees', async () => {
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
    assert.deepEqual(await request(), { status: 200, payload: { data: [], page: 1, limit: 10, total: 0 } });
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

test('visitors can check MongoDB health', async () => {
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

test('guests receive 401 for every employee route and protected account action', async () => {
    const id = new ObjectId().toHexString();
    for (const [method, path] of [['GET', ''], ['POST', ''], ['GET', `/${id}`], ['PUT', `/${id}`], ['DELETE', `/${id}`]]) {
        assert.equal((await request(path, { method, cookie: null })).status, 401);
    }
    for (const [method, path] of [['GET', 'me'], ['POST', 'logout'], ['POST', 'refresh'], ['PUT', 'password']]) {
        assert.equal((await auth(path, { method })).status, 401);
    }
    assert.equal(await database.collection('employees').countDocuments(), 0);
});

test('staff see no salary and cannot create, edit or delete employees even with a forged role', async () => {
    await createAccount(database, staff);
    const created = await request('', { method: 'POST', body: employee() });
    const path = `/${created.payload.data.id}`;
    const signedIn = await auth('login', { body: { ...staff, role: 'admin' } });
    const cookie = signedIn.headers.get('set-cookie').split(';')[0];

    assert.equal((await signedIn.json()).data.role, 'user');
    const listed = await request('', { cookie });
    const detail = await request(path, { cookie });
    assert.equal(listed.payload.data[0].nama, 'Test Employee');
    assert.deepEqual(listed.payload.data[0], detail.payload.data);
    assert.ok(!('salary' in detail.payload.data));
    for (const [method, target] of [['POST', ''], ['PUT', path], ['DELETE', path]]) {
        const result = await request(target, { method, cookie, body: employee({ employee_id: 'NEW', role: 'admin' }) });
        assert.equal(result.status, 403);
    }
    assert.deepEqual((await request()).payload.data, [created.payload.data]);
});

test('login normalizes email, returns a safe profile and sets an HttpOnly session', async () => {
    const response = await auth('login', { body: { email: ' ADMIN@Example.Test ', password: admin.password } });
    const cookie = response.headers.get('set-cookie');
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=Strict/i);
    const profile = await response.json();
    assert.deepEqual(profile.data, { id: profile.data.id, name: admin.name, email: admin.email, role: 'admin' });
    assert.ok(Date.parse(profile.expiresAt) > Date.now());
    const me = await auth('me', { method: 'GET', cookie: cookie.split(';')[0] });
    assert.equal(me.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await me.json(), profile);
});

test('bad login input returns 422, wrong credentials return 401 and repeated attempts return 429', async () => {
    const invalid = await auth('login', { body: { email: { $ne: null }, password: 'test' } });
    assert.equal(invalid.status, 422);
    const unknown = await auth('login', { body: staff });
    assert.equal(unknown.status, 401);
    const message = await unknown.json();
    for (let index = 0; index < 5; index++) {
        const response = await auth('login', { body: { email: admin.email, password: 'incorrect' } });
        assert.equal(response.status, 401);
        assert.deepEqual(await response.json(), message);
    }
    const limited = await auth('login', { body: admin });
    assert.equal(limited.status, 429);
    assert.equal(await database.collection('sessions').countDocuments(), 1);
    await database.collection('loginAttempts').updateMany({}, { $set: { expiresAt: new Date(0) } });
    assert.equal((await auth('login', { body: admin })).status, 200);
});

test('a cross-site request gets 403 and a form submission gets 415 without ending the session', async () => {
    const crossSite = await auth('logout', { cookie: adminCookie, headers: { 'Sec-Fetch-Site': 'cross-site' } });
    assert.equal(crossSite.status, 403);
    const form = await auth('logout', { cookie: adminCookie, headers: { 'Content-Type': 'text/plain' } });
    assert.equal(form.status, 415);
    assert.equal((await request()).status, 200);
});

test('refresh rotates the session and logout invalidates the new cookie', async () => {
    const refreshed = await auth('refresh', { cookie: adminCookie });
    assert.equal(refreshed.status, 200);
    const cookie = refreshed.headers.get('set-cookie').split(';')[0];
    assert.equal((await request()).status, 401);
    assert.equal((await request('', { cookie })).status, 200);
    assert.equal((await auth('logout', { cookie })).status, 204);
    assert.equal((await request('', { cookie })).status, 401);
});

test('role changes take effect on the next request and expired sessions return 401 before TTL cleanup', async () => {
    await database.collection('users').updateOne({ email: admin.email }, { $set: { role: 'user' } });
    assert.equal((await request('', { method: 'POST', body: employee() })).status, 403);
    await database.collection('sessions').updateMany({}, { $set: { expiresAt: new Date(0) } });
    assert.equal((await request()).status, 401);
});

test('changing a password requires the current password and revokes all sessions', async () => {
    const otherCookie = await login(admin);
    const newPassword = 'Changed test password';
    const change = (password, replacement) => auth('password', {
        method: 'PUT', cookie: adminCookie, body: { password, newPassword: replacement },
    });

    assert.equal((await change('wrong', newPassword)).status, 422);
    assert.equal((await change(admin.password, 'short')).status, 422);
    assert.equal((await change(admin.password, newPassword)).status, 204);
    assert.equal((await request()).status, 401);
    assert.equal((await request('', { cookie: otherCookie })).status, 401);
    assert.equal(await createAccount(database, { ...admin, role: 'user' }), false);
    assert.equal((await auth('login', { body: admin })).status, 401);
    const signedIn = await auth('login', { body: { email: admin.email, password: newPassword } });
    assert.equal((await signedIn.json()).data.role, 'admin');
});

async function report(path, cookie) {
    return fetch(`${baseUrl}/api/v1/${path}`, { headers: cookie ? { cookie } : {} });
}

test('pagination, search and filters retain matching total and stable ordering', async () => {
    await importEmployees(database, [employee({ nama: 'Beta' }), employee({ employee_id: 'PF-2', nama: 'Alpha' }), employee({ employee_id: 'PF-3', team_division: 'Sales' })]);
    const result = await request('?search=design&department=Design&status=Active&limit=1&page=2&sort=nama&order=asc');
    assert.equal(result.payload.total, 2);
    assert.deepEqual(result.payload.data.map(record => record.nama), ['Beta']);
    assert.equal(result.payload.data[0].joining_date, null);
    assert.equal(result.payload.data[0].status, 'Active');
    assert.equal((await request('?limit=101')).status, 400);
});

test('analytics omit payroll for staff and do not infer missing joining dates', async () => {
    await createAccount(database, staff);
    const cookie = await login(staff);
    await importEmployees(database, [employee({ joining_date: '2025-03-18' }), employee({ employee_id: 'PF-2' })]);
    const { data } = await (await report('analytics', adminCookie)).json();
    assert.equal(data.monthlyPayroll, 20000);
    assert.deepEqual(data.hires, [{ _id: '2025-03', count: 1 }]);
    assert.deepEqual(data.departments, [{ _id: 'Design', count: 2 }]);
    assert.deepEqual(data.locations, [{ _id: 'Cupertino', count: 2 }]);
    const summary = await (await report('analytics', cookie)).json();
    assert.equal(summary.data.total, 2);
    assert.ok(!('monthlyPayroll' in summary.data));
    assert.equal((await report('analytics')).status, 401);
    assert.equal((await report('audit', cookie)).status, 403);
    assert.equal((await report('employees/export', cookie)).status, 403);
    assert.equal((await request('/import', { method: 'POST', body: {}, cookie })).status, 403);
    assert.equal((await request('?sort=salary', { cookie })).status, 400);
});

test('CSV preview writes nothing, confirm revalidates IDs and export includes new records', async () => {
    const csv = 'employee_id,nama,role_title,team_division,location,salary\nPF-1,Alex,Designer,Design,Remote,90000';
    const upload = confirm => request('/import', { method: 'POST', body: { csv, confirm } });
    const preview = await upload(false);
    assert.deepEqual(preview.payload.data[0].issues, []);
    assert.equal(await database.collection('employees').countDocuments(), 0);
    assert.equal((await upload(true)).status, 201);
    assert.equal((await upload(true)).status, 422);
    assert.equal(await database.collection('employees').countDocuments(), 1);
    assert.match(await (await report('employees/export', adminCookie)).text(), /"PF-1","Alex"/);
});

test('audit history records account and employee actions without request contents', async () => {
    const created = await request('', { method: 'POST', body: employee() });
    const path = '/' + created.payload.data.id;
    await request(path);
    await request(path, { method: 'PUT', body: employee() });
    await request(path, { method: 'DELETE' });
    const { data } = await (await report('audit', adminCookie)).json();
    assert.deepEqual(data.map(entry => entry.action), ['employee.delete', 'employee.update', 'employee.read', 'employee.create', 'auth.login']);
    for (const entry of data) assert.deepEqual(Object.keys(entry).sort(), ['_id', 'action', 'actorId', 'occurredAt', 'targetId']);
    const stored = await database.collection('auditLogs').find().toArray();
    for (const entry of stored) {
        assert.deepEqual(Object.keys(entry).sort(), ['_id', 'action', 'actorId', 'occurredAt', 'targetId']);
        assert.ok(entry.actorId instanceof ObjectId);
        assert.ok(entry.targetId === null || entry.targetId instanceof ObjectId);
    }
});
