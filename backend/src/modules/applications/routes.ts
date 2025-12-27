import { Router } from 'express';
import multer from 'multer';
import { applicationController } from './controllers/ApplicationController';
import { authMiddleware, requireRole } from '../../shared/infra/http/middlewares/authMiddleware';

const router = Router();

// Configure multer for memory storage - accept multiple files
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 100 * 1024 * 1024, // 100MB limit per file for applications
    },
});

// All routes require authentication
router.use(authMiddleware);

// Developer routes - Create new application with multiple files
router.post(
    '/',
    requireRole('developer', 'admin'),
    upload.array('files', 100),
    (req, res, next) => applicationController.create(req, res, next)
);

// Upload new version with multiple files
router.post(
    '/:id/versions',
    requireRole('developer', 'admin'),
    upload.array('files', 100),
    (req, res, next) => applicationController.uploadVersion(req, res, next)
);

// Download applications
router.post(
    '/download',
    (req, res, next) => applicationController.download(req, res, next)
);

// Read routes (all authenticated users)
router.get('/', (req, res, next) => applicationController.list(req, res, next));
router.get('/:id', (req, res, next) => applicationController.getById(req, res, next));
router.get('/:id/versions', (req, res, next) => applicationController.getVersions(req, res, next));
router.get('/versions/:versionId/files', (req, res, next) => applicationController.getVersionFiles(req, res, next));
router.get('/versions/:versionId/download', (req, res, next) => applicationController.downloadVersion(req, res, next));

// Update routes (admin/developer only)
router.patch(
    '/:id/visibility',
    requireRole('developer', 'admin'),
    (req, res, next) => applicationController.updateSupportVisible(req, res, next)
);

router.patch(
    '/:id',
    requireRole('developer', 'admin'),
    (req, res, next) => applicationController.updateApplication(req, res, next)
);

router.patch(
    '/versions/:versionId',
    requireRole('developer', 'admin'),
    (req, res, next) => applicationController.updateVersion(req, res, next)
);

router.delete(
    '/versions/:versionId',
    requireRole('developer', 'admin'),
    (req, res, next) => applicationController.deleteVersion(req, res, next)
);

// Validation status update (QA, Developer, Admin can update)
router.patch(
    '/versions/:versionId/validation',
    requireRole('qa', 'developer', 'admin'),
    (req, res, next) => applicationController.updateValidationStatus(req, res, next)
);

// Replace files in pending version (Developer, Admin only)
router.put(
    '/versions/:versionId/files',
    requireRole('developer', 'admin'),
    upload.array('files', 100),
    (req, res, next) => applicationController.replaceVersionFiles(req, res, next)
);

export { router as applicationRoutes };
