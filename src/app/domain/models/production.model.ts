//#region Sale Order
export interface SalesOrderDto {
    id: number;
    orderNo: string;
    customerId: number;
    parentId?: number | null;
    orderDate: string;
    expectedDeliveryDate?: string | null;
    orderType: number;
    status: number;
    executionStatus: number;
    revenueStatus: number;
    currencyId?: number | null;
    exchangeRate: number;
    totalAmount: number;
    discountAmount: number;
    paidAmount: number;
    outstandingAmount: number;
    paymentTermDays?: number | null;
    paymentDueDate?: string | null;
    opportunityId?: number | null;
    campaignId?: number | null;
    quotationId?: number | null;
    description?: string | null;
}

export interface SalesOrderItemDto {
    id: number;
    salesOrderId?: number | null;
    productId: number;
    productName: string;
    unitId?: number | null;
    warehouseId?: number | null;
    orderedQuantity: number;
    deliveredQuantity?: number | null;
    cancelledQuantity?: number | null;
    unitPrice: number;
    amount: number;
    discountPercent: number;
    discountAmount: number;
    taxPercent: number;
    taxAmount: number;
    totalAmount: number;
    expectedDeliveryDate?: string | null;
    description?: string | null;
}

export interface SalesOrderPaymentScheduleDto {
    id: number;
    salesOrderId?: number | null;
    scheduleNo: number;
    scheduleName: string;
    paymentPercent: number;
    paymentAmount: number;
    dueDate?: string | null;
    paidAmount?: number | null;
    status: number;
    description?: string | null;
}

export type SalesOrderRequest = Omit<SalesOrderDto, 'id'> & {
    salesOrderItems?: SalesOrderItemRequest[] | null;
    salesOrderPaymentSchedules?: SalesOrderPaymentScheduleRequest[] | null;
};
export type SalesOrderItemRequest = Omit<SalesOrderItemDto, 'id'>;
export type SalesOrderPaymentScheduleRequest = Omit<SalesOrderPaymentScheduleDto, 'id'>;

export const SALES_ORDER_TYPES = [
    { labelKey: 'salesOrder.type.standard', value: 1 },
    { labelKey: 'salesOrder.type.additional', value: 2 },
    { labelKey: 'salesOrder.type.adjustment', value: 3 },
    { labelKey: 'salesOrder.type.scheduledDelivery', value: 4 },
];

export const SALES_ORDER_STATUSES = [
    { labelKey: 'salesOrder.status.draft', value: 1, severity: 'secondary' as const },
    { labelKey: 'salesOrder.status.confirmed', value: 2, severity: 'success' as const },
    { labelKey: 'salesOrder.status.inProgress', value: 3, severity: 'warn' as const },
    { labelKey: 'salesOrder.status.partiallyCompleted', value: 4, severity: 'warn' as const },
    { labelKey: 'salesOrder.status.completed', value: 5, severity: 'success' as const },
    { labelKey: 'salesOrder.status.cancelled', value: 6, severity: 'danger' as const },
    { labelKey: 'salesOrder.status.closed', value: 7, severity: 'contrast' as const },
];

export const SALES_ORDER_EXECUTION_STATUSES = [
    { labelKey: 'salesOrder.executionStatus.notStarted', value: 1 },
    { labelKey: 'salesOrder.executionStatus.inProgress', value: 2 },
    { labelKey: 'salesOrder.executionStatus.partiallyCompleted', value: 3 },
    { labelKey: 'salesOrder.executionStatus.completed', value: 4 },
    { labelKey: 'salesOrder.executionStatus.cancelled', value: 5 },
];

export const SALES_ORDER_REVENUE_STATUSES = [
    { labelKey: 'salesOrder.revenueStatus.notRecognized', value: 1 },
    { labelKey: 'salesOrder.revenueStatus.partiallyRecognized', value: 2 },
    { labelKey: 'salesOrder.revenueStatus.fullyRecognized', value: 3 },
    { labelKey: 'salesOrder.revenueStatus.cancelled', value: 4 },
];

export const SALES_ORDER_PAYMENT_SCHEDULE_STATUSES = [
    { labelKey: 'salesOrderPaymentSchedule.status.pending', value: 1 },
    { labelKey: 'salesOrderPaymentSchedule.status.due', value: 2 },
    { labelKey: 'salesOrderPaymentSchedule.status.partiallyPaid', value: 3 },
    { labelKey: 'salesOrderPaymentSchedule.status.paid', value: 4 },
    { labelKey: 'salesOrderPaymentSchedule.status.overdue', value: 5 },
    { labelKey: 'salesOrderPaymentSchedule.status.cancelled', value: 6 },
];

export const SALES_ORDER_PAYMENT_SCHEDULE_STATUSES_ENUM = {
    PENDING: 1,
    DUE: 2,
    PARTIALLY_PAID: 3,
    PAID: 4,
    OVERDUE: 5,
    CANCELLED: 6,
};

