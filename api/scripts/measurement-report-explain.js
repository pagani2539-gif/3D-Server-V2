const mongoose = require('mongoose');
const { Transaction3DModel } = require('../dist/model/transaction-3d.model');

const uri = process.env.MONGO_URI || 'mongodb://localhost:27017/3d';
const start = new Date(process.env.START_ISO || '2026-07-01T00:00:00.000Z');
const stop = new Date(process.env.STOP_ISO || '2026-07-31T23:59:59.999Z');

async function main() {
  await mongoose.connect(uri);
  const query = { timestamp: { $gte: start, $lte: stop }, lane: 1 };
  const plan = await Transaction3DModel.collection.find(query).sort({ timestamp: -1 }).limit(50).explain('executionStats');
  const execution = plan.executionStats || {};
  console.log(JSON.stringify({
    query,
    winningPlan: plan.queryPlanner?.winningPlan,
    nReturned: execution.nReturned,
    totalKeysExamined: execution.totalKeysExamined,
    totalDocsExamined: execution.totalDocsExamined,
    executionTimeMillis: execution.executionTimeMillis,
  }, null, 2));
  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error(error);
  try { await mongoose.disconnect(); } catch (_error) { /* no-op */ }
  process.exitCode = 1;
});
