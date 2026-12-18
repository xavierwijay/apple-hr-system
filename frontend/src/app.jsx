import Workspace from './Workspace.jsx';
import { Mark, Icon } from './ui.jsx';
import { createRoot } from 'react-dom/client';
import { useCallback, useEffect, useRef, useState } from 'react';

const API_BASE = '/api/v1';

async function apiRequest(path, { method = 'GET', body, signal } = {}) {
    const response = await fetch(`${API_BASE}${path}`, {
        method, signal,
        headers: {
            Accept: 'application/json',
            ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
    });

    const payload = response.status === 204 ? null : await response.json().catch(() => null);

    if (!response.ok || (!payload && response.status !== 204)) {
        const error = new Error(payload?.message ?? 'Unable to complete the request. Please try again.');
        error.status = response.status;
        error.rows = payload?.data;
        error.fields = payload?.errors ?? {};
        throw error;
    }

    return payload;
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
            <div className="hr-login-topline"><span><Mark size={34} /> PeopleFlow</span><span>PEOPLE & CULTURE</span></div>
            <section className="hr-login-layout">
                <div className="hr-login-story">
                    <div className="hr-eyebrow"><span className="hr-eyebrow-dot" /> HUMAN RESOURCES</div>
                    <h1>Your people,<br /><em>in one place.</em></h1>
                    <p>Find colleagues by name, team, or location across your organization.</p>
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
                        {submitting ? 'Signing in…' : 'Continue'} <Icon name="arrow-right" size={17} />
                    </button>
                </form>
            </section>
            <footer className="hr-login-footer"><span>© PeopleFlow</span><span>Human Resources</span></footer>
        </main>
    );
}

function Directory({ user, onSignOut, onSessionChange }) {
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

    return <Workspace user={user} request={request} onSignOut={onSignOut} />;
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
        return <main className="hr-loading-screen" role="alert"><Mark size={40} />Unable to verify your session.<button type="button" className="hr-button hr-button-dark" onClick={checkSession}>Try again</button></main>;
    }
    if (session === undefined) {
        return <main className="hr-loading-screen" role="status"><Mark size={40} />Checking your session…</main>;
    }
    if (!session) {
        return <LoginScreen notice={notice} onLogin={changeSession} />;
    }

    const user = session.data;
    return <Directory key={`${user.id}:${user.role}`} user={user} onSessionChange={checkSession} onSignOut={(message) => changeSession(null, message)} />;
}

createRoot(document.getElementById('app')).render(<App />);
