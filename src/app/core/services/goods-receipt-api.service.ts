import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import {
	GoodsReceiptDto, GoodsReceiptDetailDto,
	GoodsReceiptRequest,
	GoodsReceiptDetailRequest
} from '../../domain/models/goods-receipt.model';
import { CrudApiService } from './crud-api.service';
import { map, Observable } from 'rxjs';
import { ApiResponse } from '../../domain/models/api-response.model';

@Injectable({
	providedIn: 'root',
})
export class GoodsReceiptApiService extends CrudApiService<GoodsReceiptDto, GoodsReceiptRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/goods-receipt/receipts`;

	approve(id: number, body: GoodsReceiptRequest): Observable<GoodsReceiptDto> {
		return this.http.put<ApiResponse<GoodsReceiptDto>>(`${this.baseUrl}/approve/${id}`, body).pipe(map(res => res.data));
	}
}

@Injectable({
	providedIn: 'root',
})
export class GoodsReceiptDetailApiService extends CrudApiService<GoodsReceiptDetailDto, GoodsReceiptDetailRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/goods-receipt/details`;
}

