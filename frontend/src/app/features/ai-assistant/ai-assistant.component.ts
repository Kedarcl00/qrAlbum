import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  computed,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Album, AlbumImage } from '../../models/album.model';
import { AI_CATEGORIES, AiCategory, PhotoAiResult } from '../../models/photo-ai.model';
import { AiService } from '../../services/ai.service';

@Component({
  selector: 'app-ai-assistant',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './ai-assistant.component.html',
  styleUrl: './ai-assistant.component.css',
})
export class AiAssistantComponent implements OnChanges {
  @Input({ required: true }) album!: Album;
  @Output() photoUpdated = new EventEmitter<void>();

  readonly categories = AI_CATEGORIES;

  resultsMap = signal<Map<string, PhotoAiResult>>(new Map());
  selectedPhotoId = signal<string>('');
  loadingResults = signal(false);
  analyzing = signal(false);
  saving = signal(false);
  error = signal('');
  retryableError = signal(false);
  toast = signal('');

  // Editable draft fields for the selected photo's AI result
  editCategory: AiCategory = 'Other';
  editCaption = '';
  editDescription = '';
  editTagsText = '';
  applyToPhoto = true;

  readonly imageItems = computed(() =>
    (this.album?.images || []).filter((m) => !m.mediaType || m.mediaType === 'image')
  );

  readonly analyzedCount = computed(() => this.resultsMap().size);

  readonly pendingCount = computed(() => {
    let count = 0;
    this.resultsMap().forEach((r) => {
      if (!r.approved) count += 1;
    });
    return count;
  });

  readonly selectedPhoto = computed<AlbumImage | null>(() => {
    const id = this.selectedPhotoId();
    return this.imageItems().find((m) => m._id === id) || null;
  });

  readonly selectedResult = computed<PhotoAiResult | null>(() => {
    const id = this.selectedPhotoId();
    return id ? this.resultsMap().get(id) || null : null;
  });

  constructor(private aiService: AiService) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['album'] && this.album) {
      const albumId = this.album._id || this.album.id || '';
      if (albumId) {
        this.loadSavedResults(albumId);
      }
      if (!this.selectedPhotoId() && this.imageItems().length > 0) {
        this.selectPhoto(this.imageItems()[0]._id);
      }
    }
  }

  selectPhoto(photoId: string) {
    this.selectedPhotoId.set(photoId);
    this.error.set('');
    this.retryableError.set(false);
    this.syncDraftFromResult(this.resultsMap().get(photoId) || null);
  }

  getResultForPhoto(photoId: string): PhotoAiResult | undefined {
    return this.resultsMap().get(photoId);
  }

  loadSavedResults(albumId: string) {
    this.loadingResults.set(true);
    this.aiService.getAlbumResults(albumId).subscribe({
      next: (list) => {
        const nextMap = new Map<string, PhotoAiResult>();
        list.forEach((item) => nextMap.set(item.photoId, item));
        this.resultsMap.set(nextMap);
        this.loadingResults.set(false);
        const activeId = this.selectedPhotoId();
        if (activeId) {
          this.syncDraftFromResult(nextMap.get(activeId) || null);
        }
      },
      error: () => {
        this.loadingResults.set(false);
      },
    });
  }

  analyzeSelectedPhoto() {
    const albumId = this.album._id || this.album.id || '';
    const photoId = this.selectedPhotoId();
    if (!albumId || !photoId) return;

    this.analyzing.set(true);
    this.error.set('');
    this.retryableError.set(false);

    this.aiService.analyzePhoto(albumId, photoId).subscribe({
      next: (result) => {
        this.analyzing.set(false);
        const nextMap = new Map(this.resultsMap());
        nextMap.set(photoId, result);
        this.resultsMap.set(nextMap);
        this.syncDraftFromResult(result);
        this.showToast('AI analysis complete. Review and edit before approving.');
      },
      error: (err) => {
        this.analyzing.set(false);
        const status = err?.status;
        const isRetryable = Boolean(err?.error?.retryable) || status === 503 || status === 429;
        this.retryableError.set(isRetryable);
        this.error.set(
          err?.error?.message ||
            (status === 503
              ? 'AI model is temporarily unavailable (503). Please try again.'
              : 'Could not analyze photograph.')
        );
      },
    });
  }

  approveAndSave() {
    const albumId = this.album._id || this.album.id || '';
    const photoId = this.selectedPhotoId();
    if (!albumId || !photoId) return;

    const tags = this.editTagsText
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);

    this.saving.set(true);
    this.error.set('');

    this.aiService
      .approveResult({
        albumId,
        photoId,
        category: this.editCategory,
        caption: this.editCaption.trim(),
        description: this.editDescription.trim(),
        tags,
        applyToPhoto: this.applyToPhoto,
      })
      .subscribe({
        next: (res) => {
          this.saving.set(false);
          const nextMap = new Map(this.resultsMap());
          nextMap.set(photoId, res.result);
          this.resultsMap.set(nextMap);
          this.syncDraftFromResult(res.result);
          this.showToast(
            res.appliedToPhoto
              ? 'Approved, saved, and applied to album photo!'
              : 'AI suggestion approved and saved!'
          );
          if (res.appliedToPhoto) {
            this.photoUpdated.emit();
          }
        },
        error: (err) => {
          this.saving.set(false);
          this.error.set(err?.error?.message || 'Could not save approved AI result.');
        },
      });
  }

  deleteSavedResult() {
    const result = this.selectedResult();
    if (!result?._id) return;
    if (!confirm('Delete this saved AI analysis?')) return;

    this.aiService.deleteResult(result._id).subscribe({
      next: () => {
        const nextMap = new Map(this.resultsMap());
        nextMap.delete(result.photoId);
        this.resultsMap.set(nextMap);
        this.syncDraftFromResult(null);
        this.showToast('AI analysis removed.');
      },
      error: (err) => {
        this.error.set(err?.error?.message || 'Could not delete AI result.');
      },
    });
  }

  private syncDraftFromResult(result: PhotoAiResult | null) {
    if (!result) {
      this.editCategory = 'Other';
      this.editCaption = '';
      this.editDescription = '';
      this.editTagsText = '';
      return;
    }

    this.editCategory = result.category || 'Other';
    this.editCaption = result.caption || '';
    this.editDescription = result.description || '';
    this.editTagsText = Array.isArray(result.tags) ? result.tags.join(', ') : '';
  }

  private showToast(msg: string) {
    this.toast.set(msg);
    setTimeout(() => this.toast.set(''), 3200);
  }
}
