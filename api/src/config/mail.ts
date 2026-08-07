import { requiredSecret } from "./secrets";

export const getMailConfig = () => ({
    user: requiredSecret('SMTP_USER'),
    pass: requiredSecret('SMTP_PASSWORD'),
    form: process.env.SMTP_FROM || requiredSecret('SMTP_USER'),
});
