const fs = require('fs');
const path = require('path');
const { v2: cloudinary } = require('cloudinary');
const { decryptText } = require('../utils/crypto');

const LOCAL_UPLOADS_DIR = path.join(__dirname, '..', '..', 'uploads');

function resolveCloudinaryCredentials(user) {
  if (
    user?.cloudinaryConfig?.enabled &&
    user.cloudinaryConfig.cloudName &&
    user.cloudinaryConfig.apiKey &&
    user.cloudinaryConfig.apiSecretEncrypted
  ) {
    return {
      cloud_name: user.cloudinaryConfig.cloudName,
      api_key: user.cloudinaryConfig.apiKey,
      api_secret: decryptText(user.cloudinaryConfig.apiSecretEncrypted),
    };
  }

  if (
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
  ) {
    return {
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    };
  }

  return null;
}

/**
 * Upload an image buffer to Cloudinary (customer-specific or platform default),
 * or fall back to local /uploads storage in development when Cloudinary is not configured.
 */
async function uploadImageBuffer({ buffer, originalName, albumSlug, user, baseUrl }) {
  const creds = resolveCloudinaryCredentials(user);

  if (creds) {
    const client = cloudinary;
    client.config({
      cloud_name: creds.cloud_name,
      api_key: creds.api_key,
      api_secret: creds.api_secret,
      secure: true,
    });

    const result = await new Promise((resolve, reject) => {
      const stream = client.uploader.upload_stream(
        {
          folder: `qralbum/${user._id}/${albumSlug}`,
          resource_type: 'image',
        },
        (error, uploadResult) => {
          if (error) return reject(error);
          return resolve(uploadResult);
        }
      );
      stream.end(buffer);
    });

    return {
      url: result.secure_url,
      publicId: result.public_id,
      originalName,
      storageType: 'cloudinary',
    };
  }

  // Local fallback for development without Cloudinary credentials
  const albumDir = path.join(LOCAL_UPLOADS_DIR, albumSlug);
  fs.mkdirSync(albumDir, { recursive: true });
  const ext = path.extname(originalName) || '.jpg';
  const safeBase = path.basename(originalName, ext).replace(/[^a-zA-Z0-9_-]/g, '_');
  const fileName = `${Date.now()}-${safeBase}${ext}`;
  const filePath = path.join(albumDir, fileName);
  fs.writeFileSync(filePath, buffer);

  const relativePath = `/uploads/${albumSlug}/${fileName}`;
  return {
    url: baseUrl ? `${baseUrl}${relativePath}` : relativePath,
    publicId: `local:${albumSlug}/${fileName}`,
    originalName,
    storageType: 'local',
  };
}

async function deleteImageAsset({ publicId, storageType, user }) {
  if (!publicId) return;

  if (storageType === 'local' || publicId.startsWith('local:')) {
    const rel = publicId.replace(/^local:/, '');
    const filePath = path.join(LOCAL_UPLOADS_DIR, rel);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    return;
  }

  const creds = resolveCloudinaryCredentials(user);
  if (!creds) return;

  cloudinary.config({
    cloud_name: creds.cloud_name,
    api_key: creds.api_key,
    api_secret: creds.api_secret,
    secure: true,
  });

  await cloudinary.uploader.destroy(publicId).catch((err) => {
    console.warn(`Cloudinary destroy warning for ${publicId}:`, err.message);
  });
}

module.exports = {
  uploadImageBuffer,
  deleteImageAsset,
  LOCAL_UPLOADS_DIR,
};