// Helper functions
export function getSalesOrderStatusOf(value: number) {
    return SALES_ORDER_STATUSES.find(x => x.value === value);
}

export interface SaleOrderOption {
    value: number;
    label: string;
    code: string;
    name: string;
    date: string;
    statusLabel: string;
    statusSeverity: 'secondary' | 'success ' | 'warn' | 'warn' | 'success' | 'danger' | 'contrast' | undefined;
}

export interface SaleOrderItemOption {
    value: number;
    label: string;
    productId: number;
    productCode: string;
    productName: string;
    unit: string;
    quantity: number; // = orderedQuantity - deliveredQuantity - cancelledQuantity 
}

//#endregion

//#region Production Request
export interface ProductionRequestDto {
    id: number;
    requestNo: string;
    salesOrderId?: number | null;
    salesOrderNo?: string | null;
    customerId?: number | null;
    requestDate: string;
    requiredDate: string;
    receiptMaterialDate: string;
    priority: number;
    status: number;
    description?: string | null;
    remark?: string | null;
    productionRequestItems?: ProductionRequestItemDto[] | null;
}

export interface ProductionRequestItemDto {
    id: number;
    productionRequestId?: number | null;
    salesOrderItemId?: number | null;
    productId: number;
    productCode?: string | null;
    productName?: string | null;
    unitId?: number | null;
    requestedQuantity: number;
    plannedQuantity: number;
    producedQuantity: number;
    requiredDate?: string | null;
    status: number;
    sortOrder: number;
    productionOrderNo?: string | null;
    remark?: string | null;
}

export type ProductionRequestRequest = Omit<ProductionRequestDto, 'id'> & {
    productionRequestItems?: ProductionRequestItemRequest[] | null;
};
export type ProductionRequestItemRequest = Omit<ProductionRequestItemDto, 'id'>;

// Enums
export enum PRODUCTION_REQUEST_PRIORITY_ENUM {
    URGENT = 1,
    HIGH = 2,
    NORMAL = 3,
    LOW = 4,
}

export enum PRODUCTION_REQUEST_STATUS_ENUM {
    DRAFT = 1,
    PENDING_APPROVAL = 2,
    APPROVED = 3,
    REJECTED = 4,
    CANCELLED = 5,
    CLOSED = 6,
}

export enum PRODUCTION_REQUEST_ITEM_STATUS_ENUM {
    PENDING = 1,
    PARTIALLY_PLANNED = 2,
    PLANNED = 3,
    IN_PROGRESS = 4,
    COMPLETED = 5,
    CANCELLED = 6,
}

// Status & Priority Select Options
export const PRODUCTION_REQUEST_PRIORITIES = [
    { labelKey: 'productionRequest.priority.urgent', value: 1, severity: 'danger' as const },
    { labelKey: 'productionRequest.priority.high', value: 2, severity: 'warn' as const },
    { labelKey: 'productionRequest.priority.normal', value: 3, severity: 'info' as const },
    { labelKey: 'productionRequest.priority.low', value: 4, severity: 'secondary' as const },
];

export const PRODUCTION_REQUEST_STATUSES = [
    { labelKey: 'productionRequest.status.draft', value: 1, severity: 'secondary' as const },
    { labelKey: 'productionRequest.status.pendingApproval', value: 2, severity: 'warn' as const },
    { labelKey: 'productionRequest.status.approved', value: 3, severity: 'success' as const },
    { labelKey: 'productionRequest.status.rejected', value: 4, severity: 'danger' as const },
    { labelKey: 'productionRequest.status.cancelled', value: 5, severity: 'danger' as const },
    { labelKey: 'productionRequest.status.closed', value: 6, severity: 'contrast' as const },
];

export const PRODUCTION_REQUEST_STATUSES_ENUM = {
    DRAFT: 1,
    PENDING_APPROVAL: 2,
    APPROVED: 3,
    REJECTED: 4,
    CANCELLED: 5,
    CLOSED: 6,
};

export const PRODUCTION_REQUEST_ITEM_STATUSES = [
    { labelKey: 'productionRequestItem.status.pending', value: 1, severity: 'secondary' as const },
    { labelKey: 'productionRequestItem.status.partiallyPlanned', value: 2, severity: 'info' as const },
    { labelKey: 'productionRequestItem.status.planned', value: 3, severity: 'warn' as const },
    { labelKey: 'productionRequestItem.status.inProgress', value: 4, severity: 'warn' as const },
    { labelKey: 'productionRequestItem.status.completed', value: 5, severity: 'success' as const },
    { labelKey: 'productionRequestItem.status.cancelled', value: 6, severity: 'danger' as const },
];

export const PRODUCTION_REQUEST_ITEM_STATUSES_ENUM = {
    PENDING: 1,
    PARTIALLY_PLANNED: 2,
    PLANNED: 3,
    IN_PROGRESS: 4,
    COMPLETED: 5,
    CANCELLED: 6,
};

