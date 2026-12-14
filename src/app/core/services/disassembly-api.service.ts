import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../../domain/models/api-response.model';
import {
  ComputeOrderFromDemandLineRequest,
  DisassemblyBomDto,
  DisassemblyOrderDto,
  DisassemblyOrderStatusCountsDto,
  DisassemblySourceDemandLineDto,
  DisassemblyStatisticTicketDto,
  SaveDisassemblyBomRequest,
  SaveDisassemblyOrderRequest,
  SaveDisassemblyStatisticTicketRequest,
} from '../../domain/models/disassembly.model';

export interface DisassemblyWarehouseDocResultDto {
  documentId: number;
  documentNo: string;
  lineCount: number;
  totalQuantity: number;
}

@Injectable({ providedIn: 'root' })
export class DisassemblyBomApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/disassembly-boms`;

  readonly items = signal<DisassemblyBomDto[]>([]);
  readonly loading = signal<boolean>(false);

  load(filter?: { keyword?: string; sourceProductId?: number | null; isActive?: boolean | null }): Observable<DisassemblyBomDto[]> {
    this.loading.set(true);
    let params = new HttpParams();
    if (filter?.keyword) params = params.set('keyword', filter.keyword);
    if (filter?.sourceProductId != null) params = params.set('sourceProductId', String(filter.sourceProductId));
    if (filter?.isActive != null) params = params.set('isActive', String(filter.isActive));

    return this.http.get<ApiResponse<DisassemblyBomDto[]>>(this.baseUrl, { params }).pipe(
      map(r => r.data ?? []),
      tap({
        next: data => { this.items.set(data); this.loading.set(false); },
        error: () => this.loading.set(false),
      })
    );
  }

  getByRecoveredProduct(recoveredProductId: number): Observable<DisassemblyBomDto[]> {
    return this.http.get<ApiResponse<DisassemblyBomDto[]>>(`${this.baseUrl}/by-recovered-product/${recoveredProductId}`)
      .pipe(map(r => r.data ?? []));
  }

  getNextCode(): Observable<string> {
    return this.http.get<ApiResponse<string>>(`${this.baseUrl}/next-code`).pipe(map(r => r.data));
  }

  create(body: SaveDisassemblyBomRequest): Observable<DisassemblyBomDto> {
    return this.http.post<ApiResponse<DisassemblyBomDto>>(this.baseUrl, body).pipe(map(r => r.data));
  }

  update(id: number, body: SaveDisassemblyBomRequest): Observable<DisassemblyBomDto> {
    return this.http.put<ApiResponse<DisassemblyBomDto>>(`${this.baseUrl}/${id}`, body).pipe(map(r => r.data));
  }

  clone(id: number): Observable<DisassemblyBomDto> {
    return this.http.post<ApiResponse<DisassemblyBomDto>>(`${this.baseUrl}/${id}/clone`, {}).pipe(map(r => r.data));
  }

  toggleActive(id: number, isActive: boolean): Observable<DisassemblyBomDto> {
    return this.http.put<ApiResponse<DisassemblyBomDto>>(`${this.baseUrl}/${id}/active`, { isActive }).pipe(map(r => r.data));
  }

  remove(id: number): Observable<boolean> {
    return this.http.delete<ApiResponse<boolean>>(`${this.baseUrl}/${id}`).pipe(map(r => r.data));
  }

  exportExcel(filter?: { keyword?: string; isActive?: boolean | null }): Observable<Blob> {
    let params = new HttpParams();
    if (filter?.keyword) params = params.set('keyword', filter.keyword);
    if (filter?.isActive != null) params = params.set('isActive', String(filter.isActive));
    return this.http.get(`${this.baseUrl}/export`, { params, responseType: 'blob' });
  }
}

@Injectable({ providedIn: 'root' })
export class DisassemblyOrderApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/disassembly-orders`;

  readonly items = signal<DisassemblyOrderDto[]>([]);
  readonly loading = signal<boolean>(false);

  load(filter?: { keyword?: string; status?: number | null; sourceType?: string | null; factoryId?: number | null }): Observable<DisassemblyOrderDto[]> {
    this.loading.set(true);
    let params = new HttpParams();
    if (filter?.keyword) params = params.set('keyword', filter.keyword);
    if (filter?.status != null) params = params.set('status', String(filter.status));
    if (filter?.sourceType) params = params.set('sourceType', filter.sourceType);
    if (filter?.factoryId != null) params = params.set('factoryId', String(filter.factoryId));

    return this.http.get<ApiResponse<DisassemblyOrderDto[]>>(this.baseUrl, { params }).pipe(
      map(r => r.data ?? []),
      tap({
        next: data => { this.items.set(data); this.loading.set(false); },
        error: () => this.loading.set(false),
      })
    );
  }

  getStatusCounts(filter?: { sourceType?: string | null; factoryId?: number | null }): Observable<DisassemblyOrderStatusCountsDto> {
    let params = new HttpParams();
    if (filter?.sourceType) params = params.set('sourceType', filter.sourceType);
    if (filter?.factoryId != null) params = params.set('factoryId', String(filter.factoryId));
    return this.http.get<ApiResponse<DisassemblyOrderStatusCountsDto>>(`${this.baseUrl}/status-counts`, { params }).pipe(map(r => r.data));
  }

  getById(id: number): Observable<DisassemblyOrderDto> {
    return this.http.get<ApiResponse<DisassemblyOrderDto>>(`${this.baseUrl}/${id}`).pipe(map(r => r.data));
  }

  getNextCode(): Observable<string> {
    return this.http.get<ApiResponse<string>>(`${this.baseUrl}/next-code`).pipe(map(r => r.data));
  }

  getSourceDemands(sourceType: string, sourceIds: number[]): Observable<DisassemblySourceDemandLineDto[]> {
    const params = new HttpParams().set('sourceType', sourceType);
    return this.http.post<ApiResponse<DisassemblySourceDemandLineDto[]>>(`${this.baseUrl}/source-demands`, sourceIds, { params })
      .pipe(map(r => r.data ?? []));
  }

  computeFromDemands(sourceType: string, lines: ComputeOrderFromDemandLineRequest[]): Observable<SaveDisassemblyOrderRequest> {
    const params = new HttpParams().set('sourceType', sourceType);
    return this.http.post<ApiResponse<SaveDisassemblyOrderRequest>>(`${this.baseUrl}/compute-from-demands`, lines, { params })
      .pipe(map(r => r.data));
  }

  create(body: SaveDisassemblyOrderRequest): Observable<DisassemblyOrderDto> {
    return this.http.post<ApiResponse<DisassemblyOrderDto>>(this.baseUrl, body).pipe(map(r => r.data));
  }

  update(id: number, body: SaveDisassemblyOrderRequest): Observable<DisassemblyOrderDto> {
    return this.http.put<ApiResponse<DisassemblyOrderDto>>(`${this.baseUrl}/${id}`, body).pipe(map(r => r.data));
  }

  changeStatus(id: number, status: number, operationCompletionMode: 'Ask' | 'CompleteAll' | 'KeepAsIs' = 'Ask'): Observable<DisassemblyOrderDto> {
    return this.http.put<ApiResponse<DisassemblyOrderDto>>(`${this.baseUrl}/${id}/status`, { status, operationCompletionMode })
      .pipe(map(r => r.data));
  }

  updateOperationStatus(orderId: number, operationId: number, status: number): Observable<DisassemblyOrderDto> {
    return this.http.put<ApiResponse<DisassemblyOrderDto>>(`${this.baseUrl}/${orderId}/operations/${operationId}/status`, { status })
      .pipe(map(r => r.data));
  }

  updateSourceIssueStatus(orderId: number, sourceItemId: number, issueStatus: number): Observable<DisassemblyOrderDto> {
    return this.http.put<ApiResponse<DisassemblyOrderDto>>(`${this.baseUrl}/${orderId}/sources/${sourceItemId}/issue-status`, { issueStatus })
      .pipe(map(r => r.data));
  }

  remove(id: number): Observable<boolean> {
    return this.http.delete<ApiResponse<boolean>>(`${this.baseUrl}/${id}`).pipe(map(r => r.data));
  }

  createGoodsIssue(id: number, warehouseId: number, remark?: string | null): Observable<DisassemblyWarehouseDocResultDto> {
    return this.http.post<ApiResponse<DisassemblyWarehouseDocResultDto>>(`${this.baseUrl}/${id}/create-goods-issue`, { warehouseId, remark })
      .pipe(map(r => r.data));
  }

  createQcRequest(id: number): Observable<DisassemblyWarehouseDocResultDto> {
    return this.http.post<ApiResponse<DisassemblyWarehouseDocResultDto>>(`${this.baseUrl}/${id}/create-qc-request`, {})
      .pipe(map(r => r.data));
  }

  createGoodsReceipt(id: number, warehouseId: number, remark?: string | null): Observable<DisassemblyWarehouseDocResultDto> {
    return this.http.post<ApiResponse<DisassemblyWarehouseDocResultDto>>(`${this.baseUrl}/${id}/create-goods-receipt`, { warehouseId, remark })
      .pipe(map(r => r.data));
  }

  exportExcel(filter?: { keyword?: string; status?: number | null }): Observable<Blob> {
    let params = new HttpParams();
    if (filter?.keyword) params = params.set('keyword', filter.keyword);
    if (filter?.status != null) params = params.set('status', String(filter.status));
    return this.http.get(`${this.baseUrl}/export`, { params, responseType: 'blob' });
  }
}

