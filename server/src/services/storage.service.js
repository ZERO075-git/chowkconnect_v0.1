import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { env } from '../config/env.js';
import { isCloudinaryConfigured, storageAdapter } from '../config/integrations.js';
import { ApiError } from '../utils/ApiError.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STORAGE_ROOT = path.resolve(__dirname, '../../storage');
export const PUBLIC_UPLOAD_DIR = path.join(STORAGE_ROOT, 'public');
export const PRIVATE_UPLOAD_DIR = path.join(STORAGE_ROOT, 'private');

const MIME_TO_EXT = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

const uploadBufferToCloudinary = (buffer, options) =>
  new Promise((resolve, reject) => {
    const stream = storageAdapter.client.uploader.upload_stream(options, (err, result) => {
      if (err) return reject(err);
      return resolve(result);
    });
    stream.end(buffer);
  });

export const uploadPublicAvatar = async ({ buffer, mimetype, userId }) => {
  const ext = MIME_TO_EXT[mimetype] || '.jpg';
  const filename = `${userId}-${crypto.randomBytes(8).toString('hex')}${ext}`;

  if (isCloudinaryConfigured) {
    const res = await uploadBufferToCloudinary(buffer, {
      folder: `${env.CLOUDINARY_UPLOAD_FOLDER}/avatars`,
      resource_type: 'image',
      transformation: [{ width: 400, height: 400, crop: 'fill', quality: 'auto' }],
    });
    return {
      url: res.secure_url,
      publicId: res.public_id,
      provider: 'cloudinary',
    };
  }

  const avatarDir = path.join(PUBLIC_UPLOAD_DIR, 'avatars');
  await fs.mkdir(avatarDir, { recursive: true });
  await fs.writeFile(path.join(avatarDir, filename), buffer);

  return {
    url: `/uploads/avatars/${filename}`,
    publicId: `local:avatars/${filename}`,
    provider: 'local-mock',
  };
};

export const uploadPrivateIdentityDocument = async ({ buffer, mimetype, userId, side }) => {
  const ext = MIME_TO_EXT[mimetype] || '.bin';
  const filename = `${userId}-${side}-${crypto.randomBytes(10).toString('hex')}${ext}`;

  if (isCloudinaryConfigured) {
    const res = await uploadBufferToCloudinary(buffer, {
      folder: `${env.CLOUDINARY_UPLOAD_FOLDER}/identity-docs`,
      resource_type: mimetype === 'application/pdf' ? 'raw' : 'image',
      type: 'authenticated',
    });
    return {
      url: res.secure_url,
      publicId: res.public_id,
      provider: 'cloudinary',
    };
  }

  const privateDir = path.join(PRIVATE_UPLOAD_DIR, 'identity-docs');
  await fs.mkdir(privateDir, { recursive: true });
  await fs.writeFile(path.join(privateDir, filename), buffer);

  return {
    url: `private://identity-docs/${filename}`,
    publicId: `local-private:identity-docs/${filename}`,
    provider: 'local-mock',
  };
};

export const getPrivateDocumentAccess = async ({ publicId, url }) => {
  if (!publicId) {
    throw ApiError.notFound('Identity document file not found', 'DOCUMENT_NOT_FOUND');
  }

  if (publicId.startsWith('local-private:')) {
    const relPath = publicId.replace('local-private:', '');
    const resolvedPath = path.resolve(PRIVATE_UPLOAD_DIR, relPath);
    if (!resolvedPath.startsWith(PRIVATE_UPLOAD_DIR)) {
      throw ApiError.forbidden('Invalid document path', 'INVALID_DOCUMENT_PATH');
    }
    try {
      await fs.access(resolvedPath);
    } catch {
      throw ApiError.notFound('Stored identity file not found on disk', 'DOCUMENT_MISSING');
    }
    return { mode: 'local-file', filePath: resolvedPath };
  }

  if (isCloudinaryConfigured) {
    const signedUrl = storageAdapter.client.url(publicId, {
      type: 'authenticated',
      sign_url: true,
      secure: true,
      expires_at: Math.floor(Date.now() / 1000) + 180, // 3-minute signed URL
    });
    return { mode: 'signed-url', url: signedUrl };
  }

  return { mode: 'signed-url', url };
};
