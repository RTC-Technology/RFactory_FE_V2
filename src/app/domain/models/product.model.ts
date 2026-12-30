/** Mirrors the Product module DTOs plus UnitDto from MasterData. */

export interface ProductTypeDto {
	id: number;
	productTypeCode: string;
	productTypeName: string;
	description?: string | null;
	sortOrder?: number | null;
	isActive: boolean;
}

export interface ProductGroupDto {
	id: number;
	groupNo: string;
	groupName: string;
	parentId: number;
}

export interface ProductDto {
	id: number;

	productCode: string;
	productName: string;

	productTypeId?: number | null;
	defaultUnitId?: number | null;

	drawingNo?: string | null;
	drawingPath?: string | null;

	status: number;

	productNature?: number | null;
	productGroupId?: number | null;
	productionUnitId?: number | null;
	defaultWarehouseId?: number | null;

	minStock?: number | null;
	maxStock?: number | null;

	fixedPurchasePrice?: number | null;
	wastageRate?: number | null;

	preparationTime?: number | null;

	warrantyPeriod?: number | null;
	warrantyPeriodUnit?: number | null;

	vatRate?: number | null;

	standardProductionTime?: number | null;

	isOutsourced: boolean;

	description?: string | null;

	productionColor?: string | null;
}

export interface BomDto {
	id: number;
	/** The product this BOM produces. */
	productId?: number | null;
	bomCode: string;
	bomName: string;
	version?: string | null;
	status?: number | null;
	isActive: boolean;
	bomDetails: BomDetailDto[];
}

export interface BomDetailDto {
	id: number;
	bomId?: number | null;
	/** The component consumed, not the product the BOM produces. */
	productId?: number | null;
	quantity?: number | null;
	unitId?: number | null;
	/** Proportional loss, percent of quantity. */
	scrapRate?: number | null;
	/** Loss that does not scale with quantity. */
	fixedScrapQty?: number | null;
}

export interface BomProductDto {
	id: number;
	bomId: number;
	productId?: number | null;
}

export interface UnitDto {
	id: number;
	unitCategoryId?: number | null;
	unitCode: string;
	unitName: string;
	symbol?: string | null;
	decimalPlaces?: number | null;
	isBaseUnit: boolean;
	isActive: boolean;
}

export interface UnitCategoryDto {
	id: number;
	unitCategoryCode: string;
	unitCategoryName: string;
	description?: string | null;
	isActive: boolean;
}

/**
 * A conversion between two units. The schema carries both a multiplier and a divisor, so
 * the pair reads as a ratio: one `fromUnit` equals `multiplyValue / divideValue` of
 * `toUnit`. `formulaType` is a bare int with no enum behind it — see FORMULA_TYPES.
 */
export interface UnitConversionDto {
	id: number;
	fromUnitId?: number | null;
	toUnitId?: number | null;
	multiplyValue?: number | null;
	divideValue?: number | null;
	formulaType: number;
	isActive: boolean;
	factor?: number | null;
}

export type UnitCategoryRequest = Omit<UnitCategoryDto, 'id'>;
export type UnitConversionRequest = Omit<UnitConversionDto, 'id'>;

/** Partner-specific (Customer / Supplier) unit conversion, optionally scoped to a product. */
export interface UnitConversionPartnerDto {
	id: number;
	partnerType: number;
	partnerId: number;
	productId?: number | null;
	fromUnitId?: number | null;
	toUnitId?: number | null;
	multiplyValue?: number | null;
	divideValue?: number | null;
	formulaType: number;
	effectiveFrom?: string | null;
	effectiveTo?: string | null;
	isDefault: boolean;
	isActive: boolean;
	note?: string | null;
	factor?: number | null;
}

export type UnitConversionPartnerRequest = Omit<UnitConversionPartnerDto, 'id'>;

export enum CONVERSION_PARTNER_TYPE_ENUM {
	CUSTOMER = 1,
	SUPPLIER = 2,
}

export const CONVERSION_PARTNER_TYPES = [
	{ labelKey: 'unit.partnerType.customer', value: CONVERSION_PARTNER_TYPE_ENUM.CUSTOMER },
	{ labelKey: 'unit.partnerType.supplier', value: CONVERSION_PARTNER_TYPE_ENUM.SUPPLIER },
];

/**
 * `UnitConversion.FormulaType` is an int with no enum or lookup table. These labels are
 * an assumption, same situation as the various `Status` columns — change the pairs here
 * if the real coding differs.
 */
export enum FORMULA_TYPE_ENUM {
	MULTIPLY = 1,
	DIVIDE = 2,
}

