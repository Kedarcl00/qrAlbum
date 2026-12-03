const QRCode = require('qrcode');
const Album = require('../models/Album');
const { generatePublicSlug } = require('../utils/crypto');
const { uploadImageBuffer, deleteImageAsset } = require('../services/cloudinaryService');

function buildPublicUrl(req, slug) {
  const frontendBase = (process.env.FRONTEND_URL || 'http://localhost:4200').replace(/\/+$/, '');
  return `${frontendBase}/album/${slug}`;
}

function buildBackendBaseUrl(req) {
  return `${req.protocol}://${req.get('host')}`;
}

async function generateQrDataUrl(url) {
  return QRCode.toDataURL(url, {
    width: 480,
    margin: 2,
    color: {
      dark: '#1f1b18',
      light: '#ffffff',
    },
  });
}

function sortAlbumImages(album) {
  if (!album || !Array.isArray(album.images)) return [];
  return [...album.images].sort((a, b) => a.order - b.order);
}

async function createAlbum(req, res, next) {
  try {
    const albumName = String(req.body.albumName || '').trim();
    const subtitle = String(req.body.subtitle || '').trim();
    const eventDate = String(req.body.eventDate || '').trim();
    const description = String(req.body.description || '').trim();
    const theme = req.body.theme || 'classic-ivory';

    if (!albumName) {
      return res.status(400).json({ success: false, message: 'Album name is required.' });
    }

    const publicSlug = generatePublicSlug();
    const publicUrl = buildPublicUrl(req, publicSlug);
    const qrCode = await generateQrDataUrl(publicUrl);

    const album = await Album.create({
      userId: req.user._id,
      albumName,
      subtitle,
      eventDate,
      description,
      theme,
      publicSlug,
      publicUrl,
      qrCode,
      images: [],
    });

    return res.status(201).json({
      success: true,
      message: 'Album created successfully.',
      data: album,
    });
  } catch (err) {
    return next(err);
  }
}

async function getMyAlbums(req, res, next) {
  try {
    const albums = await Album.find({ userId: req.user._id }).sort({ createdAt: -1 });
    const formatted = albums.map((album) => {
      const obj = album.toObject();
      obj.images = sortAlbumImages(obj);
      return obj;
    });

    return res.json({
      success: true,
      data: formatted,
    });
  } catch (err) {
    return next(err);
  }
}

