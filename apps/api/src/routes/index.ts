import { Router } from 'express';
import authRoutes from './authRoutes.js';
import accountRequestRoutes from './accountRequestRoutes.js';
import attendanceRoutes from './attendanceRoutes.js';
import correctionRoutes from './correctionRoutes.js';
import memberRoutes from './memberRoutes.js';
import roleRoutes from './roleRoutes.js';
import reportRoutes from './reportRoutes.js';
import adminRoutes from './adminRoutes.js';

const apiRouter = Router();

apiRouter.use('/auth', authRoutes);
apiRouter.use('/account-requests', accountRequestRoutes);
apiRouter.use('/attendance', attendanceRoutes);
apiRouter.use('/correction-requests', correctionRoutes);
apiRouter.use('/members', memberRoutes);
apiRouter.use('/roles', roleRoutes);
apiRouter.use('/reports', reportRoutes);
apiRouter.use('/admin', adminRoutes);

// Compatibility direct aliases
apiRouter.use('/audit-logs', (req, res, next) => {
  req.url = '/audit-logs';
  adminRoutes(req, res, next);
});
apiRouter.use('/settings', (req, res, next) => {
  req.url = '/settings';
  adminRoutes(req, res, next);
});
apiRouter.use('/permissions', (req, res, next) => {
  req.url = '/permissions/all';
  roleRoutes(req, res, next);
});

export default apiRouter;
