import { analytics, audit, directoryQuery } from './reporting.js';
import { registerCsv } from './csv.js';
import express from 'express';
import { ObjectId } from 'mongodb';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { registerAuth } from './auth.js';
import { serializeEmployee, validateEmployee } from './employees.js';

export function createApp(database, { serveFrontend = true } = {}) {
    const app = express();
    const employees = database.collection('employees');
    app.disable('x-powered-by');
    const parseBody = express.json({ limit: '32kb' });
    const parseImport = express.json({ limit: '2mb' });
    app.use((request, response, next) => {
        const parser = request.path === '/api/v1/employees/import' ? parseImport : parseBody;
        parser(request, response, next);
    });

    app.get('/api/health', async (request, response) => {
        await database.command({ ping: 1 });
        response.json({ status: 'ok', database: 'mongodb' });
    });

    const { authenticate, adminOnly } = registerAuth(app, database);
    registerCsv(app, database, adminOnly);
    app.get('/api/v1/analytics', authenticate, async (request, response) => {
        response.json({ data: await analytics(employees, request.user.role === 'admin') });
    });
    app.get('/api/v1/audit', authenticate, adminOnly, async (request, response) => {
        const logs = await database.collection('auditLogs').find({}, {
            projection: { actorId: 1, action: 1, targetId: 1, occurredAt: 1 },
        }).sort({ occurredAt: -1, _id: -1 }).limit(100).toArray();
        response.json({ data: logs });
    });

    app.param('id', (request, response, next, id) => {
        if (!/^[a-f\d]{24}$/i.test(id)) {
            return response.status(404).json({ message: 'Employee not found.' });
        }
        request.employeeId = new ObjectId(id);
        next();
    });

    app.get('/api/v1/employees', async (request, response) => {
        const query = directoryQuery(request.query, request.user.role === 'admin');
        if (!query) return response.status(400).json({ message: 'Invalid filter, sort or page.' });
        const { filter, page, limit, sort } = query;
        const [records, total] = await Promise.all([
            employees.find(filter).sort(sort).skip((page - 1) * limit).limit(limit).toArray(),
            employees.countDocuments(filter),
        ]);
        await audit(database, 'employee.list', request.user);
        response.json({ data: records.map(employee => serializeEmployee(employee, request.user.role)), total, page, limit });
    });

    app.get('/api/v1/employees/:id', async (request, response) => {
        const employee = await employees.findOne({ _id: request.employeeId });
        if (!employee) {
            return response.status(404).json({ message: 'Employee not found.' });
        }
        await audit(database, 'employee.read', request.user, request.employeeId);
        response.json({ data: serializeEmployee(employee, request.user.role) });
    });

    function validateRequest(request, response, next) {
        const { data, errors } = validateEmployee(request.body);
        if (Object.keys(errors).length) {
            return response.status(422).json({ message: 'Please check the employee details.', errors });
        }
        request.employeeData = data;
        next();
    }

    app.post('/api/v1/employees', validateRequest, async (request, response) => {
        const now = new Date();
        const employee = { ...request.employeeData, created_at: now, updated_at: now };
        const { insertedId } = await employees.insertOne(employee);
        await audit(database, 'employee.create', request.user, insertedId);
        response.status(201).json({ data: serializeEmployee({ ...employee, _id: insertedId }, request.user.role) });
    });

    app.put('/api/v1/employees/:id', validateRequest, async (request, response) => {
        const employee = await employees.findOneAndUpdate(
            { _id: request.employeeId },
            { $set: { ...request.employeeData, updated_at: new Date() } },
            { returnDocument: 'after' },
        );
        if (!employee) {
            return response.status(404).json({ message: 'Employee not found.' });
        }
        await audit(database, 'employee.update', request.user, request.employeeId);
        response.json({ data: serializeEmployee(employee, request.user.role) });
    });

    app.delete('/api/v1/employees/:id', async (request, response) => {
        const { deletedCount } = await employees.deleteOne({ _id: request.employeeId });
        if (!deletedCount) {
            return response.status(404).json({ message: 'Employee not found.' });
        }
        await audit(database, 'employee.delete', request.user, request.employeeId);
        response.status(204).end();
    });

    app.use('/api', (request, response) => response.status(404).json({ message: 'Endpoint not found.' }));

    const frontendDirectory = fileURLToPath(new URL('../../frontend/dist/', import.meta.url));
    if (serveFrontend && existsSync(`${frontendDirectory}/index.html`)) {
        app.use(express.static(frontendDirectory));
        app.get('/', (request, response) => response.sendFile(`${frontendDirectory}/index.html`));
    }

    app.use((request, response) => response.status(404).json({ message: 'Endpoint not found.' }));
    app.use((error, request, response, next) => {
        if (response.headersSent) {
            return next(error);
        }
        if (error.code === 11000 && error.keyPattern?.employee_id) {
            return response.status(422).json({
                message: 'Please check the employee details.',
                errors: { employee_id: ['This employee ID is already in use.'] },
            });
        }
        if (error.type === 'entity.parse.failed') {
            return response.status(400).json({ message: 'Request body must be valid JSON.' });
        }
        if (error.type === 'entity.too.large') {
            return response.status(413).json({ message: 'Request body is too large.' });
        }
        console.error('API request failed:', error.name);
        response.status(503).json({ message: 'The database is unavailable. Please try again.' });
    });

    return app;
}
