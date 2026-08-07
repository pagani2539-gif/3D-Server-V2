import dotenv from "dotenv";

dotenv.config();

export const requiredSecret = (name: string) => {
    const value = process.env[name];
    if (!value || !value.trim()) {
        throw new Error(`[secret-config] Missing required environment variable: ${name}`);
    }
    return value;
};

export const optionalSecret = (name: string) => process.env[name] || '';

export const pemSecret = (name: string) => requiredSecret(name).replace(/\\n/g, "\n");
