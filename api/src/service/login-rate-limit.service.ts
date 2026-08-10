import { NextFunction, Request, Response } from 'express';

const MAX_FAILURES = 5;
const WINDOW_MS = 15 * 60 * 1000;
const MAX_TRACKED_ATTEMPTS = 10000;

type LoginAttempt = {
    failures: number;
    resetAt: number;
};

const attempts = new Map<string, LoginAttempt>();

const requestKey = (req: Request) => {
    const username = String(req.body && req.body.username || '').trim().toLowerCase().slice(0, 128);
    const address = String(req.ip || req.socket && req.socket.remoteAddress || 'unknown');
    return `${address}:${username || 'missing'}`;
};

const activeAttempt = (key: string, now = Date.now()) => {
    const attempt = attempts.get(key);
    if (!attempt || attempt.resetAt <= now) {
        attempts.delete(key);
        return null;
    }
    return attempt;
};

const check = (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    const attempt = activeAttempt(requestKey(req), now);
    if (!attempt || attempt.failures < MAX_FAILURES) return next();

    const retryAfterSeconds = Math.max(1, Math.ceil((attempt.resetAt - now) / 1000));
    res.setHeader('Retry-After', String(retryAfterSeconds));
    return res.status(429).json({
        title: 'Too Many Requests',
        description: 'Too many sign-in attempts. Please try again later.',
        data: null,
    });
};

const recordFailure = (req: Request) => {
    const key = requestKey(req);
    const now = Date.now();
    const current = activeAttempt(key, now);
    if (!current && attempts.size >= MAX_TRACKED_ATTEMPTS) {
        const expiredKeys: string[] = [];
        attempts.forEach((attempt, attemptKey) => {
            if (attempt.resetAt <= now) expiredKeys.push(attemptKey);
        });
        expiredKeys.forEach(attemptKey => attempts.delete(attemptKey));
        if (attempts.size >= MAX_TRACKED_ATTEMPTS) {
            const oldestKey = attempts.keys().next().value;
            if (oldestKey) attempts.delete(oldestKey);
        }
    }
    attempts.set(key, current
        ? { ...current, failures: current.failures + 1 }
        : { failures: 1, resetAt: now + WINDOW_MS });
};

const clear = (req: Request) => attempts.delete(requestKey(req));

export const LoginRateLimitService = { check, recordFailure, clear };
