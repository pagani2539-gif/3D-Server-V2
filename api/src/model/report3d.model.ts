export interface Report3D {
    startDate: string,
    stopDate: string,
    lane:number
}

export interface ReportByDate {
    dateList:ReportDate[]
    status: string
}

export interface ReportDate {
    startDate: string,
    stopDate: string
}