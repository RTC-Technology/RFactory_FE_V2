import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../../domain/models/api-response.model';
import {
  PackingOrderDto,
  PackingOrderFilter,
  PackingOrderPackageDto,
  PackingOrderStatusCountsDto,
  PackingWarehouseDocCreatedDto,
  RecordPackingResultsRequest,
  SavePackingOrderRequest,
} from '../../domain/models/packing-order.model';

@Injectable({ providedIn: 'root' })
export class PackingOrderApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/packing-orders`;

  readonly items = signal<PackingOrderDto[]>([]);
  readonly loading = signal<boolean>(false);

  load(filter?: PackingOrderFilter): Observable<PackingOrderDto[]> {
    this.loading.set(true);
    let params = new HttpParams();
    if (filter?.keyword) params = params.set('keyword', filter.keyword);
    if (filter?.status != null) params = params.set('status', String(filter.status));
    if (filter?.factoryId != null) params = params.set('factoryId', String(filter.factoryId));
    if (filter?.fromDate) params = params.set('fromDate', filter.fromDate);
    if (filter?.toDate) params = params.set('toDate', filter.toDate);

    return this.http.get<ApiResponse<PackingOrderDto[]>>(this.baseUrl, { params }).pipe(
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

  getStatusCounts(filter?: PackingOrderFilter): Observable<PackingOrderStatusCountsDto> {
    let params = new HttpParams();
    if (filter?.factoryId != null) params = params.set('factoryId', String(filter.factoryId));
    if (filter?.fromDate) params = params.set('fromDate', filter.fromDate);
    if (filter?.toDate) params = params.set('toDate', filter.toDate);
    return this.http
      .get<ApiResponse<PackingOrderStatusCountsDto>>(`${this.baseUrl}/status-counts`, { params })
      .pipe(map(r => r.data));
  }

  getNextCode(): Observable<string> {
    return this.http.get<ApiResponse<string>>(`${this.baseUrl}/next-code`).pipe(map(r => r.data));
  }

  getById(id: number): Observable<PackingOrderDto> {
    return this.http.get<ApiResponse<PackingOrderDto>>(`${this.baseUrl}/${id}`).pipe(map(r => r.data));
  }

  prefillFromProductionOrders(productionOrderIds: number[]): Observable<SavePackingOrderRequest> {
    return this.http
      .post<ApiResponse<SavePackingOrderRequest>>(`${this.baseUrl}/prefill-from-production-orders`, productionOrderIds)
      .pipe(map(r => r.data));
  }

  create(body: SavePackingOrderRequest): Observable<PackingOrderDto> {
    return this.http.post<ApiResponse<PackingOrderDto>>(this.baseUrl, body).pipe(map(r => r.data));
  }

  update(id: number, body: SavePackingOrderRequest): Observable<PackingOrderDto> {
    return this.http.put<ApiResponse<PackingOrderDto>>(`${this.baseUrl}/${id}`, body).pipe(map(r => r.data));
  }

  changeStatus(id: number, status: number): Observable<PackingOrderDto> {
    return this.http
      .put<ApiResponse<PackingOrderDto>>(`${this.baseUrl}/${id}/status`, { status })
      .pipe(map(r => r.data));
  }

  remove(id: number): Observable<boolean> {
    return this.http.delete<ApiResponse<boolean>>(`${this.baseUrl}/${id}`).pipe(map(r => r.data));
  }

  generatePackages(id: number): Observable<PackingOrderDto> {
    return this.http
      .post<ApiResponse<PackingOrderDto>>(`${this.baseUrl}/${id}/generate-packages`, {})
      .pipe(map(r => r.data));
  }

  reallocatePackageQty(id: number, packageId: number, newActualPrePackQty: number): Observable<PackingOrderDto> {
    return this.http
      .post<ApiResponse<PackingOrderDto>>(`${this.baseUrl}/${id}/reallocate-package-qty`, {
        packageId,
        newActualPrePackQty,
      })
      .pipe(map(r => r.data));
  }

  recordResults(id: number, body: RecordPackingResultsRequest): Observable<PackingOrderDto> {
    return this.http
      .post<ApiResponse<PackingOrderDto>>(`${this.baseUrl}/${id}/record-results`, body)
      .pipe(map(r => r.data));
  }

  markPrinted(id: number, packageIds: number[]): Observable<PackingOrderDto> {
    return this.http
      .post<ApiResponse<PackingOrderDto>>(`${this.baseUrl}/${id}/packages/mark-printed`, { packageIds })
      .pipe(map(r => r.data));
  }

  lookupPackage(payload: string): Observable<PackingOrderPackageDto | null> {
    const params = new HttpParams().set('payload', payload);
    return this.http
      .get<ApiResponse<PackingOrderPackageDto | null>>(`${this.baseUrl}/packages/lookup`, { params })
      .pipe(map(r => r.data));
  }

  createGoodsIssue(id: number, warehouseId: number, requiredDate?: string | null, remark?: string | null): Observable<PackingWarehouseDocCreatedDto> {
    return this.http
      .post<ApiResponse<PackingWarehouseDocCreatedDto>>(`${this.baseUrl}/${id}/create-goods-issue`, {
        warehouseId,
        requiredDate,
        remark,
      })
      .pipe(map(r => r.data));
  }

  createGoodsReceipt(id: number, warehouseId: number, receiptDate?: string | null, remark?: string | null): Observable<PackingWarehouseDocCreatedDto> {
    return this.http
      .post<ApiResponse<PackingWarehouseDocCreatedDto>>(`${this.baseUrl}/${id}/create-goods-receipt`, {
        warehouseId,
        receiptDate,
        remark,
      })
      .pipe(map(r => r.data));
  }

  exportExcel(filter?: PackingOrderFilter): Observable<Blob> {
    let params = new HttpParams();
    if (filter?.keyword) params = params.set('keyword', filter.keyword);
    if (filter?.status != null) params = params.set('status', String(filter.status));
    if (filter?.factoryId != null) params = params.set('factoryId', String(filter.factoryId));
    return this.http.get(`${this.baseUrl}/export`, { params, responseType: 'blob' });
  }
}
