import { CommonModule, formatDate } from '@angular/common';
import { Component, computed, effect, inject, OnInit, signal, untracked, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { RadioButton } from 'primeng/radiobutton';
import { Table, TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { TextareaModule } from 'primeng/textarea';
import { ToastModule } from 'primeng/toast';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { CurrencyApiService, SupplierApiService } from '../../core/services/master-data-api.service';
import { I18nService } from '../../core/services/i18n.service';
import { PermissionAwarePage } from '../../core/auth/permission-aware-page';
import { PERMISSIONS } from '../../core/auth/permissions';
import { SUPPLIER_STATUS, SupplierDto, SupplierRequest, supplierStatusOf } from '../../domain/models/master-data.model';
import { HttpErrorResponse } from '@angular/common/http';
import { forkJoin, Observable } from 'rxjs';
import { SelectModule } from 'primeng/select';
import { InputMaskModule } from 'primeng/inputmask';
import { HasPermissionDirective } from 'src/app/shared/directives/has-permission.directive';
import { SplitterModule } from 'primeng/splitter';
import { SplitStateService } from 'src/app/core/services/split-state.service';
import { ProductApiService, UnitApiService, UnitCategoryApiService, UnitConversionPartnerApiService } from 'src/app/core/services/product-api.service';
import { CONVERSION_PARTNER_TYPE_ENUM, FORMULA_TYPE_ENUM, ProductOption, productStatusOf, UnitConversionPartnerDto } from 'src/app/domain/models/product.model';

type EntityKind = 'supplier' | 'unitConversionPartner';

@Component({
	selector: 'app-supplier',
	standalone: true,
	imports: [
		CommonModule, FormsModule,
		TableModule, ButtonModule, DialogModule, ConfirmDialogModule, ToastModule,
		InputTextModule, InputNumberModule, TextareaModule, TagModule, ToggleSwitchModule,
		SelectModule, InputMaskModule, CheckboxModule, RadioButton,
		HasPermissionDirective,
		SplitterModule,
	],
	providers: [MessageService, ConfirmationService],
	templateUrl: './supplier.component.html',
	styleUrl: './supplier.component.scss',
})
export class SupplierComponent extends PermissionAwarePage implements OnInit {
	private readonly supplierApi = inject(SupplierApiService);
	private readonly currencyApi = inject(CurrencyApiService);
	private readonly unitApi = inject(UnitApiService);
	private readonly unitCategoryApi = inject(UnitCategoryApiService);
	private readonly productApi = inject(ProductApiService);
	private readonly unitConversionApi = inject(UnitConversionPartnerApiService);

	private readonly messages = inject(MessageService);
	private readonly confirm = inject(ConfirmationService);
	readonly i18n = inject(I18nService);

	readonly statusOf = supplierStatusOf;

	readonly split = inject(SplitStateService);
	readonly loading = this.supplierApi.loading;

	readonly suppliers = computed(() =>
		[...this.supplierApi.items()].sort((a, b) =>
			(a.id ?? Number.MAX_SAFE_INTEGER) - (b.id ?? Number.MAX_SAFE_INTEGER)
			|| a.supplierCode.localeCompare(b.supplierCode)));


	// ─── Lookups ────────────────────────────────────────────────────────────────


	statusLabel(value: number): string {
		const type = SUPPLIER_STATUS.find(s => s.value === value);
		return type ? this.i18n.t(type.labelKey) : '';
	}

	currencyLabel(value?: string | null): string {
		if (value == null) return '';
		const currency = this.currencyApi.items().find(u => u.currencyCode === value);
		return currency ? `${currency.currencyCode} · ${currency.currencyName}` : '';
	}

	readonly statusOptions = computed(() =>
		SUPPLIER_STATUS.map(s => ({ label: this.i18n.t(s.labelKey), value: s.value })));

	readonly currencyOptions = computed(() =>
		this.currencyApi.items().map(u => ({ label: `${u.currencyCode} · ${u.currencyName}`, value: u.currencyCode })));

	productLabel(id?: number | null): string {
		if (id == null) return '';
		const product = this.productApi.items().find(p => p.id === id);
		return product ? `${product.productCode} · ${product.productName}` : '';
	}

	productName(id?: number | null): string {
		if (id == null) return '';
		return this.productApi.items().find(p => p.id === id)?.productName ?? '';
	}

	unitLabel(id?: number | null): string {
		if (id == null) return '';
		const unit = this.unitApi.items().find(u => u.id === id);
		return unit ? (unit.unitName ? `${unit.unitCode} · ${unit.unitName}` : unit.unitCode) : '';
	}

	formulaTypeLabel(value?: number | null): string {
		if (value == null) return '';
		return this.i18n.t(value === FORMULA_TYPE_ENUM.DIVIDE ? 'unit.divide' : 'unit.multiply');
	}

	conversionFactorValue(row: UnitConversionPartnerDto): number {
		return row.formulaType === FORMULA_TYPE_ENUM.DIVIDE
			? (row.divideValue ?? row.factor ?? 0)
			: (row.multiplyValue ?? row.factor ?? 0);
	}

	readonly unitOptions = computed(() => {
		const categories = new Map(
			this.unitCategoryApi.items().map(c => [c.id, `${c.unitCategoryCode} · ${c.unitCategoryName}`]),
		);
		const groups = new Map<number | string, { label: string; items: { label: string; value: number }[] }>();

		for (const unit of this.unitApi.items()) {
			const catId = unit.unitCategoryId ?? 'uncategorized';
			if (!groups.has(catId)) {
				const catLabel = unit.unitCategoryId != null
					? (categories.get(unit.unitCategoryId) ?? `#${unit.unitCategoryId}`)
					: '—';
				groups.set(catId, { label: catLabel, items: [] });
			}
			groups.get(catId)!.items.push({
				label: unit.unitName ? `${unit.unitCode}` : unit.unitCode,
				value: unit.id,
			});
		}

		return Array.from(groups.values());
	});

	readonly productOptions = computed<ProductOption[]>(() => {
		const units = new Map(this.unitApi.items().map(u => [u.id, u.symbol || u.unitCode]));

		return this.productApi.items().map(p => {
			const status = productStatusOf(p.status);
			return {
				value: p.id,
				label: `${p.productCode}`,
				code: p.productCode,
				name: p.productName,
				unit: (p.defaultUnitId != null ? units.get(p.defaultUnitId) : '') ?? '',
				drawingNo: p.drawingNo ?? '',
				statusLabel: status ? this.i18n.t(status.labelKey) : '',
				statusSeverity: status?.severity,
			};
		});
	});

	// ─── Selection ──────────────────────────────────────────────────────────────
	readonly selected = signal<SupplierDto | null>(null);
	readonly selectedUnitConversion = signal<UnitConversionPartnerDto | null>(null);

	readonly unitConversionPartners = computed(() => {
		const id = this.selected()?.id;
		if (id == null) return [];
		return this.unitConversionApi.items()
			.filter(e => e.partnerType === CONVERSION_PARTNER_TYPE_ENUM.SUPPLIER && e.partnerId === id);
	});

	constructor() {
		// Single-entity screen: the toolbar reads canAdd()/canEdit()/canDelete() straight off
		// the base rather than naming a code per button.
		super(PERMISSIONS.supplier);

		effect(() => {
			const rows = this.suppliers();
			untracked(() => this.selected.set(this._reconcile(this.selected(), rows)));
		});

		effect(() => {
			const list = this.unitConversionPartners();
			untracked(() => this.selectedUnitConversion.set(this._reconcile(this.selectedUnitConversion(), list)));
		});
	}

	ngOnInit(): void {
		this.reload();
	}

	reload(): void {
		forkJoin({
			suppliers: this.supplierApi.load(),
			currencies: this.currencyApi.load(),
			units: this.unitApi.load(),
			unitCategories: this.unitCategoryApi.load(),
			products: this.productApi.load(),
			unitConversions: this.unitConversionApi.load(),
		}).subscribe({
			error: (err: HttpErrorResponse) => this._fail(this.i18n.t('supplier.err.load'), err),
		});
	}

	// ─── Filter ─────────────────────────────────────────────────────────────────

	private readonly supplierTable = viewChild<Table>('supplierTable');
	private readonly unitConversionTable = viewChild<Table>('unitConversionTable');
	readonly filterFields: Record<EntityKind, string[]> = {
		supplier: ['supplierCode', 'supplierName', 'shortName', 'taxCode', 'contactPerson', 'phone', 'email', 'description'],
		unitConversionPartner: ['note'],
	};

	applyFilter(kind: EntityKind, value: string): void {
		const table = {
			supplier: this.supplierTable(),
			unitConversionPartner: this.unitConversionTable(),
		}[kind];
		table?.filterGlobal(value, 'contains');
	}

	onFiltered(kind: EntityKind, rows: unknown[] | null | undefined): void {
		const visible = (rows ?? []) as { id: number }[];
		if (kind === 'supplier') {
			this.selected.set(this._reconcile(this.selected(), visible as SupplierDto[]));
		} else if (kind === 'unitConversionPartner') {
			this.selectedUnitConversion.set(this._reconcile(this.selectedUnitConversion(), visible as UnitConversionPartnerDto[]));
		}
	}

	select(row: SupplierDto): void {
		this.selected.set(row);
	}

	selectUnitConversion(row: UnitConversionPartnerDto): void {
		if (this.selectedUnitConversion()?.id === row.id) return;
		this.selectedUnitConversion.set(row);
	}

	// ─── Dialog ─────────────────────────────────────────────────────────────────

	readonly dialogOpen = signal(false);
	readonly editingId = signal<number | null>(null);
	readonly saving = signal(false);
	readonly formError = signal('');

	form = this._emptyForm();
	readonly unitConversionRows = signal<UnitConversionPartnerDto[]>([]);
	private _tempItemId = 0;

	readonly dialogTitle = computed(() =>
		this.i18n.t(this.editingId() ? 'supplier.dialog.edit' : 'supplier.dialog.add', {
			entity: this.i18n.t('supplier.lower'),
		}));

	openCreate(): void {
		this.editingId.set(null);
		this.formError.set('');
		this.form = { ...this._emptyForm(), supplierCode: '' };
		this.unitConversionRows.set([this._emptyUnitConversionRow()]);
		this.dialogOpen.set(true);
	}

	openEdit(): void {
		const row = this.selected();
		if (!row) return;
		this.editingId.set(row.id);
		this.formError.set('');
		this.form = {
			supplierCode: row.supplierCode,
			supplierName: row.supplierName,
			shortName: row.shortName ?? '',
			taxCode: row.taxCode ?? '',
			supplierType: row.supplierType ?? '',
			phone: row.phone ?? '',
			email: row.email ?? '',
			website: row.website ?? '',
			contactPerson: row.contactPerson ?? '',
			paymentTerm: row.paymentTerm ?? '',
			currencyCode: row.currencyCode ?? '',
			status: row.status,
			description: row.description ?? '',
		};
		this.unitConversionRows.set(
			this.unitConversionApi.items()
				.filter(d => d.partnerType === CONVERSION_PARTNER_TYPE_ENUM.SUPPLIER && d.partnerId === row.id)
				.map(d => ({
					...d,
					effectiveFrom: d.effectiveFrom ? formatDate(d.effectiveFrom, 'yyyy-MM-dd', 'en-US') : null,
					effectiveTo: d.effectiveTo ? formatDate(d.effectiveTo, 'yyyy-MM-dd', 'en-US') : null,
					factor: d.formulaType === FORMULA_TYPE_ENUM.DIVIDE ? (d.divideValue ?? 1) : (d.multiplyValue ?? 1),
				})));
		this.dialogOpen.set(true);
	}

	save(): void {
		const error = this._validate();
		if (error) {
			this.formError.set(error);
			return;
		}

		this.saving.set(true);
		this.formError.set('');

		const id = this.editingId();

		this._saveSupplier(id).subscribe({
			next: () => {
				this.saving.set(false);
				this.dialogOpen.set(false);
				this.reload();
				this._ok(this.i18n.t(id ? 'supplier.ok.updated' : 'supplier.ok.created', {
					entity: this.i18n.t('supplier.lower'),
				}));
			},
			error: (err: HttpErrorResponse) => {
				this.saving.set(false);
				this.formError.set(err.error?.message
					|| this.i18n.t('supplier.err.saveFailed', { entity: this.i18n.t('supplier.lower') }));
			},
		});


	}

	askDelete(): void {
		const row = this.selected();
		if (!row) return;

		this.confirm.confirm({
			header: this.i18n.t('supplier.confirm.title', { entity: this.i18n.t('supplier.lower') }),
			message: `${this.i18n.t('supplier.confirm.message', { label: row.supplierName })} ${this.i18n.t('common.notUndoable')}`,
			acceptLabel: this.i18n.t('common.delete'),
			rejectLabel: this.i18n.t('common.cancel'),
			acceptButtonStyleClass: 'p-button-danger',
			rejectButtonStyleClass: 'p-button-text',
			// The backend owns the "still used by products" rule and returns its own message.
			accept: () => this.supplierApi.remove(row.id).subscribe({
				next: () => { this.reload(); this._ok(this.i18n.t('supplier.ok.deleted', { label: row.supplierName })); },
				error: (err: HttpErrorResponse) =>
					this._fail(this.i18n.t('supplier.err.deleteFailed', { entity: this.i18n.t('supplier.lower') }), err),
			}),
		});
	}

	// ─── Internals ──────────────────────────────────────────────────────────────

	addUnitRow(): void {
		this.unitConversionRows.update(rows => [...rows, this._emptyUnitConversionRow()]);
	}

	removeUnitRow(row: UnitConversionPartnerDto): void {
		this.unitConversionRows.update(rows => rows.filter(r => r !== row));
	}

	private _emptyUnitConversionRow(): UnitConversionPartnerDto {
		return {
			id: this._tempItemId--,
			partnerType: CONVERSION_PARTNER_TYPE_ENUM.SUPPLIER,
			partnerId: this.editingId() ?? 0,
			productId: null,
			fromUnitId: null,
			toUnitId: null,
			multiplyValue: 1,
			divideValue: 1,
			formulaType: FORMULA_TYPE_ENUM.MULTIPLY,
			effectiveFrom: formatDate(new Date(), 'yyyy-MM-dd', 'en-US'),
			effectiveTo: null,
			isDefault: false,
			isActive: true,
			note: null,
			factor: 1,
		};
	}

	private _emptyForm() {
		return {
			supplierCode: null as string | null,
			supplierName: null as string | null,
			shortName: null as string | null,
			taxCode: null as string | null,
			supplierType: null as string | null,
			phone: null as string | null,
			email: null as string | null,
			website: null as string | null,
			contactPerson: null as string | null,
			paymentTerm: null as string | null,
			currencyCode: null as string | null,
			status: 1,
			description: null as string | null
		};
	}

	// private _nextSortOrder(): number {
	//   return this.types().reduce((max, t) => Math.max(max, t.sortOrder ?? 0), 0) + 1;
	// }

	private _reconcile<T extends { id: number }>(current: T | null, rows: T[]): T | null {
		const match = current ? rows.find(row => row.id === current.id) : undefined;
		return match ?? rows[0] ?? null;
	}

	private _ok(detail: string): void {
		this.messages.add({ severity: 'success', summary: this.i18n.t('common.success'), detail, life: 2500 });
	}

	private _fail(detail: string, err?: HttpErrorResponse): void {
		this.messages.add({
			severity: 'error',
			summary: this.i18n.t('common.error'),
			detail: err?.error?.message || detail,
			life: 4500,
		});
	}

	private _validate(): string {
		const supplierCode = this.form.supplierCode?.trim();

		if (!supplierCode) {
			return this.i18n.t('supplier.err.supplierCodeRequired');
		}

		if (!this.form.supplierName) {
			return this.i18n.t('supplier.err.supplierNameRequired');
		}

		// SupplierCode is unique across the entire supplier list.
		const clash = this.supplierApi.items().find(
			supplier =>
				supplier.supplierCode.toLowerCase() === supplierCode.toLowerCase() &&
				supplier.id !== this.editingId(),
		);

		return clash
			? this.i18n.t('supplier.err.codeTaken', { code: supplierCode })
			: '';
	}

	private _saveSupplier(id: number | null): Observable<SupplierDto> {
		const body: SupplierRequest = {
			supplierCode: this.form.supplierCode?.trim() || '',
			supplierName: this.form.supplierName?.trim() || '',
			shortName: this.form.shortName?.trim() || null,
			taxCode: this.form.taxCode?.trim() || null,
			supplierType: this.form.supplierType?.trim() || null,
			phone: this.form.phone?.trim() || null,
			email: this.form.email?.trim() || null,
			website: this.form.website?.trim() || null,
			contactPerson: this.form.contactPerson?.trim() || null,
			paymentTerm: this.form.paymentTerm?.trim() || null,
			currencyCode: this.form.currencyCode?.trim() || null,
			status: this.form.status,
			description: this.form.description?.trim() || null,
			unitConversionPartners: this.unitConversionRows().map((r) => ({
				id: r.id > 0 ? r.id : 0,
				partnerType: r.partnerType ?? CONVERSION_PARTNER_TYPE_ENUM.SUPPLIER,
				partnerId: r.partnerId ?? (id ?? 0),
				productId: r.productId ?? null,
				fromUnitId: r.fromUnitId ?? null,
				toUnitId: r.toUnitId ?? null,
				multiplyValue: (r.formulaType ?? FORMULA_TYPE_ENUM.MULTIPLY) === FORMULA_TYPE_ENUM.MULTIPLY
					? (r.factor ?? r.multiplyValue ?? 0)
					: 0,
				divideValue: (r.formulaType ?? FORMULA_TYPE_ENUM.MULTIPLY) === FORMULA_TYPE_ENUM.DIVIDE
					? (r.factor ?? r.divideValue ?? 0)
					: 0,
				formulaType: r.formulaType ?? FORMULA_TYPE_ENUM.MULTIPLY,
				effectiveFrom: r.effectiveFrom || null,
				effectiveTo: r.effectiveTo || null,
				isDefault: r.isDefault ?? false,
				isActive: r.isActive ?? true,
				note: r.note ?? null,
			})),
		};
		return id ? this.supplierApi.update(id, body) : this.supplierApi.create(body);
	}
}
