// import { Response } from "express";
import { ServerResponse } from '../model/server-response.model'
import { statusCode } from '../constant/message-respone'


export const ResponseTemplate = (res:any,code:number,result:any)=>{
    const server:any = statusCode.find(status=>status.code===code)||{code:500,message:'เซิร์ฟเวอร์ผิดพลาด'};
    const title = server.message
    const template = <ServerResponse<any>>{
        title:title,
        description:'',
        data:result,
    }
    return  res.status(code).json(template);
}

export const HandleErrorTemplate = (res:any,code:number,message:any)=>{
    console.error(message);
    
    const server:any = statusCode.find(status=>status.code===code)||{code:500,message:'เซิร์ฟเวอร์ผิดพลาด'};
    const title = server.message
    const template = <ServerResponse<any>>{
        title:title,
        description:message,
        data:null,
    }
    return  res.status(code).json(template);
}

