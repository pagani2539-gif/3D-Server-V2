import moment from "moment-timezone";
import { CarType } from "../constant/car-type";

const TIMEZONE = "Asia/Bangkok";
const EMPTY_VALUE = "-";

export interface ReportPdfTransaction {
    _id?: any;
    id_vehicle?: string;
    timestamp?: Date | string;
    stamp?: Date | string;
    pathPCD?: string;
    pathPCDImage?: string;
    pathImage?: string;
    license_plate?: string;
    province?: string;
    typeCar?: string | number;
    detailedClassNameTh?: string;
    detailedClassName?: string;
    pcdClassName?: string;
    sourceClassName?: string;
    station?: string;
    lane?: string | number;
    speed?: number;
    width?: number;
    long?: number;
    hight?: number;
}

export interface ReportPdfRow {
    no: number;
    transactionId: string;
    pathImage: string;
    hasPcd: boolean;
    hasLprImage: boolean;
    hasOcr: boolean;
    hasProvince: boolean;
    hasMeasurements: boolean;
    isComplete: boolean;
    qualityLabel: string;
    licensePlate: string;
    province: string;
    vehicleClass: string;
    date: string;
    time: string;
    station: string;
    lane: string;
    speed: string;
    width: string;
    length: string;
    height: string;
}

export interface ReportPdfHeader {
    title: string;
    startDate: string;
    stopDate: string;
    allTransaction: number;
    generatedAt: string;
}

export interface ReportPdfMetric {
    label: string;
    value: number;
    rate: string;
}

export interface ReportPdfClassSummary {
    label: string;
    count: number;
    rate: string;
    barWidth: string;
}

export interface ReportPdfSummaryPage extends ReportPdfHeader {
    logo: string;
    pageNumber: number;
    totalPages: number;
    hasRows: boolean;
    readyCount: number;
    reviewCount: number;
    stationScope: string;
    laneScope: string;
    coverage: ReportPdfMetric[];
    vehicleClasses: ReportPdfClassSummary[];
}

export interface ReportPdfDetailPage extends ReportPdfHeader {
    logo: string;
    pageNumber: number;
    totalPages: number;
    items: ReportPdfRow[];
}

export interface ReportPdfDocument {
    summary: ReportPdfSummaryPage;
    detailPages: ReportPdfDetailPage[];
}

const hasValue = (value: any) => value !== undefined
    && value !== null
    && String(value).trim() !== "";

const printable = (value: any) => hasValue(value) ? String(value).trim() : EMPTY_VALUE;

const formatBangkokDateTime = (value: Date | string | undefined) => {
    const dateTime = value ? moment(value).tz(TIMEZONE) : moment.invalid();
    if (!dateTime.isValid())
        return { date: EMPTY_VALUE, time: EMPTY_VALUE };
    const buddhistYear = dateTime.year() + 543;
    return {
        date: `${dateTime.format("DD/MM")}/${buddhistYear}`,
        time: dateTime.format("HH:mm:ss"),
    };
}

const validMeasurement = (value: number | undefined) => {
    if (value === undefined || value === null)
        return false;
    const numericValue = Number(value);
    return Number.isFinite(numericValue) && numericValue >= 0;
}

const formatMeasurement = (value: number | undefined) => {
    if (!validMeasurement(value))
        return EMPTY_VALUE;
    return String(Number((Number(value) / 1000).toFixed(3)));
}

const formatSpeed = (value: number | undefined) => {
    if (value === undefined || value === null)
        return EMPTY_VALUE;
    const numericValue = Number(value);
    if (!Number.isFinite(numericValue))
        return EMPTY_VALUE;
    return String(Number(numericValue.toFixed(1)));
}

const resolveVehicleClass = (transaction: ReportPdfTransaction) => {
    const preferredClass = transaction.detailedClassNameTh
        || transaction.detailedClassName
        || transaction.pcdClassName
        || transaction.sourceClassName;
    if (preferredClass)
        return printable(preferredClass);

    const legacyIndex = Number(transaction.typeCar);
    const legacyClassData: any = Number.isInteger(legacyIndex) ? CarType[legacyIndex] : undefined;
    const legacyClass = legacyClassData
        ? (legacyClassData.type_name_th || legacyClassData.th_name || legacyClassData.type_name)
        : undefined;
    return printable(legacyClass || transaction.typeCar);
}

const percentage = (value: number, total: number) => total
    ? `${Math.round((value / total) * 100)}%`
    : "0%";

const uniquePrintable = (values: string[]) => Array.from(new Set(values.filter(value => value !== EMPTY_VALUE)));

