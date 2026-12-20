import path from 'path';
import { Request, Response, NextFunction } from 'express';
import { storageService } from '../services/storage.service';

export const envoyerVersStockage =
  (dossier: string) => async (req: Request, res: Response, next: NextFunction) => {
    try {
        
      const fichiers: Express.Multer.File[] = [];
      if (req.file) fichiers.push(req.file);
      if (Array.isArray(req.files)) {
        fichiers.push(...req.files);
      } else if (req.files) {
        for (const liste of Object.values(req.files)) fichiers.push(...liste);
      }

      for (const f of fichiers) {
        const nom = `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(f.originalname)}`;
        await storageService.uploadFile(`${dossier}/${nom}`, f.buffer, f.mimetype);
        f.filename = nom;
      }
      next();
    } catch (error) {
      console.error('Erreur envoi stockage:', error);
      res.status(500).json({ message: "Erreur lors de l'envoi du fichier." });
    }
  };