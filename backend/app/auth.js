import { audit } from './reporting.js';
import { createHash, randomBytes } from 'node:crypto';
import { canAccessEmployees } from './employees.js';
import { matchesPassword, normalizeEmail, replacePassword, validPassword } from './accounts.js';

const sessionLifetime = 8 * 60 * 60 * 1000;
const cookieName = 'hr_session';

function cookieOptions(request) {
    return {
        path: '/api/v1',
        httpOnly: true,
        sameSite: 'strict',
        secure: request.secure || process.env.NODE_ENV === 'production',
    };
}

function digest(value) {
    return createHash('sha256').update(value).digest('hex');
}

function sessionId(request) {
    const token = request.get('Cookie')?.match(/(?:^|;\s*)hr_session=([a-f0-9]{64})(?:;|$)/)?.[1];
    return token ? digest(token) : null;
}

function profile(user, expiresAt) {
    const { _id, name, email, role } = user;
    return { data: { id: _id.toHexString(), name, email, role }, expiresAt };
}

export function registerAuth(app, database) {
    const users = database.collection('users');
    const sessions = database.collection('sessions');
    const attempts = database.collection('loginAttempts');

    app.use('/api/v1', (request, response, next) => {
        response.set('Cache-Control', 'no-store');
        const site = request.get('Sec-Fetch-Site');
        if (site && site !== 'same-origin' && site !== 'none') {
            return response.status(403).json({ message: 'Cross-origin requests are not allowed.' });
        }
        next();
    });

    function requireJson(request, response, next) {
        if (!request.is('application/json')) {
            return response.status(415).json({ message: 'Send a JSON request.' });
        }
        next();
    }

    async function checkPassword(request, response, next) {
        const email = request.user?.email ?? normalizeEmail(request.body?.email);
        const password = request.body?.password;
        if (!email || typeof password !== 'string' || !password || password.length > 128) {
            return response.status(422).json({ message: 'Enter a valid email address and password.' });
        }

        const windowMs = 60 * 1000;
        const key = digest(`${request.ip}:${email}`);
        const expired = { $lte: [{ $ifNull: ['$expiresAt', null] }, '$$NOW'] };
        const attempt = await attempts.findOneAndUpdate(
            { _id: key },
            [{ $set: {
                count: { $cond: [expired, 1, { $add: ['$count', 1] }] },
                expiresAt: { $cond: [expired, { $add: ['$$NOW', windowMs] }, '$expiresAt'] },
            } }],
            { upsert: true, returnDocument: 'after' },
        );
        if (attempt.count > 5) {
            response.set('Retry-After', String(Math.max(1, Math.ceil((attempt.expiresAt - Date.now()) / 1000))));
            await audit(database, 'auth.limited', null);
            return response.status(429).json({ message: 'Too many attempts. Try again in a minute.' });
        }

        const user = request.user ?? await users.findOne({ email });
        if (!await matchesPassword(user, password) || !['admin', 'user'].includes(user.role)) {
            await audit(database, 'auth.failed', request.user);
            return response.status(request.user ? 422 : 401).json({ message: 'Incorrect email or password.' });
        }
        await attempts.deleteOne({ _id: key });
        request.user = user;
        next();
    }

    async function issueSession(request, response) {
        const token = randomBytes(32).toString('hex');
        const expiresAt = new Date(Date.now() + sessionLifetime);
        const previous = sessionId(request);
        if (previous) {
            const { deletedCount } = await sessions.deleteOne({ _id: previous });
            if (request.session && !deletedCount) {
                return response.status(401).json({ message: 'Your session has expired. Sign in again.' });
            }
        }
        const user = request.user;
        await sessions.insertOne({ _id: digest(token), userId: user._id, credentialVersion: user.salt, expiresAt });
        await audit(database, request.session ? 'auth.refresh' : 'auth.login', user);
        response.cookie(cookieName, token, { ...cookieOptions(request), expires: expiresAt });
        response.json(profile(user, expiresAt));
    }

    async function authenticate(request, response, next) {
        const id = sessionId(request);
        const session = id && await sessions.findOne({ _id: id, expiresAt: { $gt: new Date() } });
        const user = session && await users.findOne({ _id: session.userId, salt: session.credentialVersion });
        if (!user || !['user', 'admin'].includes(user.role)) {
            return response.status(401).json({ message: 'Your session has expired. Sign in again.' });
        }
        request.user = user;
        request.session = session;
        next();
    }

    app.post('/api/v1/auth/login', requireJson, checkPassword, issueSession);
    app.get('/api/v1/auth/me', authenticate, (request, response) => {
        response.json(profile(request.user, request.session.expiresAt));
    });
    app.post('/api/v1/auth/refresh', authenticate, requireJson, issueSession);
    app.post('/api/v1/auth/logout', authenticate, requireJson, async (request, response) => {
        await sessions.deleteOne({ _id: request.session._id });
        await audit(database, 'auth.logout', request.user);
        response.clearCookie(cookieName, cookieOptions(request)).status(204).end();
    });
    app.put('/api/v1/auth/password', authenticate, requireJson, checkPassword, async (request, response) => {
        const { password, newPassword } = request.body;
        if (!validPassword(newPassword) || password === newPassword) {
            return response.status(422).json({ message: 'Choose a different password with 12–128 characters.' });
        }
        if (!await replacePassword(database, request.user, newPassword)) {
            return response.status(401).json({ message: 'Your account has changed. Sign in again.' });
        }
        await audit(database, 'auth.password', request.user);
        response.clearCookie(cookieName, cookieOptions(request)).status(204).end();
    });

    app.use('/api/v1/employees', authenticate, (request, response, next) => {
        if (canAccessEmployees(request.user.role, request.method)) {
            return next();
        }
        response.status(403).json({ message: 'Only HR administrators can change employee records.' });
    });

    function adminOnly(request, response, next) {
        if (request.user.role === 'admin') return next();
        response.status(403).json({ message: 'Administrator access required.' });
    }

    return { authenticate, adminOnly };
}
