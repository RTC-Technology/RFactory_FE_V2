
//#region Dto

export interface QualitySpecificationDto {
    id: number;
    specificationCode: string;
    specificationName: string;
    version: string;
    inspectionType: number;
    status: number;
    effectiveFrom?: string | null;
    effectiveTo?: string | null;
    remark?: string | null;
}

export interface QualitySpecificationItemDto {
    id: number;
    qualitySpecificationId?: number | null;
    sequenceNo: number;
    parameterCode: string;
    parameterName: string;
    unitId?: number | null;
    targetValue?: string | null;
    minValue?: number | null;
    maxValue?: number | null;
    isRequired?: boolean | null;
    remark?: string | null;
}

export interface QualitySpecificationProductDto {
    id: number;
    qualitySpecificationId?: number | null;
    productId?: number | null;
}

export interface InspectionPlanDto {
    id: number;
    planCode: string;
    planName: string;
    productId: number;
    routingId: number;
    qualitySpecificationId: number
    inspectionType: number;
    version: string;
    status: number;
    effectiveFrom?: string | null;
    effectiveTo?: string | null;
    approvedBy?: number | null;
    approvedAt?: string | null;
    remark?: string | null;
    samplingPlanId?: number | null;
}

export interface InspectionItemDto {
    id: number;
    inspectionPlanId?: number | null;
    qualitySpecificationItemId: number;
    sequenceNo: number;
    inspectionMethod: string;
    sampleSize?: number | null;
    frequency: string;
    isRequired: boolean;
    remark?: string | null;
}

export interface InspectionExecutionDto {
    id: number;
    executionNo: string;
    inspectionPlanId?: number | null;
    productId: number;
    lotNo?: string | null;
    serialNo?: string | null;
    productionOrderId?: number | null;
    inspectionRequestId?: number | null;
    inspectionRequestNo?: string | null;
    productionOrderOperationId?: number | null;
    suggestedRequestStatus?: number | null;
    suggestedRequestStatusReason?: string | null;
    inspectionType: number;
    status: number;
    sampleSize?: number | null;
    startedAt?: string | null;
    completedAt?: string | null;
    inspectorId?: number | null;
    remark?: string | null;
    /** Số lượng đã kiểm tra chất lượng (Guide #8) — cơ sở để lập phiếu nhập kho. */
    inspectedQuantity?: number | null;
    /** Đồng ý nhập kho: `true` = đạt, `false` = không đạt, `null` = chưa kết luận. */
    approvedForWarehouse?: boolean | null;
}

export interface LinkedInspectionExecutionSummaryDto {
    id: number;
    executionNo: string;
    inspectionType: number;
    status: number;
    lotNo?: string | null;
    sampleSize?: number | null;
    startedAt?: string | null;
    completedAt?: string | null;
}

export interface QualityInspectionRequestDto {
    id: number;
    createdDate: string;
    createdBy: string;
    updatedDate?: string | null;
    updatedBy?: string | null;

    requestNo: string;
    requestDate: string;
    status: number;
    statusName: string;

    inspectionPurpose: number;
    inspectionPurposeName: string;
    inspectionObject: number;
    inspectionObjectName: string;

    productionOrderId?: number | null;
    productionOrderNo?: string | null;
    productionOrderOperationId?: number | null;
    operationName?: string | null;
    statisticTicketNo?: string | null;

    outsourcingOrderNo?: string | null;
    outsourcingSupplierName?: string | null;

    productId?: number | null;
    productCode?: string | null;
    productName?: string | null;
    productionDeadline?: string | null;
    lotNo?: string | null;
    expiryDate?: string | null;

    requesterId?: number | null;
    requesterName?: string | null;
    requestingDepartmentId?: number | null;
    requestingDepartmentName?: string | null;
    assigneeId?: number | null;
    assigneeName?: string | null;
    inspectionDueDate: string;
    priority: number;
    priorityName: string;

    requestedQuantity: number;
    unitId?: number | null;
    unitName?: string | null;
    baseUnitId?: number | null;
    baseUnitName?: string | null;
    conversionRate: number;
    conversionFormula?: string | null;
    convertedQuantity: number;

    allowMultipleExecutions: boolean;
    description?: string | null;
    references: string[];

    executionCount: number;
    activeExecutionCount: number;
    completedExecutionCount: number;
    suggestedStatus?: number | null;
    suggestedStatusReason?: string | null;
    executions: LinkedInspectionExecutionSummaryDto[];
}

