import { PcdHeader } from '../domain/types';

export interface PcdPoint {
    x: number;
    y: number;
    z: number;
    rgb?: number;
}

export interface PcdProcessingResult {
    valid: boolean;
    header: PcdHeader;
    fields: string[];
    points: PcdPoint[];
    pointCount: number;
    warnings: string[];
    error?: string;
}

const headerIdentity = (headerText: string): PcdHeader => ({
    trsId: (headerText.match(/\btrs_id\s*:\s*([^\]\s]+)/i) || [])[1],
    pcdName: (headerText.match(/\bpcd_name\s*:\s*([^\]\s]+)/i) || [])[1],
    fields: headerText.split(/\r?\n/).filter((line) => line.trim().startsWith('#')),
});

export class PcdProcessor {
    constructor(private readonly maxPoints: number = 1000000) {}

    process(body: Uint8Array, expectedTransitId: string): PcdProcessingResult {
        const text = Buffer.from(body).toString('utf8');
        const dataIndex = text.search(/\r?\nDATA\s+ascii\s*\r?\n/i);
        if (dataIndex < 0) return this.invalid('PCD must contain DATA ascii');
        const headerText = text.slice(0, dataIndex);
        const header = headerIdentity(headerText);
        if (!header.trsId || header.trsId !== expectedTransitId) return this.invalid('PCD header trs_id does not match transit id', header);
        const fieldsLine = headerText.match(/^FIELDS\s+(.+)$/im);
        const fields = fieldsLine ? fieldsLine[1].trim().split(/\s+/) : [];
        if (!fields.includes('x') || !fields.includes('y') || !fields.includes('z')) return this.invalid('PCD fields must include x, y, z', header, fields);
        const pointsLine = headerText.match(/^POINTS\s+(\d+)$/im);
        const declaredPoints = pointsLine ? Number(pointsLine[1]) : undefined;
        if (declaredPoints === undefined || !Number.isSafeInteger(declaredPoints)) return this.invalid('PCD POINTS header is missing or invalid', header, fields);
        if (declaredPoints <= 0) return this.invalid('PCD contains zero points', header, fields);
        if (declaredPoints > this.maxPoints) return this.invalid(`PCD exceeds max points ${this.maxPoints}`, header, fields);

        const data = text.slice(dataIndex).replace(/^\r?\nDATA\s+ascii\s*\r?\n/i, '');
        const xIndex = fields.indexOf('x');
        const yIndex = fields.indexOf('y');
        const zIndex = fields.indexOf('z');
        const rgbIndex = fields.indexOf('rgb');
        const points: PcdPoint[] = [];
        const warnings: string[] = [];
        for (const line of data.split(/\r?\n/)) {
            if (!line.trim()) continue;
            const values = line.trim().split(/\s+/).map(Number);
            const point = { x: values[xIndex], y: values[yIndex], z: values[zIndex] } as PcdPoint;
            if (![point.x, point.y, point.z].every(Number.isFinite)) {
                warnings.push('invalid-point');
                continue;
            }
            if (rgbIndex >= 0 && Number.isFinite(values[rgbIndex])) point.rgb = values[rgbIndex];
            points.push(point);
            if (points.length > this.maxPoints) return this.invalid(`PCD exceeds max points ${this.maxPoints}`, header, fields);
        }
        if (points.length !== declaredPoints) warnings.push(`declared-points=${declaredPoints}, parsed-points=${points.length}`);
        return { valid: points.length > 0, header, fields, points, pointCount: points.length, warnings };
    }

    private invalid(error: string, header: PcdHeader = {}, fields: string[] = []): PcdProcessingResult {
        return { valid: false, header, fields, points: [], pointCount: 0, warnings: [], error };
    }
}
