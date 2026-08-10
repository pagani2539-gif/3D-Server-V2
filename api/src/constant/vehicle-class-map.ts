export interface DetailedVehicleClass {
    code: string,
    name: string,
    nameTh: string,
    group: string,
}

// Detailed Sensor/CMK codes are keyed by string. The legacy CarType array only
// covers normalized class_id values 0-9.
export const DetailedVehicleClasses: DetailedVehicleClass[] = [
    { code: '0', name: 'Not classified', nameTh: 'ไม่จำแนก', group: 'unknown' },
    { code: '1', name: 'Pedestrian', nameTh: 'คนเดินเท้า', group: 'non-vehicle' },
    { code: '2', name: 'Bike', nameTh: 'จักรยาน', group: 'non-motorized' },
    { code: '3', name: 'Pedestrians', nameTh: 'คนเดินเท้า', group: 'non-vehicle' },
    { code: '100', name: 'Motorcycle', nameTh: 'รถจักรยานยนต์', group: 'motorcycle' },
    { code: '200', name: 'Car', nameTh: 'รถยนต์', group: 'light-vehicle' },
    { code: '220', name: 'SUV', nameTh: 'รถ SUV', group: 'light-vehicle' },
    { code: '240', name: 'Pickup', nameTh: 'รถกระบะ', group: 'light-vehicle' },
    { code: '250', name: 'Car trailer', nameTh: 'รถยนต์ลากจูง', group: 'light-vehicle' },
    { code: '270', name: 'SUV trailer', nameTh: 'รถ SUV ลากจูง', group: 'light-vehicle' },
    { code: '290', name: 'Pickup trailer', nameTh: 'รถกระบะลากจูง', group: 'light-vehicle' },
    { code: '300', name: 'Van', nameTh: 'รถตู้', group: 'van' },
    { code: '350', name: 'Van trailer', nameTh: 'รถตู้ลากจูง', group: 'van' },
    { code: '400', name: 'Bus', nameTh: 'รถโดยสาร', group: 'bus' },
    { code: '401', name: 'Coach', nameTh: 'รถโค้ช', group: 'bus' },
    { code: '402', name: 'Articulated bus', nameTh: 'รถโดยสารพ่วง', group: 'bus' },
    { code: '403', name: 'Double-decker bus', nameTh: 'รถโดยสารสองชั้น', group: 'bus' },
    { code: '450', name: 'Bus trailer', nameTh: 'รถโดยสารลากจูง', group: 'bus' },
    { code: '451', name: 'Coach trailer', nameTh: 'รถโค้ชลากจูง', group: 'bus' },
    { code: '453', name: 'Double-decker bus trailer', nameTh: 'รถโดยสารสองชั้นลากจูง', group: 'bus' },
    { code: '500', name: 'Truck', nameTh: 'รถบรรทุก', group: 'truck' },
    { code: '501', name: 'Truck trailer', nameTh: 'รถบรรทุกพ่วง', group: 'truck' },
    { code: '502', name: 'Semitruck', nameTh: 'รถหัวลาก', group: 'semitruck' },
    { code: '510', name: 'Tractor', nameTh: 'รถแทรกเตอร์', group: 'truck' },
    { code: '511', name: 'Truck Full', nameTh: 'รถบรรทุกเต็มคัน', group: 'truck' },
    { code: '512', name: 'Truck Empty', nameTh: 'รถบรรทุกเปล่า', group: 'truck' },
    { code: '520', name: 'Semitruck Full', nameTh: 'รถหัวลากเต็มคัน', group: 'semitruck' },
    { code: '521', name: 'Semitruck Empty', nameTh: 'รถหัวลากเปล่า', group: 'semitruck' },
    { code: '523', name: 'Semi 20ft full', nameTh: 'รถกึ่งพ่วง 20 ฟุตเต็มคัน', group: 'semitruck' },
    { code: '524', name: 'Semi 20ft empty', nameTh: 'รถกึ่งพ่วง 20 ฟุตเปล่า', group: 'semitruck' },
    { code: '525', name: 'Semi 40ft full', nameTh: 'รถกึ่งพ่วง 40 ฟุตเต็มคัน', group: 'semitruck' },
    { code: '526', name: 'Semi 40ft empty', nameTh: 'รถกึ่งพ่วง 40 ฟุตเปล่า', group: 'semitruck' },
    { code: '527', name: 'Semi 40ft half', nameTh: 'รถกึ่งพ่วง 40 ฟุตบรรทุกครึ่งคัน', group: 'semitruck' },
    { code: '528', name: 'Semi 40ft other', nameTh: 'รถกึ่งพ่วง 40 ฟุตประเภทอื่น', group: 'semitruck' },
];

