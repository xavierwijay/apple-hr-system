import { Hiring, Donut, Locations } from 'peopleflow-charts';
import { Icon, money, useResource } from './ui.jsx';

const colors = ['#7968ef', '#4bc6a7', '#f5b561', '#60a5fa', '#ef829d', '#a394ef'];

export function Activity({ request, revision, compact }) {
    const { data, pending } = useResource(request, '/audit', revision);
    return <section className="panel">
        <header><h2>{compact ? 'Recent activity' : 'Audit history'}</h2>{compact ? <a href="#audit">View all →</a> : 'Latest 100 events'}</header>
        {pending || (!data.length ? <p className="empty">No activity recorded yet.</p> :
            data.slice(0, compact ? 5 : 100).map(log => <div className="event" key={log._id}>
                <span className="tile"><Icon name={log.action.startsWith('auth') ? 'user-round' : 'users'} /></span>
                <div><strong>{log.action.replace('.', ' · ')}</strong><small>{log.actorId ? 'Account ' + (compact ? log.actorId.slice(-6) : log.actorId) : 'Unauthenticated'}{!compact && log.targetId && ' / Record ' + log.targetId}</small></div>
                <time dateTime={log.occurredAt}>{new Date(log.occurredAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}</time>
            </div>))}
    </section>;
}

function Metric({ icon, title, value }) {
    return <article className="panel metric"><span className="tile"><Icon name={icon} size={21}/></span><div><small>{title}</small><strong>{value}</strong></div></article>;
}

export default function Overview({ summary, admin, request, revision }) {
    const { total, departments, locations, hires, monthlyPayroll } = summary;
    const byMonth = new Map(hires.map(item => [item._id, item.count]));
    const today = new Date();
    const months = Array.from({ length: 12 }, (_, index) => {
        const month = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 11 + index, 1));
        return { label: month.toLocaleString('en', { month: 'short', timeZone: 'UTC' }), count: byMonth.get(month.toISOString().slice(0, 7)) ?? 0 };
    });
    const teams = departments.map((item, index) => ({ ...item, fill: colors[index % colors.length] }));
    const hiresTotal = months.reduce((sum, month) => sum + month.count, 0);
    return <>
        <div className="metrics">
            <Metric icon="users" title="Total employees" value={total}/>
            <Metric icon="building-2" title="Departments" value={teams.length}/>
            <Metric icon="map-pin" title="Locations" value={locations.length}/>
            {admin && <Metric icon="wallet" title="Monthly payroll" value={money(monthlyPayroll)}/>}
        </div>
        {!total && admin && <Activity request={request} revision={revision} compact/>}
        {!total ? <section className="panel empty">No employees yet. {admin && 'Add a profile or import a CSV to populate your dashboard.'}</section> :
        <div className="insights">
            <section className="panel"><header><h2>Hiring trends</h2><small>Last 12 months</small></header>
                <p className="sub">{hiresTotal} hires with recorded joining dates</p>
                {hiresTotal ? <div role="img" aria-label={months.map(m => m.label + ': ' + m.count).join(', ')}><Hiring data={months}/></div> : <p className="empty">No joining dates in this period.</p>}
            </section>
            <section className="panel"><header><h2>Departments</h2><small>Headcount</small></header>
                <div className="breakdown"><div className="donut"><Donut data={teams}/><b>{total}<small>People</small></b></div>
                    <div className="legend">{teams.map(team => <div key={team._id}><i style={{ background: team.fill }}/>{team._id}<strong>{team.count}</strong></div>)}</div>
                </div>
            </section>
            <section className="panel"><header><h2>Employee locations</h2><Icon name="map-pin"/></header>
                <div className="locations" role="img" aria-label={locations.map(l => l._id + ': ' + l.count).join(', ')}><Locations data={locations}/></div>
            </section>
            {admin && <Activity request={request} revision={revision} compact/>}
        </div>}
    </>;
}
