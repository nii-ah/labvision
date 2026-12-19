import multer from 'multer';
 

const storage = multer.memoryStorage();

const ALLOWED_MIMES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
];

const fileFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  if (!ALLOWED_MIMES.includes(file.mimetype)) {
    return cb(new Error('Type de fichier non autorisé (PDF, JPEG, PNG ou WebP).'));
  }
  cb(null, true);
};

export const uploadMaterielFile = multer({
  storage,
  fileFilter,
  limits: { fileSize: 20 * 1024 * 1024 }, // 20 Mo
}).single('fichier');