export interface QualityInspectionRequestFilter {
    keyword?: string;
    status?: number | null;
    inspectionPurpose?: number | null;
    inspectionObject?: number | null;
    requestingDepartmentId?: number | null;
    fromDate?: string;
    toDate?: string;
}

export interface QualityInspectionRequestStatusCounts {
    all: number;
    pending: number;
    inProgress: number;
    completed: number;
    cancelled: number;
}

export interface QualityInspectionRequestSaveRequest {
    requestNo?: string | null;
    requestDate: string;
    status: number;
    inspectionPurpose: number;
    inspectionObject: number;
    productionOrderId?: number | null;
    productionOrderNo?: string | null;
    productionOrderOperationId?: number | null;
    operationName?: string | null;
    statisticTicketNo?: string | null;
    outsourcingOrderNo?: string | null;
    outsourcingSupplierName?: string | null;
    productId?: number | null;
    productCode?: string | null;
    productName?: string | null;
    productionDeadline?: string | null;
    lotNo?: string | null;
    expiryDate?: string | null;
    requesterId?: number | null;
    requesterName?: string | null;
    requestingDepartmentId?: number | null;
    requestingDepartmentName?: string | null;
    assigneeId?: number | null;
    assigneeName?: string | null;
    inspectionDueDate: string;
    priority: number;
    requestedQuantity: number;
    unitId?: number | null;
    unitName?: string | null;
    baseUnitId?: number | null;
    baseUnitName?: string | null;
    conversionRate?: number | null;
    conversionFormula?: string | null;
    convertedQuantity?: number | null;
    allowMultipleExecutions: boolean;
    description?: string | null;
    references?: string[];
}

export interface CreateExecutionFromInspectionRequestDto {
    executionNo?: string | null;
    inspectionPlanId?: number | null;
    inspectionType?: number | null;
    sampleSize?: number | null;
    lotNo?: string | null;
    serialNo?: string | null;
    inspectorId?: number | null;
    status?: number;
    remark?: string | null;
}

export interface CreateExecutionFromRequestResultDto {
    execution: InspectionExecutionDto;
    suggestedRequestStatus?: number | null;
    suggestedStatusReason?: string | null;
}

export interface InspectionResultDto {
    id: number;
    inspectionExecutionId?: number | null;
    inspectionItemId: number;
    sampleNo?: number | null;
    actualValue: string;
    numericValue?: number | null;
    textValue?: string | null;
    booleanValue?: boolean | null;
    result: number;
    defectId?: number | null;
    inspectionTime?: string | null;
    inspectorId?: number | null;
    remark?: string | null;
}


export interface DefectDto {
    id: number;
    defectGroupId?: number | null;
    defectCode?: string | null;
    defectName?: string | null;
    shortName?: string | null;
    description?: string | null;
    severity?: number | null;
    sortOrder?: number | null;
    isActive?: boolean | null;
}

export interface DefectGroupDto {
    id: number;
    groupCode?: string | null;
    groupName?: string | null;
    shortName?: string | null;
    description?: string | null;
    sortOrder?: number | null;
    isActive?: boolean | null;
}

export interface SamplingPlanDto {
    id: number;
    samplingPlanCode: string;
    samplingPlanName: string;
    description?: string | null;
    samplingMethod?: number | null;
    inspectionLevel?: string | null;
    aqlValue?: number | null;
    frequencyType?: number | null;
    frequencyValue?: number | null;
    status: number;
    effectiveFrom?: string | null;
    effectiveTo?: string | null;
    remark?: string | null;
}

export interface SamplingPlanRuleDto {
    id: number;
    samplingPlanId?: number | null;
    lotSizeFrom?: number | null;
    lotSizeTo?: number | null;
    sampleSize?: number | null;
    acceptanceNumber?: number | null;
    rejectionNumber?: number | null;
    sortOrder: number;
}
//#endregion

//#region Request
export type QualitySpecificationRequest = Omit<QualitySpecificationDto, 'id'> & {
    qualitySpecificationItems?: QualitySpecificationItemRequest[] | null;
    qualitySpecificationProducts?: QualitySpecificationProductRequest[] | null;
};
export type QualitySpecificationItemRequest = Omit<QualitySpecificationItemDto, 'id'>;
export type QualitySpecificationProductRequest = Omit<QualitySpecificationProductDto, 'id'>;


export type InspectionPlanRequest = Omit<InspectionPlanDto, 'id'> & {
    inspectionItems?: InspectionItemRequest[] | null;
};
export type InspectionItemRequest = Omit<InspectionItemDto, 'id'>;
export type InspectionExecutionRequest = Omit<InspectionExecutionDto, 'id'> & {
    inspectionResults?: InspectionResultRequest[] | null;
};
export type InspectionResultRequest = Omit<InspectionResultDto, 'id'>;

