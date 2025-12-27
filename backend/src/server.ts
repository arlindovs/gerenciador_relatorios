import { createApp } from './shared/infra/http/app';
import { initDatabase } from './shared/infra/database/db';
import { env } from './config/env';
import { logger } from './shared/utils/logger';

const start = async (): Promise<void> => {
    try {
        // Initialize database
        await initDatabase();

        // Create Express app
        const app = createApp();

        // Start server
        const PORT = parseInt(env.PORT, 10);
        const HOST = '0.0.0.0'; // Bind to all network interfaces for LAN access
        app.listen(PORT, HOST, () => {
            logger.info(`🚀 Server running on http://${HOST}:${PORT}`);
            logger.info(`🌐 Accessible on local network at http://<your-ip>:${PORT}`);
            logger.info(`📊 Environment: ${env.NODE_ENV}`);
        });
    } catch (error) {
        logger.error('Failed to start server:', error);
        process.exit(1);
    }
};

start();
