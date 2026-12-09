const mongoose = require('mongoose');
const Album = require('../models/Album');
const { PhotoAI, ALLOWED_CATEGORIES } = require('../models/PhotoAI');
const { fetchAuthorizedPhotoBuffer } = require('../services/media-fetcher.service');
const { analyzePhotoBuffer, generateCreativeCaption } = require('../services/photo-analysis.service');

async function analyzePhoto(req, res, next) {
  try {
    const albumId = String(req.body.albumId || '').trim();
    const photoId = String(req.body.photoId || '').trim();

    if (!albumId || !photoId) {
      return res.status(400).json({
        success: false,
        message: 'albumId and photoId are required.',
      });
    }

    const { buffer, mimeType } = await fetchAuthorizedPhotoBuffer({
      ownerId: req.user._id,
      albumId,
      photoId,
    });

    const analysis = await analyzePhotoBuffer({ buffer, mimeType });

    // Save as pending approval (never auto-modifies Album.images)
    const saved = await PhotoAI.findOneAndUpdate(
      { ownerId: req.user._id, albumId, photoId },
      {
        ownerId: req.user._id,
        albumId,
        photoId,
        category: analysis.category,
        caption: analysis.caption,
        description: analysis.description,
        tags: analysis.tags,
        provider: analysis.provider,
        model: analysis.model,
        aiProcessed: true,
        approved: false,
        processingStatus: 'completed',
        usage: analysis.usage,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    return res.json({
      success: true,
      message: 'Photo analyzed. Review and approve to save.',
      data: saved,
    });
  } catch (err) {
    return next(err);
  }
}

async function approveResult(req, res, next) {
  try {
    const albumId = String(req.body.albumId || '').trim();
    const photoId = String(req.body.photoId || '').trim();
    const applyToPhoto = Boolean(req.body.applyToPhoto);

    if (!mongoose.Types.ObjectId.isValid(albumId) || !mongoose.Types.ObjectId.isValid(photoId)) {
      return res.status(400).json({ success: false, message: 'Invalid albumId or photoId.' });
    }

    const album = await Album.findOne({ _id: albumId, userId: req.user._id });
    if (!album) {
      return res.status(404).json({ success: false, message: 'Album not found.' });
    }

    const photo = album.images.id(photoId);
    if (!photo) {
      return res.status(404).json({ success: false, message: 'Photograph not found in this album.' });
    }

    const categoryInput = String(req.body.category || 'Other').trim();
    const category = ALLOWED_CATEGORIES.includes(categoryInput) ? categoryInput : 'Other';
    const caption = String(req.body.caption || '').trim().slice(0, 250);
    const description = String(req.body.description || '').trim().slice(0, 600);
    const rawTags = Array.isArray(req.body.tags) ? req.body.tags : [];
    const tags = Array.from(
      new Set(rawTags.map((t) => String(t || '').trim().toLowerCase()).filter(Boolean))
    ).slice(0, 12);

    const updated = await PhotoAI.findOneAndUpdate(
      { ownerId: req.user._id, albumId, photoId },
      {
        $set: {
          category,
          caption,
          description,
          tags,
          approved: true,
          processingStatus: 'completed',
        },
        $setOnInsert: {
          ownerId: req.user._id,
          albumId,
          photoId,
          provider: 'manual',
          model: 'owner-edited',
          aiProcessed: true,
        },
      },
      { upsert: true, new: true }
    );

    if (applyToPhoto) {
      if (caption) photo.caption = caption.slice(0, 200);
      if (description) photo.description = description;
      await album.save();
    }

    return res.json({
      success: true,
      message: applyToPhoto
        ? 'AI result approved and applied to album photograph.'
        : 'AI result approved and saved.',
      data: {
        result: updated,
        appliedToPhoto: applyToPhoto,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function getAlbumResults(req, res, next) {
  try {
    const { albumId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(albumId)) {
      return res.status(400).json({ success: false, message: 'Invalid albumId.' });
    }

    const album = await Album.findOne({ _id: albumId, userId: req.user._id }).select('_id');
    if (!album) {
      return res.status(404).json({ success: false, message: 'Album not found.' });
    }

    const results = await PhotoAI.find({ ownerId: req.user._id, albumId }).sort({ updatedAt: -1 });
    return res.json({
      success: true,
      data: results,
    });
  } catch (err) {
    return next(err);
  }
}

async function deleteResult(req, res, next) {
  try {
    const { resultId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(resultId)) {
      return res.status(400).json({ success: false, message: 'Invalid resultId.' });
    }

    const deleted = await PhotoAI.findOneAndDelete({
      _id: resultId,
      ownerId: req.user._id,
    });

    if (!deleted) {
      return res.status(404).json({ success: false, message: 'AI result not found.' });
    }

    return res.json({
      success: true,
      message: 'AI result deleted.',
    });
  } catch (err) {
    return next(err);
  }
}

async function generateCaption(req, res, next) {
  try {
    const albumId = String(req.body.albumId || '').trim();
    const photoId = String(req.body.photoId || '').trim();
    const regenerate = Boolean(req.body.regenerate);

    if (!albumId || !photoId) {
      return res.status(400).json({
        success: false,
        message: 'albumId and photoId are required.',
      });
    }

    const { album, photo, buffer, mimeType } = await fetchAuthorizedPhotoBuffer({
      ownerId: req.user._id,
      albumId,
      photoId,
    });

    const previousCaptions = (album.images || [])
      .map((img) => img.caption || img.aiCaption)
      .filter(Boolean);

    const generated = await generateCreativeCaption({
      buffer,
      mimeType,
      previousCaptions,
      regenerate,
    });

    photo.aiCaption = generated.caption;
    if (!photo.caption || regenerate) {
      photo.caption = generated.caption;
    }
    await album.save();

    return res.json({
      success: true,
      message: regenerate ? 'Caption regenerated.' : 'Caption generated.',
      data: {
        photoId: String(photo._id),
        aiCaption: photo.aiCaption,
        caption: photo.caption,
        provider: generated.provider,
        model: generated.model,
      },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  analyzePhoto,
  generateCaption,
  approveResult,
  getAlbumResults,
  deleteResult,
};
