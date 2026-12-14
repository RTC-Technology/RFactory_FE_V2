export interface PackingBomMaterialDto {
  id: number;
  packingBomId: number;
  materialProductId: number;
  materialCode?: string | null;
  materialName?: string | null;
  unitId?: number | null;
  unitName?: string | null;
  quantityPerPack: number;
  fixedWastage: number;
  wastageRatePercent: number;
  sortOrder: number;
  remark?: string | null;
}

export interface PackingBomDto {
  id: number;
  bomCode: string;
  bomName: string;
  productId: number;
  productCode?: string | null;
  productName?: string | null;
  productVariant?: string | null;
  prePackUnitId: number;
  prePackUnitName?: string | null;
  packUnitId: number;
  packUnitName?: string | null;
  conversionRate: number;
  minConversionRate?: number | null;
  maxConversionRate?: number | null;
  version?: string | null;
  effectiveDate?: string | null;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  volumeM3: number;
  weightKg: number;
  isDefault: boolean;
  isActive: boolean;
  remark?: string | null;
  createdDate: string;
  createdBy?: string | null;
  materials: PackingBomMaterialDto[];
}

export interface PackingBomFilter {
  keyword?: string;
  productId?: number | null;
  isActive?: boolean | null;
}

export interface SavePackingBomMaterialRequest {
  materialProductId: number;
  unitId?: number | null;
  quantityPerPack: number;
  fixedWastage: number;
  wastageRatePercent: number;
  sortOrder: number;
  remark?: string | null;
}

export interface SavePackingBomRequest {
  bomCode?: string | null;
  bomName: string;
  productId: number;
  productVariant?: string | null;
  prePackUnitId: number;
  packUnitId: number;
  conversionRate: number;
  minConversionRate?: number | null;
  maxConversionRate?: number | null;
  version?: string | null;
  effectiveDate?: string | null;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  volumeM3: number;
  weightKg: number;
  isDefault: boolean;
  isActive: boolean;
  remark?: string | null;
  materials: SavePackingBomMaterialRequest[];
}
