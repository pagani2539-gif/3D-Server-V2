import os from "os";

const configuredOrigins = () => String(process.env.CORS_ALLOWED_ORIGINS || '')
    .split(',')
    .map(value => value.trim())
    .filter(Boolean);

const allowsAnyOrigin = (origins = configuredOrigins()) => origins.indexOf('*') >= 0;

const automaticOrigins = () => {
    const origins = ['http://127.0.0.1:3220', 'http://localhost:3220'];
    const hostname = String(os.hostname() || '').trim();
    if (hostname) origins.push(`http://${hostname}:3220`);
    Object.keys(os.networkInterfaces()).forEach(name => {
        const entries = os.networkInterfaces()[name] || [];
        entries.forEach(entry => {
            if (entry && entry.family === 'IPv4' && !entry.internal) origins.push(`http://${entry.address}:3220`);
        });
    });
    return Array.from(new Set(origins));
};

const allowedOrigins = () => {
    const configured = configuredOrigins();
    return configured.length ? configured : automaticOrigins();
};

const isOriginAllowed = (origin?: string) => {
    if (!origin) return true;
    const configured = configuredOrigins();
    if (allowsAnyOrigin(configured)) return true;
    if (process.env.NODE_ENV !== 'production' && configured.length === 0) return true;
    return allowedOrigins().indexOf(origin) >= 0;
};

const corsOrigin = (origin: string | undefined, callback: (error: Error | null, allowed?: boolean) => void) => {
    if (isOriginAllowed(origin)) return callback(null, true);
    return callback(new Error('Origin is not allowed by CORS policy'));
};

export const HttpSecurity = {
    allowedOrigins,
    isOriginAllowed,
    corsOrigin,
};
