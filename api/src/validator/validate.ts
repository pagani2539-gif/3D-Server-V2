import Joi from 'joi';

export const SearchSchema = {
    keyword:Joi.any().allow(),
    pageSize:Joi.number().required(),
    pageIndex:Joi.number().required(),
}