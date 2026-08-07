import { requiredSecret } from "../config/secrets";

const isProduction = process.env.NODE_ENV === 'production';
const localJwtSecret = 'local-development-jwt-secret';

export const environment  = {
    MONGO_HOST: process.env.MONGO_HOST || '127.0.0.1',
    MONGO_DB: process.env.MONGO_DB || '3d',
    MONGO_PORT: process.env.MONGO_PORT || '27017',

    JWT_SECRET: process.env.JWT_SECRET
        || process.env.JWT_KEY
        || (isProduction ? requiredSecret('JWT_SECRET') : localJwtSecret),
    BASIC_AUTH_USER: process.env.BASIC_AUTH_USER || '',
    BASIC_AUTH_PASSWORD: process.env.BASIC_AUTH_PASSWORD || '',
}