// Helper functions
export function getProductionRequestStatusOf(value: number) {
    return PRODUCTION_REQUEST_STATUSES.find(x => x.value === value);
}

export function getProductionRequestPriorityOf(value: number) {
    return PRODUCTION_REQUEST_PRIORITIES.find(s => s.value === value);
}

export function getProductionRequestItemStatusOf(value: number) {
    return PRODUCTION_REQUEST_ITEM_STATUSES.find(s => s.value === value);
}

export interface ProductionRequestOption {
    value: number;
    label: string;
    code: string;
    name: string;
    requiredDate: string;
    statusLabel: string;
    statusSeverity: 'secondary' | 'warn' | 'success' | 'danger' | 'danger' | 'contrast' | undefined;
    priorityLabel: string;
    prioritySeverity: 'danger' | 'warn' | 'info' | 'secondary' | undefined;
}

export interface ProductionRequestItemOption {
    value: number;
    label: string;
    productId: number;
    productCode: string;
    productName: string;
    unit: string;
    quantity: number; // = Planned quantity
    requiredDate: string;
    statusLabel: string;
    statusSeverity: 'secondary' | 'info' | 'warn' | 'warn' | 'success' | 'danger' | undefined;
}

//#endregion


//#region Production Plan
export interface ProductionPlanDto {
    id: number;
    planNo: string;
    planName: string;
    planType?: number | null;
    factoryId?: number | null;
    planDate: string;
    startDate: string;
    endDate?: string | null;
    priority?: number | null;
    status?: number | null;
    fgstatus?: number | null;
    materialStatus?: number | null;
    description?: string | null;
    remark?: string | null;
}

export interface ProductionPlanDetailDto {
    id: number;
    productionPlanId: number;
    productId: number;
    unitId: number;
    grossDemandQty?: number | null;
    onHandQty?: number | null;
    reservedQty?: number | null;
    blockedQty?: number | null;
    availableQty?: number | null;
    allocatedFgqty?: number | null;
    plannedQty?: number | null;
    releasedQty?: number | null;
    producedQty?: number | null;
    remainingQty?: number | null;
    startDate?: string | null;
    endDate?: string | null;
    status?: number | null;
    remark?: string | null;
}

export interface ProductionPlanDemandDto {
    id: number;
    productionPlanDetailId: number;
    demandSourceType?: number | null;
    demandSourceId?: number | null;
    demandSourceDetailId?: number | null;
    demandNo?: string | null;
    demandQty: number;
    allocatedQty: number;
    remark?: string | null;
    productId: number;
}

export type ProductionPlanRequest = Omit<ProductionPlanDto, 'id'> & {
    productionPlanDetails?: ProductionPlanDetailRequest[] | null;
};

export type ProductionPlanDetailRequest = Omit<ProductionPlanDetailDto, 'id'> & {
    productionPlanDemands?: ProductionPlanDemandRequest[] | null;
};

export type ProductionPlanDemandRequest = Omit<ProductionPlanDemandDto, 'id'>;

// Enums
export enum PRODUCTION_PLAN_TYPE_ENUM {
    MTO = 1,
    MTS = 2,
    MIXED = 3,
    INTERNAL = 4,
}

export enum PRODUCTION_PLAN_PRIORITY_ENUM {
    URGENT = 1,
    HIGH = 2,
    NORMAL = 3,
    LOW = 4,
}

export enum PRODUCTION_PLAN_STATUS_ENUM {
    DRAFT = 1,
    CALCULATING = 2,
    CALCULATED = 3,
    PENDING_APPROVAL = 4,
    APPROVED = 5,
    IN_PROGRESS = 6,
    PARTIALLY_COMPLETED = 7,
    COMPLETED = 8,
    CANCELLED = 9,
}

export enum PRODUCTION_PLAN_CALCULATION_STATUS_ENUM {
    PROCESSING = 1,
    COMPLETED = 2,
    FAILED = 3,
    SUPERSEDED = 4,
}

export enum PRODUCTION_PLAN_FG_STATUS_ENUM {
    NOT_CHECKED = 1,
    AVAILABLE = 2,
    PARTIALLY_AVAILABLE = 3,
    UNAVAILABLE = 4,
}

export enum PRODUCTION_PLAN_MATERIAL_STATUS_ENUM {
    NOT_CALCULATED = 1,
    INSUFFICIENT = 2,
    PARTIALLY_AVAILABLE = 3,
    AVAILABLE = 4,
    RESERVED = 5,
    PARTIALLY_ISSUED = 6,
    FULLY_ISSUED = 7,
}

export enum PRODUCTION_PLAN_DETAIL_STATUS_ENUM {
    PENDING = 1,
    READY = 2,
    PARTIALLY_RELEASED = 3,
    FULLY_RELEASED = 4,
    IN_PROGRESS = 5,
    PARTIALLY_COMPLETED = 6,
    COMPLETED = 7,
    CANCELLED = 8,
}

