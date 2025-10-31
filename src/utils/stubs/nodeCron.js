const createTask = (expression, handler) => {
  return {
    expression,
    handler,
    running: false,
    start() {
      this.running = true;
    },
    stop() {
      this.running = false;
    },
    nextDates() {
      return {
        toDate() {
          return null;
        },
        toJSDate() {
          return null;
        }
      };
    }
  };
};

export const schedule = (expression, handler) => {
  console.warn(
    `node-cron is not available in this environment. Skipping scheduled job for expression: ${expression}`
  );

  return createTask(expression, handler);
};

export default {
  schedule
};
