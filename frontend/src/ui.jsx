import icons from './icons.js';
import { useEffect, useState } from 'react';

export function Icon({ name, size = 18 }) {
    return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {icons[name].map(([Tag, props], index) => <Tag key={index} {...props} />)}
    </svg>;
}

export function Mark({ size = 34 }) {
    return <span className="mark" style={{ width: size, height: size }}><Icon name="layers" size={size * .65} /></span>;
}

export function Avatar({ name, large }) {
    const initials = name.split(' ').filter(Boolean).slice(0, 2).map(part => part[0]).join('');
    return <span aria-hidden="true" className={'avatar tone' + name.charCodeAt(0) % 5 + (large ? ' large' : '')}>{initials}</span>;
}

export const money = value => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0 }).format(value);
export const dateLabel = date => date ? new Date(date).toLocaleDateString('en-US', { timeZone: 'UTC', dateStyle: 'medium' }) : 'Not recorded';

export function useResource(request, path, revision = 0) {
    const [result, setResult] = useState({});
    const [retry, setRetry] = useState(0);
    const key = path + ':' + revision + ':' + retry;
    useEffect(() => {
        if (!path) return;
        const controller = new AbortController();
        request(path, { signal: controller.signal }).then(value => {
            if (!controller.signal.aborted) setResult({ key, value });
        }).catch(error => {
            if (!controller.signal.aborted) setResult({ key, error });
        });
        return () => controller.abort();
    }, [request, key, path]);
    if (result.key !== key) return { pending: <div className="skeleton" role="status" aria-label="Loading" /> };
    if (result.error) return { pending: <div className="empty" role="alert">{result.error.message} <button className="btn" onClick={() => setRetry(retry + 1)}>Try again</button></div> };
    return result.value;
}

export function Status({ value }) {
    return <span className="badge" data-status={value}>{value}</span>;
}
