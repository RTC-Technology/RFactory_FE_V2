export interface GoodsIssueDto {
    id: number;
    issueNo: string;
    issueType?: number | null;
    warehouseId: number | null;
    referenceType?: string | null;
    referenceId?: number | null;
    issueDate: string;
    status?: number | null;
    remark?: string | null;
    approvedBy?: number | null;
    approvedDate?: string | null;
    postedBy?: number | null;
    postedDate?: string | null;
    customerId?: number | null;
    isExportByCustomer?: boolean | null;
    requestDate?: string | null;
    requiredDate?: string | null;
    requestBy?: number | null;
    factoryId?: number | null;
    calculationGroupId?: number | null;
    productionPlanId?: number | null;
    productionOrderId?: number | null;
    rejectedBy?: number | null;
    rejectedDate?: string | null;
    rejectedReason?: string | null;
}

export enum GOODS_ISSUE_STATUS_ENUM {
    DRAFT = 1,
    SUBMITTED = 2,
    APPROVED = 3,
    REJECTED = 4,
    PROCESSING = 5,
    COMPLETED = 6,
    CANCELLED = 7,
}

export enum GOODS_ISSUE_TYPE_ENUM {
    PURCHASE_RETURN = 1,
    PRODUCTION_MATERIAL_ISSUE = 2,
    TRANSFER_OUT = 3,
    SALES_ISSUE = 4,
    ADJUSTMENT = 5,
    OTHER = 99,
}

export interface GoodsIssueDetailDto {
    id: number;
    goodsIssueId: number;
    productId: number;
    unitId: number;
    locationId: number;
    lotNo?: string | null;
    serialNo?: string | null;
    quantity: number;
    unitPrice?: number | null;
    remark?: string | null;
    defaultUnitId: number;
    defaultQuantity: number;
    requestedQty?: number | null;
    approvedQty?: number | null;
    inventoryLotId?: number | null;
    inventoryReservationId?: number | null;
    productionPlanMaterialId?: number | null;
}

export type GoodsIssueRequest = Omit<GoodsIssueDto, 'id'> & {
    goodsIssueDetails?: GoodsIssueDetailRequest[] | null;
};

export type GoodsIssueDetailRequest = Omit<GoodsIssueDetailDto, 'id'>;


export const GOODS_ISSUE_STATUSES = [
    { labelKey: 'goodsIssue.status.draft', value: GOODS_ISSUE_STATUS_ENUM.DRAFT, severity: 'secondary' as const },
    { labelKey: 'goodsIssue.status.submitted', value: GOODS_ISSUE_STATUS_ENUM.SUBMITTED, severity: 'info' as const },
    { labelKey: 'goodsIssue.status.approved', value: GOODS_ISSUE_STATUS_ENUM.APPROVED, severity: 'success' as const },
    { labelKey: 'goodsIssue.status.rejected', value: GOODS_ISSUE_STATUS_ENUM.REJECTED, severity: 'danger' as const },
    { labelKey: 'goodsIssue.status.processing', value: GOODS_ISSUE_STATUS_ENUM.PROCESSING, severity: 'warn' as const },
    { labelKey: 'goodsIssue.status.completed', value: GOODS_ISSUE_STATUS_ENUM.COMPLETED, severity: 'success' as const },
    { labelKey: 'goodsIssue.status.cancelled', value: GOODS_ISSUE_STATUS_ENUM.CANCELLED, severity: 'danger' as const },
];

export const GOODS_ISSUE_TYPES = [
    { labelKey: 'goodsIssue.issueType.purchaseReturn', value: GOODS_ISSUE_TYPE_ENUM.PURCHASE_RETURN, severity: 'warn' as const },
    { labelKey: 'goodsIssue.issueType.productionMaterialIssue', value: GOODS_ISSUE_TYPE_ENUM.PRODUCTION_MATERIAL_ISSUE, severity: 'info' as const },
    { labelKey: 'goodsIssue.issueType.transferOut', value: GOODS_ISSUE_TYPE_ENUM.TRANSFER_OUT, severity: 'secondary' as const },
    { labelKey: 'goodsIssue.issueType.salesIssue', value: GOODS_ISSUE_TYPE_ENUM.SALES_ISSUE, severity: 'success' as const },
    { labelKey: 'goodsIssue.issueType.adjustment', value: GOODS_ISSUE_TYPE_ENUM.ADJUSTMENT, severity: 'contrast' as const },
    { labelKey: 'goodsIssue.issueType.other', value: GOODS_ISSUE_TYPE_ENUM.OTHER, severity: 'secondary' as const },
];

export function getGoodsIssueStatusOf(value: number) {
    return GOODS_ISSUE_STATUSES.find(x => x.value === value);
}

export function getGoodsIssueIssueTypeOf(value: number) {
    return GOODS_ISSUE_TYPES.find(x => x.value === value);
}