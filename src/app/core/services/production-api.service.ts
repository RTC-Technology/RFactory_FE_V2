import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import {
	SalesOrderDto,
	SalesOrderRequest,
	SalesOrderItemDto,
	SalesOrderItemRequest,
	SalesOrderPaymentScheduleDto,
	SalesOrderPaymentScheduleRequest,
	ProductionRequestDto,
	ProductionRequestItemDto,
	ProductionRequestItemRequest,
	ProductionRequestRequest,
	ProductionPlanDto,
	ProductionPlanRequest,
	ProductionPlanDetailDto,
	ProductionPlanDetailRequest,
	ProductionPlanDemandDto,
	ProductionPlanDemandRequest,
	ProductionPlanCalculationDto,
	ProductionPlanCalculationRequest,
	ProductionPlanFgBalanceDto,
	ProductionPlanFgBalanceRequest,
	ProductionPlanMaterialDto,
	ProductionPlanMaterialRequest,
	ProductionPlanMaterialBalanceDto,
	ProductionPlanMaterialBalanceRequest,
	ProductionPlanMaterialSourceDto,
	ProductionPlanMaterialSourceRequest,
	ProductionPlanMaterialReservationDto,
	ProductionPlanMaterialReservationRequest,
	ProductionPlanMaterialReservationDetailDto,
	ProductionPlanMaterialReservationDetailRequest,
	ProductionScheduleDto,
	ProductionScheduleRequest,
	ProductionScheduleDetailDto,
	ProductionScheduleDetailRequest,
	ProductionTaskDto,
	ProductionTaskRequest,
	ProductionTaskAssignmentDto,
	ProductionTaskAssignmentRequest,
	ProductionTaskExecutionDto,
	ProductionTaskExecutionRequest,
	ProductionTaskResultDto,
	ProductionTaskResultRequest,
} from '../../domain/models/production.model';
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
	protected readonly baseUrl = `${environment.apiUrl}/production-plan`;
}

@Injectable({ providedIn: 'root' })
export class ProductionPlanDetailApiService extends CrudApiService<ProductionPlanDetailDto, ProductionPlanDetailRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/production-plan/details`;
}

@Injectable({ providedIn: 'root' })
export class ProductionPlanDemandApiService extends CrudApiService<ProductionPlanDemandDto, ProductionPlanDemandRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/production-plan/detail-demands`;
}
//#endregion

//#region Production Plan Calculation
@Injectable({ providedIn: 'root' })
export class ProductionPlanCalculationApiService extends CrudApiService<ProductionPlanCalculationDto, ProductionPlanCalculationRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/production-plan/calculation`;

	calculate(body: ProductionPlanCalculationRequest[]): Observable<ProductionPlanCalculationDto[]> {
		return this.http.post<ApiResponse<ProductionPlanCalculationDto[]>>(this.baseUrl + '/execute', body).pipe(map(res => res.data));
	}
}
//#endregion

//#region Production Plan FG Balance
@Injectable({ providedIn: 'root' })
export class ProductionPlanFgBalanceApiService extends CrudApiService<ProductionPlanFgBalanceDto, ProductionPlanFgBalanceRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/production-plan/fg-balance`;
}
//#endregion

//#region Production Plan Material
@Injectable({ providedIn: 'root' })
export class ProductionPlanMaterialApiService extends CrudApiService<ProductionPlanMaterialDto, ProductionPlanMaterialRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/production-plan/material`;
}

@Injectable({ providedIn: 'root' })
export class ProductionPlanMaterialBalanceApiService extends CrudApiService<ProductionPlanMaterialBalanceDto, ProductionPlanMaterialBalanceRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/production-plan/material-balance`;
}

@Injectable({ providedIn: 'root' })
export class ProductionPlanMaterialSourceApiService extends CrudApiService<ProductionPlanMaterialSourceDto, ProductionPlanMaterialSourceRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/production-plan/material-source`;
}
//#endregion

//#region Production Plan Material Reservation
@Injectable({ providedIn: 'root' })
export class ProductionPlanMaterialReservationApiService extends CrudApiService<ProductionPlanMaterialReservationDto, ProductionPlanMaterialReservationRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/production-plan/material-reservation`;

	reserve(body: ProductionPlanMaterialReservationRequest): Observable<ProductionPlanMaterialReservationDto> {
		return this.http.post<ApiResponse<ProductionPlanMaterialReservationDto>>(this.baseUrl + '/reserve', body).pipe(map(res => res.data));
	}
}

@Injectable({ providedIn: 'root' })
export class ProductionPlanMaterialReservationDetailApiService extends CrudApiService<ProductionPlanMaterialReservationDetailDto, ProductionPlanMaterialReservationDetailRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/production-plan/material-reservation/details`;
}
//#endregion

//#region Production Schedule
@Injectable({ providedIn: 'root' })
export class ProductionScheduleApiService extends CrudApiService<ProductionScheduleDto, ProductionScheduleRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/production-schedule`;
}

@Injectable({ providedIn: 'root' })
export class ProductionScheduleDetailApiService extends CrudApiService<ProductionScheduleDetailDto, ProductionScheduleDetailRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/production-schedule/details`;
}
//#endregion

//#region Production Task
@Injectable({ providedIn: 'root' })
export class ProductionTaskApiService extends CrudApiService<ProductionTaskDto, ProductionTaskRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/production-task`;
}

@Injectable({ providedIn: 'root' })
export class ProductionTaskAssignmentApiService extends CrudApiService<ProductionTaskAssignmentDto, ProductionTaskAssignmentRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/production-task/assignments`;
}

@Injectable({ providedIn: 'root' })
export class ProductionTaskExecutionApiService extends CrudApiService<ProductionTaskExecutionDto, ProductionTaskExecutionRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/production-task/executions`;

	createRange(body: ProductionTaskExecutionRequest[]): Observable<ProductionTaskExecutionDto[]> {
		return this.http.post<ApiResponse<ProductionTaskExecutionDto[]>>(this.baseUrl + '/create-range', body).pipe(map(res => res.data));
	}
}

@Injectable({ providedIn: 'root' })
export class ProductionTaskResultApiService extends CrudApiService<ProductionTaskResultDto, ProductionTaskResultRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/production-task/results`;

	createRange(body: ProductionTaskResultRequest[]): Observable<ProductionTaskResultDto[]> {
		return this.http.post<ApiResponse<ProductionTaskResultDto[]>>(this.baseUrl + '/create-range', body).pipe(map(res => res.data));
	}
}
//#endregion