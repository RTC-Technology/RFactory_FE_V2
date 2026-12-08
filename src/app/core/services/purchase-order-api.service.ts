import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import { CrudApiService } from './crud-api.service';
import { PurchaseOrderDeliveryScheduleDto, PurchaseOrderDeliveryScheduleRequest, PurchaseOrderDetailDto, PurchaseOrderDetailRequest, PurchaseOrderDto, PurchaseOrderRequest, PurchaseRequestDetailDto, PurchaseRequestDetailRequest, PurchaseRequestDto, PurchaseRequestRequest } from '../../domain/models/purchase-order.model';
import { GoodsIssueDetailRequest } from '../../domain/models/goods-issue.model';
import { ApiResponse } from '../../domain/models/api-response.model';
import { map, Observable } from 'rxjs';

@Injectable({
	providedIn: 'root',
})
export class PurchaseOrderApiService extends CrudApiService<PurchaseOrderDto, PurchaseOrderRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/purchase-order/orders`;
}

@Injectable({
	providedIn: 'root',
})
export class PurchaseOrderDetailApiService extends CrudApiService<PurchaseOrderDetailDto, PurchaseOrderDetailRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/purchase-order/details`;
}

@Injectable({
	providedIn: 'root',
})
export class PurchaseOrderDeliveryScheduleApiService extends CrudApiService<PurchaseOrderDeliveryScheduleDto, PurchaseOrderDeliveryScheduleRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/purchase-order/delivery-schedules`;
}

@Injectable({ providedIn: 'root', })
export class PurchaseRequestApiService extends CrudApiService<PurchaseRequestDto, PurchaseRequestRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/purchase-request`;

	updateStatus(id: number, body: PurchaseRequestRequest): Observable<PurchaseRequestDto> {
		return this.http.put<ApiResponse<PurchaseRequestDto>>(`${this.baseUrl}/status-change/${id}`, body).pipe(map(res => res.data));
	}
}

@Injectable({ providedIn: 'root', })
export class PurchaseRequestDetailApiService extends CrudApiService<PurchaseRequestDetailDto, PurchaseRequestDetailRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/purchase-request/details`;
}