import fs from "fs-extra";
import path from "path";
import { RuntimePaths } from "../config/runtime-paths";
import { optionalSecret, productionSecret } from "../config/secrets";
import { HttpSecurity } from "../config/http-security";

const pcdRoot = RuntimePaths.publicPath("sensor", "pcd");

const configuredOrigins = () => optionalSecret('CORS_ALLOWED_ORIGINS')
    .split(',')
    .map(value => value.trim())
    .filter(Boolean);

const validatePair = (issues: string[], leftName: string, rightName: string) => {
    const left = optionalSecret(leftName).trim();
    const right = optionalSecret(rightName).trim();
    if (Boolean(left) !== Boolean(right)) issues.push(`${leftName} and ${rightName} must be configured together`);
};

const validateProductionConfiguration = () => {
    const issues: string[] = [];
    const nodeMajor = Number(process.versions.node.split('.')[0]);
    if (nodeMajor !== 24) issues.push(`Node.js 24 is required; found ${process.versions.node}`);

    validatePair(issues, 'PCD_HTTP_USER', 'PCD_HTTP_PASSWORD');
    validatePair(issues, 'BASIC_AUTH_USER', 'BASIC_AUTH_PASSWORD');
    validatePair(issues, 'MONGO_USER', 'MONGO_PASSWORD');

    if (process.env.NODE_ENV === 'production') {
        const jwtSecret = optionalSecret('JWT_SECRET') || optionalSecret('JWT_KEY') || productionSecret('JWT_SECRET');
        if (jwtSecret.length < 32) issues.push('JWT_SECRET must contain at least 32 characters in production');
        if (String(process.env.DEV_SEED_ADMIN || 'false').toLowerCase() === 'true') {
            issues.push('DEV_SEED_ADMIN must be false in production');
        }
        const origins = configuredOrigins();
        origins.forEach(origin => {
            if (origin === '*') return;
            try {
                const url = new URL(origin);
                if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('unsupported protocol');
                if (url.pathname !== '/' || url.search || url.hash) throw new Error('origin must not contain a path, query, or fragment');
            } catch (_error) {
                issues.push(`Invalid CORS origin: ${origin}`);
            }
        });

        const networkScope = (optionalSecret('DEPLOYMENT_NETWORK_SCOPE') || 'restricted-lan').trim().toLowerCase();
        if (['restricted-lan', 'private-vpn'].indexOf(networkScope) < 0) {
            issues.push('DEPLOYMENT_NETWORK_SCOPE must be restricted-lan or private-vpn for the current legacy dependency stack');
        }
    }

    return {
        valid: issues.length === 0,
        issues,
        nodeVersion: process.versions.node,
        allowedOriginCount: HttpSecurity.allowedOrigins().length,
    };
};

const checkPcdStorage = async () => {
    await fs.ensureDir(pcdRoot);

    const probePath = path.join(
        pcdRoot,
        `.pcd-write-probe-${process.pid}-${Date.now()}.tmp`
    );

    await fs.writeFile(probePath, "pcd-storage-probe");
    await fs.remove(probePath);

    return {
        path: pcdRoot,
        writable: true,
    };
};

const run = async () => {
    const configuration = validateProductionConfiguration();
    let pcdStorage: { path: string; writable: boolean } | { path: string; writable: false; error: string };
    try {
        pcdStorage = await checkPcdStorage();
    } catch (error) {
        pcdStorage = {
            path: pcdRoot,
            writable: false,
            error: error instanceof Error ? error.message : String(error),
        };
    }

    console.log("[deployment-preflight]", JSON.stringify({
        configuration,
        pcdStorage,
        pcdSource: "http",
        remediation: !pcdStorage.writable
            ? "Check the local PCD storage path and write permissions"
            : undefined,
    }));

    if (!configuration.valid || !pcdStorage.writable) {
        const storageError = !pcdStorage.writable ? String((pcdStorage as any).error || 'PCD storage is not writable') : '';
        const reasons = configuration.issues.concat(storageError ? [storageError] : []);
        throw new Error(`Production preflight failed: ${reasons.join('; ')}`);
    }

    return { configuration, pcdStorage };
};

export const DeploymentPreflightService = { run, validateProductionConfiguration };
