import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import { SalesOrderDto, SalesOrderRequest, SalesOrderItemDto, SalesOrderItemRequest, SalesOrderPaymentScheduleDto, SalesOrderPaymentScheduleRequest, ProductionRequestDto, ProductionRequestItemDto, ProductionRequestItemRequest, ProductionRequestRequest, ProductionPlanDto, ProductionPlanRequest, ProductionPlanDetailDto, ProductionPlanDetailRequest, ProductionPlanDemandDto, ProductionPlanDemandRequest, ProductionPlanCalculationDto, ProductionPlanCalculationRequest } from '../../domain/models/production.model';
import { CrudApiService } from './crud-api.service';
import { map, Observable } from 'rxjs';
import { ApiResponse } from '../../domain/models/api-response.model';

//#region Sale order
@Injectable({ providedIn: 'root' })
export class SaleOrderApiService extends CrudApiService<SalesOrderDto, SalesOrderRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/production/sales-order`;
}

@Injectable({ providedIn: 'root' })
export class SaleOrderItemApiService extends CrudApiService<SalesOrderItemDto, SalesOrderItemRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/production/sales-order/items`;
}

@Injectable({ providedIn: 'root' })
export class SaleOrderPaymentScheduleApiService extends CrudApiService<SalesOrderPaymentScheduleDto, SalesOrderPaymentScheduleRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/production/sales-order/payment-schedules`;
}
//#endregion

//#region Production request
@Injectable({ providedIn: 'root' })
export class ProductionRequestApiService extends CrudApiService<ProductionRequestDto, ProductionRequestRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/production/request`;
}

@Injectable({ providedIn: 'root' })
export class ProductionRequestItemApiService extends CrudApiService<ProductionRequestItemDto, ProductionRequestItemRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/production/request/items`;
}
//#endregion


//#region Production plan
@Injectable({ providedIn: 'root' })
export class ProductionPlanApiService extends CrudApiService<ProductionPlanDto, ProductionPlanRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/production/plan`;
}

@Injectable({ providedIn: 'root' })
export class ProductionPlanDetailApiService extends CrudApiService<ProductionPlanDetailDto, ProductionPlanDetailRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/production/plan/details`;
}

@Injectable({ providedIn: 'root' })
export class ProductionPlanDemandApiService extends CrudApiService<ProductionPlanDemandDto, ProductionPlanDemandRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/production/plan/detail-demands`;
}
//#endregion

//#region Production Plan Calculation
@Injectable({ providedIn: 'root' })
export class ProductionPlanCalculationApiService extends CrudApiService<ProductionPlanCalculationDto, ProductionPlanCalculationRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/production/calculation/execute`;

	calculate(body: ProductionPlanCalculationRequest[]): Observable<ProductionPlanCalculationDto[]> {
		return this.http.post<ApiResponse<ProductionPlanCalculationDto[]>>(this.baseUrl, body).pipe(map(res => res.data));
	}
}
//#endregion