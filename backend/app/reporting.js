import { textFields } from './employees.js';

export function audit(database, action, user, targetId = null) {
    return database.collection('auditLogs').insertOne({
        action, actorId: user?._id ?? null, targetId, occurredAt: new Date(),
    });
}

export function directoryQuery(query, admin) {
    const { page = '1', limit = '10', sort = 'created_at', order = 'desc', search = '', department, location, status } = query;
    const fields = [...textFields, 'status', 'joining_date', 'created_at'];
    if (admin) fields.push('salary');
    if (Object.values(query).some(value => typeof value !== 'string' || value.length > 255)
        || !/^[1-9]\d{0,6}$/.test(page) || !/^[1-9]\d{0,2}$/.test(limit) || Number(limit) > 100
        || !fields.includes(sort) || !['asc', 'desc'].includes(order)) return null;

    const filter = {};
    if (department) filter.team_division = department;
    if (location) filter.location = location;
    if (status) filter.status = status === 'Active' ? { $in: [null, 'Active'] } : status;
    if (search.trim()) {
        const pattern = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        filter.$or = textFields.map(field => ({ [field]: pattern }));
    }
    const direction = order === 'asc' ? 1 : -1;
    return { filter, page: Number(page), limit: Number(limit), sort: { [sort]: direction, _id: direction } };
}

export async function analytics(employees, admin) {
    const distribution = field => [
        { $group: { _id: '$' + field, count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } },
    ];
    const totals = { _id: null, total: { $sum: 1 } };
    if (admin) totals.annual = { $sum: '$salary' };
    const [result] = await employees.aggregate([{ $facet: {
        totals: [{ $group: totals }],
        departments: distribution('team_division'),
        locations: distribution('location'),
        hires: [
            { $match: { joining_date: { $type: 'string' } } },
            { $group: { _id: { $substrBytes: ['$joining_date', 0, 7] }, count: { $sum: 1 } } },
            { $sort: { _id: 1 } },
        ],
    } }]).toArray();
    const { totals: [summary], ...groups } = result;
    return {
        ...groups, total: summary?.total ?? 0,
        ...(admin && { monthlyPayroll: Math.round((summary?.annual ?? 0) * 100 / 12) / 100 }),
    };
}
