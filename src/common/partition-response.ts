import { ServerResponse } from "../model/partition-response.model";

export const partitionDocument = (pageSize:number,pageIndex:number)=>{
    const result = {
        start:((pageSize*pageIndex)-pageSize),
        end:(pageSize*pageIndex),
        pageSize:pageSize,
    }

    return result;
}

export const partitionResult = async (docTotal:any,docResultTotal:any,pageSize:number,data:any)=>{
  
    const pageTotal = Math.ceil(docResultTotal/pageSize);
    const result:ServerResponse<any> = {
        docTotal:docTotal,
        docResultTotal:docResultTotal,
        pageTotal:pageTotal,
        data:data
    }

    return result;
}