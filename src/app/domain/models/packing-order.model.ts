export interface PackingReferenceDto {
  docType: string;
  docNo: string;
  docId?: number | null;
}

export interface PackingOrderPrePackItemDto {
  id: number;
  packingOrderId: number;
  sourceProductionOrderId?: number | null;
  sourceProductionOrderNo?: string | null;
  productId: number;
  productCode?: string | null;
  productName?: string | null;
  prePackUnitId: number;
  prePackUnitName?: string | null;
  lotNo?: string | null;
  manufactureDate?: string | null;
  expiryDate?: string | null;
  prePackQty: number;
  packingBomId?: number | null;
  packingBomCode?: string | null;
  packUnitId?: number | null;
  packUnitName?: string | null;
  conversionRate: number;
  minConversionRate?: number | null;
  maxConversionRate?: number | null;
  plannedPackQty: number;
  minPackQty?: number | null;
  maxPackQty?: number | null;
  allocatedActualPrePackQty: number;
  packedCount: number;
  sortOrder: number;
}

export interface PackingOrderMaterialDto {
  id: number;
  packingOrderId: number;
  prePackItemId?: number | null;
  sourceProductId?: number | null;
  sourceProductCode?: string | null;
  sourceProductName?: string | null;
  lotNo?: string | null;
  manufactureDate?: string | null;
  expiryDate?: string | null;
  materialProductId: number;
  materialCode?: string | null;
  materialName?: string | null;
  unitId?: number | null;
  unitName?: string | null;
  bomRatePerPack: number;
  fixedWastage: number;
  wastageRatePercent: number;
  standardQty: number;
  wastageQty: number;
  requiredQty: number;
  issuedQty: number;
  remainingQty: number;
  sortOrder: number;
  remark?: string | null;
}

export interface PackingOrderPackageDto {
  id: number;
  packingOrderId: number;
  prePackItemId: number;
  sequenceNo: number;
  packageCode: string;
  barcodePayload?: string | null;
  productId: number;
  productCode?: string | null;
  productName?: string | null;
  prePackUnitId?: number | null;
  prePackUnitName?: string | null;
  packUnitId?: number | null;
  packUnitName?: string | null;
  lotNo?: string | null;
  manufactureDate?: string | null;
  expiryDate?: string | null;
  expectedPrePackQty: number;
  actualPrePackQty: number;
  packingStatus: number; // 0=Chưa đóng gói, 1=Đã đóng gói
  qcStatus: number; // 0=Chưa đánh giá, 1=Đạt, 2=Lỗi
  isPrinted: boolean;
  printedAt?: string | null;
  printCount: number;
  packedByEmployeeId?: number | null;
  packedByEmployeeName?: string | null;
  packedAt?: string | null;
  durationSeconds?: number | null;
  goodsReceiptId?: number | null;
}

export interface PackingExecutionLogDto {
  id: number;
  packingOrderId: number;
  prePackItemId: number;
  packageId: number;
  packageCode?: string | null;
  employeeId: number;
  employeeName?: string | null;
  recordedAt: string;
  durationSeconds: number;
  actualPrePackQty: number;
  qcResult: number;
  scanPayload?: string | null;
  remark?: string | null;
}

export interface PackingEmployeeProgressDto {
  employeeId: number;
  employeeName: string;
  packedPackageCount: number;
  passCount: number;
  failCount: number;
  actualPrePackTotal: number;
  totalDurationSeconds: number;
}

export interface PackingOrderDto {
  id: number;
  orderNo: string;
  orderDate: string;
  sourceType: string;
  productionOrderId?: number | null;
  productionOrderNo?: string | null;
  factoryId?: number | null;
  factoryCode?: string | null;
  factoryName?: string | null;
  assigneeEmployeeId?: number | null;
  assigneeEmployeeName?: string | null;
  durationMinutes: number;
  dueDate?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  priority: number;
  status: number; // 1..5
  approvalStatus: number;
  description?: string | null;
  references: PackingReferenceDto[];
  overallProgressPercent: number;
  totalPackages: number;
  packedPackages: number;
  unpackedPackages: number;
  passedPackages: number;
  failedPackages: number;
  printedPackages: number;
  createdDate: string;
  createdBy?: string | null;
  prePackItems: PackingOrderPrePackItemDto[];
  materials: PackingOrderMaterialDto[];
  packages: PackingOrderPackageDto[];
  executionLogs: PackingExecutionLogDto[];
  employeeProgress: PackingEmployeeProgressDto[];
  varianceWarnings: string[];
}

export interface PackingOrderStatusCountsDto {
  all: number;
  notStarted: number;
  inProgress: number;
  completed: number;
  paused: number;
  cancelled: number;
}

export interface PackingOrderFilter {
  keyword?: string;
  status?: number | null;
  factoryId?: number | null;
  fromDate?: string | null;
  toDate?: string | null;
}

export interface SavePackingOrderPrePackItemRequest {
  id?: number | null;
  sourceProductionOrderId?: number | null;
  sourceProductionOrderNo?: string | null;
  productId: number;
  prePackUnitId: number;
  lotNo?: string | null;
  manufactureDate?: string | null;
  expiryDate?: string | null;
  prePackQty: number;
  packingBomId?: number | null;
  packUnitId?: number | null;
  conversionRate: number;
  minConversionRate?: number | null;
  maxConversionRate?: number | null;
  sortOrder: number;
}

export interface SavePackingOrderRequest {
  orderNo?: string | null;
  orderDate?: string | null;
  sourceType: string;
  productionOrderId?: number | null;
  productionOrderNo?: string | null;
  factoryId?: number | null;
  assigneeEmployeeId?: number | null;
  durationMinutes: number;
  dueDate?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  priority: number;
  status: number;
  approvalStatus: number;
  description?: string | null;
  references?: PackingReferenceDto[] | null;
  prePackItems: SavePackingOrderPrePackItemRequest[];
}

export interface RecordPackingResultLineRequest {
  packageId?: number | null;
  packageCode?: string | null;
  actualPrePackQty?: number | null;
  qcResult: number; // 1=Đạt, 2=Lỗi
  scanPayload?: string | null;
  remark?: string | null;
}

export interface RecordPackingResultsRequest {
  employeeId: number;
  durationSeconds: number;
  lines: RecordPackingResultLineRequest[];
}

export interface PackingWarehouseDocCreatedDto {
  documentId: number;
  documentNo: string;
  lineCount: number;
  totalQuantity: number;
}

export const PACKING_ORDER_STATUS_MAP: Record<number, { label: string; severity: 'secondary' | 'info' | 'success' | 'warn' | 'danger' }> = {
  1: { label: 'Chưa thực hiện', severity: 'secondary' },
  2: { label: 'Đang thực hiện', severity: 'info' },
  3: { label: 'Đã hoàn thành', severity: 'success' },
  4: { label: 'Tạm dừng', severity: 'warn' },
  5: { label: 'Hủy bỏ', severity: 'danger' },
};