export enum PRODUCTION_PLAN_DEMAND_SOURCE_TYPE_ENUM {
    PRODUCTION_REQUEST = 1,
    SALES_ORDER = 2,
    MTS = 3,
    INTERNAL = 4,
}

// Status & Priority Select Options
export const PRODUCTION_PLAN_TYPES = [
    { labelKey: 'productionPlan.type.mto', value: 1, severity: 'info' as const },
    { labelKey: 'productionPlan.type.mts', value: 2, severity: 'success' as const },
    { labelKey: 'productionPlan.type.mixed', value: 3, severity: 'warn' as const },
    { labelKey: 'productionPlan.type.internal', value: 4, severity: 'secondary' as const },
];

export const PRODUCTION_PLAN_PRIORITIES = [
    { labelKey: 'productionPlan.priority.urgent', value: 1, severity: 'danger' as const },
    { labelKey: 'productionPlan.priority.high', value: 2, severity: 'warn' as const },
    { labelKey: 'productionPlan.priority.normal', value: 3, severity: 'info' as const },
    { labelKey: 'productionPlan.priority.low', value: 4, severity: 'secondary' as const },
];

export const PRODUCTION_PLAN_STATUSES = [
    { labelKey: 'productionPlan.status.draft', value: 1, severity: 'secondary' as const },
    { labelKey: 'productionPlan.status.calculating', value: 2, severity: 'info' as const },
    { labelKey: 'productionPlan.status.calculated', value: 3, severity: 'info' as const },
    { labelKey: 'productionPlan.status.pendingApproval', value: 4, severity: 'warn' as const },
    { labelKey: 'productionPlan.status.approved', value: 5, severity: 'success' as const },
    { labelKey: 'productionPlan.status.inProgress', value: 6, severity: 'warn' as const },
    { labelKey: 'productionPlan.status.partiallyCompleted', value: 7, severity: 'info' as const },
    { labelKey: 'productionPlan.status.completed', value: 8, severity: 'success' as const },
    { labelKey: 'productionPlan.status.cancelled', value: 9, severity: 'danger' as const },
];

export const PRODUCTION_PLAN_CALCULATION_STATUSES = [
    { labelKey: 'productionPlanCalculation.status.processing', value: 1, severity: 'info' as const },
    { labelKey: 'productionPlanCalculation.status.completed', value: 2, severity: 'success' as const },
    { labelKey: 'productionPlanCalculation.status.failed', value: 3, severity: 'danger' as const },
    { labelKey: 'productionPlanCalculation.status.superseded', value: 4, severity: 'secondary' as const },
];

export const PRODUCTION_PLAN_FG_STATUSES = [
    { labelKey: 'productionPlan.fgStatus.notChecked', value: 1, severity: 'secondary' as const },
    { labelKey: 'productionPlan.fgStatus.available', value: 2, severity: 'success' as const },
    { labelKey: 'productionPlan.fgStatus.partiallyAvailable', value: 3, severity: 'warn' as const },
    { labelKey: 'productionPlan.fgStatus.unavailable', value: 4, severity: 'danger' as const },
];

export const PRODUCTION_PLAN_MATERIAL_STATUSES = [
    { labelKey: 'productionPlan.materialStatus.notCalculated', value: 1, severity: 'secondary' as const },
    { labelKey: 'productionPlan.materialStatus.insufficient', value: 2, severity: 'danger' as const },
    { labelKey: 'productionPlan.materialStatus.partiallyAvailable', value: 3, severity: 'warn' as const },
    { labelKey: 'productionPlan.materialStatus.available', value: 4, severity: 'success' as const },
    { labelKey: 'productionPlan.materialStatus.reserved', value: 5, severity: 'info' as const },
    { labelKey: 'productionPlan.materialStatus.partiallyIssued', value: 6, severity: 'warn' as const },
    { labelKey: 'productionPlan.materialStatus.fullyIssued', value: 7, severity: 'success' as const },
];

export const PRODUCTION_PLAN_DETAIL_STATUSES = [
    { labelKey: 'productionPlanDetail.status.pending', value: 1, severity: 'secondary' as const },
    { labelKey: 'productionPlanDetail.status.ready', value: 2, severity: 'info' as const },
    { labelKey: 'productionPlanDetail.status.partiallyReleased', value: 3, severity: 'warn' as const },
    { labelKey: 'productionPlanDetail.status.fullyReleased', value: 4, severity: 'info' as const },
    { labelKey: 'productionPlanDetail.status.inProgress', value: 5, severity: 'warn' as const },
    { labelKey: 'productionPlanDetail.status.partiallyCompleted', value: 6, severity: 'info' as const },
    { labelKey: 'productionPlanDetail.status.completed', value: 7, severity: 'success' as const },
    { labelKey: 'productionPlanDetail.status.cancelled', value: 8, severity: 'danger' as const },
];

