import { Response } from 'express';
import { pool } from '../db';
import { AuthRequest } from '../middlewares/authenticate';
import { storageService } from '../services/storage.service';
import { MAX_IMAGES } from '../middlewares/uploadDiscussion';
import {
  createDiscussionSchema,
  updateDiscussionSchema,
  createCommentaireSchema,
  idParamSchema,
  imageParamSchema,
  commentaireParamSchema,
  listQuerySchema,
} from '../Validators/discussion.validator';

const fichiersDe = (req: AuthRequest): Express.Multer.File[] =>
  (req.files as Express.Multer.File[] | undefined) ?? [];

// Supprime les images déjà écrites par Multer (échec de validation ou d'insertion)
const nettoyerUploads = async (req: AuthRequest) => {
  for (const f of fichiersDe(req)) {
    await storageService.deleteFile(`forum/${f.filename}`);
  }
};

const domaineExiste = async (domaineId: number): Promise<boolean> => {
  const [rows]: any = await pool.query('SELECT id FROM domaines WHERE id = ?', [domaineId]);
  return rows.length > 0;
};

// GET /api/discussions?q=&domaine_id=&page=&limit=
export const getDiscussions = async (req: AuthRequest, res: Response) => {
  try {
    const query = listQuerySchema.safeParse(req.query);
    if (!query.success) {
      return res.status(400).json({
        message: 'Paramètre invalide',
        errors: query.error.flatten().fieldErrors,
      });
    }
    const { q, domaine_id, page, limit } = query.data;
    const userId = req.user!.userId;

    const conditions: string[] = [];
    const params: any[] = [];

    if (q) {
      // Échappe les jokers LIKE saisis par l'utilisateur
      conditions.push(`d.titre LIKE ?`);
      params.push(`%${q.replace(/[\\%_]/g, '\\$&')}%`);
    }
    if (domaine_id) {
      conditions.push('d.domaine_id = ?');
      params.push(domaine_id);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const [[{ total }]]: any = await pool.query(
      `SELECT COUNT(*) AS total FROM discussions d ${where}`,
      params
    );

    const [discussions]: any = await pool.query(
      `SELECT d.id, d.titre, LEFT(d.contenu, 200) AS extrait,
              d.domaine_id, dom.nom AS domaine_nom,
              d.auteur_id, u.nom AS auteur_nom, u.prenom AS auteur_prenom,
              d.derniere_activite, d.created_at, d.edited_at,
              (SELECT COUNT(*) FROM commentaires c WHERE c.discussion_id = d.id) AS nb_reponses,
              (SELECT COUNT(*) FROM discussion_likes l WHERE l.discussion_id = d.id) AS nb_likes,
              (SELECT COUNT(*) FROM discussion_images i WHERE i.discussion_id = d.id) AS nb_images,
              EXISTS(SELECT 1 FROM discussion_likes l
                     WHERE l.discussion_id = d.id AND l.user_id = ?) AS deja_like
       FROM discussions d
       LEFT JOIN users u ON u.id = d.auteur_id
       LEFT JOIN domaines dom ON dom.id = d.domaine_id
       ${where}
       ORDER BY d.derniere_activite DESC
       LIMIT ? OFFSET ?`,
      [userId, ...params, limit, (page - 1) * limit]
    );

    return res.status(200).json({ discussions, total, page, limit });
  } catch (error) {
    console.error('Erreur getDiscussions:', error);
    return res.status(500).json({ message: 'Erreur serveur, veuillez réessayer.' });
  }
};

// GET /api/discussions/:id
export const getDiscussionById = async (req: AuthRequest, res: Response) => {
  try {
    const params = idParamSchema.safeParse(req.params);
    if (!params.success) {
      return res.status(400).json({ message: 'Identifiant invalide.' });
    }
    const { id } = params.data;
    const userId = req.user!.userId;

    const [rows]: any = await pool.query(
      `SELECT d.id, d.titre, d.contenu,
              d.domaine_id, dom.nom AS domaine_nom,
              d.auteur_id, u.nom AS auteur_nom, u.prenom AS auteur_prenom,
              d.derniere_activite, d.created_at, d.edited_at,
              (SELECT COUNT(*) FROM discussion_likes l WHERE l.discussion_id = d.id) AS nb_likes,
              EXISTS(SELECT 1 FROM discussion_likes l
                     WHERE l.discussion_id = d.id AND l.user_id = ?) AS deja_like
       FROM discussions d
       LEFT JOIN users u ON u.id = d.auteur_id
       LEFT JOIN domaines dom ON dom.id = d.domaine_id
       WHERE d.id = ?`,
      [userId, id]
    );
    const discussion = rows[0];
    if (!discussion) {
      return res.status(404).json({ message: 'Discussion introuvable.' });
    }

    const [images]: any = await pool.query(
      'SELECT id, mime_type, taille FROM discussion_images WHERE discussion_id = ? ORDER BY id ASC',
      [id]
    );

    const [commentaires]: any = await pool.query(
      `SELECT c.id, c.contenu, c.created_at,
              c.auteur_id, u.nom AS auteur_nom, u.prenom AS auteur_prenom,
              (SELECT COUNT(*) FROM commentaire_likes l WHERE l.commentaire_id = c.id) AS nb_likes,
              EXISTS(SELECT 1 FROM commentaire_likes l
                     WHERE l.commentaire_id = c.id AND l.user_id = ?) AS deja_like
       FROM commentaires c
       LEFT JOIN users u ON u.id = c.auteur_id
       WHERE c.discussion_id = ?
       ORDER BY c.created_at ASC, c.id ASC`,
      [userId, id]
    );

    discussion.images = images;
    discussion.commentaires = commentaires;

    return res.status(200).json({ discussion });
  } catch (error) {
    console.error('Erreur getDiscussionById:', error);
    return res.status(500).json({ message: 'Erreur serveur, veuillez réessayer.' });
  }
};

// GET /api/discussions/:id/images/:imageId
export const viewImage = async (req: AuthRequest, res: Response) => {
  try {
    const params = imageParamSchema.safeParse(req.params);
    if (!params.success) {
      return res.status(400).json({ message: 'Identifiant invalide.' });
    }
    const { id, imageId } = params.data;

    const [rows]: any = await pool.query(
      'SELECT chemin FROM discussion_images WHERE id = ? AND discussion_id = ?',
      [imageId, id]
    );
    const image = rows[0];
        if (!image) {
        return res.status(404).json({ message: 'Image introuvable.' });
        }

        const envoye = await storageService.sendFile(image.chemin, req, res);
        if (!envoye) {
        return res.status(404).json({ message: 'Image introuvable.' });
        }
        return res;
  } catch (error) {
    console.error('Erreur viewImage (forum):', error);
    return res.status(500).json({ message: 'Erreur serveur, veuillez réessayer.' });
  }
};

// POST /api/discussions  (multipart, champ "images" : 0 à 5 fichiers)
export const createDiscussion = async (req: AuthRequest, res: Response) => {
  try {
    const parsed = createDiscussionSchema.safeParse(req.body);
    if (!parsed.success) {
      await nettoyerUploads(req);
      return res.status(400).json({
        message: 'Données invalides',
        errors: parsed.error.flatten().fieldErrors,
      });
    }
    const { titre, contenu, domaine_id } = parsed.data;

    if (domaine_id && !(await domaineExiste(domaine_id))) {
      await nettoyerUploads(req);
      return res.status(400).json({
        message: 'Données invalides',
        errors: { domaine_id: ['Domaine introuvable'] },
      });
    }

    const fichiers = fichiersDe(req);
    const conn = await pool.getConnection();
    let discussionId: number;
    try {
      await conn.beginTransaction();

      const [result]: any = await conn.query(
        `INSERT INTO discussions (titre, contenu, domaine_id, auteur_id)
         VALUES (?, ?, ?, ?)`,
        [titre, contenu, domaine_id ?? null, req.user!.userId]
      );
      discussionId = result.insertId;

      if (fichiers.length > 0) {
        const values = fichiers.map((f) => [
          discussionId, `forum/${f.filename}`, f.mimetype, f.size,
        ]);
        await conn.query(
          'INSERT INTO discussion_images (discussion_id, chemin, mime_type, taille) VALUES ?',
          [values]
        );
      }

      await conn.commit();
    } catch (e) {
      await conn.rollback();
      throw e;
    } finally {
      conn.release();
    }

    return res.status(201).json({
      message: 'Discussion publiée avec succès.',
      discussionId,
    });
  } catch (error) {
    await nettoyerUploads(req);
    console.error('Erreur createDiscussion:', error);
    return res.status(500).json({ message: 'Erreur serveur, veuillez réessayer.' });
  }
};

// PATCH /api/discussions/:id  (auteur uniquement ; JSON ou multipart)
export const updateDiscussion = async (req: AuthRequest, res: Response) => {
  try {
    const params = idParamSchema.safeParse(req.params);
    if (!params.success) {
      await nettoyerUploads(req);
      return res.status(400).json({ message: 'Identifiant invalide.' });
    }
    const { id } = params.data;

    const parsed = updateDiscussionSchema.safeParse(req.body);
    if (!parsed.success) {
      await nettoyerUploads(req);
      return res.status(400).json({
        message: 'Données invalides',
        errors: parsed.error.flatten().fieldErrors,
      });
    }

    const [rows]: any = await pool.query(
      'SELECT id, auteur_id FROM discussions WHERE id = ?',
      [id]
    );
    const discussion = rows[0];
    if (!discussion) {
      await nettoyerUploads(req);
      return res.status(404).json({ message: 'Discussion introuvable.' });
    }
    if (discussion.auteur_id !== req.user!.userId) {
      await nettoyerUploads(req);
      return res.status(403).json({ message: 'Vous ne pouvez modifier que vos propres sujets.' });
    }

    const { supprimer_image_ids, ...champs } = parsed.data;
    const nouveaux = fichiersDe(req);

    if (champs.domaine_id && !(await domaineExiste(champs.domaine_id))) {
      await nettoyerUploads(req);
      return res.status(400).json({
        message: 'Données invalides',
        errors: { domaine_id: ['Domaine introuvable'] },
      });
    }

    // Images à retirer : elles doivent appartenir à ce sujet
    const [existantes]: any = await pool.query(
      'SELECT id, chemin FROM discussion_images WHERE discussion_id = ?',
      [id]
    );
    const aRetirer = existantes.filter((i: any) => supprimer_image_ids.includes(i.id));
    if (aRetirer.length !== supprimer_image_ids.length) {
      await nettoyerUploads(req);
      return res.status(400).json({
        message: 'Données invalides',
        errors: { supprimer_image_ids: ['Image inconnue pour ce sujet'] },
      });
    }

    // Limite totale d'images après modification
    if (existantes.length - aRetirer.length + nouveaux.length > MAX_IMAGES) {
      await nettoyerUploads(req);
      return res.status(400).json({
        message: `Un sujet ne peut pas avoir plus de ${MAX_IMAGES} images.`,
      });
    }

    const entries = Object.entries(champs).filter(([_, v]) => v !== undefined) as [string, any][];

    if (entries.length === 0 && aRetirer.length === 0 && nouveaux.length === 0) {
      return res.status(400).json({ message: 'Aucun champ à modifier.' });
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const sets = entries.map(([key]) => `${key} = ?`);
      sets.push('edited_at = NOW()');
      await conn.query(`UPDATE discussions SET ${sets.join(', ')} WHERE id = ?`, [
        ...entries.map(([_, v]) => v),
        id,
      ]);

      if (aRetirer.length > 0) {
        await conn.query('DELETE FROM discussion_images WHERE id IN (?)', [
          aRetirer.map((i: any) => i.id),
        ]);
      }
      if (nouveaux.length > 0) {
        const values = nouveaux.map((f) => [id, `forum/${f.filename}`, f.mimetype, f.size]);
        await conn.query(
          'INSERT INTO discussion_images (discussion_id, chemin, mime_type, taille) VALUES ?',
          [values]
        );
      }

      await conn.commit();
    } catch (e) {
      await conn.rollback();
      throw e;
    } finally {
      conn.release();
    }

    // Fichiers physiques retirés seulement après le succès de la transaction
    for (const i of aRetirer) {
      await storageService.deleteFile(i.chemin);
    }

    return res.status(200).json({ message: 'Discussion mise à jour avec succès.' });
  } catch (error) {
    await nettoyerUploads(req);
    console.error('Erreur updateDiscussion:', error);
    return res.status(500).json({ message: 'Erreur serveur, veuillez réessayer.' });
  }
};

// Suppression commune : lignes (cascade sur commentaires, images, likes) puis fichiers
const supprimerDiscussion = async (id: number) => {
  const [images]: any = await pool.query(
    'SELECT chemin FROM discussion_images WHERE discussion_id = ?',
    [id]
  );
  await pool.query('DELETE FROM discussions WHERE id = ?', [id]);
  for (const i of images) {
    await storageService.deleteFile(i.chemin);
  }
};

// DELETE /api/discussions/:id  (auteur uniquement)
export const deleteDiscussion = async (req: AuthRequest, res: Response) => {
  try {
    const params = idParamSchema.safeParse(req.params);
    if (!params.success) {
      return res.status(400).json({ message: 'Identifiant invalide.' });
    }
    const { id } = params.data;

    const [rows]: any = await pool.query('SELECT auteur_id FROM discussions WHERE id = ?', [id]);
    const discussion = rows[0];
    if (!discussion) {
      return res.status(404).json({ message: 'Discussion introuvable.' });
    }
    if (discussion.auteur_id !== req.user!.userId) {
      return res.status(403).json({ message: 'Vous ne pouvez supprimer que vos propres sujets.' });
    }

    await supprimerDiscussion(id);
    return res.status(200).json({ message: 'Discussion supprimée avec succès.' });
  } catch (error) {
    console.error('Erreur deleteDiscussion:', error);
    return res.status(500).json({ message: 'Erreur serveur, veuillez réessayer.' });
  }
};

// DELETE /api/discussions/:id/moderation  (admin)
export const deleteDiscussionAdmin = async (req: AuthRequest, res: Response) => {
  try {
    const params = idParamSchema.safeParse(req.params);
    if (!params.success) {
      return res.status(400).json({ message: 'Identifiant invalide.' });
    }
    const { id } = params.data;

    const [rows]: any = await pool.query('SELECT id FROM discussions WHERE id = ?', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Discussion introuvable.' });
    }

    await supprimerDiscussion(id);
    return res.status(200).json({ message: 'Discussion supprimée par modération.' });
  } catch (error) {
    console.error('Erreur deleteDiscussionAdmin:', error);
    return res.status(500).json({ message: 'Erreur serveur, veuillez réessayer.' });
  }
};

// POST /api/discussions/:id/like  (bascule)
export const toggleLikeDiscussion = async (req: AuthRequest, res: Response) => {
  try {
    const params = idParamSchema.safeParse(req.params);
    if (!params.success) {
      return res.status(400).json({ message: 'Identifiant invalide.' });
    }
    const { id } = params.data;
    const userId = req.user!.userId;

    const [rows]: any = await pool.query('SELECT id FROM discussions WHERE id = ?', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Discussion introuvable.' });
    }

    const [del]: any = await pool.query(
      'DELETE FROM discussion_likes WHERE discussion_id = ? AND user_id = ?',
      [id, userId]
    );
    let liked = false;
    if (del.affectedRows === 0) {
      await pool.query(
        'INSERT IGNORE INTO discussion_likes (discussion_id, user_id) VALUES (?, ?)',
        [id, userId]
      );
      liked = true;
    }

    const [[{ nb_likes }]]: any = await pool.query(
      'SELECT COUNT(*) AS nb_likes FROM discussion_likes WHERE discussion_id = ?',
      [id]
    );
    return res.status(200).json({ liked, nb_likes });
  } catch (error) {
    console.error('Erreur toggleLikeDiscussion:', error);
    return res.status(500).json({ message: 'Erreur serveur, veuillez réessayer.' });
  }
};

// POST /api/discussions/:id/commentaires
export const createCommentaire = async (req: AuthRequest, res: Response) => {
  try {
    const params = idParamSchema.safeParse(req.params);
    if (!params.success) {
      return res.status(400).json({ message: 'Identifiant invalide.' });
    }
    const { id } = params.data;

    const parsed = createCommentaireSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        message: 'Données invalides',
        errors: parsed.error.flatten().fieldErrors,
      });
    }

    const [rows]: any = await pool.query('SELECT id FROM discussions WHERE id = ?', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Discussion introuvable.' });
    }

    const conn = await pool.getConnection();
    let commentaireId: number;
    try {
      await conn.beginTransaction();
      const [result]: any = await conn.query(
        'INSERT INTO commentaires (discussion_id, auteur_id, contenu) VALUES (?, ?, ?)',
        [id, req.user!.userId, parsed.data.contenu]
      );
      commentaireId = result.insertId;
      await conn.query('UPDATE discussions SET derniere_activite = NOW() WHERE id = ?', [id]);
      await conn.commit();
    } catch (e) {
      await conn.rollback();
      throw e;
    } finally {
      conn.release();
    }

    return res.status(201).json({
      message: 'Commentaire publié avec succès.',
      commentaireId,
    });
  } catch (error) {
    console.error('Erreur createCommentaire:', error);
    return res.status(500).json({ message: 'Erreur serveur, veuillez réessayer.' });
  }
};

