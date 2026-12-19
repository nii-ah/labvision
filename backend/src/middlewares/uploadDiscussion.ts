import multer from 'multer';


const storage = multer.memoryStorage();

const ALLOWED_MIMES = ['image/jpeg', 'image/png', 'image/webp'];

const fileFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  if (!ALLOWED_MIMES.includes(file.mimetype)) {
    return cb(new Error('Image non autorisée (JPEG, PNG ou WebP).'));
  }
  cb(null, true);
};

export const MAX_IMAGES = 5;

export const uploadDiscussionImages = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 Mo par image
}).array('images', MAX_IMAGES);