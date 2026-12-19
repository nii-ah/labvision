// src/routes/discussion.routes.ts
import { Router } from 'express';
import { authenticateToken } from '../middlewares/authenticate';
import { requireRole } from '../middlewares/requireRole';
import { uploadDiscussionImages } from '../middlewares/uploadDiscussion';
import { envoyerVersStockage } from '../middlewares/uploadToStorage';
import * as ctrl from '../controllers/discussion.controller';

const router = Router();

// Tout le forum est réservé aux membres connectés
router.use(authenticateToken);

// Sujets
router.get('/', ctrl.getDiscussions);
router.get('/:id', ctrl.getDiscussionById);
router.get('/:id/images/:imageId', ctrl.viewImage);
router.post('/', uploadDiscussionImages, ctrl.createDiscussion);
router.patch('/:id', uploadDiscussionImages, ctrl.updateDiscussion);
router.delete('/:id', ctrl.deleteDiscussion);                                   // auteur
router.delete('/:id/moderation', requireRole('admin'), ctrl.deleteDiscussionAdmin);
router.post('/:id/like', ctrl.toggleLikeDiscussion);

// Commentaires
router.post('/:id/commentaires', ctrl.createCommentaire);
router.delete('/:id/commentaires/:commentaireId', requireRole('admin'), ctrl.deleteCommentaire);
router.post('/:id/commentaires/:commentaireId/like', ctrl.toggleLikeCommentaire);

router.post('/', uploadDiscussionImages, envoyerVersStockage('forum'), ctrl.createDiscussion);
router.patch('/:id', uploadDiscussionImages, envoyerVersStockage('forum'), ctrl.updateDiscussion);

export default router;