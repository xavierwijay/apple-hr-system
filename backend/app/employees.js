export const textFields = ['employee_id', 'nama', 'role_title', 'team_division', 'location'];

export function validateEmployee(body) {
    const input = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
    const data = {};
    const errors = {};

    for (const field of textFields) {
        if (typeof input[field] !== 'string' || !input[field].trim()) {
            errors[field] = ['This field is required and must be text.'];
        } else if (input[field].trim().length > 255) {
            errors[field] = ['This field must not exceed 255 characters.'];
        } else {
            data[field] = input[field].trim();
        }
    }

    if (!Number.isSafeInteger(input.salary) || input.salary < 0) {
        errors.salary = ['Salary must be a non-negative whole number.'];
    } else {
        data.salary = input.salary;
    }

    return { data, errors };
}

export function canAccessEmployees(role, method) {
    if (method === 'GET' || method === 'HEAD') {
        return role === 'user' || role === 'admin';
    }
    return role === 'admin' && ['POST', 'PUT', 'DELETE'].includes(method);
}

export function serializeEmployee(employee, role) {
    return {
        id: employee._id.toHexString(),
        employee_id: employee.employee_id,
        nama: employee.nama,
        role_title: employee.role_title,
        team_division: employee.team_division,
        location: employee.location,
        ...(role === 'admin' ? { salary: employee.salary } : {}),
        created_at: employee.created_at,
        updated_at: employee.updated_at,
    };
}
