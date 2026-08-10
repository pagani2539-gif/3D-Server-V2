import bcryptjs from "bcryptjs";
import crypto from "crypto";
import fs from "fs-extra";
import mongoose from "mongoose";
import path from "path";
import { RuntimePaths } from "../config/runtime-paths";
import { UserModel } from "../model/user.model";

type InitialAdminStore = {
    countUsers: () => Promise<number>;
    createUser: (user: {
        email: string;
        username: string;
        password: string;
        permission: string;
    }) => Promise<void>;
};

const defaultCredentialPath = path.join(
    RuntimePaths.serviceRoot,
    ".runtime",
    "bootstrap",
    "initial-admin.txt"
);

const parseCredentials = (value: string) => {
    const entries: { [key: string]: string } = {};
    value.split(/\r?\n/).forEach(line => {
        const separator = line.indexOf("=");
        if (separator > 0) entries[line.slice(0, separator)] = line.slice(separator + 1);
    });
    if (entries.username !== "admin" || !entries.password || entries.password.length < 32) {
        throw new Error("Initial administrator credential file is invalid");
    }
    return { username: entries.username, password: entries.password };
};

const readOrCreateCredentials = (credentialPath: string) => {
    if (fs.existsSync(credentialPath)) {
        return parseCredentials(fs.readFileSync(credentialPath, "utf8"));
    }

    const credentials = {
        username: "admin",
        password: crypto.randomBytes(20).toString("hex"),
    };
    fs.ensureDirSync(path.dirname(credentialPath));
    const temporaryPath = `${credentialPath}.tmp-${process.pid}`;
    fs.writeFileSync(temporaryPath, [
        `username=${credentials.username}`,
        `password=${credentials.password}`,
        `created_at=${new Date().toISOString()}`,
        "change_password_after_first_login=true",
        "",
    ].join("\n"), { encoding: "utf8", mode: 0o600, flag: "wx" });
    fs.renameSync(temporaryPath, credentialPath);
    return credentials;
};

const mongooseStore: InitialAdminStore = {
    countUsers: () => UserModel.countDocuments({}).exec(),
    createUser: async user => {
        await new UserModel({
            _id: new mongoose.Types.ObjectId(),
            ...user,
        }).save();
    },
};

const ensureInitialAdministrator = async (
    store: InitialAdminStore,
    credentialPath: string = defaultCredentialPath
) => {
    if (await store.countUsers() > 0) {
        return { created: false, credentialPath: null, username: null };
    }

    const credentials = readOrCreateCredentials(credentialPath);
    await store.createUser({
        email: "admin@localhost",
        username: credentials.username,
        password: await bcryptjs.hash(credentials.password, 10),
        permission: "administrator",
    });
    return { created: true, credentialPath, username: credentials.username };
};

const run = async () => {
    if (process.env.NODE_ENV !== "production") return;
    const result = await ensureInitialAdministrator(mongooseStore);
    if (result.created) {
        console.log(`[initial-admin] Created ${result.username}; credentials file: ${result.credentialPath}`);
        console.warn("[initial-admin] Change the password after first login, then delete the credentials file");
    }
};

export const InitialAdminBootstrapService = {
    run,
    ensureInitialAdministrator,
    defaultCredentialPath,
};
