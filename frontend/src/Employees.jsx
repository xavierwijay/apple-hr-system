import { useEffect, useState } from 'react';
import { Avatar, Icon, Status, dateLabel, money, useResource } from './ui.jsx';

function Actions({ employee, edit, remove }) {
    return <div className="actions">
        <button aria-label={'Edit ' + employee.nama} onClick={() => edit(employee)}><Icon name="pencil" size={16}/></button>
        <button aria-label={'Delete ' + employee.nama} onClick={() => remove(employee)}><Icon name="trash-2" size={16}/></button>
    </div>;
}

export function Profile({ id, request, revision, admin, ...actions }) {
    const { data, pending } = useResource(request, '/employees/' + encodeURIComponent(id), revision);
    if (pending) return pending;
    const fields = [['Employee ID', data.employee_id], ['Department', data.team_division], ['Position', data.role_title],
        ['Location', data.location], ['Joining date', dateLabel(data.joining_date)]];
    if (admin) fields.push(['Annual salary', money(data.salary)]);
    return <section className="panel profile">
        <header><Avatar name={data.nama} large/><div><h2>{data.nama}</h2><Status value={data.status}/></div>
            {admin && <Actions employee={data} {...actions}/>}</header>
        <dl>{fields.map(([title, value]) => <div key={title}><dt>{title}</dt><dd>{value}</dd></div>)}</dl>
    </section>;
}

const defaults = { search: '', department: '', location: '', status: '', sort: 'created_at', order: 'desc', page: 1, limit: 10 };

export default function Employees({ request, revision, summary, admin, ...actions }) {
    const [query, setQuery] = useState(defaults);
    const [input, setInput] = useState('');
    useEffect(() => {
        const timer = setTimeout(() => setQuery(old => ({ ...old, search: input.trim(), page: 1 })), 300);
        return () => clearTimeout(timer);
    }, [input]);
    const { data, total, pending } = useResource(request, '/employees?' + new URLSearchParams(query), revision);
    const pages = Math.max(1, Math.ceil(total / query.limit));
    useEffect(() => {
        if (query.page > pages) setQuery(old => ({ ...old, page: pages }));
    }, [pages, query.page]);

    function filter(field, label, items) {
        return <select aria-label={label} value={query[field]} onChange={event => setQuery({ ...query, page: 1, [field]: event.target.value })}>
            <option value="">{label}</option>{items.map(item => <option key={item}>{item}</option>)}
        </select>;
    }
    function column(field, label) {
        const active = field === query.sort;
        const descending = active && query.order === 'desc';
        return <th aria-sort={active ? descending ? 'descending' : 'ascending' : 'none'}>
            <button onClick={() => setQuery({ ...query, page: 1, sort: field, order: active && !descending ? 'desc' : 'asc' })}>{label} {active ? descending ? '↓' : '↑' : '↕'}</button>
        </th>;
    }

    return <section className="panel directory">
        <div className="filters">
            <label><Icon name="search"/><input aria-label="Search employees" type="search" placeholder="Search people, IDs, positions…" value={input} maxLength={255} onChange={event => setInput(event.target.value)}/></label>
            {filter('department', 'All departments', (summary?.departments ?? []).map(item => item._id))}
            {filter('location', 'All locations', (summary?.locations ?? []).map(item => item._id))}
            {filter('status', 'All statuses', ['Active', 'On leave', 'Inactive'])}
            <button onClick={() => { setInput(''); setQuery(defaults); }}>Reset</button>
        </div>
        {pending || (!total ? <p className="empty">{summary?.total ? 'No matches. Try another search or reset filters.' : 'No employees yet.'}</p> :
        <>
            <div className="scroll"><table><thead><tr>
                {column('nama', 'Employee')}{column('team_division', 'Department')}{column('role_title', 'Position')}{column('location', 'Location')}{column('status', 'Status')}{column('joining_date', 'Joined')}
                {admin && <>{column('salary', 'Annual salary')}<th aria-label="Actions"/></>}
            </tr></thead><tbody>
                {data.map(employee => <tr key={employee.id}>
                    <td><a className="person" href={'#employees/' + employee.id}><Avatar name={employee.nama}/><div>{employee.nama}<small>{employee.employee_id}</small></div></a></td>
                    <td>{employee.team_division}</td><td>{employee.role_title}</td><td>{employee.location}</td>
                    <td><Status value={employee.status}/></td><td>{dateLabel(employee.joining_date)}</td>
                    {admin && <><td>{money(employee.salary)}</td><td><Actions employee={employee} {...actions}/></td></>}
                </tr>)}
            </tbody></table></div>
            <footer><span aria-live="polite">{total} employees · Page {query.page} of {pages}</span>
                <button aria-label="Previous page" disabled={query.page <= 1} onClick={() => setQuery({ ...query, page: query.page - 1 })}><Icon name="chevron-left"/></button>
                <button aria-label="Next page" disabled={query.page >= pages} onClick={() => setQuery({ ...query, page: query.page + 1 })}><Icon name="chevron-right"/></button>
            </footer>
        </>)}
    </section>;
}
