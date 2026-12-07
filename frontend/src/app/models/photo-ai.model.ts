export const AI_CATEGORIES = [
  'Birthday',
  'Wedding',
  'Family',
  'Friends',
  'Travel',
  'Nature',
  'Celebration',
  'Events',
  'Festivals',
  'Other',
] as const;

export type AiCategory = (typeof AI_CATEGORIES)[number];

export interface PhotoAiResult {
  _id: string;
  ownerId: string;
  albumId: string;
  photoId: string;
  category: AiCategory;
  caption: string;
  description: string;
  tags: string[];
  provider: string;
  model: string;
  aiProcessed: boolean;
  approved: boolean;
  processingStatus: 'pending' | 'completed' | 'failed';
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    durationMs: number;
  };
  createdAt: string;
  updatedAt: string;
}
