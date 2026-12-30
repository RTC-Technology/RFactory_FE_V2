import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, OnInit, signal, untracked, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MessageService, ConfirmationService } from 'primeng/api';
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
import { Textarea } from 'primeng/textarea';
import { forkJoin, Observable } from 'rxjs';
import { PermissionAwarePage } from 'src/app/core/auth/permission-aware-page';
import { PERMISSIONS } from 'src/app/core/auth/permissions';
import { MachineApiService, MachineTypeApiService } from 'src/app/core/services/equipment-api.service';
import { I18nService } from 'src/app/core/services/i18n.service';
import { ProductApiService, RoutingApiService, RoutingOperationApiService, RoutingProductApiService, UnitApiService } from 'src/app/core/services/product-api.service';
import { SplitStateService } from 'src/app/core/services/split-state.service';
import { ProductOption, productStatusOf, RoutingDto, RoutingOperationDto, RoutingProductDto, RoutingRequest } from 'src/app/domain/models/product.model';
import { HasPermissionDirective } from 'src/app/shared/directives/has-permission.directive';

type EntityKind = 'routing' | 'routingOperation' | 'routingProduct';

@Component({
	selector: 'app-routing',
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
		Textarea,
	],
	providers: [MessageService, ConfirmationService],
	standalone: true,
	templateUrl: './routing.component.html',
	styleUrl: './routing.component.scss',
})
export class RoutingComponent extends PermissionAwarePage implements OnInit {
	private readonly routingApi = inject(RoutingApiService);
	private readonly routingOperationApi = inject(RoutingOperationApiService);
	private readonly routingProductApi = inject(RoutingProductApiService);

	private readonly productApi = inject(ProductApiService);
	private readonly unitApi = inject(UnitApiService);
	private readonly machineApi = inject(MachineApiService);
	private readonly machineTypeApi = inject(MachineTypeApiService);

	private readonly messages = inject(MessageService);
	private readonly confirm = inject(ConfirmationService);

	readonly i18n = inject(I18nService);
	readonly split = inject(SplitStateService);

	readonly loading = computed(() => this.routingApi.loading());

	// ─── Lookups ────────────────────────────────────────────────────────────────
	unitLabel(id?: number | null): string {
		const unit = this.unitApi.items().find(u => u.id === id);
		return unit ? (unit.symbol || unit.unitCode) : '';
	}

	productLabel(id?: number | null): string {
		const p = this.productApi.items().find(p => p.id === id);
		return p ? `${p.productCode}\n${p.productName}` : '';
	}

