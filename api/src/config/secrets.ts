import dotenv from "dotenv";
import crypto from "crypto";
import fs from "fs";
import path from "path";

const inferredServiceRoot = path.resolve(__dirname, "..", "..", "..");
const serviceRoot = process.env.SERVICE_ROOT
    ? path.resolve(process.env.SERVICE_ROOT)
    : inferredServiceRoot;
dotenv.config({ path: path.join(serviceRoot, ".env"), override: true });
const secretRoot = path.join(serviceRoot, ".runtime", "secrets");

const persistentSecret = (name: string) => {
    const configured = process.env[name];
    if (configured && configured.trim()) return configured.trim();

    fs.mkdirSync(secretRoot, { recursive: true });
    const secretPath = path.join(secretRoot, name.toLowerCase().replace(/[^a-z0-9_-]/g, "-") + ".secret");
    if (fs.existsSync(secretPath)) {
        const existing = fs.readFileSync(secretPath, "utf8").trim();
        if (existing.length < 32) throw new Error(`[secret-config] Persistent ${name} is invalid`);
        return existing;
    }

    const value = crypto.randomBytes(48).toString("base64");
    const temporaryPath = `${secretPath}.tmp-${process.pid}`;
    fs.writeFileSync(temporaryPath, `${value}\n`, { encoding: "utf8", mode: 0o600, flag: "wx" });
    fs.renameSync(temporaryPath, secretPath);
    console.log(`[secret-config] Generated persistent ${name} outside Git`);
    return value;
};

export const requiredSecret = (name: string) => {
    const value = process.env[name];
    if (!value || !value.trim()) {
        throw new Error(`[secret-config] Missing required environment variable: ${name}`);
    }
    return value;
};

export const optionalSecret = (name: string) => process.env[name] || '';

export const productionSecret = (name: string) => persistentSecret(name);

export const pemSecret = (name: string) => requiredSecret(name).replace(/\\n/g, "\n");
