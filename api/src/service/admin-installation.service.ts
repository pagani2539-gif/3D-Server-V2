import bcryptjs from "bcryptjs";
import mongoose from "mongoose";
import { UserModel } from "../model/user.model";

const minimumPasswordLength = 8;
const defaultInitialPassword = '123456789';
const defaultAdministrator = {
    username: 'admin',
    email: 'admin@localhost',
    permission: 'administrator',
};

type AdministratorInput = {
    username: string;
    email: string;
    permission: string;
    password: string;
    mustChangePassword?: boolean;
    authVersion?: number;
};

type AdminInstallationStore = {
    countUsers: () => Promise<number>;
    findUser: (username: string) => Promise<any>;
    listAdministrators: () => Promise<any[]>;
    createUser: (user: AdministratorInput) => Promise<void>;
    updatePassword: (id: any, passwordHash: string, mustChangePassword: boolean) => Promise<void>;
    initializeDefault: (id: any, passwordHash: string) => Promise<void>;
};

const mongooseStore: AdminInstallationStore = {
    countUsers: () => UserModel.countDocuments({}).exec(),
    findUser: username => UserModel.findOne({ username }).exec(),
    listAdministrators: () => UserModel.find({ permission: 'administrator' })
        .select({ _id: 0, username: 1 })
        .lean()
        .exec(),
    createUser: async user => {
        await new UserModel({
            _id: new mongoose.Types.ObjectId(),
            ...user,
        }).save();
    },
    updatePassword: async (id, passwordHash, mustChangePassword) => {
        await UserModel.updateOne({ _id: id }, {
            $set: { password: passwordHash, mustChangePassword },
            $inc: { authVersion: 1 }
        }).exec();
    },
    initializeDefault: async (id, passwordHash) => {
        await UserModel.updateOne({ _id: id }, {
            $set: {
                password: passwordHash,
                permission: 'administrator',
                mustChangePassword: true,
            },
            $inc: { authVersion: 1 }
        }).exec();
    },
};

const validatePassword = (password: string) => {
    const value = String(password || '');
    if (/[\r\n]/.test(value)) throw new Error('Administrator password must not contain a line break');
    if (value.length < minimumPasswordLength) {
        throw new Error(`Administrator password must contain at least ${minimumPasswordLength} characters`);
    }
    return value;
};

const inspect = async (store: AdminInstallationStore = mongooseStore) => {
    const [userCount, administratorDocs] = await Promise.all([
        store.countUsers(),
        store.listAdministrators(),
    ]);
    const administrators = administratorDocs
        .map(doc => String(doc && doc.username || '').trim().toLowerCase())
        .filter(Boolean);
    return {
        userCount,
        hasUsers: userCount > 0,
        administrators,
        adminExists: administrators.indexOf(defaultAdministrator.username) >= 0,
    };
};

const createAdministrator = async (
    store: AdminInstallationStore,
    password: string,
    requireEmptyDatabase: boolean,
    mustChangePassword: boolean = false
) => {
    const value = validatePassword(password);
    if (requireEmptyDatabase && await store.countUsers() > 0) {
        throw new Error('Refusing to create the initial administrator because the database already has users');
    }
    if (await store.findUser(defaultAdministrator.username)) {
        throw new Error(`Administrator account already exists: ${defaultAdministrator.username}`);
    }
    await store.createUser({
        ...defaultAdministrator,
        password: await bcryptjs.hash(value, 10),
        mustChangePassword,
        authVersion: mustChangePassword ? 1 : 0,
    });
    return { username: defaultAdministrator.username, created: true };
};

const createInitialAdministrator = async (
    store: AdminInstallationStore,
    password: string
) => createAdministrator(store, password, true);

const createDefaultInitialAdministrator = async (
    store: AdminInstallationStore = mongooseStore
) => createAdministrator(store, defaultInitialPassword, true, true);

const initializeDefaultAdministrator = async (
    store: AdminInstallationStore = mongooseStore
) => {
    const passwordHash = await bcryptjs.hash(defaultInitialPassword, 10);
    const existing = await store.findUser(defaultAdministrator.username);
    if (existing) {
        await store.initializeDefault(existing._id, passwordHash);
        return { username: defaultAdministrator.username, created: false, reset: true, mustChangePassword: true };
    }
    await store.createUser({
        ...defaultAdministrator,
        password: passwordHash,
        mustChangePassword: true,
        authVersion: 1,
    });
    return { username: defaultAdministrator.username, created: true, reset: false, mustChangePassword: true };
};

const createMissingAdministrator = async (
    store: AdminInstallationStore,
    password: string
) => createAdministrator(store, password, false);

const resetAdministrator = async (
    store: AdminInstallationStore,
    username: string,
    password: string
) => {
    const normalizedUsername = String(username || defaultAdministrator.username).trim().toLowerCase();
    if (!normalizedUsername) throw new Error('Administrator username is required');
    const value = validatePassword(password);
    const user = await store.findUser(normalizedUsername);
    if (!user) throw new Error(`Administrator account not found: ${normalizedUsername}`);
    if (user.permission !== 'administrator') {
        throw new Error(`Refusing to reset a non-administrator account: ${normalizedUsername}`);
    }
    await store.updatePassword(user._id, await bcryptjs.hash(value, 10), false);
    return { username: normalizedUsername, updated: true };
};

export const AdminInstallationService = {
    minimumPasswordLength,
    defaultInitialPassword,
    inspect,
    createInitialAdministrator,
    createDefaultInitialAdministrator,
    initializeDefaultAdministrator,
    createMissingAdministrator,
    resetAdministrator,
    mongooseStore,
};
