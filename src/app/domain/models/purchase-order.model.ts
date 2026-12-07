//Dto
export interface PurchaseOrderDto {
    id: number;

    pono: string;
    supplierId: number;
    orderDate: string;
    expectedDeliveryDate?: string | null;
    status?: number | null;

    currencyId?: number | null;
    exchangeRate?: number | null;
    paymentTermId?: number | null;
    deliveryTermId?: number | null;
    employeeId?: number | null;

    requestedDate?: string | null;

    subTotal?: number | null;
    discountAmount?: number | null;
    taxAmount?: number | null;
    shippingAmount?: number | null;
    otherAmount?: number | null;
    totalAmount?: number | null;

    remark?: string | null;

    approvedDate?: string | null;
    approvedBy?: string | null;
    purchaseOrderDetails?: PurchaseOrderDetailDto[] | []
}

export interface PurchaseOrderDetailDto {
    id: number;
    purchaseOrderId: number;
    stt: number;
    productId: number;
    unitId: number;
    requiredDate?: string | null;

    quantity: number;
    receivedQuantity?: number | null;
    rejectedQuantity?: number | null;

    unitPrice: number;

    discountPercent: number;
    discountAmount: number;

    taxPercent: number;
    taxAmount: number;

    totalAmount: number;

    warehouseId?: number | null;
    remark?: string | null;
    purchaseRequestDetailId?: number | null;
}

export interface PurchaseOrderDeliveryScheduleDto {
    id: number;
    purchaseOrderDetailId: number;
    deliveryDate: string;
    quantity: number;
}

//Request
export type PurchaseOrderRequest = Omit<PurchaseOrderDto, 'id'> & {
    /**
     * Toàn bộ danh sách dòng, thay thế những gì phiếu đang có: dòng vắng mặt sẽ bị xoá.
     * Bỏ trống (undefined) nếu chỉ sửa phần đầu phiếu — mảng rỗng nghĩa là "phiếu này
     * không còn dòng nào".
     */
    purchaseOrderDetailRequests?: PurchaseOrderDetailRequest[];
};

export type PurchaseOrderDetailRequest = Omit<PurchaseOrderDetailDto, 'id'> & {
    purchaseOrderDeliveryScheduleRequests?: PurchaseOrderDeliveryScheduleRequest[];
}
export type PurchaseOrderDeliveryScheduleRequest = Omit<PurchaseOrderDeliveryScheduleDto, 'id'>;

//enum
export enum PurchaseOrderStatus {
    Draft = 1,
    Approved = 2,
    PartiallyReceived = 3,
    FullyReceived = 4,
    Cancelled = 5,
    Closed = 6
}

export const PURCHASE_ORDER_STATUSES = [
    {
        labelKey: 'purchaseOrder.status.draft',
        value: 1,
    },
    {
        labelKey: 'purchaseOrder.status.approved',
        value: 2,
    },
    {
        labelKey: 'purchaseOrder.status.partiallyReceived',
        value: 3,
    },
    {
        labelKey: 'purchaseOrder.status.fullyReceived',
        value: 4,
    },
    {
        labelKey: 'purchaseOrder.status.cancelled',
        value: 5,
    },
    {
        labelKey: 'purchaseOrder.status.closed',
        value: 6,
    },
];

export function getPurchaseOrderStatusLabel(value: number): string {
    return PURCHASE_ORDER_STATUSES.find(x => x.value === value)?.labelKey ?? '';
}

//#region Purchase Request
export interface PurchaseRequestDto {
    id: number;
    requestNo: string;
    calculationGroupId?: number | null;
    factoryId?: number | null;
    requestDate: string;
    requiredDate?: string | null;
    priority?: number | null;
    status?: number | null;
    description?: string | null;
    note?: string | null;
    purchaseRequestDetails: PurchaseRequestDetailDto[] | []
}

export interface PurchaseRequestDetailDto {
    id: number;
    purchaseRequestId: number;
    productionPlanMaterialId?: number | null;
    productId: number;
    unitId: number;
    requiredQty: number;
    reservedQty: number;
    requestedQty: number;
    orderedQty: number;
    receivedQty: number;
    cancelledQty: number;
    requiredDate?: string | null;
    note?: string | null;

}

export type PurchaseRequestRequest = Omit<PurchaseRequestDto, 'id'> & {
    purchaseRequestDetails?: PurchaseRequestDetailRequest[] | null;
};

export type PurchaseRequestDetailRequest = Omit<PurchaseRequestDetailDto, 'id'>;

export enum PURCHASE_REQUEST_PRIORITY_ENUM {
    URGENT = 1,
    NORMAL = 2,
    LOW = 3,
}

export enum PURCHASE_REQUEST_STATUS_ENUM {
    DRAFT = 1,
    SUBMITTED = 2,
    APPROVED = 3,
    REJECTED = 4,
    PARTIALLY_CONVERTED = 5,
    CONVERTED = 6,
    CANCELLED = 7,
    CLOSED = 8,
}

export const PURCHASE_REQUEST_PRIORITIES = [
    { labelKey: 'purchaseRequest.priority.urgent', value: 1, severity: 'danger' as const },
    { labelKey: 'purchaseRequest.priority.normal', value: 2, severity: 'info' as const },
    { labelKey: 'purchaseRequest.priority.low', value: 3, severity: 'secondary' as const },
];

export const PURCHASE_REQUEST_STATUSES = [
    { labelKey: 'purchaseRequest.status.draft', value: 1, severity: 'secondary' as const },
    { labelKey: 'purchaseRequest.status.submitted', value: 2, severity: 'info' as const },
    { labelKey: 'purchaseRequest.status.approved', value: 3, severity: 'success' as const },
    { labelKey: 'purchaseRequest.status.rejected', value: 4, severity: 'danger' as const },
    { labelKey: 'purchaseRequest.status.partiallyConverted', value: 5, severity: 'warn' as const },
    { labelKey: 'purchaseRequest.status.converted', value: 6, severity: 'success' as const },
    { labelKey: 'purchaseRequest.status.cancelled', value: 7, severity: 'danger' as const },
    { labelKey: 'purchaseRequest.status.closed', value: 8, severity: 'contrast' as const },
];

export function getPurchaseRequestPriorityOf(value: number) {
    return PURCHASE_REQUEST_PRIORITIES.find(x => x.value === value);
}

export function getPurchaseRequestStatusOf(value: number) {
    return PURCHASE_REQUEST_STATUSES.find(x => x.value === value);
}
//#endregion
