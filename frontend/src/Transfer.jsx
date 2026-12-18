import { useState } from 'react';
import { Icon } from './ui.jsx';

export default function Transfer({ request, saved }) {
    const [csv, setCsv] = useState('');
    const [rows, setRows] = useState([]);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    async function submit(file, confirm) {
        setBusy(true);
        setError('');
        try {
            if (!confirm) setRows([]);
            if (file?.size > 1500000) throw new Error('Choose a file smaller than 1.5 MB.');
            const text = confirm ? csv : await file.text();
            const result = await request('/employees/import', { method: 'POST', body: { csv: text, confirm } });
            if (confirm) {
                setRows([]);
                setCsv('');
                saved(result.inserted + ' employees added.');
            } else {
                setCsv(text);
                setRows(result.data);
            }
        } catch (error) {
            setError(error.message);
            if (error.rows) setRows(error.rows);
        } finally {
            setBusy(false);
        }
    }

    const invalid = rows.filter(row => row.issues.length).length;
    return <section className="panel transfer">
        <header><h2>Import employees</h2><a className="btn" download href="/api/v1/employees/export"><Icon name="download"/>Export all CSV</a></header>
        <p>Upload up to 500 employees per file. Existing IDs are protected. Use these headers, with the last two optional.</p>
        <code>employee_id,nama,role_title,team_division,location,salary,status,joining_date</code>
        <p>Use whole USD per year, Active / On leave / Inactive and YYYY-MM-DD.</p>
        <input type="file" aria-label="Preview CSV" accept=".csv,text/csv" disabled={busy} onChange={event => {
            const file = event.target.files[0];
            if (file) submit(file, false);
            event.target.value = '';
        }}/>
        {error && <p role="alert" className="hr-alert">{error}</p>}
        {busy && <p role="status">Processing…</p>}
        {!!rows.length && <>
            <header><strong>{rows.length} rows · {invalid} with errors</strong><button className="btn primary" disabled={busy || invalid > 0} onClick={() => submit(null, true)}>Confirm import</button></header>
            <div className="scroll"><table><thead><tr>{['Row','Validation','ID','Name','Position','Department','Location','Salary','Status','Joined'].map(title => <th key={title}>{title}</th>)}</tr></thead><tbody>
                {rows.map(({ row, data, issues }) => <tr key={row}><td>{row}</td><td className={issues.length ? 'hr-field-error' : ''}>{issues.join(' ') || 'Ready'}</td>
                    <td>{data.employee_id}</td><td>{data.nama}</td><td>{data.role_title}</td><td>{data.team_division}</td><td>{data.location}</td><td>{data.salary}</td><td>{data.status || 'Active'}</td><td>{data.joining_date}</td></tr>)}
            </tbody></table></div>
        </>}
    </section>;
}
