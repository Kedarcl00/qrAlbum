import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AlbumService } from '../../services/album.service';
import { Album, AlbumImage, AlbumTheme } from '../../models/album.model';

@Component({
  selector: 'app-album-editor',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './album-editor.component.html',
  styleUrl: './album-editor.component.css',
})
export class AlbumEditorComponent implements OnInit {
  album = signal<Album | null>(null);
  loading = signal(true);
  uploading = signal(false);
  savingMeta = signal(false);
  isDragging = signal(false);
  error = signal('');
  toast = signal('');

  // Editable metadata fields
  albumName = '';
  subtitle = '';
  eventDate = '';
  description = '';
  theme: AlbumTheme = 'classic-ivory';

  private albumId = '';

  constructor(private route: ActivatedRoute, private albumService: AlbumService) {}

  ngOnInit(): void {
    this.albumId = this.route.snapshot.paramMap.get('id') || '';
    if (this.albumId) {
      this.loadAlbum();
    }
  }

  loadAlbum() {
    this.loading.set(true);
    this.error.set('');
    this.albumService.getAlbumById(this.albumId).subscribe({
      next: (data) => {
        this.syncAlbumState(data);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(err?.error?.message || 'Failed to load album.');
      },
    });
  }

  saveMetadata() {
    if (!this.albumName.trim()) {
      this.error.set('Album name cannot be empty.');
      return;
    }

    this.savingMeta.set(true);
    this.error.set('');
    this.albumService
      .updateAlbum(this.albumId, {
        albumName: this.albumName.trim(),
        subtitle: this.subtitle.trim(),
        eventDate: this.eventDate.trim(),
        description: this.description.trim(),
        theme: this.theme,
      })
      .subscribe({
        next: (updated) => {
          this.syncAlbumState(updated);
          this.savingMeta.set(false);
          this.showToast('Album details saved.');
        },
        error: (err) => {
          this.savingMeta.set(false);
          this.error.set(err?.error?.message || 'Failed to save album details.');
        },
      });
  }

  onFilesSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;
    this.uploadFiles(Array.from(input.files));
    input.value = '';
  }

  onDragOver(event: DragEvent) {
    event.preventDefault();
    this.isDragging.set(true);
  }

  onDragLeave() {
    this.isDragging.set(false);
  }

  onDrop(event: DragEvent) {
    event.preventDefault();
    this.isDragging.set(false);
    const files = event.dataTransfer?.files;
    if (files && files.length > 0) {
      this.uploadFiles(Array.from(files));
    }
  }

  uploadFiles(files: File[]) {
    const imageFiles = files.filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length === 0) {
      this.error.set('Please select valid image files (JPG, PNG, WebP, GIF).');
      return;
    }

    this.uploading.set(true);
    this.error.set('');
    this.albumService.uploadImages(this.albumId, imageFiles).subscribe({
      next: (updated) => {
        this.syncAlbumState(updated);
        this.uploading.set(false);
        this.showToast(`${imageFiles.length} photo(s) uploaded.`);
      },
      error: (err) => {
        this.uploading.set(false);
        this.error.set(err?.error?.message || 'Photo upload failed.');
      },
    });
  }

  moveImage(index: number, direction: -1 | 1) {
    const current = this.album();
    if (!current) return;
    const images = [...current.images];
    const target = index + direction;
    if (target < 0 || target >= images.length) return;

    [images[index], images[target]] = [images[target], images[index]];
    const orderedIds = images.map((img) => img._id);

    this.albumService.reorderImages(this.albumId, orderedIds).subscribe({
      next: (updated) => {
        this.syncAlbumState(updated);
        this.showToast('Photo order updated.');
      },
      error: (err) => {
        this.error.set(err?.error?.message || 'Could not reorder photos.');
      },
    });
  }

  setAsCover(image: AlbumImage) {
    this.albumService.updateAlbum(this.albumId, { coverImage: image.url }).subscribe({
      next: (updated) => {
        this.syncAlbumState(updated);
        this.showToast('Cover photo updated.');
      },
      error: (err) => {
        this.error.set(err?.error?.message || 'Could not update cover photo.');
      },
    });
  }

  saveCaption(image: AlbumImage) {
    this.albumService.updateImageCaption(this.albumId, image._id, image.caption || '').subscribe({
      next: (updated) => {
        this.syncAlbumState(updated);
        this.showToast('Caption saved.');
      },
      error: (err) => {
        this.error.set(err?.error?.message || 'Could not update caption.');
      },
    });
  }

  deleteImage(image: AlbumImage) {
    if (!confirm('Remove this photo from the album?')) return;
    this.albumService.deleteImage(this.albumId, image._id).subscribe({
      next: (updated) => {
        this.syncAlbumState(updated);
        this.showToast('Photo removed.');
      },
      error: (err) => {
        this.error.set(err?.error?.message || 'Could not delete photo.');
      },
    });
  }

  downloadQr() {
    const current = this.album();
    if (!current?.qrCode) return;
    const link = document.createElement('a');
    link.href = current.qrCode;
    link.download = `${current.albumName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-qr.png`;
    link.click();
  }

  private syncAlbumState(data: Album) {
    const safeImages = Array.isArray(data.images) ? data.images : [];
    this.album.set({ ...data, images: safeImages });
    this.albumName = data.albumName;
    this.subtitle = data.subtitle || '';
    this.eventDate = data.eventDate || '';
    this.description = data.description || '';
    this.theme = data.theme || 'classic-ivory';
  }

  private showToast(msg: string) {
    this.toast.set(msg);
    setTimeout(() => this.toast.set(''), 3000);
  }
}
