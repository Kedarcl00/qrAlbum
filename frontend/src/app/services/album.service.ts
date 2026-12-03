import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map } from 'rxjs';
import { environment } from '../../environments/environment';
import { Album, AlbumTheme, ApiResponse } from '../models/album.model';

@Injectable({ providedIn: 'root' })
export class AlbumService {
  private readonly base = `${environment.apiUrl}/albums`;

  constructor(private http: HttpClient) {}

  getMyAlbums() {
    return this.http.get<ApiResponse<Album[]>>(this.base).pipe(
      map((res) => (Array.isArray(res?.data) ? res.data : []))
    );
  }

  getAlbumById(id: string) {
    return this.http.get<ApiResponse<Album>>(`${this.base}/${id}`).pipe(map((res) => res.data));
  }

  getPublicAlbum(slug: string) {
    return this.http
      .get<ApiResponse<Album>>(`${this.base}/public/${slug}`)
      .pipe(map((res) => res.data));
  }

  createAlbum(payload: {
    albumName: string;
    subtitle?: string;
    eventDate?: string;
    description?: string;
    theme?: AlbumTheme;
  }) {
    return this.http.post<ApiResponse<Album>>(this.base, payload).pipe(map((res) => res.data));
  }

  updateAlbum(
    id: string,
    payload: Partial<Pick<Album, 'albumName' | 'subtitle' | 'eventDate' | 'description' | 'theme' | 'coverImage'>>
  ) {
    return this.http
      .patch<ApiResponse<Album>>(`${this.base}/${id}`, payload)
      .pipe(map((res) => res.data));
  }

  deleteAlbum(id: string) {
    return this.http.delete<ApiResponse<void>>(`${this.base}/${id}`);
  }

  uploadImages(albumId: string, files: File[]) {
    const formData = new FormData();
    files.forEach((file) => formData.append('images', file));
    return this.http
      .post<ApiResponse<Album>>(`${this.base}/${albumId}/images`, formData)
      .pipe(map((res) => res.data));
  }

  reorderImages(albumId: string, orderedIds: string[]) {
    return this.http
      .put<ApiResponse<Album>>(`${this.base}/${albumId}/reorder`, { orderedIds })
      .pipe(map((res) => res.data));
  }

  updateImageCaption(albumId: string, imageId: string, caption: string) {
    return this.http
      .patch<ApiResponse<Album>>(`${this.base}/${albumId}/images/${imageId}`, { caption })
      .pipe(map((res) => res.data));
  }

  deleteImage(albumId: string, imageId: string) {
    return this.http
      .delete<ApiResponse<Album>>(`${this.base}/${albumId}/images/${imageId}`)
      .pipe(map((res) => res.data));
  }

  regenerateQr(albumId: string) {
    return this.http.post<ApiResponse<Album>>(`${this.base}/${albumId}/qr`, {}).pipe(map((res) => res.data));
  }
}