const detailedVehicleClassMap: { [code: string]: DetailedVehicleClass } = {};
DetailedVehicleClasses.forEach((item) => {
    detailedVehicleClassMap[item.code] = item;
});

export const normalizeVehicleClassCode = (value: any): string => {
    if (value === undefined || value === null) return '';
    return String(value).trim();
};

export const getDetailedVehicleClass = (value: any): DetailedVehicleClass | undefined => {
    const code = normalizeVehicleClassCode(value);
    return code ? detailedVehicleClassMap[code] : undefined;
};

export interface VehicleClassMetadataInput {
    xmlClassification?: any,
    xmlClassName?: any,
    pcdClassCmk?: any,
    pcdClassName?: any,
}

export interface VehicleClassMetadata {
    detailedClassCode: string,
    detailedClassName: string,
    detailedClassNameTh: string,
    detailedClassGroup: string,
}

export type VehicleClassSource = 'detailed' | 'legacy' | 'unknown';

export interface TransactionVehicleClass {
    key: string,
    code: string,
    name: string,
    nameTh: string,
    group: string,
    source: VehicleClassSource,
    legacyCode: string,
}

export const resolveVehicleClassMetadata = (input: VehicleClassMetadataInput): VehicleClassMetadata => {
    const xmlCode = normalizeVehicleClassCode(input.xmlClassification);
    const pcdCode = normalizeVehicleClassCode(input.pcdClassCmk);
    const preferredCode = xmlCode || pcdCode;
    const known = getDetailedVehicleClass(preferredCode);
    if (known) {
        return {
            detailedClassCode: known.code,
            detailedClassName: normalizeVehicleClassCode(input.xmlClassName) || normalizeVehicleClassCode(input.pcdClassName) || known.name,
            detailedClassNameTh: known.nameTh,
            detailedClassGroup: known.group,
        };
    }

    const fallbackName = normalizeVehicleClassCode(input.xmlClassName) || normalizeVehicleClassCode(input.pcdClassName);
    return {
        detailedClassCode: preferredCode,
        detailedClassName: fallbackName || 'Unknown vehicle class',
        detailedClassNameTh: fallbackName || 'ไม่ทราบประเภทพาหนะ',
        detailedClassGroup: 'unknown',
    };
};

// Reporting must read both new transactions with detailed metadata and
// historical transactions that only contain the legacy typeCar/class_id.
// Legacy values are intentionally not inferred into detailed codes because
// the mapping is not complete for every historical class_id.
export const resolveTransactionVehicleClass = (input: any): TransactionVehicleClass => {
    const detailedCode = normalizeVehicleClassCode(input && (input.detailedClassCode || input.pcdClassCmk));
    const detailedName = normalizeVehicleClassCode(input && (input.detailedClassName || input.pcdClassName));
    const detailedNameTh = normalizeVehicleClassCode(input && input.detailedClassNameTh);
    const detailedGroup = normalizeVehicleClassCode(input && input.detailedClassGroup);
    const legacyCode = normalizeVehicleClassCode(input && input.typeCar);

    if (detailedCode || detailedName) {
        const known = getDetailedVehicleClass(detailedCode);
        const name = detailedName || (known ? known.name : `Detailed class ${detailedCode}`);
        return {
            key: `detailed:${detailedCode || name}`,
            code: detailedCode,
            name,
            nameTh: detailedNameTh || (known ? known.nameTh : name),
            group: detailedGroup || (known ? known.group : 'unknown'),
            source: 'detailed',
            legacyCode,
        };
    }

    if (legacyCode) {
        return {
            key: `legacy:${legacyCode}`,
            code: '',
            name: `Legacy class ${legacyCode}`,
            nameTh: `Legacy class ${legacyCode}`,
            group: 'legacy',
            source: 'legacy',
            legacyCode,
        };
    }

    return {
        key: 'unknown',
        code: '',
        name: 'Unknown vehicle class',
        nameTh: 'Unknown vehicle class',
        group: 'unknown',
        source: 'unknown',
        legacyCode: '',
    };
};