export const presentReportPdfTransaction = async (
    transaction: ReportPdfTransaction,
    no: number,
    loadLprImage: (path: string) => Promise<Buffer>,
): Promise<ReportPdfRow> => {
    const sourceTime = transaction.timestamp || transaction.stamp;
    const formattedTime = formatBangkokDateTime(sourceTime);
    const image = transaction.pathImage
        ? await loadLprImage(transaction.pathImage)
        : Buffer.from([]);
    const hasPcd = hasValue(transaction.pathPCD) || hasValue(transaction.pathPCDImage);
    const hasLprImage = image.length > 0;
    const hasOcr = hasValue(transaction.license_plate);
    const hasProvince = hasValue(transaction.province);
    const hasMeasurements = validMeasurement(transaction.width)
        && validMeasurement(transaction.long)
        && validMeasurement(transaction.hight);
    const isComplete = hasPcd && hasLprImage && hasOcr && hasProvince && hasMeasurements;

    return {
        no,
        transactionId: printable(transaction._id || transaction.id_vehicle),
        pathImage: hasLprImage ? image.toString("base64") : "",
        hasPcd,
        hasLprImage,
        hasOcr,
        hasProvince,
        hasMeasurements,
        isComplete,
        qualityLabel: isComplete ? "ข้อมูลพร้อมใช้" : "ควรตรวจสอบ",
        licensePlate: printable(transaction.license_plate),
        province: printable(transaction.province),
        vehicleClass: resolveVehicleClass(transaction),
        date: formattedTime.date,
        time: formattedTime.time,
        station: printable(transaction.station),
        lane: printable(transaction.lane),
        speed: formatSpeed(transaction.speed),
        width: formatMeasurement(transaction.width),
        length: formatMeasurement(transaction.long),
        height: formatMeasurement(transaction.hight),
    };
}

const buildCoverage = (rows: ReportPdfRow[]): ReportPdfMetric[] => {
    const total = rows.length;
    const metrics = [
        { label: "Point Cloud (PCD)", value: rows.filter(row => row.hasPcd).length },
        { label: "ภาพทะเบียน (LPR)", value: rows.filter(row => row.hasLprImage).length },
        { label: "ผลอ่านทะเบียน (OCR)", value: rows.filter(row => row.hasOcr && row.hasProvince).length },
        { label: "มิติรถ 3D", value: rows.filter(row => row.hasMeasurements).length },
    ];
    return metrics.map(metric => ({ ...metric, rate: percentage(metric.value, total) }));
}

const buildVehicleClasses = (rows: ReportPdfRow[]): ReportPdfClassSummary[] => {
    const counts = new Map<string, number>();
    rows.forEach(row => counts.set(row.vehicleClass, (counts.get(row.vehicleClass) || 0) + 1));
    return Array.from(counts.entries())
        .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
        .slice(0, 6)
        .map(([label, count]) => ({
            label,
            count,
            rate: percentage(count, rows.length),
            barWidth: percentage(count, rows.length),
        }));
}

export const buildReportPdf = (
    header: ReportPdfHeader,
    rows: ReportPdfRow[],
    logo: string,
    pageSize: number = 4,
): ReportPdfDocument => {
    const safePageSize = Math.max(1, Math.floor(pageSize));
    const detailPageCount = rows.length ? Math.ceil(rows.length / safePageSize) : 0;
    const totalPages = 1 + detailPageCount;
    const stations = uniquePrintable(rows.map(row => row.station));
    const lanes = uniquePrintable(rows.map(row => row.lane)).sort((left, right) => Number(left) - Number(right));
    const readyCount = rows.filter(row => row.isComplete).length;
    const summary: ReportPdfSummaryPage = {
        ...header,
        logo,
        pageNumber: 1,
        totalPages,
        hasRows: rows.length > 0,
        readyCount,
        reviewCount: rows.length - readyCount,
        stationScope: stations.length ? stations.join(", ") : "ไม่พบข้อมูลสถานี",
        laneScope: lanes.length ? lanes.join(", ") : "ไม่พบข้อมูลช่องจราจร",
        coverage: buildCoverage(rows),
        vehicleClasses: buildVehicleClasses(rows),
    };
    const detailPages = Array.from({ length: detailPageCount }, (_value, index): ReportPdfDetailPage => ({
        ...header,
        logo,
        pageNumber: index + 2,
        totalPages,
        items: rows.slice(index * safePageSize, (index + 1) * safePageSize),
    }));
    return { summary, detailPages };
}

export const ReportPdfPresenter = {
    presentReportPdfTransaction,
    buildReportPdf,
};
