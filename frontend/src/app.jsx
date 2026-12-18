import { createRoot } from 'react-dom/client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const API_BASE = '/api/v1';

async function apiRequest(path, { method = 'GET', body } = {}) {
    const response = await fetch(`${API_BASE}${path}`, {
        method,
        headers: {
            Accept: 'application/json',
            ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
    });

    const payload = response.status === 204 ? null : await response.json().catch(() => null);

    if (!response.ok) {
        const error = new Error(payload?.message ?? 'Unable to complete the request. Please try again.');
        error.status = response.status;
        error.fields = payload?.errors ?? {};
        throw error;
    }

    return payload;
}

function Icon({ name, size = 18 }) {
    const paths = {
        search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
        plus: <><path d="M12 5v14M5 12h14" /></>,
        edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" /></>,
        trash: <><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6" /></>,
        logout: <><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" /></>,
        people: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
        location: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
        team: <><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M8 9h8M8 13h5" /></>,
        arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
        close: <><path d="m18 6-12 12M6 6l12 12" /></>,
    };

    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {paths[name]}
        </svg>
    );
}

function AppleMark({ size = 28 }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M17.05 12.54c.02 2.07 1.82 2.76 1.84 2.77-.02.05-.29 1.01-.95 2-.57.85-1.16 1.69-2.09 1.71-.91.02-1.21-.55-2.26-.55-1.05 0-1.38.53-2.24.57-.9.03-1.59-.92-2.16-1.77-1.17-1.7-2.06-4.8-.86-6.9.6-1.04 1.67-1.7 2.84-1.72.89-.02 1.73.6 2.28.6.55 0 1.57-.74 2.64-.63.45.02 1.72.18 2.53 1.37-.07.05-1.51.88-1.57 2.55ZM15.32 6.62c.48-.58.81-1.39.72-2.2-.69.03-1.52.46-2.01 1.04-.44.5-.83 1.32-.73 2.1.77.06 1.55-.39 2.02-.94Z" />
        </svg>
    );
}

function initials(name = '') {
    return name.split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'HR';
}

function formatSalary(value) {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(Number(value));
}

function LoginScreen({ onLogin, notice }) {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    async function handleSubmit(event) {
        event.preventDefault();
        setError('');
        setSubmitting(true);

        try {
            onLogin(await apiRequest('/auth/login', { method: 'POST', body: { email, password } }));
        } catch (loginError) {
            setError(loginError.message);
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <main className="hr-login-page">
            <div className="hr-login-topline"><span><AppleMark size={22} /> Apple Directory</span><span>PEOPLE & CULTURE</span></div>
            <section className="hr-login-layout">
                <div className="hr-login-story">
                    <div className="hr-eyebrow"><span className="hr-eyebrow-dot" /> HUMAN RESOURCES</div>
                    <h1>Employee<br /><em>Directory</em></h1>
                    <p>Find colleagues by name, team, or location across Apple.</p>
                    <div className="hr-login-footnote">Internal access only</div>
                </div>

                <form className="hr-login-card" onSubmit={handleSubmit}>
                    <div className="hr-login-card-heading">
                        <div className="hr-lock-icon"><span /></div>
                        <p className="hr-eyebrow">HR DIRECTORY</p>
                        <h2>Sign in</h2>
                        <p className="hr-muted">Use the work account provided by HR.</p>
                    </div>
                    {notice && !error && <p className="hr-notice" role="status">{notice}</p>}
                    {error && <div className="hr-alert" role="alert">{error}</div>}
                    <label className="hr-label" htmlFor="email">Email address</label>
                    <input className="hr-input" id="email" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required />
                    <label className="hr-label" htmlFor="password">Password</label>
                    <div className="hr-password">
                        <input className="hr-input" id="password" maxLength={128} type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
                        <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)}>{showPassword ? 'Hide' : 'Show'}</button>
                    </div>
                    <button className="hr-button hr-button-dark hr-login-button" type="submit" disabled={submitting}>
                        {submitting ? 'Signing in…' : 'Continue'} <Icon name="arrow" size={17} />
                    </button>
                </form>
            </section>
            <footer className="hr-login-footer"><span>© Apple Directory</span><span>Human Resources</span></footer>
        </main>
    );
}

