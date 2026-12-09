import { validateEmployee } from '../app/employees.js';

export async function importEmployees(database, records) {
    if (!Array.isArray(records)) {
        throw new Error('The import file must contain an array of employees.');
    }
    const employees = records.map((record, index) => {
        const { data, errors } = validateEmployee(record);
        if (Object.keys(errors).length) {
            throw new Error(`Invalid employee at row ${index + 1}: ${Object.keys(errors).join(', ')}`);
        }
        return data;
    });

    let inserted = 0;
    for (const employee of employees) {
        const now = new Date();
        const result = await database.collection('employees').updateOne(
            { employee_id: employee.employee_id },
            { $setOnInsert: { ...employee, created_at: now, updated_at: now } },
            { upsert: true },
        );
        inserted += result.upsertedCount;
    }
    return inserted;
}
