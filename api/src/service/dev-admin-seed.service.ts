import mongoose from "mongoose";
import bcryptjs from "bcryptjs";
import { UserModel } from "../model/user.model";

const isEnabled = () =>
    process.env.NODE_ENV !== 'production' &&
    String(process.env.DEV_SEED_ADMIN || 'false').toLowerCase() === 'true';

const run = async () => {
    if (!isEnabled()) return;

    const username = process.env.DEV_ADMIN_USERNAME || 'admin';
    const password = String(process.env.DEV_ADMIN_PASSWORD || '');
    if (password.length < 8) {
        throw new Error('[dev-admin-seed] DEV_ADMIN_PASSWORD must contain at least 8 characters');
    }
    const email = process.env.DEV_ADMIN_EMAIL || 'admin@localhost';
    const permission = process.env.DEV_ADMIN_PERMISSION || 'administrator';
    const existing = await UserModel.findOne({ username }).lean();

    if (existing) {
        console.log(`[dev-admin-seed] skipped; user already exists: ${username}`);
        return;
    }

    const hashedPassword = await bcryptjs.hash(password, 8);
    await new UserModel({
        _id: new mongoose.Types.ObjectId(),
        email,
        username,
        password: hashedPassword,
        permission,
    }).save();

    console.log(`[dev-admin-seed] created local user: ${username}`);
};

export const DevAdminSeedService = { run };
