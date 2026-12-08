import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../../domain/models/api-response.model';
import {
  QcWarehouseSettingsDto,
  UpdateQcWarehouseSettingsRequest,
} from '../../domain/models/system-setting.model';

/**
 * Thiết lập hệ thống cho nghiệp vụ Kiểm tra chất lượng trước nhập kho (Guide #8).
 * `GET api/settings/qc-warehouse/active` is readable by every authenticated user, so the
 * operational screens (Lệnh sản xuất / Kiểm tra / Nhập kho) can check whether the gate is on.
 */
@Injectable({ providedIn: 'root' })
export class SystemSettingApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/settings/qc-warehouse`;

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
}
