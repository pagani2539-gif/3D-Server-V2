const assert = require('assert');
const fs = require('fs');
const {
  DetailedVehicleClasses,
  getDetailedVehicleClass,
  resolveVehicleClassMetadata,
  resolveTransactionVehicleClass,
} = require('../dist/constant/vehicle-class-map');
const { parsePCDHeader } = require('../dist/common/pcd-header');

assert.strictEqual(DetailedVehicleClasses.length, 34);
assert.strictEqual(getDetailedVehicleClass('500').name, 'Truck');
assert.strictEqual(getDetailedVehicleClass('525').name, 'Semi 40ft full');
assert.strictEqual(getDetailedVehicleClass('528').group, 'semitruck');
const pcdHeader = parsePCDHeader(fs.readFileSync('src/asset/pcd/69848.pcd', 'utf8').split(/\r?\n/));
assert.deepStrictEqual(pcdHeader, { classId: '6', classCmk: '500', className: 'Truck', direction: 'I' });
assert.strictEqual(
  resolveVehicleClassMetadata({ xmlClassification: '501', xmlClassName: 'Articulated truck', pcdClassCmk: '500' }).detailedClassCode,
  '501'
);
assert.strictEqual(
  resolveVehicleClassMetadata({ xmlClassification: '501', xmlClassName: 'Articulated truck', pcdClassCmk: '500' }).detailedClassName,
  'Articulated truck'
);
assert.strictEqual(
  resolveVehicleClassMetadata({ xmlClassification: '999', xmlClassName: 'Future vendor class' }).detailedClassName,
  'Future vendor class'
);
assert.deepStrictEqual(
  resolveTransactionVehicleClass({ detailedClassCode: '525', typeCar: '6' }),
  {
    key: 'detailed:525',
    code: '525',
    name: 'Semi 40ft full',
    nameTh: getDetailedVehicleClass('525').nameTh,
    group: 'semitruck',
    source: 'detailed',
    legacyCode: '6',
  }
);
assert.deepStrictEqual(
  resolveTransactionVehicleClass({ typeCar: '6' }),
  {
    key: 'legacy:6',
    code: '',
    name: 'Legacy class 6',
    nameTh: 'Legacy class 6',
    group: 'legacy',
    source: 'legacy',
    legacyCode: '6',
  }
);
assert.strictEqual(resolveTransactionVehicleClass({}).source, 'unknown');

console.log(JSON.stringify({
  catalogCount: DetailedVehicleClasses.length,
  knownCodes: ['500', '525', '528'].map((code) => getDetailedVehicleClass(code).name),
  unknownFallback: resolveVehicleClassMetadata({ xmlClassification: '999', xmlClassName: 'Future vendor class' }),
}));
