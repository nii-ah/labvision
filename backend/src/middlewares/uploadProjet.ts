// src/middlewares/uploadProjet.ts
import multer from 'multer';


const storage = multer.memoryStorage();

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const fileFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  if (!ALLOWED_IMAGE_TYPES.includes(file.mimetype)) {
    return cb(new Error('Seules les images (JPEG, PNG, WEBP) sont autorisées.'));
  }
  cb(null, true);
};

export const uploadProjetImages = multer({
  storage,
  fileFilter,
  limits: { fileSize: 10 * 1024 * 1024, files: 6 }, // 10 Mo par image, 6 images max
}).fields([
  { name: 'image_couverture', maxCount: 1 },
  { name: 'images', maxCount: 5 },
]);