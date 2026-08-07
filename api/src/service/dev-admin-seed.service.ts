import mongoose from "mongoose";
import bcryptjs from "bcryptjs";
import { UserModel } from "../model/user.model";

const isEnabled = () =>
    process.env.NODE_ENV !== 'production' &&
    String(process.env.DEV_SEED_ADMIN || 'true').toLowerCase() === 'true';

const run = async () => {
    if (!isEnabled()) return;

    const username = process.env.DEV_ADMIN_USERNAME || 'admin';
    const password = process.env.DEV_ADMIN_PASSWORD || '1234';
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