	machineLabel(id?: number | null): string {
		const p = this.machineApi.items().find(p => p.id === id);
		return p ? `${p.machineName}` : '';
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

	readonly machineOptions = computed(() => {
		const typeMap = new Map(this.machineTypeApi.items().map(t => [t.id, t.machineTypeName]));
		const groups = new Map<string, { label: string; items: { label: string; value: number }[] }>();

		for (const m of this.machineApi.items()) {
			const key = m.machineTypeId != null ? String(m.machineTypeId) : '__none__';
			const label = (m.machineTypeId != null ? typeMap.get(m.machineTypeId) : undefined) || '—';
			let group = groups.get(key);
			if (!group) {
				group = { label, items: [] };
				groups.set(key, group);
			}
			group.items.push({ label: m.machineName, value: m.id });
		}

		// Keep untyped machines at the bottom.
		const none = groups.get('__none__');
		groups.delete('__none__');
		const result = [...groups.values()];
		if (none) result.push(none);
		return result;
	});

	// ─── Selection ──────────────────────────────────────────────────────────────
	readonly selectedRouting = signal<RoutingDto | null>(null);
	readonly selectedRoutingOperation = signal<RoutingOperationDto | null>(null);
	readonly selectedRoutingProduct = signal<RoutingProductDto | null>(null);

	readonly routings = computed(() => {
		const all = this.routingApi.items();
		return all;
	});

	readonly routingOperations = computed(() => {
		const id = this.selectedRouting()?.id;
		if (id == null) return [];
		return this.routingOperationApi.items().filter(e => e.routingId === id);
	});

	readonly routingProducts = computed(() => {
		const id = this.selectedRouting()?.id;
		if (id == null) return [];
		return this.routingProductApi.items().filter(e => e.routingId === id);
	});

	// ─── Global filter ──────────────────────────────────────────────────────────
	private readonly routingTable = viewChild<Table>('routingTable');
	private readonly routingOperationTable = viewChild<Table>('routingOperationTable');
	private readonly routingProductTable = viewChild<Table>('routingProductTable');

	readonly filterFields: Record<EntityKind, string[]> = {
		routing: ['version', 'routingCode', 'routingName'],
		routingOperation: ['sequence', 'routingOperationCode', 'routingOperationName', 'description'],
		routingProduct: [''],
	};

	applyFilter(kind: EntityKind, value: string): void {
		const table = {
			routing: this.routingTable(),
			routingOperation: this.routingOperationTable(),
			routingProduct: this.routingProductTable(),
		}[kind];
		table?.filterGlobal(value, 'contains');
	}

	onFiltered(kind: EntityKind, rows: unknown[] | null | undefined): void {
		const visible = (rows ?? []) as { id: number }[];
		if (kind === 'routing') {
			this.selectedRouting.set(this._reconcile(this.selectedRouting(), visible as RoutingDto[]));
		} else if (kind === 'routingOperation') {
			this.selectedRoutingOperation.set(this._reconcile(this.selectedRoutingOperation(), visible as RoutingOperationDto[]));
		} else if (kind === 'routingProduct') {
			this.selectedRoutingProduct.set(this._reconcile(this.selectedRoutingProduct(), visible as RoutingProductDto[]));
		}
	}

	selectRouting(routing: RoutingDto): void {
		if (this.selectedRouting()?.id === routing.id) return;
		this.selectedRouting.set(routing);
	}

	selectRoutingOperation(operation: RoutingOperationDto): void {
		if (this.selectedRoutingOperation()?.id === operation.id) return;
		this.selectedRoutingOperation.set(operation);
	}

	selectRoutingProduct(product: RoutingProductDto): void {
		if (this.selectedRoutingProduct()?.id === product.id) return;
		this.selectedRoutingProduct.set(product);
	}

	constructor() {
		// The combinations below each drive one list inside the detail modal, so the selected
		// row has to stay valid when the underlying set changes (filter, reload, delete).
		super(PERMISSIONS.routing);

		effect(() => {
			const routings = this.routings();
			untracked(() => this.selectedRouting.set(this._reconcile(this.selectedRouting(), routings)));
		});

		effect(() => {
			const operations = this.routingOperations();
			untracked(() => this.selectedRoutingOperation.set(this._reconcile(this.selectedRoutingOperation(), operations)));
		});

		effect(() => {
			const products = this.routingProducts();
			untracked(() => this.selectedRoutingProduct.set(this._reconcile(this.selectedRoutingProduct(), products)));
		});
	}

	ngOnInit(): void {
		this.reload();
	}

	reload(): void {
		forkJoin({
			routings: this.routingApi.load(),
			routingOperations: this.routingOperationApi.load(),
			routingProducts: this.routingProductApi.load(),

			units: this.unitApi.load(),
			products: this.productApi.load(),
			machines: this.machineApi.load(),
			machineTypes: this.machineTypeApi.load(),
		}).subscribe({
			error: (err: HttpErrorResponse) => this._fail(this.i18n.t('routing.err.load'), err),
		});
	}

	// ─── Dialog ─────────────────────────────────────────────────────────────────
	readonly dialogOpen = signal(false);
	readonly resultOpen = signal(false);

	readonly editingId = signal<number | null>(null);
	readonly saving = signal(false);
	readonly formError = signal('');

	form = this._emptyForm();
	readonly detailRows = signal<RoutingOperationDto[]>([]);
	readonly productRows = signal<RoutingProductDto[]>([]);

	private _tempDetailId = 0;

	readonly dialogTitle = computed(() =>
		this.i18n.t(this.editingId() ? 'plant.dialog.edit' : 'plant.dialog.add', {
			entity: this.i18n.t('routing.lower'),
		}));

	openCreate(): void {
		this.editingId.set(null);
		this.formError.set('');

		this.form = { ...this._emptyForm() };
		this.detailRows.set([this._emptyRoutingOperation()]);
		this.productRows.set([this._emptyRoutingProduct()]);

		this.dialogOpen.set(true);
	}

	openEdit(): void {
		const row = this.selectedRouting();
		if (!row) return;
		this.editingId.set(row.id);
		this.formError.set('');

		this.form = {
			productId: row.productId ?? null,
			routingCode: row.routingCode,
			routingName: row.routingName,
			version: row.version ?? null,
			dateEffective: row.dateEffective ?? null,
			isActive: row.isActive,
		};

		this.detailRows.set(
			this.routingOperationApi.items()
				.filter(d => d.routingId === row.id)
				.map(d => ({ ...d })));

		this.productRows.set(
			this.routingProductApi.items()
				.filter(d => d.routingId === row.id)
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
		this._saveRouting(id).subscribe({
			next: () => {
				this.saving.set(false);
				this.dialogOpen.set(false);
				this.reload();
				this._ok(this.i18n.t(id ? 'plant.ok.updated' : 'plant.ok.created', {
					entity: this.i18n.t('routing.lower'),
				}));
			},
			error: (err: HttpErrorResponse) => {
				this.saving.set(false);
				this.formError.set(err.error?.message
					|| this.i18n.t('plant.err.saveFailed', { entity: this.i18n.t('routing.lower') }));
			},
		});
	}

	askDelete(): void {
		const row = this.selectedRouting();
		if (!row) return;

		this.confirm.confirm({
			header: this.i18n.t('plant.confirm.title', { entity: this.i18n.t('routing.lower') }),
			message: `${this.i18n.t('plant.confirm.message', { label: row.routingCode })} ${this.i18n.t('common.notUndoable')}`,
			acceptLabel: this.i18n.t('common.delete'),
			rejectLabel: this.i18n.t('common.cancel'),
			acceptButtonStyleClass: 'p-button-danger',
			rejectButtonStyleClass: 'p-button-text',
			// The backend owns the "still used by products" rule and returns its own message.
			accept: () => this.routingApi.remove(row.id).subscribe({
				next: () => { this.reload(); this._ok(this.i18n.t('plant.ok.deleted', { label: row.routingCode })); },
				error: (err: HttpErrorResponse) =>
					this._fail(this.i18n.t('plant.err.deleteFailed', { entity: this.i18n.t('routing.lower') }), err),
			}),
		});
	}

	// ─── rule grid ────────────────────────────────────────────────────────────
	addDetailRow(): void {
		this.detailRows.update(rows => [...rows, this._emptyRoutingOperation()]);
	}

	removeDetailRow(row: RoutingOperationDto): void {
		this.detailRows.update(rows => rows.filter(r => r !== row));
	}

	addProductRow(): void {
		this.productRows.update(rows => [...rows, this._emptyRoutingProduct()]);
	}

	removeProductRow(row: RoutingProductDto): void {
		this.productRows.update(rows => rows.filter(r => r !== row));
	}

	// ─── Internals ──────────────────────────────────────────────────────────────
	private _emptyForm() {
		return {
			productId: null as number | null,
			routingCode: '',
			routingName: '',
			version: null as string | null,
			dateEffective: null as string | null,
			isActive: true,
		};
	}

	private _emptyRoutingOperation(): RoutingOperationDto {
		return {
			id: --this._tempDetailId,
			routingId: null as number | null,
			sequence: null as number | null,
			routingOperationCode: '',
			routingOperationName: '',
			description: null as string | null,
			isFinishOperation: false,
			isOutputOperation: false,
			machineId: null as number | null,
		};
	}
	private _emptyRoutingProduct(): RoutingProductDto {
		return {
			id: --this._tempDetailId,
			routingId: null as number | null,
			productId: null as number | null,
		};
	}


	private _validate(): string {
		const routingCode = this.form.routingCode.trim();
		if (!routingCode) return this.i18n.t('routing.err.routingCodeRequired');
		if (!this.form.routingName.trim()) return this.i18n.t('routing.err.routingNameRequired');
		if (!this.form.version?.trim()) return this.i18n.t('routing.err.routingVersionRequired');

		// Validate routing operations
		const operations = this.detailRows();
		if (!operations || operations.length === 0) return this.i18n.t('routingOperation.err.linesRequired');

		const seenCodes = new Set<string>();
		for (let j = 0; j < operations.length; j++) {
			const op = operations[j];
			const line = j + 1;
			const opCode = op.routingOperationCode?.trim() || '';

			if (!opCode) return this.i18n.t('routingOperation.err.codeRequired', { line });
			if (!op.routingOperationName?.trim()) return this.i18n.t('routingOperation.err.nameRequired', { line });

			const key = opCode.toLowerCase();
			if (seenCodes.has(key)) return this.i18n.t('routingOperation.err.codeTaken', { line, value: opCode });
			seenCodes.add(key);
		}

		const clash = this.routingApi.items().find(
			routing =>
				routing.routingCode?.toLowerCase() === routingCode.toLowerCase() &&
				routing.id !== this.editingId(),
		);

		return clash
			? this.i18n.t('routing.err.codeTaken', { code: routingCode })
			: '';
	}

	/** Reports the first bad line by its position — the operator reads the grid by row, not by id. */

	private _saveRouting(id: number | null): Observable<RoutingDto> {
		const body: RoutingRequest = {
			productId: this.form.productId ?? null,
			routingCode: this.form.routingCode.trim(),
			routingName: this.form.routingName.trim(),
			version: this.form.version?.trim() || null,
			dateEffective: this.form.dateEffective || null,
			isActive: this.form.isActive,
			routingOperations: this.detailRows().map((op: RoutingOperationDto, i) => ({
				id: op.id > 0 ? op.id : 0,
				routingId: op.routingId ?? id ?? null,
				sequence: op.sequence ?? i + 1,
				routingOperationCode: op.routingOperationCode?.trim() || '',
				routingOperationName: op.routingOperationName?.trim() || '',
				description: op.description?.trim() || null,
				isFinishOperation: op.isFinishOperation,
				isOutputOperation: op.isOutputOperation,
				machineId: op.machineId ?? null,
			})),
			routingProducts: this.productRows().map((p: RoutingProductDto) => ({
				id: p.id > 0 ? p.id : 0,
				routingId: p.routingId ?? id ?? null,
				productId: p.productId ?? null,
			})),
		};
		return id ? this.routingApi.update(id, body) : this.routingApi.create(body);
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
