import { AreaChart, Area, CartesianGrid, XAxis, YAxis, Tooltip, PieChart, Pie, ResponsiveContainer, BarChart, Bar } from 'recharts';

const tip = <Tooltip contentStyle={{ background: 'var(--card)', borderColor: 'var(--line)', borderRadius: 12 }} itemStyle={{ color: 'var(--ink)' }} />;

export function Hiring({ data }) {
    return <ResponsiveContainer width="100%" height={215}>
        <AreaChart data={data} margin={{ right: 16, top: 12 }}>
            <defs><linearGradient id="fade" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#7667ed" stopOpacity=".35"/><stop offset="1" stopColor="#7667ed" stopOpacity=".01"/></linearGradient></defs>
            <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="4 4"/>
            <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)' }}/>
            <YAxis width={30} allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)' }}/>
            {tip}
            <Area type="monotone" dataKey="count" name="Hires" stroke="#7968ef" strokeWidth={3} fill="url(#fade)" isAnimationActive={false}/>
        </AreaChart>
    </ResponsiveContainer>;
}

export function Donut({ data }) {
    return <PieChart width={148} height={148}>
        <Pie data={data} nameKey="_id" dataKey="count" innerRadius={52} outerRadius={71} paddingAngle={2} stroke="none" isAnimationActive={false}/>
        {tip}
    </PieChart>;
}

export function Locations({ data }) {
    return <ResponsiveContainer width="100%" height={Math.max(120, data.length * 40)}>
        <BarChart data={data} layout="vertical" margin={{ right: 32 }}>
            <XAxis type="number" hide/>
            <YAxis type="category" dataKey="_id" width={100} axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)' }}/>
            <Bar dataKey="count" fill="#44b998" barSize={12} radius={5} label={{ position: 'right', fill: 'var(--ink)' }} isAnimationActive={false}/>
        </BarChart>
    </ResponsiveContainer>;
}
