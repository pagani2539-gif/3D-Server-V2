const assert = require('assert');
const test = require('node:test');
const { ReportPdfPresenter } = require('../dist/service/report-pdf.presenter');

const noImage = async () => Buffer.from([]);
const image = async () => Buffer.from('image');

test('PDF presenter prefers timestamp and formats it in Asia/Bangkok with Buddhist year', async () => {
    const row = await ReportPdfPresenter.presentReportPdfTransaction({
        _id: 'transaction-1',
        timestamp: new Date('2026-08-10T07:30:15.000Z'),
        stamp: new Date('2020-01-01T00:00:00.000Z'),
        typeCar: 2,
        lane: 1,
        speed: 72.45,
        width: 2500,
        long: 12250,
        hight: 4100,
    }, 1, noImage);

    assert.strictEqual(row.date, '10/08/2569');
    assert.strictEqual(row.time, '14:30:15');
    assert.strictEqual(row.vehicleClass, 'รถยนต์');
    assert.strictEqual(row.speed, '72.5');
    assert.deepStrictEqual([row.width, row.length, row.height], ['2.5', '12.25', '4.1']);
});

test('PDF presenter marks a transaction ready only when 3D, LPR, OCR, province and measurements exist', async () => {
    const row = await ReportPdfPresenter.presentReportPdfTransaction({
        _id: 'transaction-ready',
        timestamp: new Date('2026-08-10T07:30:15.000Z'),
        pathPCD: 'public/pcd/transaction.pcd',
        pathImage: 'public/lpr/transaction.jpg',
        license_plate: 'กข 1234',
        province: 'กรุงเทพมหานคร',
        typeCar: 6,
        station: 'สถานีทดสอบ',
        lane: 2,
        width: 2500,
        long: 12250,
        hight: 4100,
    }, 1, image);

    assert.strictEqual(row.hasPcd, true);
    assert.strictEqual(row.hasLprImage, true);
    assert.strictEqual(row.hasOcr, true);
    assert.strictEqual(row.hasProvince, true);
    assert.strictEqual(row.hasMeasurements, true);
    assert.strictEqual(row.isComplete, true);
    assert.strictEqual(row.qualityLabel, 'ข้อมูลพร้อมใช้');
});

test('PDF presenter uses legacy stamp only when timestamp is missing', async () => {
    const row = await ReportPdfPresenter.presentReportPdfTransaction({
        stamp: new Date('2026-08-10T00:00:00.000Z'),
    }, 1, noImage);

    assert.strictEqual(row.date, '10/08/2569');
    assert.strictEqual(row.time, '07:00:00');
});

test('PDF presenter supplies readable fallbacks for incomplete legacy data', async () => {
    const row = await ReportPdfPresenter.presentReportPdfTransaction({
        typeCar: 999,
        pathImage: 'missing.jpg',
        width: null,
        speed: null,
    }, 1, noImage);

    assert.strictEqual(row.hasLprImage, false);
    assert.strictEqual(row.pathImage, '');
    assert.strictEqual(row.licensePlate, '-');
    assert.strictEqual(row.province, '-');
    assert.strictEqual(row.date, '-');
    assert.strictEqual(row.vehicleClass, '999');
    assert.strictEqual(row.width, '-');
    assert.strictEqual(row.speed, '-');
    assert.strictEqual(row.isComplete, false);
    assert.strictEqual(row.qualityLabel, 'ควรตรวจสอบ');
});

test('PDF document always has a summary page and stable detail pagination', () => {
    const header = {
        title: 'รายงานการตรวจวัดยานพาหนะด้วยระบบ 3D',
        startDate: '10/08/2569 00:00',
        stopDate: '10/08/2569 23:59',
        allTransaction: 0,
        generatedAt: '10/08/2569 12:00',
    };
    const empty = ReportPdfPresenter.buildReportPdf(header, [], 'logo', 4);
    assert.strictEqual(empty.summary.hasRows, false);
    assert.strictEqual(empty.summary.totalPages, 1);
    assert.strictEqual(empty.detailPages.length, 0);

    const row = (no, overrides = {}) => ({
        no,
        station: no % 2 ? 'สถานี A' : 'สถานี B',
        lane: String((no % 2) + 1),
        vehicleClass: no % 3 ? 'รถบรรทุก' : 'รถยนต์',
        hasPcd: true,
        hasLprImage: true,
        hasOcr: true,
        hasProvince: true,
        hasMeasurements: true,
        isComplete: true,
        ...overrides,
    });
    const rows = Array.from({ length: 8 }, (_, index) => row(index + 1, index === 7 ? { hasPcd: false, isComplete: false } : {}));
    const report = ReportPdfPresenter.buildReportPdf({ ...header, allTransaction: 8 }, rows, 'logo', 4);
    assert.strictEqual(report.summary.totalPages, 3);
    assert.deepStrictEqual(report.detailPages.map(page => page.items.length), [4, 4]);
    assert.deepStrictEqual(report.detailPages.map(page => [page.pageNumber, page.totalPages]), [[2, 3], [3, 3]]);
    assert.strictEqual(report.summary.readyCount, 7);
    assert.strictEqual(report.summary.reviewCount, 1);
    assert.strictEqual(report.summary.stationScope, 'สถานี A, สถานี B');
    assert.strictEqual(report.summary.laneScope, '1, 2');
    assert.deepStrictEqual(report.summary.coverage.map(metric => [metric.value, metric.rate]), [[7, '88%'], [8, '100%'], [8, '100%'], [8, '100%']]);

    const manyRows = Array.from({ length: 17 }, (_, index) => row(index + 1));
    const many = ReportPdfPresenter.buildReportPdf({ ...header, allTransaction: 17 }, manyRows, 'logo', 4);
    assert.strictEqual(many.summary.totalPages, 6);
    assert.deepStrictEqual(many.detailPages.map(page => page.items.length), [4, 4, 4, 4, 1]);
});
