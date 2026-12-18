import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ObjectId } from 'mongodb';
import { matchesPassword, normalizeEmail, passwordCredentials, validPassword } from '../app/accounts.js';
import { canAccessEmployees, serializeEmployee } from '../app/employees.js';

test('identical passwords receive different salted hashes and only exact matches succeed', async () => {
    const password = 'My test password!';
    const first = await passwordCredentials(password);
    const second = await passwordCredentials(password);

    assert.notEqual(first.salt, second.salt);
    assert.notEqual(first.passwordHash, second.passwordHash);
    assert.equal(await matchesPassword(first, password), true);
    assert.equal(await matchesPassword(first, password.toLowerCase()), false);
    assert.equal(await matchesPassword(null, password), false);
});

test('account emails are normalized and invalid query values are rejected', () => {
    assert.equal(normalizeEmail('  STAFF@Example.Test '), 'staff@example.test');
    for (const value of [null, { $ne: null }, 'a@@example.test', 'abc', 'a @example.test', 'a'.repeat(250) + '@hr.test']) {
        assert.equal(normalizeEmail(value), '');
    }
});

test('new passwords require 12 to 128 characters and cannot be blank', () => {
    assert.equal(validPassword('a'.repeat(12)), true);
    assert.equal(validPassword('a'.repeat(128)), true);
    for (const value of ['a'.repeat(11), 'a'.repeat(129), ' '.repeat(12), null, []]) {
        assert.equal(validPassword(value), false);
    }
});

test('only administrators can write employee records and unknown roles have no permissions', () => {
    const methods = ['GET', 'HEAD', 'POST', 'PUT', 'DELETE', 'PATCH'];
    const allowed = (role) => methods.filter((method) => canAccessEmployees(role, method));

    assert.deepEqual(allowed('admin'), ['GET', 'HEAD', 'POST', 'PUT', 'DELETE']);
    assert.deepEqual(allowed('user'), ['GET', 'HEAD']);
    assert.deepEqual(allowed('manager'), []);
    assert.deepEqual(allowed(undefined), []);
});

test('salary is omitted by default and only disclosed to administrators', () => {
    const employee = { _id: new ObjectId(), nama: 'Example', salary: 120000 };
    for (const role of ['user', 'manager', undefined]) {
        const record = serializeEmployee(employee, role);
        assert.equal(record.nama, 'Example');
        assert.ok(!Object.hasOwn(record, 'salary'));
    }
    assert.equal(serializeEmployee(employee, 'admin').salary, 120000);
});
