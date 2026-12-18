export function Hiring({ data }) {
    const max = Math.max(...data.map(item => item.count), 1);
    const points = data.map(({ count }, index) => [index * 550 / 11, 170 - count / max * 145]);
    return <svg className="trend" viewBox="-20 0 590 208">
        <defs><linearGradient id="fade" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#7667ed" stopOpacity=".35"/><stop offset="1" stopColor="#7667ed" stopOpacity=".01"/></linearGradient></defs>
        {[25, 73, 121, 170].map(y => <path key={y} d={'M0 ' + y + 'h550'} stroke="var(--line)" strokeDasharray="5 5" />)}
        <polygon points={'0,170 ' + points.join(' ') + ' 550,170'} fill="url(#fade)"/>
        <polyline points={points.join(' ')} fill="none" stroke="#7968ef" strokeWidth={3} strokeLinejoin="round"/>
        {points.map(([x, y], i) => <g key={x} textAnchor="middle" fill="currentColor" fontSize={13}>
            <circle cx={x} cy={y} r="4" fill="#7968ef" />
            <text x={x} y={y-11}>{data[i].count}</text><text x={x} y={198} fill="var(--muted)">{data[i].label}</text>
        </g>)}
    </svg>;
}

export function Donut({ data }) {
    const total = data.reduce((sum, item) => sum + item.count, 0);
    let end = 0;
    const stops = data.map(item => {
        const start = end;
        end += item.count / total * 100;
        return item.fill + ' ' + start + '% ' + end + '%';
    });
    return <div className="ring" style={{ background: 'conic-gradient(' + stops.join(',') + ')' }}/>;
}

export function Locations({ data }) {
    return data.map(item => <div key={item._id} className="location-row"><span>{item._id}</span><div><i style={{ width: item.count / data[0].count * 100 + '%' }} /></div>{item.count}</div>);
}
