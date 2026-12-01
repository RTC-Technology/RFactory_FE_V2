import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import { CrudApiService } from './crud-api.service';
import { ApiResponse } from '../../domain/models/api-response.model';
import {
	CreateExecutionFromInspectionRequestDto,
	CreateExecutionFromRequestResultDto,
	DefectDto,
	DefectGroupDto,
	DefectGroupRequest,
	DefectRequest,
	InspectionExecutionDto,
	InspectionExecutionRequest,
	InspectionItemDto,
	InspectionItemRequest,
	InspectionPlanDto,
	InspectionPlanRequest,
	InspectionResultDto,
	InspectionResultRequest,
	QualityInspectionRequestDto,
	QualityInspectionRequestFilter,
	QualityInspectionRequestSaveRequest,
	QualityInspectionRequestStatusCounts,
	QualitySpecificationDto,
	QualitySpecificationItemDto,
	QualitySpecificationItemRequest,
	QualitySpecificationProductDto,
	QualitySpecificationProductRequest,
	QualitySpecificationRequest,
	SamplingPlanDto,
	SamplingPlanRequest,
	SamplingPlanRuleDto,
	SamplingPlanRuleRequest,
} from '../../domain/models/quality.model';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class QualitySpecificationApiService extends CrudApiService<QualitySpecificationDto, QualitySpecificationRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/quality/spec`;
}

@Injectable({ providedIn: 'root' })
export class QualitySpecificationItemApiService extends CrudApiService<QualitySpecificationItemDto, QualitySpecificationItemRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/quality/spec/items`;
}

@Injectable({ providedIn: 'root' })
export class QualitySpecificationProductApiService extends CrudApiService<QualitySpecificationProductDto, QualitySpecificationProductRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/quality/spec/products`;
}

@Injectable({ providedIn: 'root' })
export class InspectionPlanApiService extends CrudApiService<InspectionPlanDto, InspectionPlanRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/inspection/plans`;
}

@Injectable({ providedIn: 'root' })
export class InspectionItemApiService extends CrudApiService<InspectionItemDto, InspectionItemRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/inspection/items`;
}

@Injectable({ providedIn: 'root' })
export class InspectionExecutionApiService extends CrudApiService<InspectionExecutionDto, InspectionExecutionRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/inspection/executions`;

	exportExcel(inspectionPlanId?: number | null, executionId?: number | null): Observable<Blob> {
		let params = new HttpParams();
		if (inspectionPlanId != null && inspectionPlanId > 0) {
			params = params.set('inspectionPlanId', inspectionPlanId.toString());
		}
		if (executionId != null && executionId > 0) {
			params = params.set('executionId', executionId.toString());
		}
		return this.http.get(`${this.baseUrl}/export`, { params, responseType: 'blob' });
	}
}

@Injectable({ providedIn: 'root' })
export class InspectionResultApiService extends CrudApiService<InspectionResultDto, InspectionResultRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/inspection/results`;
}

@Injectable({ providedIn: 'root' })
export class DefectApiService extends CrudApiService<DefectDto, DefectRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/quality/defects`;
}

@Injectable({ providedIn: 'root' })
export class DefectGroupApiService extends CrudApiService<DefectGroupDto, DefectGroupRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/quality/defect/groups`;
}

@Injectable({ providedIn: 'root' })
export class SamplingPlanApiService extends CrudApiService<SamplingPlanDto, SamplingPlanRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/quality/sampling-plans`;
}

@Injectable({ providedIn: 'root' })
export class SamplingPlanRuleApiService extends CrudApiService<SamplingPlanRuleDto, SamplingPlanRuleRequest> {
	protected readonly baseUrl = `${environment.apiUrl}/quality/sampling-plan/rules`;
}

@Injectable({ providedIn: 'root' })
export class QualityInspectionRequestApiService {
	private readonly http = inject(HttpClient);
	private readonly baseUrl = `${environment.apiUrl}/inspection/requests`;

	readonly items = signal<QualityInspectionRequestDto[]>([]);
	readonly loading = signal(false);

