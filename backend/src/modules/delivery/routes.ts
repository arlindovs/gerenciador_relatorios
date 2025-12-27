import { Router } from 'express';
import { deliveryController } from './controllers/DeliveryController';

const router = Router();

// Public routes (no auth required, but X-Client-Key header is mandatory)
router.get('/:reportName', (req, res, next) => deliveryController.downloadReport(req, res, next));
router.get('/:reportName/source', (req, res, next) => deliveryController.downloadSource(req, res, next));
router.get('/:reportName/dependencies', (req, res, next) => deliveryController.getDependencies(req, res, next));
router.get('/:reportName/dependency/:depName', (req, res, next) => deliveryController.downloadDependency(req, res, next));

export { router as deliveryRoutes };