export const FORMULA_TYPES = [
	{ labelKey: 'unit.formula.ratio', value: FORMULA_TYPE_ENUM.MULTIPLY },
	{ labelKey: 'unit.formula.inverse', value: FORMULA_TYPE_ENUM.DIVIDE },
];

/** How much of `toUnit` one `fromUnit` is worth, or null when the ratio is unusable. */
export function conversionFactor(row: Pick<UnitConversionDto, 'multiplyValue' | 'divideValue' | 'formulaType'>): number | null {
	const multiply = row.multiplyValue ?? 1;
	const divide = row.divideValue ?? 1;
	if (!divide) return null;
	const factor = multiply / divide;
	// formulaType 2 is read as the reciprocal, so one row can express either direction.
	return row.formulaType === 2 ? (factor ? 1 / factor : null) : factor;
}

export type ProductTypeRequest = Omit<ProductTypeDto, 'id'>;
export type ProductGroupRequest = Omit<ProductGroupDto, 'id'>;
export type ProductRequest = Omit<ProductDto, 'id'> & {
	boms?: BomRequest[],
	routings?: RoutingRequest[]
};
export type BomRequest = Omit<BomDto, 'id'> & {
	bomDetails?: BomDetailRequest[],
	bomProducts?: BomProductRequest[]
};
export type BomDetailRequest = Omit<BomDetailDto, 'id'>;
export type BomProductRequest = Omit<BomProductDto, 'id'>;
export type UnitRequest = Omit<UnitDto, 'id'> & {
	unitConversions?: UnitConversionRequest[]
};

/**
 * `Product.Status` and `Bom.Status` are nullable ints with no enum or lookup table behind
 * them, the same situation as Line.Status and Machine.Status. These labels are an
 * assumption — change the pairs here if the real coding differs.
 */
export const PRODUCT_STATUSES = [
	{ labelKey: 'product.status.inUse', value: 1, severity: 'success' as const },
	{ labelKey: 'product.status.stopped', value: 0, severity: 'danger' as const },
];

export function productStatusOf(status?: number | null) {
	return PRODUCT_STATUSES.find(s => s.value === status);
}

export const PRODUCT_NATURES = [
	{ labelKey: 'product.nature.finishedProduct', value: 1 },
	{ labelKey: 'product.nature.rawMaterial', value: 2 },
	{ labelKey: 'product.nature.goods', value: 3 },
	{ labelKey: 'product.nature.toolsAndEquipment', value: 4 },
];

export const PRODUCT_WARRANTY_PERIOD_UNITS = [
	{ labelKey: 'product.warrantyUnit.day', value: 1 },
	{ labelKey: 'product.warrantyUnit.month', value: 2 },
	{ labelKey: 'product.warrantyUnit.year', value: 3 },
];

/**
 * How much of a component one build actually consumes: the nominal quantity, grown by the
 * proportional scrap rate, plus whatever is lost regardless of batch size.
 */
export function requiredQuantity(line: BomDetailDto): number | null {
	const quantity = line.quantity;
	if (quantity == null) return null;
	const scaled = quantity * (1 + (line.scrapRate ?? 0) / 100);
	return scaled + (line.fixedScrapQty ?? 0);
}

export interface RoutingDto {
	id: number;
	/** The product this routing (process specification) describes. */
	productId?: number | null;
	routingCode: string;
	routingName: string;
	version?: string | null;
	dateEffective?: string | null;
	isActive: boolean;
	routingOperations: RoutingOperationDto[];
	routingProducts: RoutingProductDto[];
}

export type RoutingRequest = Omit<RoutingDto, 'id'> & {
	routingOperations?: RoutingOperationRequest[];
	routingProducts?: RoutingProductRequest[];
};

export interface RoutingOperationDto {
	id: number;
	/** The routing the work step belongs to. */
	routingId?: number | null;
	sequence?: number | null;
	routingOperationCode: string;
	routingOperationName: string;
	description?: string | null;
	isFinishOperation: boolean;
	isOutputOperation: boolean;
	machineId?: number | null;
	machineCode?: string | null;
	machineName?: string | null;
}

export type RoutingOperationRequest = Omit<RoutingOperationDto, 'id' | 'machineCode' | 'machineName'>;

export interface RoutingProductDto {
	id: number;
	routingId?: number | null;
	productId?: number | null;
}

export type RoutingProductRequest = Omit<RoutingProductDto, 'id'>;

export interface ProductOption {
	value: number;
	label: string;
	code: string;
	name: string;
	unit: string;
	drawingNo: string;
	statusLabel: string;
	statusSeverity: 'success' | 'danger' | undefined;
}
