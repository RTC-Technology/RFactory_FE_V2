import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../../domain/models/api-response.model';
import {
  GoodsReceiptQcPrefillDto, GoodsReceiptDto, GoodsReceiptDetailDto,
  GoodsReceiptRequest,
  GoodsReceiptDetailRequest
} from '../../domain/models/goods-receipt.model';
import { CrudApiService } from './crud-api.service';
@Injectable({
  providedIn: 'root',
})
export class GoodsReceiptApiService extends CrudApiService<GoodsReceiptDto, GoodsReceiptRequest> {
  protected readonly baseUrl = `${environment.apiUrl}/goods-receipt/receipts`;

  approve(id: number, body: GoodsReceiptRequest): Observable<GoodsReceiptDto> {
    return this.http.put<ApiResponse<GoodsReceiptDto>>(`${this.baseUrl}/approve/${id}`, body).pipe(map(res => res.data));
  }

  /**
   * Gợi ý lập phiếu nhập kho thành phẩm từ một Phiếu kiểm tra chất lượng (Guide #8).
   * Trả kèm `canCreateReceipt` + `message` để màn hình biết có được phép lập phiếu hay không.
   */
  buildFromQc(executionId: number): Observable<GoodsReceiptQcPrefillDto> {
    return this.http
      .get<ApiResponse<GoodsReceiptQcPrefillDto>>(`${this.baseUrl}/from-qc/${executionId}`)
      .pipe(map(res => res.data));
  }
}

@Injectable({
  providedIn: 'root',
})
export class GoodsReceiptDetailApiService extends CrudApiService<GoodsReceiptDetailDto, GoodsReceiptDetailRequest> {
  protected readonly baseUrl = `${environment.apiUrl}/goods-receipt/details`;
}