@Injectable({ providedIn: 'root' })
export class DisassemblyStatisticApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/disassembly-statistics`;

  readonly items = signal<DisassemblyStatisticTicketDto[]>([]);
  readonly loading = signal<boolean>(false);

  load(filter?: { keyword?: string; disassemblyOrderId?: number | null }): Observable<DisassemblyStatisticTicketDto[]> {
    this.loading.set(true);
    let params = new HttpParams();
    if (filter?.keyword) params = params.set('keyword', filter.keyword);
    if (filter?.disassemblyOrderId != null) params = params.set('disassemblyOrderId', String(filter.disassemblyOrderId));

    return this.http.get<ApiResponse<DisassemblyStatisticTicketDto[]>>(this.baseUrl, { params }).pipe(
      map(r => r.data ?? []),
      tap({
        next: data => { this.items.set(data); this.loading.set(false); },
        error: () => this.loading.set(false),
      })
    );
  }

  getNextCode(): Observable<string> {
    return this.http.get<ApiResponse<string>>(`${this.baseUrl}/next-code`).pipe(map(r => r.data));
  }

  create(body: SaveDisassemblyStatisticTicketRequest): Observable<DisassemblyStatisticTicketDto> {
    return this.http.post<ApiResponse<DisassemblyStatisticTicketDto>>(this.baseUrl, body).pipe(map(r => r.data));
  }

  update(id: number, body: SaveDisassemblyStatisticTicketRequest): Observable<DisassemblyStatisticTicketDto> {
    return this.http.put<ApiResponse<DisassemblyStatisticTicketDto>>(`${this.baseUrl}/${id}`, body).pipe(map(r => r.data));
  }

  clone(id: number): Observable<DisassemblyStatisticTicketDto> {
    return this.http.post<ApiResponse<DisassemblyStatisticTicketDto>>(`${this.baseUrl}/${id}/clone`, {}).pipe(map(r => r.data));
  }

  remove(id: number): Observable<boolean> {
    return this.http.delete<ApiResponse<boolean>>(`${this.baseUrl}/${id}`).pipe(map(r => r.data));
  }

  exportExcel(filter?: { keyword?: string }): Observable<Blob> {
    let params = new HttpParams();
    if (filter?.keyword) params = params.set('keyword', filter.keyword);
    return this.http.get(`${this.baseUrl}/export`, { params, responseType: 'blob' });
  }
}
