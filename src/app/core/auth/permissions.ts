/**
 * Every permission code this application checks, as `<entity>.<action>`.
 *
 * The four actions line up with the API verbs — `view` for GET, `add` for POST, `edit`
 * for PUT, `delete` for DELETE — so a screen's needs read straight off what it calls.
 *
 * Route guards check `view` only. A user who can open a screen but holds no write codes
 * still sees the data; the API refuses the writes, and the toolbar can hide them via
 * `*appHasPermission`.
 *
 * Mirrors `PermissionCodes` on the backend (RFactory.Shared/Constants). The catalogue is
 * seeded into the Function table by the "sync catalogue" action on the permission screen —
 * a code that exists here but not there can never be granted, so the feature stays
 * admin-only with nothing to point at.
 */
export const PERMISSIONS = {
  factory: crud('factory'),
  area: crud('area'),
  line: crud('line'),
  unitCategory: crud('unit-category'),
  unit: crud('unit'),
  unitConversion: crud('unit-conversion'),
  productType: crud('product-type'),
  productGroup: crud('product-group'),
  product: crud('product'),
  bom: crud('bom'),
  bomDetail: crud('bom-detail'),
  routing: crud('routing'),
  routingOperation: crud('routing-operation'),
  shift: crud('shift'),
  shiftBreak: crud('shift-break'),

  workCalendar: crud('work-calendar'),
  workCalendarShift: crud('work-calendar-shift'),
  workCalendarException: crud('work-calendar-exception'),
  workCalendarExceptionShift: crud('work-calendar-exception-shift'),
  workCalendarAssignment: crud('work-calendar-assignment'),

  machineType: crud('machine-type'),
  machine: crud('machine'),
  machineStatus: crud('machine-status'),
  organization: crud('organization'),
  user: crud('user'),
  userGroup: crud('user-group'),
  functionGroup: crud('function-group'),
  function: crud('function'),
  menu: crud('menu'),
  warehouse: crud('warehouse'),
  warehouseZone: crud('warehouse-zone'),
  warehouseLocation: crud('warehouse-location'),
  goodsReceipt: crud('goods-receipt'),
  goodsReceiptDetail: crud('goods-receipt-detail'),
  supplier: crud('supplier'),
  employee: crud('employee'),
  position: crud('position'),
  skill: crud('skill'),
  employeeSkill: crud('employee-skill'),
  goodsIssue: crud('goods-issue'),
  goodsIssueDetail: crud('goods-issue-detail'),
  inventory: crud('inventory'),
  inventoryTransaction: crud('inventory-transaction'),

  purchaseOrder: crud('purchase-order'),
  purchaseOrderDetail: crud('purchase-order-detail'),

  purchaseRequest: crud('purchase-request'),
  purchaseRequestDetail: crud('purchase-request-detail'),

  purchaseDeliverySchedule: crud('purchase-order-delivery-schedule'),
  productionOrder: {
    ...crud('production-order'),
    /**
     * Cập nhật nhanh Trạng thái KTCL trước nhập kho (Guide #8) — không phải một CRUD verb,
     * nên đứng ngoài `crud()` để không mọc ra `update-qc-status` ở mọi entity khác.
     */
    updateQcStatus: 'production-order.update-qc-status',
  },
  qrCode: crud('qrcode'),
  labelTemplate: crud('label-template'),
  packingSpecification: crud('packing-specification'),
  packingNumberingRule: crud('packing-numbering-rule'),
  packingBom: crud('packing-bom'),
  packingOrder: crud('packing-order'),
  packingExecution: crud('packing-execution'),
  disassemblyBom: crud('disassembly-bom'),
  disassemblyOrder: crud('disassembly-order'),
  disassemblyStatistic: crud('disassembly-statistic'),

  pickingPlan: crud('picking-plan'),
  pickingPlanSource: crud('picking-plan-source'),
  pickingPlanItem: crud('picking-plan-item'),
  pickingTicket: crud('picking-ticket'),

  deliveryNote: crud('delivery-note'),
  deliveryNoteItem: crud('delivery-note-item'),
  deliveryNoteSource: crud('delivery-note-source'),
  deliveryNoteSender: crud('delivery-note-sender'),
  deliveryNoteReceiver: crud('delivery-note-receiver'),

  packingCheck: crud('packing-check'),
  packingCheckItem: crud('packing-check-item'),
  packingPackage: crud('packing-package'),
  packingPackageItem: crud('packing-package-item'),
  packingScanLog: crud('packing-scan-log'),

  company: crud('company'),
  workshop: crud('workshop'),
  department: crud('department'),
  workcenter: crud('workcenter'),
  productionTeam: crud('production-team'),
  productionTeamEmployee: crud('production-team-employee'),

  qualitySpecification: crud('quality-specification'),
  qualitySpecificationItem: crud('quality-specification-item'),
  qualitySpecificationProduct: crud('quality-specification-product'),

  inspectionPlan: crud('inspection-plan'),
  inspectionItem: crud('inspection-item'),
  inspectionRequest: crud('inspection-request'),
  inspectionExecution: crud('inspection-execution'),
  inspectionResult: crud('inspection-result'),

  samplingPlan: crud('sampling-plan'),
  samplingPlanRule: crud('sampling-plan-rule'),

  defect: crud('defect'),
  defectGroup: crud('defect-group'),

  customer: crud('customer'),
  customerContact: crud('customer-contact'),

  lotRule: crud('lot-rule'),
  lotRuleSequence: crud('lot-rule-sequence'),
  productLotRule: crud('product-lot-rule'),

  serial: crud('serial'),
  serialRule: crud('serial-rule'),
  serialRuleSequence: crud('serial-rule-sequence'),

  traceabilityType: crud('traceability-type'),
  traceabilityRule: crud('traceability-rule'),
  traceabilityRuleItem: crud('traceability-rule-item'),

  maintenanceType: crud('maintenance-type'),
  maintenanceChecklist: crud('maintenance-checklist'),
  maintenanceChecklistItem: crud('maintenance-checklist-item'),
  maintenancePlan: crud('maintenance-plan'),

  maintenanceOrder: crud('maintenance-order'),
  maintenanceOrderChecklist: crud('maintenance-order-checklist'),
  maintenanceOrderChecklistItem: crud('maintenance-order-checklist-item'),

  failureCode: crud('failure-code'),
  failureGroup: crud('failure-group'),

  country: crud('country'),
  province: crud('province'),
  district: crud('district'),
  ward: crud('ward'),

  currency: crud('currency'),

  salesOrder: crud('sales-order'),
  salesOrderItem: crud('sales-order-item'),
  salesOrderPaymentSchedule: crud('sales-order-payment-schedule'),

  detailedProductionPlan: crud('detailed-production-plan'),

  productionRequest: crud('production-request'),
  productionRequestItem: crud('production-request-item'),

  productionPlan: crud('production-plan'),
  productionPlanDetail: crud('production-plan-detail'),
  productionPlanDemand: crud('production-plan-demand'),

  productionPlanMaterial: crud('production-plan-material'),
  productionPlanMaterialSource: crud('production-plan-material-source'),
  productionPlanMaterialBalance: crud('production-plan-material-balance'),

  productionPlanMaterialReservation: crud('production-plan-material-reservation'),
  productionPlanMaterialReservationDetail: crud('production-plan-material-reservation-detail'),

  productionSchedule: crud('production-schedule'),
  productionScheduleDetail: crud('production-schedule-detail'),

  productionTask: crud('production-task'),
  productionTaskAssignment: crud('production-task-assignment'),
  productionTaskExecution: crud('production-task-execution'),
  productionTaskResult: crud('production-task-result'),

  settings: {
    view: 'settings.view',
    edit: 'settings.edit',
  },
} as const;

/**
 * Splits `<entity>.<action>` so a code can be shown as a name instead of raw text.
 *
 * Split on the *last* dot: entities carry hyphens (`goods-receipt-detail`) but never dots,
 * so anything before it is the entity. Returns null for a string that is not a code at all,
 * which the caller renders verbatim rather than guessing at.
 */
export function splitPermissionCode(code: string): { entity: string; action: string } | null {
  const at = code.lastIndexOf('.');
  if (at <= 0 || at === code.length - 1) return null;
  return { entity: code.slice(0, at), action: code.slice(at + 1) };
}

function crud<T extends string>(entity: T) {
  return {
    view: `${entity}.view`,
    add: `${entity}.add`,
    edit: `${entity}.edit`,
    delete: `${entity}.delete`,
    approve: `${entity}.approve`,
    unapprove: `${entity}.unapprove`,
  } as const;
}
