export interface DisassemblyBomOutputDto {
  id: number;
  disassemblyBomId: number;
  recoveredProductId: number;
  recoveredProductCode?: string | null;
  recoveredProductName?: string | null;
  unitId?: number | null;
  unitName?: string | null;
  outputNature: number; // 1=Thành phẩm chính, 2=Phụ phẩm
  recoveryRatePercent: number;
  fixedQuantity: number;
  sortOrder: number;
  remark?: string | null;
}

export interface DisassemblyBomOperationDto {
  id?: number;
  sequenceNo: number;
  operationCode: string;
  operationName: string;
  estimatedMinutes: number;
  description?: string | null;
}

export interface DisassemblyBomDto {
  id: number;
  bomCode: string;
  bomName: string;
  sourceProductId: number;
  sourceProductCode?: string | null;
  sourceProductName?: string | null;
  sourceUnitId: number;
  sourceUnitName?: string | null;
  bomType: number; // 1=Tỷ lệ cố định, 2=SL cố định
  lossRatePercent: number;
  afterLossFactor: number;
  version?: string | null;
  effectiveDate?: string | null;
  routingId?: number | null;
  estimatedDurationMinutes: number;
  isDefault: boolean;
  isActive: boolean;
  remark?: string | null;
  outputs: DisassemblyBomOutputDto[];
  operations: DisassemblyBomOperationDto[];
}

export interface SaveDisassemblyBomOutputRequest {
  recoveredProductId: number;
  unitId?: number | null;
  outputNature: number;
  recoveryRatePercent: number;
  fixedQuantity: number;
  sortOrder: number;
  remark?: string | null;
}

export interface SaveDisassemblyBomRequest {
  bomCode?: string | null;
  bomName: string;
  sourceProductId: number;
  sourceUnitId: number;
  bomType: number;
  lossRatePercent: number;
  version?: string | null;
  effectiveDate?: string | null;
  routingId?: number | null;
  estimatedDurationMinutes: number;
  isDefault: boolean;
  isActive: boolean;
  remark?: string | null;
  outputs: SaveDisassemblyBomOutputRequest[];
  operations: DisassemblyBomOperationDto[];
}

export interface DisassemblyReferenceDto {
  docType: string;
  docNo: string;
  docId?: number | null;
}

export interface DisassemblySourceDemandLineDto {
  sourceDocType: string;
  sourceDocId: number;
  sourceDocNo: string;
  recoveredProductId: number;
  recoveredProductCode?: string | null;
  recoveredProductName?: string | null;
  unitId?: number | null;
  unitName?: string | null;
  demandQty: number;
  dueDate?: string | null;
  candidateBoms: DisassemblyBomDto[];
}

export interface ComputeOrderFromDemandLineRequest {
  sourceDocType: string;
  sourceDocId: number;
  sourceDocNo: string;
  recoveredProductId: number;
  requestedRecoveredQty: number;
  disassemblyBomId: number;
  dueDate?: string | null;
}

export interface DisassemblyOrderSourceItemDto {
  id: number;
  sourceDocType?: string | null;
  sourceDocId?: number | null;
  sourceDocNo?: string | null;
  sourceProductId: number;
  sourceProductCode?: string | null;
  sourceProductName?: string | null;
  unitId: number;
  unitName?: string | null;
  sourceQty: number;
  disassemblyBomId?: number | null;
  disassemblyBomCode?: string | null;
  bomType: number;
  issueStatus: number; // 0=Chưa nhận, 1=Đang nhận, 2=Đã nhận đủ
  issuedQty: number;
  disassembledQty: number;
  passedDisassembledQty: number;
  progressPercent: number;
}

export interface DisassemblyOrderRecoveredItemDto {
  id: number;
  sourceItemId: number;
  recoveredProductId: number;
  recoveredProductCode?: string | null;
  recoveredProductName?: string | null;
  unitId?: number | null;
  unitName?: string | null;
  outputNature: number;
  recoveryRateOrQty: number;
  plannedQty: number;
  actualRecoveredQty: number;
  qcPassedQty: number;
  receivedWarehouseQty: number;
  progressPercent: number;
}

