import bcryptjs from "bcryptjs";
import mongoose from "mongoose";
import { UserModel } from "../model/user.model";
import { AdminInstallationService } from "./admin-installation.service";

type InitialAdminStore = {
    countUsers: () => Promise<number>;
    createUser: (user: {
        email: string;
        username: string;
        password: string;
        permission: string;
        mustChangePassword: boolean;
        authVersion: number;
    }) => Promise<void>;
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
    _credentialPath?: string
) => {
    if (await store.countUsers() > 0) {
        return { created: false, credentialPath: null, username: null };
    }

    await store.createUser({
        email: "admin@localhost",
        username: "admin",
        password: await bcryptjs.hash(AdminInstallationService.defaultInitialPassword, 10),
        permission: "administrator",
        mustChangePassword: true,
        authVersion: 1,
    });
    return { created: true, credentialPath: null, username: "admin" };
};

const run = async () => {
    if (process.env.NODE_ENV !== "production") return;
    const result = await ensureInitialAdministrator(mongooseStore);
    if (result.created) {
        console.log(`[initial-admin] Created ${result.username} with the documented temporary password`);
        console.warn("[initial-admin] The administrator must change the password at first login");
    }
};

export const InitialAdminBootstrapService = {
    run,
    ensureInitialAdministrator,
};
