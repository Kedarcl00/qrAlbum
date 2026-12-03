import {
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  ViewChild,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PageFlip } from 'page-flip';
import { AlbumService } from '../../services/album.service';
import { Album } from '../../models/album.model';

@Component({
  selector: 'app-flipbook-viewer',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './flipbook-viewer.component.html',
  styleUrl: './flipbook-viewer.component.css',
})
export class FlipbookViewerComponent implements OnInit, OnDestroy {
  @ViewChild('flipbookContainer') flipbookContainer?: ElementRef<HTMLDivElement>;

  album = signal<Album | null>(null);
  loading = signal(true);
  error = signal('');
  currentPage = signal(0);
  totalPages = signal(0);

  private pageFlip: PageFlip | null = null;
  private initTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private route: ActivatedRoute, private albumService: AlbumService) {}

  ngOnInit(): void {
    const slug = this.route.snapshot.paramMap.get('slug') || '';
    if (!slug) {
      this.loading.set(false);
      this.error.set('Invalid album link.');
      return;
    }

    this.albumService.getPublicAlbum(slug).subscribe({
      next: (data) => {
        const safeImages = Array.isArray(data?.images) ? data.images : [];
        this.album.set({ ...data, images: safeImages });
        this.loading.set(false);
        this.scheduleFlipbookInit();
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(err?.error?.message || 'Album not found or unavailable.');
      },
    });
  }

  ngOnDestroy(): void {
    if (this.initTimer) {
      clearTimeout(this.initTimer);
    }
    this.destroyFlipbook();
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent) {
    if (event.key === 'ArrowRight') {
      this.flipNext();
    } else if (event.key === 'ArrowLeft') {
      this.flipPrev();
    }
  }

  flipNext() {
    if (!this.pageFlip) return;
    if (this.currentPage() >= this.totalPages() - 1) return;
    try {
      this.pageFlip.flipNext('bottom');
    } catch {
      // Prevent StPageFlip boundary errors during rapid clicks
    }
  }

  flipPrev() {
    if (!this.pageFlip) return;
    if (this.currentPage() <= 0) return;
    try {
      this.pageFlip.flipPrev('bottom');
    } catch {
      // Prevent StPageFlip boundary errors during rapid clicks
    }
  }

  goToCover() {
    if (!this.pageFlip) return;
    try {
      this.pageFlip.turnToPage(0);
    } catch {
      // Ignore if already at cover or animating
    }
  }

  private scheduleFlipbookInit() {
    if (this.initTimer) clearTimeout(this.initTimer);
    this.initTimer = setTimeout(() => this.initFlipbook(), 50);
  }

  private initFlipbook() {
    const container = this.flipbookContainer?.nativeElement;
    if (!container) return;

    const pages = container.querySelectorAll('.flip-page');
    if (pages.length === 0) return;

    this.destroyFlipbook();

    const isMobile = window.innerWidth < 768;
    const width = isMobile ? Math.min(window.innerWidth - 32, 380) : 440;
    const height = isMobile ? Math.round(width * 1.32) : 580;

    this.pageFlip = new PageFlip(container, {
      width,
      height,
      size: 'stretch',
      minWidth: 280,
      maxWidth: 520,
      minHeight: 360,
      maxHeight: 680,
      maxShadowOpacity: 0.45,
      showCover: true,
      mobileScrollSupport: false,
      usePortrait: isMobile,
      useMouseEvents: true,
    });

    this.pageFlip.loadFromHTML(pages as NodeListOf<HTMLElement>);
    this.totalPages.set(this.pageFlip.getPageCount());
    this.currentPage.set(this.pageFlip.getCurrentPageIndex());

    this.pageFlip.on('flip', (e: { data: number }) => {
      this.currentPage.set(e.data);
    });
  }

  private destroyFlipbook() {
    if (this.pageFlip) {
      try {
        this.pageFlip.destroy();
      } catch {
        // Ignore cleanup errors
      }
      this.pageFlip = null;
    }
  }
}
