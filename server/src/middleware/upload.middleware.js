import multer from 'multer';
import { ApiError } from '../utils/ApiError.js';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const DOCUMENT_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const createUploadMiddleware = (allowedMimeTypes) =>
  multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: MAX_FILE_SIZE_BYTES,
      files: 2,
    },
    fileFilter: (_req, file, cb) => {
      if (!allowedMimeTypes.has(file.mimetype)) {
        return cb(
          ApiError.badRequest(
            `Unsupported file type: ${file.mimetype}. Allowed: ${Array.from(allowedMimeTypes).join(', ')}`,
            'UNSUPPORTED_FILE_TYPE'
          )
        );
      }
      return cb(null, true);
    },
  });

export const uploadAvatarMiddleware = createUploadMiddleware(IMAGE_MIME_TYPES).single('avatar');

export const uploadIdentityDocsMiddleware = createUploadMiddleware(DOCUMENT_MIME_TYPES).fields([
  { name: 'front', maxCount: 1 },
  { name: 'back', maxCount: 1 },
]);
