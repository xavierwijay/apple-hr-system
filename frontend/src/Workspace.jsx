import { useEffect, useRef, useState } from 'react';
import { Avatar, Icon, Mark, useResource } from './ui.jsx';
import { EmployeeDialog, AccountDialog } from './forms.jsx';
import Overview, { Activity } from './Overview.jsx';
import Employees, { Profile } from './Employees.jsx';
import Transfer from './Transfer.jsx';

const pages = [
    ['overview', 'Overview', 'layout-dashboard'],
    ['employees', 'Employees', 'users'],
    ['transfer', 'Import & export', 'upload'],
    ['audit', 'Activity log', 'history'],
];

export default function Workspace({ user, request, onSignOut }) {
    const admin = user.role === 'admin';
    const allowed = admin ? pages : pages.slice(0, 2);
    const [route, setRoute] = useState(location.hash.slice(1));
    const [page, id] = route.split('/');
    const [key, title] = allowed.find(([slug]) => slug === page) ?? pages[0];
    const [revision, setRevision] = useState(0);
    const [account, setAccount] = useState(false);
    const [editing, setEditing] = useState(undefined);
    const [toast, setToast] = useState('');
    const nav = useRef(null);
    const trigger = useRef(null);
    const [menu, setMenu] = useState(false);
    const [dark, setDark] = useState(document.documentElement.dataset.theme === 'dark');
    const { data: summary, pending } = useResource(request, '/analytics', revision);

    useEffect(() => {
        if (!menu) return;
        nav.current.querySelector('a').focus();
        const desktop = window.matchMedia('(min-width: 821px)');
        const close = () => setMenu(false);
        desktop.addEventListener('change', close);
        return () => {
            desktop.removeEventListener('change', close);
            trigger.current?.focus();
        };
    }, [menu]);

    useEffect(() => {
        function navigate() {
            setRoute(location.hash.slice(1));
            setMenu(false);
            window.scrollTo(0, 0);
        }
        function escape(event) {
            if (event.key === 'Escape') setMenu(false);
        }
        window.addEventListener('hashchange', navigate);
        window.addEventListener('keydown', escape);
        return () => {
            window.removeEventListener('hashchange', navigate);
            window.removeEventListener('keydown', escape);
        };
    }, []);

    useEffect(() => {
        if (!toast) return;
        const timer = setTimeout(() => setToast(''), 4000);
        return () => clearTimeout(timer);
    }, [toast]);

    function saved(message) {
        setToast(message);
        setRevision(old => old + 1);
    }

    async function remove(employee) {
        if (!window.confirm('Delete ' + employee.nama + ' from the directory?')) return;
        try {
            await request('/employees/' + employee.id, { method: 'DELETE' });
            if (id) location.hash = 'employees';
            saved('Employee removed.');
        } catch (error) {
            setToast(error.message);
        }
    }

    async function logout() {
        try {
            await request('/auth/logout', { method: 'POST', body: {} });
            location.hash = '';
            onSignOut('You have signed out.');
        } catch (error) {
            setToast(error.message);
        }
    }

    function toggleTheme() {
        const theme = dark ? 'light' : 'dark';
        document.documentElement.dataset.theme = theme;
        setDark(!dark);
        localStorage.setItem('theme', theme);
    }

    const props = { request, admin, revision, edit: setEditing, remove, summary };
    const profile = key === 'employees' && id;
    return <div className="workspace">
        {menu && <button className="shade" aria-label="Close navigation" onClick={() => setMenu(false)}/>}
        <aside ref={nav} className={menu ? 'open' : ''}>
            <a className="brand" href="#overview"><Mark/>PeopleFlow</a>
            <small>Workspace</small>
            <nav aria-label="Workspace">{allowed.map(([slug, label, icon]) =>
                <a href={'#' + slug} key={slug} aria-current={key === slug ? 'page' : undefined} onClick={() => setMenu(false)}><Icon name={icon}/>{label}</a>)}</nav>
            <button className="settings" onClick={() => { setAccount(true); setMenu(false); }}><Icon name="settings"/>Account settings</button>
            <button onClick={logout}><Icon name="log-out"/>Sign out</button>
        </aside>
        <div className="content" inert={menu}>
            <header className="bar">
                <button ref={trigger} className="mobile" aria-label="Open navigation" aria-expanded={menu} onClick={() => setMenu(true)}><Icon name="menu"/></button>
                <span>Workspace</span><Icon name="chevron-right" size={15}/><strong>{title}</strong>
                <button className="theme" aria-label={'Switch to ' + (dark ? 'light' : 'dark') + ' theme'} onClick={toggleTheme}><Icon name={dark ? 'sun' : 'moon'}/></button>
                <button className="person" aria-label="Account settings" onClick={() => setAccount(true)}><Avatar name={user.name}/><div>{user.name}<small>{admin ? 'HR administrator' : 'Staff'}</small></div></button>
            </header>
            <main>
                <header className="heading"><div>
                    {profile && <a href="#employees">← All employees</a>}
                    <h1>{profile ? 'Employee profile' : key === 'overview' ? 'Welcome, ' + user.name.split(' ')[0] : title}</h1>
                    {key === 'overview' && <p className="sub">Your workforce at a glance</p>}
                </div>
                {admin && !profile && ['employees', 'overview'].includes(key) && <button className="btn primary" onClick={() => setEditing(null)}><Icon name="plus"/>Add employee</button>}
                </header>
                {key === 'overview' && (pending || <Overview {...props}/>)}
                {key === 'employees' && (profile ? <Profile id={id} {...props}/> : <Employees {...props}/>)}
                {key === 'audit' && admin && <Activity {...props}/>}
                {key === 'transfer' && admin && <Transfer request={request} saved={saved}/>}
            </main>
        </div>
        {admin && editing !== undefined && <EmployeeDialog request={request} employee={editing} onClose={() => setEditing(undefined)} onSaved={saved}/>}
        {account && <AccountDialog request={request} user={user} onClose={() => setAccount(false)} onSignOut={onSignOut}/>}
        {toast && <div className="hr-toast" role="status">{toast}</div>}
    </div>;
}
