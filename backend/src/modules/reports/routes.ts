import { Router } from 'express';
import multer from 'multer';
import { reportController } from './controllers/ReportController';
import { authMiddleware, requireRole } from '../../shared/infra/http/middlewares/authMiddleware';

const router = Router();

// Configure multer for memory storage - accept multiple files
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 50 * 1024 * 1024, // 50MB limit per file
    },
});

// All routes require authentication
router.use(authMiddleware);

// Developer routes - Create new report with multiple files
router.post(
    '/',
    requireRole('developer', 'admin'),
    upload.array('files', 100), // Accept up to 100 files
    (req, res, next) => reportController.create(req, res, next)
);

// Upload new version with multiple files
router.post(
    '/:id/versions',
    requireRole('developer', 'admin'),
    upload.array('files', 100),
    (req, res, next) => reportController.uploadVersion(req, res, next)
);

// Download reports (functional or source)
router.post(
    '/download',
    (req, res, next) => reportController.download(req, res, next)
);

// Legacy dependency endpoint
router.post(
    '/:id/dependencies',
    requireRole('developer', 'admin'),
    upload.single('file'),
    (req, res, next) => reportController.addDependency(req, res, next)
);

// Read routes (all authenticated users)
router.get('/', (req, res, next) => reportController.list(req, res, next));
router.get('/:id', (req, res, next) => reportController.getById(req, res, next));
router.get('/:id/versions', (req, res, next) => reportController.getVersions(req, res, next));
router.get('/versions/:versionId/files', (req, res, next) => reportController.getVersionFiles(req, res, next));
router.get('/versions/:versionId/download/:type', (req, res, next) => reportController.downloadVersion(req, res, next));
router.get('/:id/dependencies', (req, res, next) => reportController.getDependencies(req, res, next));

// Update routes (admin/developer only)
router.patch(
    '/:id/visibility',
    requireRole('developer', 'admin'),
    (req, res, next) => reportController.updateSupportVisible(req, res, next)
);

router.patch(
    '/:id',
    requireRole('developer', 'admin'),
    (req, res, next) => reportController.updateReport(req, res, next)
);

router.patch(
    '/versions/:versionId',
    requireRole('developer', 'admin'),
    (req, res, next) => reportController.updateVersion(req, res, next)
);

router.delete(
    '/versions/:versionId',
    requireRole('developer', 'admin'),
    (req, res, next) => reportController.deleteVersion(req, res, next)
);

// Validation status update (QA, Developer, Admin can update)
router.patch(
    '/versions/:versionId/validation',
    requireRole('qa', 'developer', 'admin'),
    (req, res, next) => reportController.updateValidationStatus(req, res, next)
);

// Replace files in pending version (Developer, Admin only)
router.put(
    '/versions/:versionId/files',
    requireRole('developer', 'admin'),
    upload.array('files', 100),
    (req, res, next) => reportController.replaceVersionFiles(req, res, next)
);

export { router as reportRoutes };
