import { requiredSecret } from "../config/secrets";

export const environment  = {
    MONGO_USER:'root',
    MONGO_PASSWORD:'example',
    MONGO_HOST:'127.0.0.1', // mongo , localhost
    MONGO_DB:'3d',
    MONGO_PORT:'27017',

    JWT_SECRET: process.env.JWT_SECRET || requiredSecret('JWT_KEY'),
    BASIC_AUTH_USER: process.env.BASIC_AUTH_USER || '',
    BASIC_AUTH_PASSWORD: process.env.BASIC_AUTH_PASSWORD || '',
}
