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

export interface AlbumImage {
  _id: string;
  url: string;
  publicId: string;
  originalName: string;
  caption: string;
  order: number;
  storageType: 'cloudinary' | 'local';
}

export type AlbumTheme = 'classic-ivory' | 'midnight-gold' | 'rose-blush' | 'sage-garden';

export interface Album {
  _id?: string;
  id?: string;
  userId?: string;
  albumName: string;
  subtitle: string;
  eventDate: string;
  description: string;
  theme: AlbumTheme;
  coverImage: string;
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
