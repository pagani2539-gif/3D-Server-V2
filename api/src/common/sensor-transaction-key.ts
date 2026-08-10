export const buildSensorProcessingKey = (sensorServer: any, lane: any, transitId: any, eventTime: any) =>
    [sensorServer, lane, transitId, eventTime].map((value) => String(value === undefined || value === null ? '' : value)).join('|');

export const buildTransactionEventKey = (stationIdentity: any, lane: any, transitId: any, stamp: Date | string) => {
    const date = stamp instanceof Date ? stamp : new Date(stamp);
    if (!Number.isFinite(date.getTime())) throw new Error('A valid Sensor timestamp is required for transaction idempotency');
    return [stationIdentity, lane, transitId, date.toISOString()].map((value) => String(value === undefined || value === null ? '' : value)).join('|');
};
