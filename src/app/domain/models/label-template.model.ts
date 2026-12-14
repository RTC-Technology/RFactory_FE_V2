export interface LabelFieldConfig {
  fieldKey: string;
  label: string;
  fontSize: number;
  bold: boolean;
  visible: boolean;
  elementType?: 'text' | 'qr' | 'barcode' | 'line' | 'table' | 'image';
  xMm?: number;
  yMm?: number;
  widthMm?: number;
  heightMm?: number;
  align?: 'left' | 'center' | 'right';
  color?: string;
  token?: string;
}

export interface LabelTemplateDto {
  id: number;
  templateCode: string;
  templateName: string;
  entityType: 'PRODUCT' | 'MACHINE' | 'LOCATION' | 'EMPLOYEE' | 'PACKING_PACKAGE';
  widthMm: number;
  heightMm: number;
  paperSizePreset?: string | null;
  marginTopMm?: number;
  marginRightMm?: number;
  marginBottomMm?: number;
  marginLeftMm?: number;
  orientation: 'PORTRAIT' | 'LANDSCAPE';
  isDefault: boolean;
  isActive: boolean;
  headerText?: string | null;
  footerText?: string | null;
  showQr: boolean;
  showBarcode: boolean;
  showLogo: boolean;
  showBorder: boolean;
  qrSizePx: number;
  fieldsConfigJson?: string | null;
  createdDate?: string;
}

export interface LabelTemplateRequest {
  templateCode: string;
  templateName: string;
  entityType: string;
  widthMm: number;
  heightMm: number;
  paperSizePreset?: string | null;
  marginTopMm?: number;
  marginRightMm?: number;
  marginBottomMm?: number;
  marginLeftMm?: number;
  orientation: string;
  isDefault: boolean;
  isActive: boolean;
  headerText?: string | null;
  footerText?: string | null;
  showQr: boolean;
  showBarcode: boolean;
  showLogo: boolean;
  showBorder: boolean;
  qrSizePx: number;
  fieldsConfigJson?: string | null;
}

export const PACKING_PAPER_PRESETS: Array<{ label: string; value: string; widthMm: number; heightMm: number }> = [
  { label: '100 × 70 mm (Tem thùng chuẩn)', value: '100x70mm', widthMm: 100, heightMm: 70 },
  { label: '100 × 100 mm (Tem kiện lớn)', value: '100x100mm', widthMm: 100, heightMm: 100 },
  { label: '70 × 50 mm (Tem vừa)', value: '70x50mm', widthMm: 70, heightMm: 50 },
  { label: '50 × 30 mm (Tem nhỏ)', value: '50x30mm', widthMm: 50, heightMm: 30 },
  { label: 'Tùy chỉnh (Custom)', value: 'CUSTOM', widthMm: 100, heightMm: 70 },
];

export const PACKING_DYNAMIC_TOKENS: Array<{ fieldKey: string; token: string; label: string; sample: string }> = [
  { fieldKey: 'packageCode', token: '{id_hang}', label: 'Mã định danh', sample: 'NM01-LDG00001-0001' },
  { fieldKey: 'productCode', token: '{ma_sp}', label: 'Mã sản phẩm', sample: 'XM01' },
  { fieldKey: 'productName', token: '{ten_sp}', label: 'Tên sản phẩm', sample: 'Xi măng PCB40' },
  { fieldKey: 'qty', token: '{sl_sp}', label: 'SL SP đóng gói', sample: '20 Bao' },
  { fieldKey: 'lotNo', token: '{so_lo}', label: 'Số lô', sample: 'LOT-2026-01' },
  { fieldKey: 'expiryDate', token: '{han_su_dung}', label: 'Hạn sử dụng', sample: '2027-08-01' },
  { fieldKey: 'mfgDate', token: '{ngay_sx}', label: 'Ngày sản xuất', sample: '2026-08-01' },
  { fieldKey: 'orderNo', token: '{lenh_dg}', label: 'Số lệnh đóng gói', sample: 'LDG00001' },
  { fieldKey: 'company', token: '{ten_cty}', label: 'Tên đơn vị', sample: 'R-FACTORY MES' },
];

