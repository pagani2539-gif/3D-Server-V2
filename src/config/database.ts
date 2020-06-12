import mongoose from 'mongoose';
import { environment } from "../constant/environment";

// For DEV
// export const PATH_DB = `mongodb+srv://anusondd:kOEh9rLXvnsXZyIh@testanusorn-fbne4.mongodb.net/3d`;

// For PROD
export const PATH_DB = 'mongodb://' + environment.MONGO_HOST + ':' + environment.MONGO_PORT + '/' + environment.MONGO_DB;

export const database = mongoose.connect(`${PATH_DB}`, { useNewUrlParser: true, useUnifiedTopology: true,useCreateIndex:true, authSource: 'admin' });