	load(filter?: QualityInspectionRequestFilter): Observable<QualityInspectionRequestDto[]> {
		this.loading.set(true);
		const params = this._buildParams(filter, true);
		return this.http.get<ApiResponse<QualityInspectionRequestDto[]>>(this.baseUrl, { params }).pipe(
			map(res => res.data ?? []),
			tap({
				next: data => {
					this.items.set(data);
					this.loading.set(false);
				},
				error: () => this.loading.set(false),
			}),
		);
	}

	getStatusCounts(filter?: QualityInspectionRequestFilter): Observable<QualityInspectionRequestStatusCounts> {
		const params = this._buildParams(filter, false);
		return this.http
			.get<ApiResponse<QualityInspectionRequestStatusCounts>>(`${this.baseUrl}/status-counts`, { params })
			.pipe(map(res => res.data));
	}

	getNextCode(): Observable<string> {
		return this.http.get<ApiResponse<string>>(`${this.baseUrl}/next-code`).pipe(map(res => res.data));
	}

	getById(id: number): Observable<QualityInspectionRequestDto> {
		return this.http
			.get<ApiResponse<QualityInspectionRequestDto>>(`${this.baseUrl}/${id}`)
			.pipe(map(res => res.data));
	}

	create(body: QualityInspectionRequestSaveRequest): Observable<QualityInspectionRequestDto> {
		return this.http
			.post<ApiResponse<QualityInspectionRequestDto>>(this.baseUrl, body)
			.pipe(map(res => res.data));
	}

	update(id: number, body: QualityInspectionRequestSaveRequest): Observable<QualityInspectionRequestDto> {
		return this.http
			.put<ApiResponse<QualityInspectionRequestDto>>(`${this.baseUrl}/${id}`, body)
			.pipe(map(res => res.data));
	}

	remove(id: number): Observable<boolean> {
		return this.http
			.delete<ApiResponse<boolean>>(`${this.baseUrl}/${id}`)
			.pipe(map(res => res.data ?? true));
	}

	changeStatus(id: number, status: number, remark?: string): Observable<QualityInspectionRequestDto> {
		return this.http
			.put<ApiResponse<QualityInspectionRequestDto>>(`${this.baseUrl}/${id}/status`, { status, remark })
			.pipe(map(res => res.data));
	}

	createExecution(id: number, body: CreateExecutionFromInspectionRequestDto): Observable<CreateExecutionFromRequestResultDto> {
		return this.http
			.post<ApiResponse<CreateExecutionFromRequestResultDto>>(`${this.baseUrl}/${id}/executions`, body)
			.pipe(map(res => res.data));
	}

	exportExcel(filter?: QualityInspectionRequestFilter): Observable<Blob> {
		const params = this._buildParams(filter, true);
		return this.http.get(`${this.baseUrl}/export`, { params, responseType: 'blob' });
	}

	exportDetailExcel(id: number): Observable<Blob> {
		return this.http.get(`${this.baseUrl}/${id}/export`, { responseType: 'blob' });
	}

	private _buildParams(filter?: QualityInspectionRequestFilter, includeStatus = true): HttpParams {
		let params = new HttpParams();
		if (!filter) return params;
		if (filter.keyword) params = params.set('keyword', filter.keyword);
		if (includeStatus && filter.status != null) params = params.set('status', filter.status.toString());
		if (filter.inspectionPurpose != null) params = params.set('inspectionPurpose', filter.inspectionPurpose.toString());
		if (filter.inspectionObject != null) params = params.set('inspectionObject', filter.inspectionObject.toString());
		if (filter.requestingDepartmentId != null) params = params.set('requestingDepartmentId', filter.requestingDepartmentId.toString());
		if (filter.fromDate) params = params.set('fromDate', filter.fromDate);
		if (filter.toDate) params = params.set('toDate', filter.toDate);
		return params;
	}
}

export function triggerExcelDownload(blob: Blob, fileName: string): void {
	const url = URL.createObjectURL(blob);
	const link = document.createElement('a');
	link.href = url;
	link.download = fileName;
	document.body.appendChild(link);
	link.click();
	document.body.removeChild(link);
	URL.revokeObjectURL(url);
}