export const PRODUCTION_PLAN_DEMAND_SOURCE_TYPES = [
    { labelKey: 'productionPlanDemand.sourceType.productionRequest', value: 1, severity: 'info' as const },
    { labelKey: 'productionPlanDemand.sourceType.salesOrder', value: 2, severity: 'success' as const },
    { labelKey: 'productionPlanDemand.sourceType.mts', value: 3, severity: 'warn' as const },
    { labelKey: 'productionPlanDemand.sourceType.internal', value: 4, severity: 'secondary' as const },
];

// Helper functions
export function getProductionPlanTypeOf(value: number) {
    return PRODUCTION_PLAN_TYPES.find(x => x.value === value);
}

export function getProductionPlanPriorityOf(value: number) {
    return PRODUCTION_PLAN_PRIORITIES.find(x => x.value === value);
}

export function getProductionPlanStatusOf(value: number) {
    return PRODUCTION_PLAN_STATUSES.find(x => x.value === value);
}

export function getProductionPlanFgStatusOf(value: number) {
    return PRODUCTION_PLAN_FG_STATUSES.find(x => x.value === value);
}

export function getProductionPlanMaterialStatusOf(value: number) {
    return PRODUCTION_PLAN_MATERIAL_STATUSES.find(x => x.value === value);
}

export function getProductionPlanDetailStatusOf(value: number) {
    return PRODUCTION_PLAN_DETAIL_STATUSES.find(x => x.value === value);
}

export function getProductionPlanDemandSourceTypeOf(value: number) {
    return PRODUCTION_PLAN_DEMAND_SOURCE_TYPES.find(x => x.value === value);
}

export function getProductionPlanCalculationStatusOf(value: number) {
    return PRODUCTION_PLAN_CALCULATION_STATUSES.find(x => x.value === value);
}
//#endregion


//#region Production Plan Calculation
export interface ProductionPlanCalculationDto {
    id: number;
    productionPlanId: number;
    calculationNo?: string | null;
    calculationDate?: string | null;
    status?: number | null;
    bomversionInfo?: string | null;
    inventorySnapshotDate?: string | null;
    remark?: string | null;
    calculationGroupId?: number | null
}
export type ProductionPlanCalculationRequest = Omit<ProductionPlanCalculationDto, 'id'>;

//#region Production Plan FG Balance
export interface ProductionPlanFgBalanceDto {
    id: number;
    productionPlanDetailId: number;
    productionPlanCalculationId: number;
    warehouseId: number;
    productId: number;
    onHandQty: number;
    reservedQty: number;
    blockedQty: number;
    availableQty: number;
    allocatedQty: number;
}

export type ProductionPlanFgBalanceRequest = Omit<ProductionPlanFgBalanceDto, 'id'>;
//#endregion


//#region Production Plan Material
export interface ProductionPlanMaterialDto {
    id: number;
    productionPlanId?: number | null;
    productionPlanCalculationId?: number | null;
    productId: number;
    unitId: number;
    requiredQty: number;
    reservedQty: number;
    onHandQty: number;
    blockedQty: number;
    availableQty: number;
    incomingQty: number;
    shortageQty: number;
    status?: number | null;
    remark?: string | null;
    calculationGroupId?: number | null;
}

export interface ProductionPlanMaterialBalanceDto {
    id: number;
    productionPlanMaterialId: number;
    productionPlanCalculationId?: number | null;
    warehouseId: number;
    productId: number;
    onHandQty: number;
    reservedQty: number;
    blockedQty: number;
    availableQty: number;
    incomingQty: number;
    allocatedQty: number;
    shortageQty: number;
}

export interface ProductionPlanMaterialSourceDto {
    id: number;
    productionPlanMaterialId?: number | null;
    productionPlanDetailId?: number | null;
    productionPlanCalculationId?: number | null;
    bomid: number;
    bomversion?: string | null;
    bomdetailId: number;
    parentProductId: number;
    productId: number;
    parentSourceId?: number | null;
    level: number;
    path?: string | null;
    qtyPer: number;
    scrapRate: number;
    requiredQty: number;
    unitId: number;
    fixedScrapQty?: number | null;
    parentRequiredQty?: number | null;
}

export type ProductionPlanMaterialRequest = Omit<ProductionPlanMaterialDto, 'id'>;
export type ProductionPlanMaterialBalanceRequest = Omit<ProductionPlanMaterialBalanceDto, 'id'>;
export type ProductionPlanMaterialSourceRequest = Omit<ProductionPlanMaterialSourceDto, 'id'>;
//#endregion


//#region Production Plan Material Reservation
export interface ProductionPlanMaterialReservationDto {
    id: number;
    reservationNo?: string | null;
    calculationGroupId: number;
    reservationDate?: string | null;
    status?: number;
    remark?: string | null;
    totalRequestedQty?: number | null;
    totalReservedQty?: number | null;
    totalReleasedQty?: number | null;
    details?: ProductionPlanMaterialReservationDetailDto[] | null;
}