async function getAlbumById(req, res, next) {
  try {
    const album = await Album.findOne({ _id: req.params.id, userId: req.user._id });
    if (!album) {
      return res.status(404).json({ success: false, message: 'Album not found.' });
    }

    const obj = album.toObject();
    obj.images = sortAlbumImages(obj);

    return res.json({
      success: true,
      data: obj,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateAlbum(req, res, next) {
  try {
    const album = await Album.findOne({ _id: req.params.id, userId: req.user._id });
    if (!album) {
      return res.status(404).json({ success: false, message: 'Album not found.' });
    }

    const { albumName, subtitle, eventDate, description, theme, coverImage } = req.body;
    if (albumName !== undefined) {
      const trimmed = String(albumName).trim();
      if (!trimmed) {
        return res.status(400).json({ success: false, message: 'Album name cannot be empty.' });
      }
      album.albumName = trimmed;
    }
    if (subtitle !== undefined) album.subtitle = String(subtitle).trim();
    if (eventDate !== undefined) album.eventDate = String(eventDate).trim();
    if (description !== undefined) album.description = String(description).trim();
    if (theme !== undefined) album.theme = theme;
    if (coverImage !== undefined) album.coverImage = String(coverImage).trim();

    await album.save();
    const obj = album.toObject();
    obj.images = sortAlbumImages(obj);

    return res.json({
      success: true,
      message: 'Album updated.',
      data: obj,
    });
  } catch (err) {
    return next(err);
  }
}

async function deleteAlbum(req, res, next) {
  try {
    const album = await Album.findOne({ _id: req.params.id, userId: req.user._id });
    if (!album) {
      return res.status(404).json({ success: false, message: 'Album not found.' });
    }

    await Promise.all(
      album.images.map((img) =>
        deleteImageAsset({
          publicId: img.publicId,
          storageType: img.storageType,
          user: req.user,
        })
      )
    );

    await album.deleteOne();

    return res.json({
      success: true,
      message: 'Album deleted.',
    });
  } catch (err) {
    return next(err);
  }
}

async function uploadImages(req, res, next) {
  try {
    const album = await Album.findOne({ _id: req.params.id, userId: req.user._id });
    if (!album) {
      return res.status(404).json({ success: false, message: 'Album not found.' });
    }

    const files = req.files || [];
    if (!Array.isArray(files) || files.length === 0) {
      return res.status(400).json({ success: false, message: 'Please select at least one image to upload.' });
    }

    const baseUrl = buildBackendBaseUrl(req);
    const maxOrder = album.images.reduce((max, img) => Math.max(max, img.order || 0), 0);

    const uploadedImages = [];
    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];
      const uploaded = await uploadImageBuffer({
        buffer: file.buffer,
        originalName: file.originalname,
        albumSlug: album.publicSlug,
        user: req.user,
        baseUrl,
      });

      uploadedImages.push({
        url: uploaded.url,
        publicId: uploaded.publicId,
        originalName: uploaded.originalName,
        caption: '',
        order: maxOrder + i + 1,
        storageType: uploaded.storageType,
      });
    }

    album.images.push(...uploadedImages);
    if (!album.coverImage && uploadedImages.length > 0) {
      album.coverImage = uploadedImages[0].url;
    }

    await album.save();
    const obj = album.toObject();
    obj.images = sortAlbumImages(obj);

    return res.status(201).json({
      success: true,
      message: `${uploadedImages.length} photo(s) uploaded successfully.`,
      data: obj,
    });
  } catch (err) {
    return next(err);
  }
}

async function reorderImages(req, res, next) {
  try {
    const album = await Album.findOne({ _id: req.params.id, userId: req.user._id });
    if (!album) {
      return res.status(404).json({ success: false, message: 'Album not found.' });
    }

    const orderedIds = Array.isArray(req.body.orderedIds) ? req.body.orderedIds : null;
    if (!orderedIds) {
      return res.status(400).json({ success: false, message: 'orderedIds array is required.' });
    }

    const orderMap = new Map(orderedIds.map((id, idx) => [String(id), idx + 1]));
    album.images.forEach((img) => {
      const newOrder = orderMap.get(String(img._id));
      if (newOrder !== undefined) {
        img.order = newOrder;
      }
    });

    album.images.sort((a, b) => a.order - b.order);
    await album.save();

    const obj = album.toObject();
    obj.images = sortAlbumImages(obj);

    return res.json({
      success: true,
      message: 'Photo order updated.',
      data: obj,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateImageCaption(req, res, next) {
  try {
    const album = await Album.findOne({ _id: req.params.id, userId: req.user._id });
    if (!album) {
      return res.status(404).json({ success: false, message: 'Album not found.' });
    }

    const image = album.images.id(req.params.imageId);
    if (!image) {
      return res.status(404).json({ success: false, message: 'Image not found in album.' });
    }

    image.caption = String(req.body.caption || '').trim();
    await album.save();

    const obj = album.toObject();
    obj.images = sortAlbumImages(obj);

    return res.json({
      success: true,
      message: 'Caption updated.',
      data: obj,
    });
  } catch (err) {
    return next(err);
  }
}

async function deleteImage(req, res, next) {
  try {
    const album = await Album.findOne({ _id: req.params.id, userId: req.user._id });
    if (!album) {
      return res.status(404).json({ success: false, message: 'Album not found.' });
    }

    const image = album.images.id(req.params.imageId);
    if (!image) {
      return res.status(404).json({ success: false, message: 'Image not found in album.' });
    }

    const removedUrl = image.url;
    await deleteImageAsset({
      publicId: image.publicId,
      storageType: image.storageType,
      user: req.user,
    });

    image.deleteOne();

    // Normalize remaining order indices
    album.images.sort((a, b) => a.order - b.order);
    album.images.forEach((img, idx) => {
      img.order = idx + 1;
    });

    if (album.coverImage === removedUrl) {
      album.coverImage = album.images[0]?.url || '';
    }

    await album.save();
    const obj = album.toObject();
    obj.images = sortAlbumImages(obj);

    return res.json({
      success: true,
      message: 'Photo deleted.',
      data: obj,
    });
  } catch (err) {
    return next(err);
  }
}

async function regenerateQr(req, res, next) {
  try {
    const album = await Album.findOne({ _id: req.params.id, userId: req.user._id });
    if (!album) {
      return res.status(404).json({ success: false, message: 'Album not found.' });
    }

    album.publicUrl = buildPublicUrl(req, album.publicSlug);
    album.qrCode = await generateQrDataUrl(album.publicUrl);
    await album.save();

    return res.json({
      success: true,
      message: 'QR code regenerated.',
      data: album,
    });
  } catch (err) {
    return next(err);
  }
}

async function getPublicAlbum(req, res, next) {
  try {
    const album = await Album.findOneAndUpdate(
      { publicSlug: req.params.slug },
      { $inc: { views: 1 } },
      { new: true }
    ).populate('userId', 'name');

    if (!album) {
      return res.status(404).json({ success: false, message: 'Album not found.' });
    }

    const sortedImages = sortAlbumImages(album);

    return res.json({
      success: true,
      data: {
        id: album._id,
        albumName: album.albumName,
        subtitle: album.subtitle,
        eventDate: album.eventDate,
        description: album.description,
        theme: album.theme,
        coverImage: album.coverImage,
        publicSlug: album.publicSlug,
        publicUrl: album.publicUrl,
        qrCode: album.qrCode,
        views: album.views,
        creatorName: album.userId?.name || 'QR Album Creator',
        createdAt: album.createdAt,
        images: sortedImages,
      },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createAlbum,
  getMyAlbums,
  getAlbumById,
  updateAlbum,
  deleteAlbum,
  uploadImages,
  reorderImages,
  updateImageCaption,
  deleteImage,
  regenerateQr,
  getPublicAlbum,
};
