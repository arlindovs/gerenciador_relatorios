import express, { Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { errorHandler } from './middlewares/errorHandler';
import { logger } from '../../utils/logger';

// Import routes
import { authRoutes } from '../../../modules/users/routes';
import { reportRoutes } from '../../../modules/reports/routes';
import { clientRoutes } from '../../../modules/clients/routes';
import { deploymentRoutes } from '../../../modules/deployments/routes';
import { deliveryRoutes } from '../../../modules/delivery/routes';
import { auditRoutes } from '../../../modules/audit/routes';
import { chatRoutes } from '../../../modules/chat/routes';
import { publishRoutes } from '../../../modules/publish/routes';
import { applicationRoutes } from '../../../modules/applications/routes';

export const createApp = (): Express => {
    const app = express();

    // Security middleware
    app.use(helmet());

    // CORS configuration - handle '*' for LAN access
    const corsOrigin = process.env.CORS_ORIGIN || 'http://localhost:5173';
    app.use(cors({
        origin: corsOrigin === '*'
            ? (origin, callback) => callback(null, true) // Allow any origin
            : corsOrigin,
        credentials: true,
    }));

    // Body parsing
    app.use(express.json());
    app.use(express.urlencoded({ extended: true }));

    // Request logging
    app.use((req, res, next) => {
        logger.info(`${req.method} ${req.path}`, {
            ip: req.ip,
            userAgent: req.get('User-Agent'),
        });
        next();
    });

    // Health check
    app.get('/health', (req, res) => {
        res.json({ status: 'ok', timestamp: new Date().toISOString() });
    });

    // API Routes
    app.use('/api/auth', authRoutes);
    app.use('/api/reports', reportRoutes);
    app.use('/api/clients', clientRoutes);
    app.use('/api/deployments', deploymentRoutes);
    app.use('/api/report', deliveryRoutes); // Public API for clients
    app.use('/api/audit', auditRoutes);
    app.use('/api/chat', chatRoutes);
    app.use('/api/publish', publishRoutes);
    app.use('/api/applications', applicationRoutes);

    // Error handling (must be last)
    app.use(errorHandler);

    return app;
};