export interface ProductionPlanMaterialReservationDetailDto {
    id: number;
    productionPlanMaterialReservationId: number;
    productionPlanMaterialId: number;
    inventoryReservationId?: number | null;
    inventoryLotId: number;
    warehouseId: number;
    productId: number;
    requestedQty: number;
    reservedQty: number;
    releasedQty: number;
    activeReservedQty?: number;
    status: number;
    remark?: string | null;
}

export type ProductionPlanMaterialReservationRequest = Omit<ProductionPlanMaterialReservationDto, 'id'> & {
    details?: ProductionPlanMaterialReservationDetailRequest[] | null;
};
export type ProductionPlanMaterialReservationDetailRequest = Omit<ProductionPlanMaterialReservationDetailDto, 'id'>;

// Enums
export enum PRODUCTION_PLAN_MATERIAL_RESERVATION_STATUS_ENUM {
    DRAFT = 1,
    PARTIALLY_RESERVED = 2,
    RESERVED = 3,
    PARTIALLY_RELEASED = 4,
    RELEASED = 5,
    CANCELLED = 6,
}

export enum PRODUCTION_PLAN_MATERIAL_RESERVATION_DETAIL_STATUS_ENUM {
    RESERVED = 1,
    PARTIALLY_RELEASED = 2,
    RELEASED = 3,
    CANCELLED = 4,
}

// Status Select Options
export const PRODUCTION_PLAN_MATERIAL_RESERVATION_STATUSES = [
    { labelKey: 'productionPlanMaterialReservation.status.draft', value: 1, severity: 'secondary' as const },
    { labelKey: 'productionPlanMaterialReservation.status.partiallyReserved', value: 2, severity: 'warn' as const },
    { labelKey: 'productionPlanMaterialReservation.status.reserved', value: 3, severity: 'info' as const },
    { labelKey: 'productionPlanMaterialReservation.status.partiallyReleased', value: 4, severity: 'warn' as const },
    { labelKey: 'productionPlanMaterialReservation.status.released', value: 5, severity: 'success' as const },
    { labelKey: 'productionPlanMaterialReservation.status.cancelled', value: 6, severity: 'danger' as const },
];

export const PRODUCTION_PLAN_MATERIAL_RESERVATION_DETAIL_STATUSES = [
    { labelKey: 'productionPlanMaterialReservationDetail.status.reserved', value: 1, severity: 'info' as const },
    { labelKey: 'productionPlanMaterialReservationDetail.status.partiallyReleased', value: 2, severity: 'warn' as const },
    { labelKey: 'productionPlanMaterialReservationDetail.status.released', value: 3, severity: 'success' as const },
    { labelKey: 'productionPlanMaterialReservationDetail.status.cancelled', value: 4, severity: 'danger' as const },
];

// Helper functions
export function getProductionPlanMaterialReservationStatusOf(value: number) {
    return PRODUCTION_PLAN_MATERIAL_RESERVATION_STATUSES.find(x => x.value === value);
}

export function getProductionPlanMaterialReservationDetailStatusOf(value: number) {
    return PRODUCTION_PLAN_MATERIAL_RESERVATION_DETAIL_STATUSES.find(x => x.value === value);
}
//#endregion


//#region Production Schedule
export interface ProductionScheduleDto {
    id: number;
    code: string;
    name: string;
    factoryId: number;
    fromDate: string;
    toDate: string;
    status: number;
    publishedDate?: string | null;
    publishedBy?: number | null;
    description?: string | null;
    productionScheduleDetails?: ProductionScheduleDetailDto[] | null;
}

export interface ProductionScheduleDetailDto {
    id: number;
    productionScheduleId: number;
    productionOrderId: number;
    productionOrderOperationId: number;
    routingOperationId: number;
    sequence: number;
    factoryId: number;
    machineId: number;
    plannedQuantity: number;
    completedQuantity: number;
    setupTime: number;
    productionTime: number;
    plannedStart: string;
    plannedEnd: string;
    actualStart?: string | null;
    actualEnd?: string | null;
    priority: number;
    status: number;
    isLocked: boolean;
}

export type ProductionScheduleRequest = Omit<ProductionScheduleDto, 'id' | 'productionScheduleDetails'> & {
    productionScheduleDetails?: ProductionScheduleDetailRequest[] | null;
};
export type ProductionScheduleDetailRequest = ProductionScheduleDetailDto;

// Enums
export enum PRODUCTION_SCHEDULE_STATUS_ENUM {
    DRAFT = 1,
    PUBLISHED = 2,
    IN_PROGRESS = 3,
    COMPLETED = 4,
    CANCELLED = 5,
}

export enum PRODUCTION_SCHEDULE_DETAIL_PRIORITY_ENUM {
    URGENT = 1,
    HIGH = 2,
    NORMAL = 3,
    LOW = 4,
}

export enum PRODUCTION_SCHEDULE_DETAIL_STATUS_ENUM {
    SCHEDULED = 1,
    READY = 2,
    IN_PROGRESS = 3,
    COMPLETED = 4,
    PAUSED = 5,
    CANCELLED = 6,
}

