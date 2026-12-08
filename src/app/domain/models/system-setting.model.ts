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
