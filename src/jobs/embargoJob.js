import cron from 'node-cron';
import { releaseExpiredEmbargoes } from '../services/embargoService.js';

const scheduleExpression = process.env.EMBARGO_CRON_SCHEDULE || '1 0 * * *';

let scheduledTask = null;
let lastRunAt = null;
let lastResult = null;
let nextRunAt = null;

const toDate = (value) => {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof value.toDate === 'function') return value.toDate();
  if (typeof value.toJSDate === 'function') return value.toJSDate();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const updateNextRun = () => {
  if (!scheduledTask || typeof scheduledTask.nextDates !== 'function') {
    nextRunAt = null;
    return;
  }

  try {
    nextRunAt = toDate(scheduledTask.nextDates());
  } catch (error) {
    nextRunAt = null;
  }
};

const runRelease = async () => {
  try {
    const result = await releaseExpiredEmbargoes();
    lastRunAt = new Date();
    lastResult = { success: true, releasedCount: result?.releasedCount ?? 0 };
    return result;
  } catch (error) {
    lastRunAt = new Date();
    lastResult = { success: false, error: error.message };
    throw error;
  } finally {
    updateNextRun();
  }
};

scheduledTask = cron.schedule(scheduleExpression, runRelease, { scheduled: true });
updateNextRun();

export const triggerEmbargoRelease = async () => runRelease();

export const getEmbargoScheduleInfo = () => ({
  expression: scheduleExpression,
  nextRunAt,
  lastRunAt,
  lastResult
});

export default scheduledTask;
