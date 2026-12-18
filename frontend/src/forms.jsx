import { useEffect, useRef, useState } from 'react';
import { Icon } from './ui.jsx';

const emptyEmployee = {
    employee_id: '',
    nama: '',
    role_title: '',
    team_division: '',
    location: '',
    salary: '',
};

export function EmployeeDialog({ request, employee, onClose, onSaved }) {
    const [values, setValues] = useState(employee ? { ...employee, salary: String(employee.salary) } : emptyEmployee);
    const [errors, setErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);
    const dialog = useRef(null);
    useEffect(() => { dialog.current.showModal(); }, []);
    const isEditing = Boolean(employee);

    function updateField(event) {
        setValues((current) => ({ ...current, [event.target.name]: event.target.value }));
        setErrors((current) => ({ ...current, [event.target.name]: undefined, form: undefined }));
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setSubmitting(true);
        setErrors({});

        try {
            const path = isEditing ? `/employees/${employee.id}` : '/employees';
            await request(path, {
                method: isEditing ? 'PUT' : 'POST',
                body: { ...values, salary: Number(values.salary) },
            });
            await onSaved(isEditing ? 'Employee record updated.' : 'Employee added to the directory.');
            onClose();
        } catch (saveError) {
            setErrors({ ...saveError.fields, form: saveError.fields && Object.keys(saveError.fields).length ? '' : saveError.message });
        } finally {
            setSubmitting(false);
        }
    }

    const fields = [
        ['employee_id', 'Employee ID', 'PF-103'],
        ['nama', 'Full name', 'Employee name'],
        ['role_title', 'Position', 'Product Designer'],
        ['team_division', 'Department', 'Design'],
        ['location', 'Location', 'Singapore'],
        ['salary', 'Annual salary (USD)', '120000'],
    ];

    return (
        <dialog className="hr-dialog" ref={dialog} aria-labelledby="employee-dialog-title" onCancel={event => submitting ? event.preventDefault() : onClose()}>
                <header className="hr-dialog-header">
                    <div><p className="hr-eyebrow">EMPLOYEE RECORD</p><h2 id="employee-dialog-title">{isEditing ? 'Edit employee' : 'Add a person'}</h2></div>
                    <button className="hr-icon-button" type="button" onClick={onClose} disabled={submitting} aria-label="Close dialog"><Icon name="x" /></button>
                </header>
                <form onSubmit={handleSubmit}>
                    {errors.form && <div className="hr-alert" role="alert">{errors.form}</div>}
                    <div className="hr-form-grid">
                        <label className="hr-label">Employment status
                            <select className="hr-input" name="status" value={values.status ?? 'Active'} onChange={updateField}>
                                <option>Active</option><option>On leave</option><option>Inactive</option>
                            </select>
                            {errors.status && <span className="hr-field-error">{errors.status[0]}</span>}
                        </label>
                        <label className="hr-label">Joining date
                            <input className="hr-input" type="date" name="joining_date" value={values.joining_date ?? ''} onChange={updateField} />
                            {errors.joining_date && <span className="hr-field-error">{errors.joining_date[0]}</span>}
                        </label>
                        {fields.map(([name, label, placeholder]) => (
                            <label className="hr-label" key={name}>
                                {label}
                                <input
                                    className={`hr-input ${errors[name] ? 'hr-input-error' : ''}`}
                                    name={name}
                                    type={name === 'salary' ? 'number' : 'text'}
                                    min={name === 'salary' ? '0' : undefined}
                                    max={name === 'salary' ? Number.MAX_SAFE_INTEGER : undefined}
                                    maxLength={name === 'salary' ? undefined : 255}
                                    step={name === 'salary' ? '1' : undefined}
                                    placeholder={placeholder}
                                    value={values[name] ?? ''}
                                    onChange={updateField}
                                    required
                                />
                                {errors[name]?.[0] && <span className="hr-field-error">{errors[name][0]}</span>}
                            </label>
                        ))}
                    </div>
                    <div className="hr-dialog-actions">
                        <button className="hr-button hr-button-light" type="button" onClick={onClose} disabled={submitting}>Cancel</button>
                        <button className="hr-button hr-button-dark" type="submit" disabled={submitting}>{submitting ? 'Saving…' : isEditing ? 'Save changes' : 'Add employee'}</button>
                    </div>
                </form>
        </dialog>
    );
}

export function AccountDialog({ user, request, onClose, onSignOut }) {
    const dialog = useRef(null);
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        dialog.current.showModal();
    }, []);

    async function changePassword(event) {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        const newPassword = fields.get('newPassword');
        if (newPassword !== fields.get('confirmation')) {
            setError('The new passwords do not match.');
            return;
        }
        setSaving(true);
        setError('');
        try {
            await request('/auth/password', {
                method: 'PUT',
                body: { password: fields.get('password'), newPassword },
            });
            onSignOut('Password updated. Sign in again on each device.');
        } catch (error) {
            setError(error.message);
            setSaving(false);
        }
    }

    return (
        <dialog className="hr-dialog hr-account" ref={dialog} aria-labelledby="account-title" onCancel={(event) => saving ? event.preventDefault() : onClose()}>
            <header className="hr-dialog-header">
                <div>
                    <p className="hr-eyebrow">{user.role === 'admin' ? 'HR ADMIN' : 'STAFF · READ ONLY'}</p>
                    <h2 id="account-title">{user.name}</h2>
                    <p className="hr-muted">{user.email}</p>
                </div>
                <button type="button" className="hr-icon-button" disabled={saving} aria-label="Close account settings" onClick={onClose}><Icon name="x" /></button>
            </header>
            <form onSubmit={changePassword}>
                <h3 className="text-sm font-semibold">Change password</h3>
                <p className="hr-muted">Use 12–128 characters. This signs you out on all devices.</p>
                <label className="hr-label">Current password<input className="hr-input" name="password" type="password" autoComplete="current-password" maxLength={128} required /></label>
                <label className="hr-label">New password<input className="hr-input" name="newPassword" type="password" autoComplete="new-password" minLength={12} maxLength={128} required /></label>
                <label className="hr-label">Confirm new password<input className="hr-input" name="confirmation" type="password" autoComplete="new-password" minLength={12} maxLength={128} required /></label>
                {error && <p className="hr-field-error" role="alert">{error}</p>}
                <div className="hr-dialog-actions">
                    <button type="button" className="hr-button hr-button-light" disabled={saving} onClick={onClose}>Cancel</button>
                    <button className="hr-button hr-button-dark" disabled={saving}>{saving ? 'Updating…' : 'Update password'}</button>
                </div>
            </form>
        </dialog>
    );
}
