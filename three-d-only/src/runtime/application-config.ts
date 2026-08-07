import { RuntimeConfigError } from './config';

export interface ThreeDApplicationRuntimeConfig {
    sensorHost: string;
    sensorPort: number;
    pcdUrl: string;
    pcdUser: string;
    pcdPassword: string;
    apiPort: number;
    healthPort: number;
    artifactRoot: string;
    wimEnabled: boolean;
}

const required = (env: NodeJS.ProcessEnv, name: string): string => {
    const value = env[name];
    if (!value || !value.trim()) throw new RuntimeConfigError(`Missing required environment variable: ${name}`);
    return value.trim();
};

const port = (env: NodeJS.ProcessEnv, name: string, fallback?: number): number => {
    const value = env[name] || (fallback === undefined ? '' : String(fallback));
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) throw new RuntimeConfigError(`Invalid port environment variable: ${name}`);
    return parsed;
};

export const loadApplicationConfig = (env: NodeJS.ProcessEnv = process.env): ThreeDApplicationRuntimeConfig => ({
    sensorHost: required(env, 'THREE_D_SENSOR_HOST'),
    sensorPort: port(env, 'THREE_D_SENSOR_PORT'),
    pcdUrl: required(env, 'THREE_D_PCD_URL'),
    pcdUser: required(env, 'THREE_D_PCD_USER'),
    pcdPassword: required(env, 'THREE_D_PCD_PASSWORD'),
    apiPort: port(env, 'THREE_D_API_PORT', 3103),
    healthPort: port(env, 'THREE_D_HEALTH_PORT', 3104),
    artifactRoot: required(env, 'THREE_D_ARTIFACT_ROOT'),
    wimEnabled: String(env.THREE_D_WIM_ENABLED || 'false').toLowerCase() === 'true',
});
