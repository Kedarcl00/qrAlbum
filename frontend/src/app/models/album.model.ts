export interface User {
  id: string;
  name: string;
  email: string;
  isVerified: boolean;
  role: 'customer' | 'admin';
  cloudinaryConfigured: boolean;
  cloudinaryCloudName: string;
  createdAt: string;
}

export type MediaType = 'image' | 'video' | 'audio';

export interface AlbumImage {
  _id: string;
  url: string;
  publicId: string;
  originalName: string;
  caption: string;
  description: string;
  mediaType: MediaType;
  mimeType: string;
  order: number;
  uploadedAt?: string;
  storageType: 'cloudinary' | 'local';
}

export type AlbumTheme = 'classic-ivory' | 'midnight-gold' | 'rose-blush' | 'sage-garden';
export type AlbumStatus = 'draft' | 'published';
export type CoverLayout = 'classic-framed' | 'full-bleed' | 'minimal-typo';

export interface CoverConfig {
  layout: CoverLayout;
  tag: string;
  title: string;
  subtitle: string;
  bgColor: string;
  textColor: string;
}

export interface Album {
  _id?: string;
  id?: string;
  userId?: string;
  albumName: string;
  subtitle: string;
  eventDate: string;
  description: string;
  theme: AlbumTheme;
  status: AlbumStatus;
  isPublic: boolean;
  isPasswordProtected: boolean;
  isOwnerPreview?: boolean;
  locked?: boolean;
  coverImage: string;
  coverConfig?: CoverConfig;
  publicSlug: string;
  publicUrl: string;
  qrCode: string;
  views: number;
  creatorName?: string;
  createdAt: string;
  images: AlbumImage[];
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export interface PhotoEnhancementSettings {
  brightness: number;
  contrast: number;
  saturation: number;
  sharpness: number;
  warmth: number;
  colorCorrection: boolean;
}

export interface PhotoEnhancementPreview {
  previewId: string;
  photoId: string;
  mimeType: string;
  adjustments: PhotoEnhancementSettings;
  previewUrl: string;
}

export interface PhotoEnhancementSaveResult {
  album: Album;
  savedImage: AlbumImage;
  adjustments: PhotoEnhancementSettings;
}
