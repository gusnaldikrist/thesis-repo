import dotenv from 'dotenv';
import logger from './src/utils/logger.js';

dotenv.config();

const { default: app } = await import('./src/app.js');
await import('./src/jobs/embargoJob.js');

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';

app.listen(PORT, HOST, () => {
  logger.info(`🚀 Thesis repository server running on http://${HOST}:${PORT}`);
});