export const TEMPLATE_ENTITY_TYPES: Array<{ labelKey: string; value: string; icon: string }> = [
  { labelKey: 'template.entity.packingPackage', value: 'PACKING_PACKAGE', icon: 'pi-inbox' },
  { labelKey: 'template.entity.product', value: 'PRODUCT', icon: 'pi-box' },
  { labelKey: 'template.entity.machine', value: 'MACHINE', icon: 'pi-cog' },
  { labelKey: 'template.entity.location', value: 'LOCATION', icon: 'pi-map-pin' },
  { labelKey: 'template.entity.employee', value: 'EMPLOYEE', icon: 'pi-user' },
];

export const DEFAULT_FIELDS_BY_ENTITY: Record<string, LabelFieldConfig[]> = {
  PACKING_PACKAGE: [
    { fieldKey: 'packageCode', label: 'Mã định danh', token: '{id_hang}', fontSize: 13, bold: true, visible: true, elementType: 'text', xMm: 4, yMm: 4, align: 'left' },
    { fieldKey: 'productCode', label: 'Mã sản phẩm', token: '{ma_sp}', fontSize: 12, bold: true, visible: true, elementType: 'text', xMm: 4, yMm: 12, align: 'left' },
    { fieldKey: 'productName', label: 'Tên sản phẩm', token: '{ten_sp}', fontSize: 13, bold: true, visible: true, elementType: 'text', xMm: 4, yMm: 19, align: 'left' },
    { fieldKey: 'qty', label: 'Số lượng', token: '{sl_sp}', fontSize: 11, bold: false, visible: true, elementType: 'text', xMm: 4, yMm: 27, align: 'left' },
    { fieldKey: 'lotNo', label: 'Số lô', token: '{so_lo}', fontSize: 11, bold: false, visible: true, elementType: 'text', xMm: 4, yMm: 34, align: 'left' },
    { fieldKey: 'expiryDate', label: 'Hạn sử dụng', token: '{han_su_dung}', fontSize: 10, bold: false, visible: true, elementType: 'text', xMm: 4, yMm: 41, align: 'left' },
  ],
  PRODUCT: [
    { fieldKey: 'code', label: 'Product Code / SKU', fontSize: 13, bold: true, visible: true },
    { fieldKey: 'name', label: 'Product Name', fontSize: 14, bold: true, visible: true },
    { fieldKey: 'spec', label: 'Specification', fontSize: 11, bold: false, visible: true },
    { fieldKey: 'date', label: 'Mfg / Batch Date', fontSize: 10, bold: false, visible: true },
  ],
  MACHINE: [
    { fieldKey: 'code', label: 'Asset / Machine Code', fontSize: 14, bold: true, visible: true },
    { fieldKey: 'name', label: 'Machine Name', fontSize: 14, bold: true, visible: true },
    { fieldKey: 'model', label: 'Model / Serial #', fontSize: 11, bold: false, visible: true },
    { fieldKey: 'line', label: 'Assigned Line', fontSize: 11, bold: false, visible: true },
  ],
  LOCATION: [
    { fieldKey: 'code', label: 'Location Code', fontSize: 16, bold: true, visible: true },
    { fieldKey: 'name', label: 'Location Name', fontSize: 14, bold: true, visible: true },
    { fieldKey: 'zone', label: 'Warehouse Zone', fontSize: 12, bold: false, visible: true },
    { fieldKey: 'capacity', label: 'Max Capacity', fontSize: 11, bold: false, visible: true },
  ],
  EMPLOYEE: [
    { fieldKey: 'code', label: 'Employee ID', fontSize: 12, bold: true, visible: true },
    { fieldKey: 'name', label: 'Full Name', fontSize: 15, bold: true, visible: true },
    { fieldKey: 'position', label: 'Position / Role', fontSize: 12, bold: false, visible: true },
    { fieldKey: 'department', label: 'Department / Team', fontSize: 11, bold: false, visible: true },
  ],
};