// DELETE /api/discussions/:id/commentaires/:commentaireId  (admin)
export const deleteCommentaire = async (req: AuthRequest, res: Response) => {
  try {
    const params = commentaireParamSchema.safeParse(req.params);
    if (!params.success) {
      return res.status(400).json({ message: 'Identifiant invalide.' });
    }
    const { id, commentaireId } = params.data;

    const [result]: any = await pool.query(
      'DELETE FROM commentaires WHERE id = ? AND discussion_id = ?',
      [commentaireId, id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Commentaire introuvable.' });
    }

    return res.status(200).json({ message: 'Commentaire supprimé avec succès.' });
  } catch (error) {
    console.error('Erreur deleteCommentaire:', error);
    return res.status(500).json({ message: 'Erreur serveur, veuillez réessayer.' });
  }
};

// POST /api/discussions/:id/commentaires/:commentaireId/like  (bascule)
export const toggleLikeCommentaire = async (req: AuthRequest, res: Response) => {
  try {
    const params = commentaireParamSchema.safeParse(req.params);
    if (!params.success) {
      return res.status(400).json({ message: 'Identifiant invalide.' });
    }
    const { id, commentaireId } = params.data;
    const userId = req.user!.userId;

    const [rows]: any = await pool.query(
      'SELECT id FROM commentaires WHERE id = ? AND discussion_id = ?',
      [commentaireId, id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Commentaire introuvable.' });
    }

    const [del]: any = await pool.query(
      'DELETE FROM commentaire_likes WHERE commentaire_id = ? AND user_id = ?',
      [commentaireId, userId]
    );
    let liked = false;
    if (del.affectedRows === 0) {
      await pool.query(
        'INSERT IGNORE INTO commentaire_likes (commentaire_id, user_id) VALUES (?, ?)',
        [commentaireId, userId]
      );
      liked = true;
    }

    const [[{ nb_likes }]]: any = await pool.query(
      'SELECT COUNT(*) AS nb_likes FROM commentaire_likes WHERE commentaire_id = ?',
      [commentaireId]
    );
    return res.status(200).json({ liked, nb_likes });
  } catch (error) {
    console.error('Erreur toggleLikeCommentaire:', error);
    return res.status(500).json({ message: 'Erreur serveur, veuillez réessayer.' });
  }
};