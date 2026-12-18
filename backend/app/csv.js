import { textFields, validateEmployee } from './employees.js';
import { audit } from './reporting.js';

const columns = [...textFields, 'salary', 'status', 'joining_date'];

function parseRows(csv) {
    const rows = [];
    let row = [];
    let field = '';
    let quoted = false;
    let closed = false;
    for (let i = 0; i < csv.length; i++) {
        const char = csv[i];
        if (quoted) {
            if (char !== '"') field += char;
            else if (csv[i + 1] === '"') {
                field += '"';
                i++;
            } else {
                quoted = false;
                closed = true;
            }
        } else if (char === ',' || char === '\n' || char === '\r') {
            row.push(field);
            if (row.length > columns.length) throw new Error('Too many columns.');
            if (char !== ',') {
                if (row.length > 1 || field.trim()) rows.push(row);
                if (rows.length > 501) throw new Error('Import up to 500 records at once.');
                row = [];
                if (char === '\r' && csv[i + 1] === '\n') i++;
            }
            field = '';
            closed = false;
        } else if (char === '"' && !field && !closed) quoted = true;
        else if (closed || char === '"') throw new Error('Unexpected quote or text after quote.');
        else field += char;
    }
    if (quoted) throw new Error('Unclosed quoted field.');
    return rows;
}

export function previewCsv(csv) {
    if (typeof csv !== 'string') throw new Error('Choose a CSV file.');
    const [header, ...rows] = parseRows(csv.replace(/^\uFEFF/, '') + '\n');
    if (!rows.length) throw new Error('Include a header and at least one employee.');
    if (new Set(header).size !== header.length || header.some(key => !columns.includes(key))
        || columns.slice(0, 6).some(key => !header.includes(key))) {
        throw new Error('Expected columns: ' + columns.join(', '));
    }
    const ids = new Set();
    return rows.map((row, index) => {
        const input = Object.fromEntries(header.map((key, i) => [key, row[i]?.trim()]));
        if (/^\d+$/.test(input.salary)) input.salary = Number(input.salary);
        const { data, errors } = validateEmployee(input);
        const issues = Object.entries(errors).map(([field, messages]) => field + ': ' + messages[0]);
        if (row.length !== header.length) issues.push('Incorrect column count.');
        if (ids.has(data.employee_id)) issues.push('Duplicate employee ID in file.');
        if (data.employee_id) ids.add(data.employee_id);
        return { row: index + 2, data, issues };
    });
}

export function csvLine(values) {
    return values.map(value => {
        const text = String(value ?? '');
        const safe = /^\s*[=+@-]|^[\t\r\n]/.test(text) ? "'" + text : text;
        return '"' + safe.replaceAll('"', '""') + '"';
    }).join(',') + '\r\n';
}

export function registerCsv(app, database, adminOnly) {
    const employees = database.collection('employees');
    app.get('/api/v1/employees/export', adminOnly, async (request, response) => {
        await audit(database, 'employees.export', request.user);
        response.attachment('peopleflow.csv').type('text/csv');
        response.write(csvLine(columns));
        const cursor = employees.find().sort({ employee_id: 1 });
        for await (const employee of cursor) {
            if (response.destroyed) break;
            const record = { status: 'Active', ...employee };
            if (!response.write(csvLine(columns.map(key => record[key])))) {
                await new Promise(resolve => {
                    function done() {
                        response.off('close', done);
                        response.off('drain', done);
                        resolve();
                    }
                    response.once('close', done).once('drain', done);
                });
            }
        }
        response.end();
    });

    app.post('/api/v1/employees/import', adminOnly, async (request, response) => {
        let rows;
        try {
            rows = previewCsv(request.body?.csv);
        } catch (error) {
            return response.status(422).json({ message: error.message });
        }
        const ids = rows.map(row => row.data.employee_id).filter(Boolean);
        const existing = new Set(await employees.distinct('employee_id', { employee_id: { $in: ids } }));
        for (const row of rows) {
            if (existing.has(row.data.employee_id)) row.issues.push('Employee ID already exists.');
        }
        if (request.body.confirm !== true) return response.json({ data: rows });
        if (rows.some(row => row.issues.length)) {
            return response.status(422).json({ message: 'Correct the marked records before importing.', data: rows });
        }
        const now = new Date();
        const result = await employees.bulkWrite(rows.map(({ data }) => ({
            updateOne: {
                filter: { employee_id: data.employee_id },
                update: { $setOnInsert: { ...data, created_at: now, updated_at: now } },
                upsert: true,
            },
        })));
        await audit(database, 'employees.import', request.user);
        response.status(201).json({ inserted: result.upsertedCount });
    });
}
