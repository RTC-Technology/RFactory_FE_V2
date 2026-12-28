import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, OnInit, signal, untracked, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { ColorPickerModule } from 'primeng/colorpicker';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { PanelModule } from 'primeng/panel';
import { SelectModule } from 'primeng/select';
import { SplitterModule } from 'primeng/splitter';
import { Table, TableModule } from 'primeng/table';
import { TabsModule } from 'primeng/tabs';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { filter, forkJoin, Observable } from 'rxjs';
import { PermissionAwarePage } from 'src/app/core/auth/permission-aware-page';
import { PERMISSIONS } from 'src/app/core/auth/permissions';
import { I18nService } from 'src/app/core/services/i18n.service';
import { BomApiService, BomDetailApiService, BomProductApiService, ProductApiService, UnitApiService } from 'src/app/core/services/product-api.service';
import { SplitStateService } from 'src/app/core/services/split-state.service';
import { BomDetailDto, BomDto, BomProductDto, ProductDto, ProductOption, productStatusOf } from 'src/app/domain/models/product.model';
import { HasPermissionDirective } from 'src/app/shared/directives/has-permission.directive';
import { BomRequest } from '../../domain/models/product.model';

type EntityKind = 'bom' | 'bomDetail' | 'bomProduct';

@Component({
	selector: 'app-bom',
	imports: [
		CommonModule,
		FormsModule,
		TableModule,
		ButtonModule,
		DialogModule,
		ConfirmDialogModule,
		ToastModule,
		InputTextModule,
		InputNumberModule,
		SelectModule,
		TagModule,
		ToggleSwitchModule,
		CheckboxModule,
		TabsModule,
		HasPermissionDirective,
		SplitterModule,
		InputGroupModule,
		InputGroupAddonModule,
		ColorPickerModule,
		PanelModule,
	],
	providers: [MessageService, ConfirmationService],
	standalone: true,
	templateUrl: './bom.component.html',
	styleUrl: './bom.component.scss',
})
export class BomComponent extends PermissionAwarePage implements OnInit {
	private readonly bomApi = inject(BomApiService);
	private readonly bomDetailApi = inject(BomDetailApiService);
	private readonly bomProductApi = inject(BomProductApiService);

	private readonly productApi = inject(ProductApiService);
	private readonly unitApi = inject(UnitApiService);

	private readonly messages = inject(MessageService);
	private readonly confirm = inject(ConfirmationService);

	readonly i18n = inject(I18nService);
	readonly split = inject(SplitStateService);

	readonly loading = computed(() => this.bomApi.loading());

	// ─── Lookups ────────────────────────────────────────────────────────────────
	unitLabel(id?: number | null): string {
		const unit = this.unitApi.items().find(u => u.id === id);
		return unit ? (unit.symbol || unit.unitCode) : '';
	}

	productLabel(id?: number | null): string {
		const p = this.productApi.items().find(p => p.id === id);
		return p ? `${p.productCode}\n${p.productName}` : '';
	}

	productName(id?: number | null): string {
		if (id == null) return '';
		return this.productApi.items().find(p => p.id === id)?.productName ?? '';
	}