// Status & Priority Select Options
export const PRODUCTION_SCHEDULE_STATUSES = [
    { labelKey: 'productionSchedule.status.draft', value: 1, severity: 'secondary' as const },
    { labelKey: 'productionSchedule.status.published', value: 2, severity: 'info' as const },
    { labelKey: 'productionSchedule.status.inProgress', value: 3, severity: 'warn' as const },
    { labelKey: 'productionSchedule.status.completed', value: 4, severity: 'success' as const },
    { labelKey: 'productionSchedule.status.cancelled', value: 5, severity: 'danger' as const },
];

export const PRODUCTION_SCHEDULE_DETAIL_PRIORITIES = [
    { labelKey: 'productionScheduleDetail.priority.urgent', value: 1, severity: 'danger' as const },
    { labelKey: 'productionScheduleDetail.priority.high', value: 2, severity: 'warn' as const },
    { labelKey: 'productionScheduleDetail.priority.normal', value: 3, severity: 'info' as const },
    { labelKey: 'productionScheduleDetail.priority.low', value: 4, severity: 'secondary' as const },
];

export const PRODUCTION_SCHEDULE_DETAIL_STATUSES = [
    { labelKey: 'productionScheduleDetail.status.scheduled', value: 1, severity: 'secondary' as const },
    { labelKey: 'productionScheduleDetail.status.ready', value: 2, severity: 'info' as const },
    { labelKey: 'productionScheduleDetail.status.inProgress', value: 3, severity: 'warn' as const },
    { labelKey: 'productionScheduleDetail.status.completed', value: 4, severity: 'success' as const },
    { labelKey: 'productionScheduleDetail.status.paused', value: 5, severity: 'warn' as const },
    { labelKey: 'productionScheduleDetail.status.cancelled', value: 6, severity: 'danger' as const },
];

// Helper functions
export function getProductionScheduleStatusOf(value: number) {
    return PRODUCTION_SCHEDULE_STATUSES.find(x => x.value === value);
}

export function getProductionScheduleDetailPriorityOf(value: number) {
    return PRODUCTION_SCHEDULE_DETAIL_PRIORITIES.find(x => x.value === value);
}

export function getProductionScheduleDetailStatusOf(value: number) {
    return PRODUCTION_SCHEDULE_DETAIL_STATUSES.find(x => x.value === value);
}
//#endregion


//#region Production Task
export interface ProductionTaskDto {
    id: number;
    taskNo: string;
    productionScheduleId: number;
    productionScheduleDetailId: number;
    productionOrderId: number;
    productionOrderOperationId: number;
    routingOperationId: number;
    factoryId: number;
    workshopId?: number | null;
    machineId: number;
    productionTeamId?: number | null;
    plannedQuantity: number;
    startedQuantity: number;
    goodQuantity: number;
    defectQuantity: number;
    reworkQuantity: number;
    plannedStartDate?: string | null;
    plannedEndDate?: string | null;
    actualStartDate?: string | null;
    actualEndDate?: string | null;
    priority: number;
    status: number;
    description?: string | null;
    remark?: string | null;
    productionTaskAssignments: ProductionTaskAssignmentDto[] | [];
    productionTaskExecutions: ProductionTaskExecutionDto[] | [];
    productionTaskResults: ProductionTaskResultDto[] | [];
}

export interface ProductionTaskAssignmentDto {
    id: number;
    productionTaskId: number;
    employeeId: number;
    roleType: number;
    plannedQuantity: number;
    actualGoodQuantity: number;
    actualDefectQuantity: number;
    assignedDate?: string | null;
    status: number;
    remark?: string | null;
}

export interface ProductionTaskExecutionDto {
    id: number;
    productionTaskId: number;
    employeeId?: number | null;
    actionType: number;
    actionDate: string;
    reason?: string | null;
    remark?: string | null;
}

export interface ProductionTaskResultDto {
    id: number;
    productionTaskId: number;
    productionTaskAssignmentId?: number | null;
    employeeId?: number | null;
    reportDate: string;
    plannedQuantity: number;
    goodQuantity: number;
    defectQuantity: number;
    reworkQuantity: number;
    remark?: string | null;
}

export type ProductionTaskRequest = Omit<
    ProductionTaskDto,
    'id' | 'productionTaskAssignments' | 'productionTaskExecutions' | 'productionTaskResults'
> & {
    productionTaskAssignments?: ProductionTaskAssignmentRequest[] | null;
    productionTaskExecutions?: ProductionTaskExecutionRequest[] | null;
    productionTaskResults?: ProductionTaskResultRequest[] | null;
};

export type ProductionTaskAssignmentRequest = ProductionTaskAssignmentDto;
export type ProductionTaskExecutionRequest = ProductionTaskExecutionDto;
export type ProductionTaskResultRequest = Omit<ProductionTaskResultDto, 'plannedQuantity'>;

