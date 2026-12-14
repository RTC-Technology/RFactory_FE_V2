import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../../domain/models/api-response.model';
import {
  DisassemblySettingsDto,
  PackingBarcodeConfigDto,
  PackingSettingsDto,
  QcWarehouseSettingsDto,
  UpdatePackingSettingsRequest,
  UpdateQcWarehouseSettingsRequest,
} from '../../domain/models/system-setting.model';

/**
 * Thiết lập hệ thống cho nghiệp vụ Kiểm tra chất lượng & Đóng gói.
 */
@Injectable({ providedIn: 'root' })
export class SystemSettingApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/settings/qc-warehouse`;
  private readonly packingUrl = `${environment.apiUrl}/settings/packing`;

  getQcWarehouseSettings(): Observable<QcWarehouseSettingsDto> {
    return this.http
      .get<ApiResponse<QcWarehouseSettingsDto>>(this.baseUrl)
      .pipe(map(res => res.data));
  }

  /** Read-only variant without `settings.view` permission. */
  getActiveQcWarehouseSettings(): Observable<QcWarehouseSettingsDto> {
    return this.http
      .get<ApiResponse<QcWarehouseSettingsDto>>(`${this.baseUrl}/active`)
      .pipe(map(res => res.data));
  }

  updateQcWarehouseSettings(body: UpdateQcWarehouseSettingsRequest): Observable<QcWarehouseSettingsDto> {
    return this.http
      .put<ApiResponse<QcWarehouseSettingsDto>>(this.baseUrl, body)
      .pipe(map(res => res.data));
  }

  getPackingSettings(): Observable<PackingSettingsDto> {
    return this.http
      .get<ApiResponse<PackingSettingsDto>>(this.packingUrl)
      .pipe(map(res => res.data));
  }

  getActivePackingSettings(): Observable<PackingSettingsDto> {
    return this.http
      .get<ApiResponse<PackingSettingsDto>>(`${this.packingUrl}/active`)
      .pipe(map(res => res.data));
  }

  updatePackingSettings(body: UpdatePackingSettingsRequest): Observable<PackingSettingsDto> {
    return this.http
      .put<ApiResponse<PackingSettingsDto>>(this.packingUrl, body)
      .pipe(map(res => res.data));
  }

  getPackingBarcodeConfig(): Observable<PackingBarcodeConfigDto> {
    return this.http
      .get<ApiResponse<PackingBarcodeConfigDto>>(`${this.packingUrl}/barcode-config`)
      .pipe(map(res => res.data));
  }

  updatePackingBarcodeConfig(body: PackingBarcodeConfigDto): Observable<PackingBarcodeConfigDto> {
    return this.http
      .put<ApiResponse<PackingBarcodeConfigDto>>(`${this.packingUrl}/barcode-config`, body)
      .pipe(map(res => res.data));
  }

  getDisassemblySettings(): Observable<DisassemblySettingsDto> {
    return this.http
      .get<ApiResponse<DisassemblySettingsDto>>(`${environment.apiUrl}/settings/disassembly`)
      .pipe(map(res => res.data));
  }

  getActiveDisassemblySettings(): Observable<DisassemblySettingsDto> {
    return this.http
      .get<ApiResponse<DisassemblySettingsDto>>(`${environment.apiUrl}/settings/disassembly/active`)
      .pipe(map(res => res.data));
  }

  updateDisassemblySettings(body: DisassemblySettingsDto): Observable<DisassemblySettingsDto> {
    return this.http
      .put<ApiResponse<DisassemblySettingsDto>>(`${environment.apiUrl}/settings/disassembly`, body)
      .pipe(map(res => res.data));
  }
}
