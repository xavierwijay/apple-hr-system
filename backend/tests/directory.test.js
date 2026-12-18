import assert from 'node:assert/strict';
import { test } from 'node:test';
import { csvLine, previewCsv } from '../app/csv.js';
import { directoryQuery } from '../app/reporting.js';
import { validateEmployee } from '../app/employees.js';

const header = 'employee_id,nama,role_title,team_division,location,salary,status,joining_date\r\n';
const row = 'PF-101,"Kim, Ari",Engineer,Product,Remote,120000,On leave,2024-02-29';

test('CSV preview accepts BOM, quoted commas, escaped quotes and line breaks', () => {
    const [record] = previewCsv('\uFEFF' + header + row.replace('Kim, Ari', 'Kim, ""Ari""\nLee'));
    assert.deepEqual(record.issues, []);
    assert.equal(record.data.nama, 'Kim, "Ari"\nLee');
    assert.equal(record.data.salary, 120000);
    assert.equal(record.data.joining_date, '2024-02-29');
});

test('preview flags duplicate IDs, impossible dates, invalid status and fractional salaries', () => {
    const records = previewCsv(header + row + '\n' + row.replace('2024', '2025').replace('On leave', 'Unknown').replace('120000', '0.1'));
    assert.equal(records[1].row, 3);
    const errors = records[1].issues.join(' ');
    for (const value of ['Duplicate', 'joining_date', 'salary', 'status']) assert.ok(errors.includes(value));
});

test('CSV rejects malformed headers, quotes and oversized batches', () => {
    assert.throws(() => previewCsv('nama,password\nAlex,test'), /Expected columns/);
    assert.throws(() => previewCsv(header + '"bad'), /Unclosed/);
    assert.throws(() => previewCsv(header + (row + '\n').repeat(501)), /500/);
});

test('export escapes formula prefixes, delimiters and quotes', () => {
    assert.equal(csvLine(['=1+2', 'a,"b"', ' @test', 0]), '"\'=1+2","a,""b""","\' @test","0"\r\n');
});

test('filters allow only known sorts, bounded pages and literal searches', () => {
    for (const query of [{ page: '0' }, { limit: '101' }, { sort: '$where' }, { search: ['abc'] }, { sort: 'salary' }]) {
        assert.equal(directoryQuery(query, false), null);
    }
    const query = directoryQuery({ search: '.*', department: 'People', sort: 'salary', order: 'asc' }, true);
    assert.equal(query.filter.$or[0].employee_id.test('PF-101'), false);
    assert.equal(query.filter.$or[0].employee_id.test('PF-.*'), true);
    assert.deepEqual(query.sort, { salary: 1, _id: 1 });
    assert.equal(query.filter.team_division, 'People');
});

test('omitted optional fields leave existing metadata untouched during updates', () => {
    const { data } = validateEmployee({});
    assert.equal(Object.hasOwn(data, 'status'), false);
    assert.equal(Object.hasOwn(data, 'joining_date'), false);
});
