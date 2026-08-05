export interface ServerResponse<T> {
    docTotal:number,
    docResultTotal:number,
    pageTotal:number,
    data:T
}