export type DefectRequest = Omit<DefectDto, 'id'>;
export type DefectGroupRequest = Omit<DefectGroupDto, 'id'>;

export type SamplingPlanRequest = Omit<SamplingPlanDto, 'id'> & {
    samplingPlanRules?: SamplingPlanRuleRequest[] | null;
};
export type SamplingPlanRuleRequest = Omit<SamplingPlanRuleDto, 'id'>;

//#endregion

//#region Enum
export const QUALITY_INSPECTION_TYPES = [
    { labelKey: 'qualitySpecification.inspectionType.iqc', value: 1 },
    { labelKey: 'qualitySpecification.inspectionType.ipqc', value: 2 },
    { labelKey: 'qualitySpecification.inspectionType.oqc', value: 3 },
    { labelKey: 'qualitySpecification.inspectionType.fqc', value: 4 },
];

export const QUALITY_STATUSES = [
    { labelKey: 'qualitySpecification.status.draft', value: 1 },
    { labelKey: 'qualitySpecification.status.pendingApproval', value: 2 },
    { labelKey: 'qualitySpecification.status.approval', value: 3 },
    { labelKey: 'qualitySpecification.status.active', value: 4 },
    { labelKey: 'qualitySpecification.status.inactive', value: 5 },
    { labelKey: 'qualitySpecification.status.expired', value: 6 },
    { labelKey: 'qualitySpecification.status.cancelled', value: 7 },
];

export const INSPECTION_PLAN_TYPES = [
    { labelKey: 'inspectionPlan.type.iqc', value: 1 },
    { labelKey: 'inspectionPlan.type.ipqc', value: 2 },
    { labelKey: 'inspectionPlan.type.oqc', value: 3 },
    { labelKey: 'inspectionPlan.type.fqc', value: 4 },
];

export const INSPECTION_PLAN_STATUSES = [
    { labelKey: 'inspectionPlan.status.draft', value: 1 },
    { labelKey: 'inspectionPlan.status.pendingApproval', value: 2 },
    { labelKey: 'inspectionPlan.status.approval', value: 3 },
    { labelKey: 'inspectionPlan.status.active', value: 4 },
    { labelKey: 'inspectionPlan.status.inactive', value: 5 },
    { labelKey: 'inspectionPlan.status.expired', value: 6 },
    { labelKey: 'inspectionPlan.status.cancelled', value: 7 },
];

export const INSPECTION_EXECUTION_TYPE = [
    { labelKey: 'inspectionExecution.type.iqc', value: 1 },
    { labelKey: 'inspectionExecution.type.ipqc', value: 2 },
    { labelKey: 'inspectionExecution.type.oqc', value: 3 },
    { labelKey: 'inspectionExecution.type.fqc', value: 4 },
];

export const INSPECTION_EXECUTION_STATUSES = [
    { labelKey: 'inspectionExecution.status.pending', value: 1 },
    { labelKey: 'inspectionExecution.status.inProgress', value: 2 },
    { labelKey: 'inspectionExecution.status.passed', value: 3 },
    { labelKey: 'inspectionExecution.status.failed', value: 4 },
    { labelKey: 'inspectionExecution.status.partiallyPassed', value: 5 },
    { labelKey: 'inspectionExecution.status.cancelled', value: 6 },
];

/**
 * Bản sao của `ProductionQcStatus.IsApprovedForWarehouse` bên backend: cờ do người kiểm tra
 * bật là quyết định cuối cùng, nếu chưa bật thì phiếu Đạt (3) / Đạt một phần (5) mặc định
 * được phép nhập kho. Dùng để lọc danh sách phiếu kiểm tra trên màn hình Nhập kho — quyền
 * quyết định thật vẫn nằm ở `canCreateReceipt` do server trả về.
 */
export function isApprovedForWarehouse(execution?: { status?: number | null; approvedForWarehouse?: boolean | null } | null): boolean {
    if (!execution) return false;
    if (execution.approvedForWarehouse != null) return execution.approvedForWarehouse;
    return execution.status === 3 || execution.status === 5;
}

export const INSPECTION_RESULTS = [
    { labelKey: 'inspectionResults.result.pending', value: 1, severity: 'info' as const },
    { labelKey: 'inspectionResults.result.pass', value: 2, severity: 'success' as const },
    { labelKey: 'inspectionResults.result.fail', value: 3, severity: 'danger' as const },
    { labelKey: 'inspectionResults.result.na', value: 4, severity: 'secondary' as const },
];

