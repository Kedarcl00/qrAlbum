const express = require('express');
const {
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
} = require('../controllers/albumController');
const { requireAuth } = require('../middleware/auth');
const { upload } = require('../middleware/upload');

const router = express.Router();

// Public QR flipbook viewer endpoint (no auth required)
router.get('/public/:slug', getPublicAlbum);

// Authenticated customer album management endpoints
router.use(requireAuth);
router.get('/', getMyAlbums);
router.post('/', createAlbum);
router.get('/:id', getAlbumById);
router.patch('/:id', updateAlbum);
router.delete('/:id', deleteAlbum);
router.post('/:id/images', upload.array('images', 30), uploadImages);
router.put('/:id/reorder', reorderImages);
router.patch('/:id/images/:imageId', updateImageCaption);
router.delete('/:id/images/:imageId', deleteImage);
router.post('/:id/qr', regenerateQr);

module.exports = router;
