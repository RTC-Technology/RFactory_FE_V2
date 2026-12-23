import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../../domain/models/api-response.model';
import {
  PackingBomDto,
  PackingBomFilter,
  SavePackingBomRequest,
} from '../../domain/models/packing-bom.model';

@Injectable({ providedIn: 'root' })
export class PackingBomApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/packing-boms`;

  readonly items = signal<PackingBomDto[]>([]);
  readonly loading = signal<boolean>(false);

  load(filter?: PackingBomFilter): Observable<PackingBomDto[]> {
    this.loading.set(true);
    let params = new HttpParams();
    if (filter?.keyword) params = params.set('keyword', filter.keyword);
    if (filter?.productId != null) params = params.set('productId', String(filter.productId));
    if (filter?.isActive != null) params = params.set('isActive', String(filter.isActive));

    return this.http.get<ApiResponse<PackingBomDto[]>>(this.baseUrl, { params }).pipe(
      map(res => res.data ?? []),
      tap({
        next: data => {
          this.items.set(data);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      })
    );
  }

  getById(id: number): Observable<PackingBomDto> {
    return this.http.get<ApiResponse<PackingBomDto>>(`${this.baseUrl}/${id}`).pipe(map(r => r.data));
  }

  getNextCode(): Observable<string> {
    return this.http.get<ApiResponse<string>>(`${this.baseUrl}/next-code`).pipe(map(r => r.data));
  }

  getDefaultForProduct(productId: number, prePackUnitId?: number | null): Observable<PackingBomDto | null> {
    let params = new HttpParams();
    if (prePackUnitId) params = params.set('prePackUnitId', String(prePackUnitId));
    return this.http
      .get<ApiResponse<PackingBomDto | null>>(`${this.baseUrl}/default-for-product/${productId}`, { params })
      .pipe(map(r => r.data));
  }

  create(body: SavePackingBomRequest): Observable<PackingBomDto> {
    return this.http.post<ApiResponse<PackingBomDto>>(this.baseUrl, body).pipe(map(r => r.data));
  }

  update(id: number, body: SavePackingBomRequest): Observable<PackingBomDto> {
    return this.http.put<ApiResponse<PackingBomDto>>(`${this.baseUrl}/${id}`, body).pipe(map(r => r.data));
  }

  clone(id: number): Observable<PackingBomDto> {
    return this.http.post<ApiResponse<PackingBomDto>>(`${this.baseUrl}/${id}/clone`, {}).pipe(map(r => r.data));
  }

  toggleActive(id: number, isActive: boolean): Observable<PackingBomDto> {
    return this.http
      .put<ApiResponse<PackingBomDto>>(`${this.baseUrl}/${id}/active`, { isActive })
      .pipe(map(r => r.data));
  }

  remove(id: number): Observable<boolean> {
    return this.http.delete<ApiResponse<boolean>>(`${this.baseUrl}/${id}`).pipe(map(r => r.data));
  }

  exportExcel(filter?: PackingBomFilter): Observable<Blob> {
    let params = new HttpParams();
    if (filter?.keyword) params = params.set('keyword', filter.keyword);
    if (filter?.productId != null) params = params.set('productId', String(filter.productId));
    if (filter?.isActive != null) params = params.set('isActive', String(filter.isActive));
    return this.http.get(`${this.baseUrl}/export`, { params, responseType: 'blob' });
  }
}
