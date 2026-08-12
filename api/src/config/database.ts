import mongoose from 'mongoose';
import { environment } from "../constant/environment";

const mongoUser = String(process.env.MONGO_USER || '').trim();
const mongoPassword = String(process.env.MONGO_PASSWORD || '').trim();
const mongoAuth = mongoUser && mongoPassword
    ? `${encodeURIComponent(mongoUser)}:${encodeURIComponent(mongoPassword)}@`
    : '';
const mongoAuthSource = String(process.env.MONGO_AUTH_SOURCE || 'admin').trim();
export const PATH_DB = `mongodb://${mongoAuth}${environment.MONGO_HOST}:${environment.MONGO_PORT}/${environment.MONGO_DB}`;

export const database = mongoose.connect(`${PATH_DB}`, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
    useCreateIndex: true,
    useFindAndModify: false,
    authSource: mongoAuthSource,
    serverSelectionTimeoutMS: Number(process.env.MONGO_SERVER_SELECTION_TIMEOUT_MS || 10000),
} as any);