const emptyEmployee = {
    employee_id: '',
    nama: '',
    role_title: '',
    team_division: '',
    location: '',
    salary: '',
};

function EmployeeDialog({ request, employee, onClose, onSaved }) {
    const [values, setValues] = useState(employee ? { ...employee, salary: String(employee.salary) } : emptyEmployee);
    const [errors, setErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);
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
        ['employee_id', 'Employee ID', 'AAPL-103'],
        ['nama', 'Full name', 'Employee name'],
        ['role_title', 'Job title', 'Product Designer'],
        ['team_division', 'Team / division', 'Design'],
        ['location', 'Location', 'Apple Park, Cupertino'],
        ['salary', 'Annual salary (USD)', '120000'],
    ];

    return (
        <div className="hr-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (!submitting && event.target === event.currentTarget) onClose(); }}>
            <section className="hr-dialog" role="dialog" aria-modal="true" aria-labelledby="employee-dialog-title">
                <header className="hr-dialog-header">
                    <div><p className="hr-eyebrow">EMPLOYEE RECORD</p><h2 id="employee-dialog-title">{isEditing ? 'Edit employee' : 'Add a person'}</h2></div>
                    <button className="hr-icon-button" type="button" onClick={onClose} disabled={submitting} aria-label="Close dialog"><Icon name="close" /></button>
                </header>
                <form onSubmit={handleSubmit}>
                    {errors.form && <div className="hr-alert" role="alert">{errors.form}</div>}
                    <div className="hr-form-grid">
                        {fields.map(([name, label, placeholder]) => (
                            <label className={`hr-label ${name === 'location' ? 'hr-span-two' : ''}`} key={name}>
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
            </section>
        </div>
    );
}

function Dashboard({ user, request, employees, loading, error, onRefresh, onSignOut }) {
    const isAdmin = user.role === 'admin';
    const [showAccount, setShowAccount] = useState(false);
    const [signingOut, setSigningOut] = useState(false);
    const [search, setSearch] = useState('');
    const [dialogEmployee, setDialogEmployee] = useState(undefined);
    const [toast, setToast] = useState('');
    const locations = useMemo(() => new Set(employees.map((employee) => employee.location)).size, [employees]);

    const divisions = useMemo(() => new Set(employees.map((employee) => employee.team_division)).size, [employees]);
    const visibleEmployees = useMemo(() => {
        const normalizedSearch = search.trim().toLowerCase();
        if (!normalizedSearch) return employees;

        return employees.filter((employee) => [
            employee.employee_id,
            employee.nama,
            employee.role_title,
            employee.team_division,
            employee.location,
        ].some((value) => value.toLowerCase().includes(normalizedSearch)));
    }, [employees, search]);

    useEffect(() => {
        if (!toast) return undefined;
        const timeout = window.setTimeout(() => setToast(''), 3200);
        return () => window.clearTimeout(timeout);
    }, [toast]);

    async function signOut() {
        setSigningOut(true);
        try {
            await request('/auth/logout', { method: 'POST', body: {} });
            onSignOut('You have signed out.');
        } catch {
            setToast('Unable to sign out. Check your connection and try again.');
            setSigningOut(false);
        }
    }

    async function deleteEmployee(employee) {
        if (!window.confirm(`Delete ${employee.nama} from the directory?`)) return;

        try {
            await request(`/employees/${employee.id}`, { method: 'DELETE' });
            setToast(`${employee.nama} was removed from the directory.`);
            await onRefresh();
        } catch (error) {
            setToast(error.message);
        }
    }

    return (
        <div className="hr-app-shell">
            <header className="hr-topbar">
                <div className="hr-topbar-inner">
                    <a className="hr-brand" href="/" aria-label="Apple Directory home"><AppleMark /><span>Apple Directory</span><i>HR</i></a>
                    <div className="hr-topbar-right">
                        <button className="hr-user-chip" type="button" onClick={() => setShowAccount(true)} aria-label="Account settings" title="Account settings">
                            <span className="hr-avatar hr-avatar-small">{initials(user.name)}</span>
                            <div><strong>{user.name}</strong><span>{isAdmin ? 'HR Admin' : 'Staff'}</span></div>
                        </button>
                        <button className="hr-icon-button hr-logout" type="button" disabled={signingOut} onClick={signOut} aria-label="Sign out" title="Sign out"><Icon name="logout" /></button>
                    </div>
                </div>
            </header>

            <main className="hr-main">
                <div className="hr-welcome-row">
                    <div>
                        <p className="hr-eyebrow">PEOPLE & CULTURE <span className="hr-eyebrow-divider">/</span> DIRECTORY</p>
                        <h1>People <span className="hr-title-count">{String(employees.length).padStart(2, '0')}</span></h1>
                        <p className="hr-muted">{isAdmin ? 'Manage employee profiles and compensation.' : 'Browse employee profiles. Contact HR to request changes.'}</p>
                    </div>
                    {isAdmin && <button className="hr-button hr-button-dark" type="button" disabled={loading || Boolean(error)} onClick={() => setDialogEmployee(null)}><Icon name="plus" size={17} /> Add employee</button>}
                </div>

                <section className="hr-metrics" aria-label="Directory summary">
                    <article className="hr-metric-card hr-metric-dark"><span className="hr-metric-label">IN THE DIRECTORY</span><div className="hr-metric-bottom"><strong>{employees.length.toString().padStart(2, '0')}</strong><span><Icon name="people" size={19} /></span></div><p>People making a difference</p></article>
                    <article className="hr-metric-card"><span className="hr-metric-label">TEAMS & DIVISIONS</span><div className="hr-metric-bottom"><strong>{divisions.toString().padStart(2, '0')}</strong><span><Icon name="team" size={19} /></span></div><p>Working together across Apple</p></article>
                    <article className="hr-metric-card"><span className="hr-metric-label">LOCATIONS</span><div className="hr-metric-bottom"><strong>{locations.toString().padStart(2, '0')}</strong><span><Icon name="location" size={19} /></span></div><p>Connecting people across locations</p></article>
                </section>

                <section className="hr-directory-card">
                    <div className="hr-directory-heading">
                        <div><p className="hr-eyebrow">TEAM DIRECTORY</p><h2>All employees</h2><p className="hr-muted">A thoughtful view of the talent across our teams.</p></div>
                        <label className="hr-search"><Icon name="search" size={17} /><input type="search" placeholder="Search people, teams…" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
                    </div>
                    {error && <div className="hr-directory-error" role="alert"><p>{error}</p><button className="hr-button hr-button-light" type="button" disabled={loading} onClick={() => onRefresh().catch(() => {})}>Try again</button></div>}
                    <div className="hr-table-wrap">
                        <table className="hr-table">
                            <thead><tr><th>NAME</th><th>ROLE</th><th>TEAM</th><th>LOCATION</th>{isAdmin && <><th>ANNUAL SALARY</th><th aria-label="Actions" /></>}</tr></thead>
                            <tbody>
                                {loading ? <tr><td className="hr-table-state" colSpan={isAdmin ? 6 : 4}>Loading your directory…</td></tr> : visibleEmployees.length === 0 ? <tr><td className="hr-table-state" colSpan={isAdmin ? 6 : 4}>{error ? 'Unable to load employee records.' : search ? 'No employees match your search.' : 'No employee records yet.'}</td></tr> : visibleEmployees.map((employee, index) => (
                                    <tr key={employee.id}>
                                        <td><div className="hr-person"><div className={`hr-avatar hr-avatar-tone-${index % 4}`}>{initials(employee.nama)}</div><div><strong>{employee.nama}</strong><span>{employee.employee_id}</span></div></div></td>
                                        <td><span className="hr-role-title">{employee.role_title}</span></td>
                                        <td><span className="hr-team-label">{employee.team_division}</span></td>
                                        <td><span className="hr-location"><Icon name="location" size={14} />{employee.location}</span></td>
                                        {isAdmin && <>
                                            <td><span className="hr-salary">{formatSalary(employee.salary)}</span></td>
                                            <td><div className="hr-row-actions"><button type="button" className="hr-icon-button" aria-label={`Edit ${employee.nama}`} title="Edit employee" disabled={loading || Boolean(error)} onClick={() => setDialogEmployee(employee)}><Icon name="edit" size={16} /></button><button type="button" className="hr-icon-button hr-delete-button" aria-label={`Delete ${employee.nama}`} title="Delete employee" disabled={loading || Boolean(error)} onClick={() => deleteEmployee(employee)}><Icon name="trash" size={16} /></button></div></td>
                                        </>}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <div className="hr-table-footer"><span>Showing <strong>{visibleEmployees.length}</strong> of <strong>{employees.length}</strong> people</span><span className="hr-updated"><span /> {loading ? 'Loading…' : error ? 'Connection unavailable' : 'Directory loaded'}</span></div>
                </section>
                <footer className="hr-app-footer"><span>Apple Directory · Human Resources</span><span>People & Culture</span></footer>
            </main>
            {showAccount && <AccountDialog user={user} request={request} onClose={() => setShowAccount(false)} onSignOut={onSignOut} />}
            {isAdmin && dialogEmployee !== undefined && <EmployeeDialog request={request} employee={dialogEmployee} onClose={() => setDialogEmployee(undefined)} onSaved={async (message) => { setToast(message); await onRefresh().catch(() => {}); }} />}
            {toast && <div className="hr-toast" role="status">{toast}</div>}
        </div>
    );
}

function AccountDialog({ user, request, onClose, onSignOut }) {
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
                <button type="button" className="hr-icon-button" disabled={saving} aria-label="Close account settings" onClick={onClose}><Icon name="close" /></button>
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

function Directory({ user, onSignOut, onSessionChange }) {
    const [employees, setEmployees] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const request = useCallback(async (path, options) => {
        try {
            return await apiRequest(path, options);
        } catch (error) {
            if (error.status === 401 || error.status === 403) {
                onSessionChange();
            }
            throw error;
        }
    }, [onSessionChange]);

    const refreshEmployees = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const result = await request('/employees');
            setEmployees(result.data);
        } catch (loadError) {
            setError(loadError.message || 'Unable to connect to the server. Please try again.');
            throw loadError;
        } finally {
            setLoading(false);
        }
    }, [request]);

    useEffect(() => {
        refreshEmployees().catch(() => {});
    }, [refreshEmployees]);

    return <Dashboard user={user} request={request} employees={employees} loading={loading} error={error} onRefresh={refreshEmployees} onSignOut={onSignOut} />;
}

function App() {
    const [session, setSession] = useState(undefined);
    const [notice, setNotice] = useState('');
    const [connectionError, setConnectionError] = useState(false);
    const channel = useRef(null);
    const revision = useRef(0);

    const checkSession = useCallback(async () => {
        const current = ++revision.current;
        setConnectionError(false);
        try {
            const profile = await apiRequest('/auth/me');
            if (current === revision.current) {
                setNotice('');
                setSession(profile);
            }
        } catch (error) {
            if (current !== revision.current) return;
            if (error.status === 401) {
                setSession(null);
            } else {
                setSession(undefined);
                setConnectionError(true);
            }
        }
    }, []);

    useEffect(() => {
        checkSession();
        const changes = 'BroadcastChannel' in window ? new BroadcastChannel('hr-session') : null;
        channel.current = changes;
        if (changes) {
            changes.onmessage = checkSession;
        }
        window.addEventListener('focus', checkSession);
        return () => {
            changes?.close();
            window.removeEventListener('focus', checkSession);
        };
    }, [checkSession]);

    useEffect(() => {
        if (!session) return;
        const timeout = window.setTimeout(() => {
            revision.current++;
            setNotice('Your session has expired. Sign in again.');
            setSession(null);
        }, Date.parse(session.expiresAt) - Date.now());
        return () => window.clearTimeout(timeout);
    }, [session]);

    function changeSession(profile, message = '') {
        revision.current++;
        setNotice(message);
        setSession(profile);
        channel.current?.postMessage('changed');
    }

    if (connectionError) {
        return <main className="hr-loading-screen" role="alert"><AppleMark size={40} />Unable to verify your session.<button type="button" className="hr-button hr-button-dark" onClick={checkSession}>Try again</button></main>;
    }
    if (session === undefined) {
        return <main className="hr-loading-screen" role="status"><AppleMark size={40} />Checking your session…</main>;
    }
    if (!session) {
        return <LoginScreen notice={notice} onLogin={changeSession} />;
    }

    const user = session.data;
    return <Directory key={`${user.id}:${user.role}`} user={user} onSessionChange={checkSession} onSignOut={(message) => changeSession(null, message)} />;
}

createRoot(document.getElementById('app')).render(<App />);
