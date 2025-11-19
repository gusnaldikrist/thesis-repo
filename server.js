import dotenv from 'dotenv';
import logger from './src/utils/logger.js';
import { ensureBackupDirectoriesExist } from './src/config/backup.js';

dotenv.config();

const { default: app } = await import('./src/app.js');
await import('./src/jobs/embargoJob.js');

// Ensure backup directories exist
try {
  await ensureBackupDirectoriesExist();
  logger.info('✓ Backup directories initialized');
} catch (error) {
  logger.error('Failed to create backup directories:', error);
}

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';

app.listen(PORT, HOST, () => {
  logger.info(`🚀 Thesis repository server running on http://${HOST}:${PORT}`);
});
