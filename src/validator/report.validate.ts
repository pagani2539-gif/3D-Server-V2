import Joi from 'joi';

const TransactionSchema = {
    startDate: Joi.string().required().regex(/\d{2}\-\d{2}\-\d{4}\s\d{2}\:\d{2}/),
    stopDate: Joi.string().required().regex(/\d{2}\-\d{2}\-\d{4}\s\d{2}\:\d{2}/),
}

const TransactionCountSchema = {
    dateList: Joi.array().allow([]),
    status: Joi.string().allow('',null),
}

export const ReportSchema = {
    TransactionSchema: TransactionSchema,
    TransactionCountSchema: TransactionCountSchema
}