export interface DisassemblyOrderOperationDto {
  id: number;
  sourceItemId: number;
  operationCode: string;
  operationName: string;
  sequenceNo: number;
  status: number; // 1=Chưa TH, 2=Đang TH, 3=Đã HT
}

export interface DisassemblyStatisticLineDto {
  id?: number;
  lineType: number; // 1=SP tháo dỡ, 2=TP thu hồi
  sourceItemId?: number | null;
  recoveredItemId?: number | null;
  productId: number;
  productCode?: string | null;
  productName?: string | null;
  unitId?: number | null;
  unitName?: string | null;
  quantity: number;
  passedQty: number;
  machineId?: number | null;
  machineName?: string | null;
  employeeId?: number | null;
  employeeName?: string | null;
  downtimeMinutes: number;
  remark?: string | null;
}

export interface DisassemblyStatisticTicketDto {
  id: number;
  ticketNo: string;
  ticketDate: string;
  disassemblyOrderId: number;
  disassemblyOrderNo: string;
  trackByOperator: boolean;
  trackByMachine: boolean;
  shiftId?: number | null;
  shiftName?: string | null;
  recorderEmployeeId?: number | null;
  recorderEmployeeName?: string | null;
  startTime: string;
  endTime: string;
  downtimeMinutes: number;
  actualDurationMinutes: number;
  remark?: string | null;
  lines: DisassemblyStatisticLineDto[];
}

export interface DisassemblyOrderDto {
  id: number;
  orderNo: string;
  orderDate: string;
  sourceType: string;
  factoryId?: number | null;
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
  references: DisassemblyReferenceDto[];
  disassemblyProgressPercent: number;
  recoveryProgressPercent: number;
  actualStartTime?: string | null;
  actualEndTime?: string | null;
  actualDurationMinutes: number;
  actualDowntimeMinutes: number;
  sourceItems: DisassemblyOrderSourceItemDto[];
  recoveredItems: DisassemblyOrderRecoveredItemDto[];
  operations: DisassemblyOrderOperationDto[];
  statisticTickets: DisassemblyStatisticTicketDto[];
}

export interface SaveDisassemblyOrderSourceItemRequest {
  sourceDocType?: string | null;
  sourceDocId?: number | null;
  sourceDocNo?: string | null;
  sourceProductId: number;
  unitId: number;
  conversionRate: number;
  conversionFormula: string;
  sourceQty: number;
  disassemblyBomId?: number | null;
  sortOrder: number;
}

export interface SaveDisassemblyOrderRequest {
  orderNo?: string | null;
  orderDate?: string | null;
  sourceType: string;
  factoryId?: number | null;
  assigneeEmployeeId?: number | null;
  durationMinutes: number;
  dueDate?: string | null;
  priority: number;
  status: number;
  approvalStatus: number;
  description?: string | null;
  references?: DisassemblyReferenceDto[] | null;
  sourceItems: SaveDisassemblyOrderSourceItemRequest[];
}

export interface DisassemblyOrderStatusCountsDto {
  all: number;
  notStarted: number;
  inProgress: number;
  completed: number;
  paused: number;
  cancelled: number;
}

export interface SaveDisassemblyStatisticTicketRequest {
  ticketNo?: string | null;
  ticketDate?: string | null;
  disassemblyOrderId: number;
  trackByOperator: boolean;
  trackByMachine: boolean;
  shiftId?: number | null;
  recorderEmployeeId?: number | null;
  startTime: string;
  endTime: string;
  downtimeMinutes: number;
  actualDurationMinutes: number;
  remark?: string | null;
  lines: DisassemblyStatisticLineDto[];
}

export const DISASSEMBLY_STATUS_MAP: Record<number, { label: string; severity: 'secondary' | 'info' | 'success' | 'warn' | 'danger' }> = {
  1: { label: 'Chưa thực hiện', severity: 'secondary' },
  2: { label: 'Đang thực hiện', severity: 'info' },
  3: { label: 'Đã hoàn thành', severity: 'success' },
  4: { label: 'Tạm dừng', severity: 'warn' },
  5: { label: 'Hủy bỏ', severity: 'danger' },
};