	productOptions(defaultWarehouseId?: number | null): ProductOption[] {
		const units = new Map(this.unitApi.items().map(u => [u.id, u.symbol || u.unitCode]));

		return this.productApi.items()
			.filter(x => x.defaultWarehouseId == defaultWarehouseId)
			.map(p => {
				const status = productStatusOf(p.status);
				// const label = defaultWarehouseId == 2 ? `${p.productCode} . ${p.productName}` : `${p.productCode}`;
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
	}

	readonly unitOptions = computed(() =>
		this.unitApi.items().map(u => ({ label: `${u.unitCode}`, value: u.id })));

	// ─── Selection ──────────────────────────────────────────────────────────────
	readonly selectedBom = signal<BomDto | null>(null);
	readonly selectedBomDetail = signal<BomDetailDto | null>(null);
	readonly selectedBomProduct = signal<BomProductDto | null>(null);

	readonly boms = computed(() => {
		const all = this.bomApi.items();
		return all;
	});

	readonly bomDetails = computed(() => {
		const id = this.selectedBom()?.id;
		if (id == null) return [];
		return this.bomDetailApi.items().filter(e => e.bomId === id);
	});

	readonly bomProducts = computed(() => {
		const id = this.selectedBom()?.id;
		if (id == null) return [];
		return this.bomProductApi.items().filter(e => e.bomId === id);
	});


	// ─── Global filter ──────────────────────────────────────────────────────────
	private readonly bomTable = viewChild<Table>('bomTable');
	private readonly bomDetailTable = viewChild<Table>('bomDetailTable');
	private readonly bomProductTable = viewChild<Table>('bomProductTable');

	readonly filterFields: Record<EntityKind, string[]> = {
		bom: ['bomCode', 'bomName', 'version'],
		bomDetail: ['quantity', 'scrapRate', 'fixedScrapQty'],
		bomProduct: [''],
	};

	applyFilter(kind: EntityKind, value: string): void {
		const table = {
			bom: this.bomTable(),
			bomDetail: this.bomDetailTable(),
			bomProduct: this.bomProductTable(),
		}[kind];
		table?.filterGlobal(value, 'contains');
	}

	onFiltered(kind: EntityKind, rows: unknown[] | null | undefined): void {
		const visible = (rows ?? []) as { id: number }[];
		if (kind === 'bom') {
			this.selectedBom.set(this._reconcile(this.selectedBom(), visible as BomDto[]));
		} else if (kind === 'bomDetail') {
			this.selectedBomDetail.set(this._reconcile(this.selectedBomDetail(), visible as BomDetailDto[]));
		} else if (kind === 'bomProduct') {
			this.selectedBomProduct.set(this._reconcile(this.selectedBomProduct(), visible as BomProductDto[]));
		}
	}

	selectBom(bom: BomDto): void {
		if (this.selectedBom()?.id === bom.id) return;
		this.selectedBom.set(bom);
	}

	selectBomDetail(detail: BomDetailDto): void {
		if (this.selectedBomDetail()?.id === detail.id) return;
		this.selectedBomDetail.set(detail);
	}

	selectBomProduct(product: BomProductDto): void {
		if (this.selectedBomProduct()?.id === product.id) return;
		this.selectedBomProduct.set(product);
	}


	constructor() {
		// The combinations below each drive one list inside the detail modal, so the selected
		// row has to stay valid when the underlying set changes (filter, reload, delete).
		super(PERMISSIONS.bom);

		effect(() => {
			const boms = this.boms();
			untracked(() => this.selectedBom.set(this._reconcile(this.selectedBom(), boms)));
		});

		effect(() => {
			const bomDetails = this.bomDetails();
			untracked(() => this.selectedBomDetail.set(this._reconcile(this.selectedBomDetail(), bomDetails)));
		});

		effect(() => {
			const bomProducts = this.bomProducts();
			untracked(() => this.selectedBomProduct.set(this._reconcile(this.selectedBomProduct(), bomProducts)));
		});
	}

	ngOnInit(): void {
		this.reload();
	}

	reload(): void {
		forkJoin({
			boms: this.bomApi.load(),
			bomDetails: this.bomDetailApi.load(),
			bomProducts: this.bomProductApi.load(),

			units: this.unitApi.load(),
			products: this.productApi.load(),
		}).subscribe({
			error: (err: HttpErrorResponse) => this._fail(this.i18n.t('bom.err.load'), err),
		});
	}

	// ─── Dialog ─────────────────────────────────────────────────────────────────
	readonly dialogOpen = signal(false);
	readonly resultOpen = signal(false);

	readonly editingId = signal<number | null>(null);
	readonly saving = signal(false);
	readonly formError = signal('');

	form = this._emptyForm();
	readonly detailRows = signal<BomDetailDto[]>([]);
	readonly productRows = signal<BomProductDto[]>([]);

	private _tempDetailId = 0;

	readonly dialogTitle = computed(() =>
		this.i18n.t(this.editingId() ? 'plant.dialog.edit' : 'plant.dialog.add', {
			entity: this.i18n.t('bom.lower'),
		}));

	openCreate(): void {
		this.editingId.set(null);
		this.formError.set('');

		this.form = { ...this._emptyForm() };
		this.detailRows.set([this._emptyBomDetail()]);
		this.productRows.set([this._emptyBomProduct()]);

		this.dialogOpen.set(true);
	}

	openEdit(): void {
		const row = this.selectedBom();
		if (!row) return;
		this.editingId.set(row.id);
		this.formError.set('');

		this.form = {
			productId: row.productId ?? null,
			bomCode: row.bomCode,
			bomName: row.bomName,
			version: row.version ?? null,
			status: row.status ?? 1,
			isActive: row.isActive
		};

		this.detailRows.set(
			this.bomDetailApi.items()
				.filter(d => d.bomId === row.id)
				.map(d => ({ ...d })));

		this.productRows.set(
			this.bomProductApi.items()
				.filter(d => d.bomId === row.id)
				.map(d => ({ ...d })));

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

		// One call carrying the header and every line: the backend writes them in a single
		// transaction, so a rejected line cannot leave a receipt behind.
		this._saveBom(id).subscribe({
			next: () => {
				this.saving.set(false);
				this.dialogOpen.set(false);
				this.reload();
				this._ok(this.i18n.t(id ? 'plant.ok.updated' : 'plant.ok.created', {
					entity: this.i18n.t('bom.lower'),
				}));
			},
			error: (err: HttpErrorResponse) => {
				this.saving.set(false);
				this.formError.set(err.error?.message
					|| this.i18n.t('plant.err.saveFailed', { entity: this.i18n.t('bom.lower') }));
			},
		});
	}

	askDelete(): void {
		const row = this.selectedBom();
		if (!row) return;

		this.confirm.confirm({
			header: this.i18n.t('plant.confirm.title', { entity: this.i18n.t('bom.lower') }),
			message: `${this.i18n.t('plant.confirm.message', { label: row.bomCode })} ${this.i18n.t('common.notUndoable')}`,
			acceptLabel: this.i18n.t('common.delete'),
			rejectLabel: this.i18n.t('common.cancel'),
			acceptButtonStyleClass: 'p-button-danger',
			rejectButtonStyleClass: 'p-button-text',
			// The backend owns the "still used by products" rule and returns its own message.
			accept: () => this.bomApi.remove(row.id).subscribe({
				next: () => { this.reload(); this._ok(this.i18n.t('plant.ok.deleted', { label: row.bomCode })); },
				error: (err: HttpErrorResponse) =>
					this._fail(this.i18n.t('plant.err.deleteFailed', { entity: this.i18n.t('bom.lower') }), err),
			}),
		});
	}

	bomDetailTotal(): number {
		return this.detailRows().reduce((total, d) => total + (d.quantity || 0), 0);
	}

	// ─── rule grid ────────────────────────────────────────────────────────────
	addDetailRow(): void {
		this.detailRows.update(rows => [...rows, this._emptyBomDetail()]);
	}

	removeDetailRow(row: BomDetailDto): void {
		this.detailRows.update(rows => rows.filter(r => r !== row));
	}

	addProductRow(): void {
		this.productRows.update(rows => [...rows, this._emptyBomProduct()]);
	}

	removeProductRow(row: BomProductDto): void {
		this.productRows.update(rows => rows.filter(r => r !== row));
	}

	onDetailProductChange(row: BomDetailDto, productId: number | null): void {
		row.productId = productId ?? 0;
		const product = this.productApi.items().find(p => p.id === productId);
		row.unitId = product?.defaultUnitId ?? row.unitId;
	}

	// ─── Internals ──────────────────────────────────────────────────────────────
	private _emptyForm() {
		return {
			productId: null as number | null,
			bomCode: '',
			bomName: '',
			version: null as string | null,
			status: 1,
			isActive: true
		};
	}

	private _emptyBomDetail(): BomDetailDto {
		return {
			id: --this._tempDetailId,
			bomId: 0,
			productId: 0,
			quantity: 0,
			unitId: 0,
			scrapRate: 0,
			fixedScrapQty: 0,
		};
	}
	private _emptyBomProduct(): BomProductDto {
		return {
			id: --this._tempDetailId,
			bomId: 0,
			productId: null as number | null,
		};
	}


	private _validate(): string {
		const bomCode = this.form.bomCode.trim();
		if (!bomCode) return this.i18n.t('bom.err.bomCodeRequired');
		if (!this.form.bomName.trim()) return this.i18n.t('bom.err.bomNameRequired');
		if (!this.form.version?.trim()) return this.i18n.t('bom.err.bomVersionRequired');

		// Validate bom details
		const details = this.detailRows();
		if (!details || details.length === 0) return this.i18n.t('bomDetail.err.detailLinesRequired');

		for (let j = 0; j < details.length; j++) {
			const detail = details[j];
			const line = j + 1;

			if (!detail.productId) return this.i18n.t('bomDetail.err.productRequired', { line });
			if (!detail.quantity) return this.i18n.t('bomDetail.err.quantityRequired', { line });
			if (detail.quantity <= 0) return this.i18n.t('bomDetail.err.quantityInvalid', { line });
		}

		const clash = this.bomApi.items().find(
			bom =>
				bom.bomCode.toLowerCase() === bomCode.toLowerCase() &&
				bom.id !== this.editingId(),
		);

		return clash
			? this.i18n.t('bom.err.codeTaken', { code: bomCode })
			: '';
	}

	/** Reports the first bad line by its position — the operator reads the grid by row, not by id. */

	private _saveBom(id: number | null): Observable<BomDto> {
		const body: BomRequest = {
			productId: this.form.productId ?? null,
			bomCode: this.form.bomCode,
			bomName: this.form.bomName,
			version: this.form.version ?? null,
			status: this.form.status ?? 1,
			isActive: this.form.isActive,
			bomDetails: this.detailRows().map((op: BomDetailDto) => ({
				id: op.id > 0 ? op.id : 0,
				bomId: op.bomId,
				productId: op.productId,
				quantity: op.quantity,
				unitId: op.unitId,
				scrapRate: op.scrapRate,
				fixedScrapQty: op.fixedScrapQty,
			})),

			bomProducts: this.productRows().map((op: BomProductDto) => ({
				id: op.id > 0 ? op.id : 0,
				bomId: op.bomId,
				productId: op.productId || null,
			})),
		};
		return id ? this.bomApi.update(id, body) : this.bomApi.create(body);
	}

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
}