export function inspectionResultOf(status?: number | null) {
    return INSPECTION_RESULTS.find(s => s.value === status);
}

export const DEFECT_SEVERITY = [
    { labelKey: 'defect.severity.minor', value: 1, severity: 'secondary' as const },
    { labelKey: 'defect.severity.major', value: 2, severity: 'warn' as const },
    { labelKey: 'defect.severity.critical', value: 3, severity: 'danger' as const },
];

export function defectSeverityOf(severity?: number | null) {
    return DEFECT_SEVERITY.find(s => s.value === severity);
}


export const SAMPLING_PLAN_METHODS = [
    { labelKey: 'samplingPlan.samplingMethod.fixedQuantity', value: 1 },
    { labelKey: 'samplingPlan.samplingMethod.percentage', value: 2 },
    { labelKey: 'samplingPlan.samplingMethod.lotSizeBased', value: 3 },
    { labelKey: 'samplingPlan.samplingMethod.aql', value: 4 },
    { labelKey: 'samplingPlan.samplingMethod.100Percent', value: 5 },
];

export const SAMPLING_PLAN_LEVELS = [
    { labelKey: 'samplingPlan.inspectionLevel.levelI', value: 'I' },
    { labelKey: 'samplingPlan.inspectionLevel.levelII', value: 'II' },
    { labelKey: 'samplingPlan.inspectionLevel.levelIII', value: 'III' },
];

export const SAMPLING_PLAN_FREQUENCY_TYPES = [
    { labelKey: 'samplingPlan.frequencyType.perLot', value: 1 },
    { labelKey: 'samplingPlan.frequencyType.perShift', value: 2 },
    { labelKey: 'samplingPlan.frequencyType.perHour', value: 3 },
    { labelKey: 'samplingPlan.frequencyType.perDay', value: 4 },
    { labelKey: 'samplingPlan.frequencyType.perQuantity', value: 5 },
    { labelKey: 'samplingPlan.frequencyType.firstPiece', value: 6 },
    { labelKey: 'samplingPlan.frequencyType.lastPiece', value: 7 },
    { labelKey: 'samplingPlan.frequencyType.periodic', value: 8 },
];

export const SAMPLING_PLAN_STATUSES = [
    { labelKey: 'samplingPlan.status.draft', value: 1 },
    { labelKey: 'samplingPlan.status.pendingApproval', value: 2 },
    { labelKey: 'samplingPlan.status.approved', value: 3 },
    { labelKey: 'samplingPlan.status.active', value: 4 },
    { labelKey: 'samplingPlan.status.inactive', value: 5 },
    { labelKey: 'samplingPlan.status.expired', value: 6 },
    { labelKey: 'samplingPlan.status.cancelled', value: 7 },
];

export const INSPECTION_REQUEST_PURPOSES = [
    { labelKey: 'inspectionRequest.purpose.afterProduction', value: 1 },
    { labelKey: 'inspectionRequest.purpose.afterOutsourcing', value: 2 },
];

export const INSPECTION_REQUEST_OBJECTS = [
    { labelKey: 'inspectionRequest.object.finishedGood', value: 1 },
    { labelKey: 'inspectionRequest.object.operation', value: 2 },
];

export const INSPECTION_REQUEST_PRIORITIES = [
    { labelKey: 'inspectionRequest.priority.low', value: 1, severity: 'secondary' as const },
    { labelKey: 'inspectionRequest.priority.medium', value: 2, severity: 'warn' as const },
    { labelKey: 'inspectionRequest.priority.high', value: 3, severity: 'danger' as const },
];

export const INSPECTION_REQUEST_STATUSES = [
    { labelKey: 'inspectionRequest.status.pending', value: 1, severity: 'secondary' as const },
    { labelKey: 'inspectionRequest.status.inProgress', value: 2, severity: 'warn' as const },
    { labelKey: 'inspectionRequest.status.completed', value: 3, severity: 'success' as const },
    { labelKey: 'inspectionRequest.status.cancelled', value: 4, severity: 'danger' as const },
];

export function inspectionRequestStatusOf(status?: number | null) {
    return INSPECTION_REQUEST_STATUSES.find(s => s.value === status);
}

export function inspectionRequestPriorityOf(priority?: number | null) {
    return INSPECTION_REQUEST_PRIORITIES.find(p => p.value === priority);
}
//#endregion


