/**
 * Thiết lập Kiểm tra chất lượng trước khi nhập kho (Guide #8).
 * Backend: `GET|PUT api/settings/qc-warehouse`.
 */
export interface QcWarehouseSettingsDto {
  /** Bắt buộc KTCL thành phẩm trước khi lập phiếu nhập kho. */
  requireBeforeWarehouseReceipt: boolean;
  /** Quy tắc cập nhật Trạng thái KTCL của Lệnh sản xuất: AllApproved | AnyApproved | LatestExecution. */
  productionStatusRule: string;
  /** Giảm trừ số lượng đã kiểm tra khi lập phiếu nhập kho. */
  deductInspectedQtyOnReceipt: boolean;
  /** Tự động lập phiếu nhập kho khi đạt kiểm tra chất lượng. */
  autoCreateReceipt: boolean;
  /** Điều kiện chất lượng để tự động sinh phiếu nhập kho: Passed | Repairable | Downgraded. */
  autoCreateReceiptBy: string[];
}

export type UpdateQcWarehouseSettingsRequest = QcWarehouseSettingsDto;

/** Quy tắc cập nhật Trạng thái KTCL trên Lệnh sản xuất. */
export const QC_PRODUCTION_STATUS_RULES = [
  { value: 'AllApproved', labelKey: 'settings.qc.rule.allApproved' },
  { value: 'AnyApproved', labelKey: 'settings.qc.rule.anyApproved' },
  { value: 'LatestExecution', labelKey: 'settings.qc.rule.latestExecution' },
];

/** Điều kiện chất lượng cho phép tự động sinh phiếu nhập kho. */
export const QC_AUTO_CREATE_QUALITIES = [
  { value: 'Passed', labelKey: 'settings.qc.quality.passed' },
  { value: 'Repairable', labelKey: 'settings.qc.quality.repairable' },
  { value: 'Downgraded', labelKey: 'settings.qc.quality.downgraded' },
];

export const DEFAULT_QC_WAREHOUSE_SETTINGS: QcWarehouseSettingsDto = {
  requireBeforeWarehouseReceipt: false,
  productionStatusRule: 'AllApproved',
  deductInspectedQtyOnReceipt: false,
  autoCreateReceipt: false,
  autoCreateReceiptBy: ['Passed'],
};

/**
 * Thiết lập nghiệp vụ Đóng gói (AMIS Đóng gói).
 * Backend: `GET|PUT api/settings/packing`.
 */
export interface PackingSettingsDto {
  enableManagement: boolean;
  enableMinMaxConversion: boolean;
  prePackQtyVariancePolicy: 'NoWarn' | 'WarnAndAllow' | 'WarnAndBlock';
}

export type UpdatePackingSettingsRequest = PackingSettingsDto;

export interface PackingBarcodeConfigDto {
  separator: string;
  fields: string[];
}

export const PACKING_VARIANCE_POLICIES: Array<{ value: PackingSettingsDto['prePackQtyVariancePolicy']; labelKey: string }> = [
  { value: 'NoWarn', labelKey: 'settings.packing.policy.noWarn' },
  { value: 'WarnAndAllow', labelKey: 'settings.packing.policy.warnAndAllow' },
  { value: 'WarnAndBlock', labelKey: 'settings.packing.policy.warnAndBlock' },
];

export const PACKING_BARCODE_FIELD_OPTIONS: Array<{ key: string; label: string; sample: string }> = [
  { key: 'PackageCode', label: 'Mã định danh', sample: 'NM01-LDG00001-0001' },
  { key: 'PackingOrderNo', label: 'Số lệnh đóng gói', sample: 'LDG00001' },
  { key: 'ProductCode', label: 'Mã sản phẩm', sample: 'XM01' },
  { key: 'ProductName', label: 'Tên sản phẩm', sample: 'Xi măng PCB40' },
  { key: 'LotNo', label: 'Số lô', sample: 'LOT-2026-01' },
  { key: 'ActualPrePackQty', label: 'SL SP trước ĐG thực tế', sample: '20' },
  { key: 'ExpiryDate', label: 'Hạn sử dụng', sample: '2027-08-01' },
  { key: 'ManufactureDate', label: 'Ngày sản xuất', sample: '2026-08-01' },
];

export const DEFAULT_PACKING_SETTINGS: PackingSettingsDto = {
  enableManagement: false,
  enableMinMaxConversion: false,
  prePackQtyVariancePolicy: 'WarnAndAllow',
};

export const DEFAULT_PACKING_BARCODE_CONFIG: PackingBarcodeConfigDto = {
  separator: '|',
  fields: ['PackageCode', 'ProductCode', 'LotNo', 'ActualPrePackQty'],
};

/** Thiết lập nghiệp vụ Tháo dỡ (AMIS Disassembly). */
export interface DisassemblySettingsDto {
  enableManagement: boolean;
}

export const DEFAULT_DISASSEMBLY_SETTINGS: DisassemblySettingsDto = {
  enableManagement: false,
};
