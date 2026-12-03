const mongoose = require('mongoose');

const imageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, required: true },
    originalName: { type: String, default: '' },
    caption: { type: String, default: '', trim: true, maxlength: 200 },
    order: { type: Number, required: true, default: 1 },
    storageType: {
      type: String,
      enum: ['cloudinary', 'local'],
      default: 'cloudinary',
    },
  },
  { _id: true }
);

const albumSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    albumName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    subtitle: {
      type: String,
      trim: true,
      default: '',
      maxlength: 160,
    },
    eventDate: {
      type: String,
      trim: true,
      default: '',
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: 500,
    },
    theme: {
      type: String,
      enum: ['classic-ivory', 'midnight-gold', 'rose-blush', 'sage-garden'],
      default: 'classic-ivory',
    },
    coverImage: {
      type: String,
      default: '',
    },
    publicSlug: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    publicUrl: {
      type: String,
      required: true,
    },
    qrCode: {
      type: String,
      default: '',
    },
    views: {
      type: Number,
      default: 0,
    },
    images: {
      type: [imageSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Album', albumSchema);