// Enums
export enum PRODUCTION_TASK_PRIORITY_ENUM {
    URGENT = 1,
    HIGH = 2,
    NORMAL = 3,
    LOW = 4,
}

export enum PRODUCTION_TASK_STATUS_ENUM {
    DRAFT = 1,
    UNASSIGNED = 2,
    ASSIGNED = 3,
    READY = 4,
    IN_PROGRESS = 5,
    PAUSED = 6,
    COMPLETED = 7,
    CANCELLED = 8,
}

export enum PRODUCTION_TASK_ASSIGNMENT_ROLE_TYPE_ENUM {
    OPERATOR = 1,
    LEADER = 2,
    SUPERVISOR = 3,
}

export enum PRODUCTION_TASK_ASSIGNMENT_STATUS_ENUM {
    ASSIGNED = 1,
    ACCEPTED = 2,
    REJECTED = 3,
    COMPLETED = 4,
    CANCELLED = 5,
}

export enum PRODUCTION_TASK_EXECUTION_ACTION_TYPE_ENUM {
    START = 1,
    PAUSE = 2,
    RESUME = 3,
    COMPLETE = 4,
    CANCEL = 5,
}

// Status, Priority, RoleType & ActionType Select Options
export const PRODUCTION_TASK_PRIORITIES = [
    { labelKey: 'productionTask.priority.urgent', value: 1, severity: 'danger' as const },
    { labelKey: 'productionTask.priority.high', value: 2, severity: 'warn' as const },
    { labelKey: 'productionTask.priority.normal', value: 3, severity: 'info' as const },
    { labelKey: 'productionTask.priority.low', value: 4, severity: 'secondary' as const },
];

export const PRODUCTION_TASK_STATUSES = [
    { labelKey: 'productionTask.status.draft', value: 1, severity: 'secondary' as const },
    { labelKey: 'productionTask.status.unassigned', value: 2, severity: 'secondary' as const },
    { labelKey: 'productionTask.status.assigned', value: 3, severity: 'info' as const },
    { labelKey: 'productionTask.status.ready', value: 4, severity: 'info' as const },
    { labelKey: 'productionTask.status.inProgress', value: 5, severity: 'warn' as const },
    { labelKey: 'productionTask.status.paused', value: 6, severity: 'warn' as const },
    { labelKey: 'productionTask.status.completed', value: 7, severity: 'success' as const },
    { labelKey: 'productionTask.status.cancelled', value: 8, severity: 'danger' as const },
];

export const PRODUCTION_TASK_ASSIGNMENT_ROLE_TYPES = [
    { labelKey: 'productionTaskAssignment.roleType.operator', value: 1, severity: 'info' as const },
    { labelKey: 'productionTaskAssignment.roleType.leader', value: 2, severity: 'warn' as const },
    { labelKey: 'productionTaskAssignment.roleType.supervisor', value: 3, severity: 'success' as const },
];

export const PRODUCTION_TASK_ASSIGNMENT_STATUSES = [
    { labelKey: 'productionTaskAssignment.status.assigned', value: 1, severity: 'info' as const },
    { labelKey: 'productionTaskAssignment.status.accepted', value: 2, severity: 'info' as const },
    { labelKey: 'productionTaskAssignment.status.rejected', value: 3, severity: 'danger' as const },
    { labelKey: 'productionTaskAssignment.status.completed', value: 4, severity: 'success' as const },
    { labelKey: 'productionTaskAssignment.status.cancelled', value: 5, severity: 'danger' as const },
];

export const PRODUCTION_TASK_EXECUTION_ACTION_TYPES = [
    { labelKey: 'productionTaskExecution.actionType.start', value: 1, severity: 'info' as const },
    { labelKey: 'productionTaskExecution.actionType.pause', value: 2, severity: 'warn' as const },
    { labelKey: 'productionTaskExecution.actionType.resume', value: 3, severity: 'info' as const },
    { labelKey: 'productionTaskExecution.actionType.complete', value: 4, severity: 'success' as const },
    { labelKey: 'productionTaskExecution.actionType.cancel', value: 5, severity: 'danger' as const },
];

// Helper functions
export function getProductionTaskPriorityOf(value: number) {
    return PRODUCTION_TASK_PRIORITIES.find(x => x.value === value);
}

export function getProductionTaskStatusOf(value: number) {
    return PRODUCTION_TASK_STATUSES.find(x => x.value === value);
}

export function getProductionTaskAssignmentRoleTypeOf(value: number) {
    return PRODUCTION_TASK_ASSIGNMENT_ROLE_TYPES.find(x => x.value === value);
}

export function getProductionTaskAssignmentStatusOf(value: number) {
    return PRODUCTION_TASK_ASSIGNMENT_STATUSES.find(x => x.value === value);
}

export function getProductionTaskExecutionActionTypeOf(value: number) {
    return PRODUCTION_TASK_EXECUTION_ACTION_TYPES.find(x => x.value === value);
}
//#endregion
