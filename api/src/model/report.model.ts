export interface Report {
    startDate: string,
    stopDate: string
}

export interface ReportByDate {
    dateList:ReportDate[]
    status: string
}

export interface ReportDate {
    startDate: string,
    stopDate: string
}