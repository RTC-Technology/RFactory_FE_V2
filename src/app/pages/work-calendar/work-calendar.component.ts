import { CommonModule, formatDate } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, OnInit, signal, untracked, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MessageService, ConfirmationService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { SplitterModule } from 'primeng/splitter';
import { Table, TableModule } from 'primeng/table';
import { TabsModule } from 'primeng/tabs';
import { TagModule } from 'primeng/tag';
import { Textarea } from 'primeng/textarea';
import { ToastModule } from 'primeng/toast';
import { ToggleButtonModule } from 'primeng/togglebutton';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { forkJoin, Observable } from 'rxjs';
import { PermissionAwarePage } from '../../core/auth/permission-aware-page';
import { PERMISSIONS } from '../../core/auth/permissions';
import { I18nService } from '../../core/services/i18n.service';
import {
	FactoryApiService,
	WorkCalendarApiService,
	WorkCalendarAssignmentApiService,
	WorkCalendarExceptionApiService,
	WorkCalendarShiftApiService,
} from '../../core/services/master-data-api.service';
import { WorkCenterApiService, WorkshopApiService } from '../../core/services/organization-api.service';
import { ShiftApiService } from '../../core/services/shift-api.service';
import { SplitStateService } from '../../core/services/split-state.service';
import {
	WORK_CALENDAR_DAY_OF_WEEK,
	WORK_CALENDAR_DAY_OF_WEEK_ENUM,
	WORK_CALENDAR_EXCEPTION_TYPE,
	WORK_CALENDAR_EXCEPTION_TYPE_ENUM,
	WORK_CALENDAR_OBJECT_TYPE,
	WORK_CALENDAR_OBJECT_TYPE_ENUM,
	WORK_CALENDAR_STATUS,
	WORK_CALENDAR_STATUS_ENUM,
	WorkCalendarAssignmentDto,
	WorkCalendarDto,
	WorkCalendarExceptionDto,
	workCalendarExceptionTypeOf,
	WorkCalendarRequest,
	WorkCalendarShiftDto,
	workCalendarStatusOf,
} from '../../domain/models/master-data.model';
import { HasPermissionDirective } from '../../shared/directives/has-permission.directive';
import { ClickOutsideDirective } from 'src/app/shared/directives/click-outside.directive';

type EntityKind = 'workCalendar' | 'workCalendarShift' | 'workCalendarException' | 'workCalendarAssignment';
const DATETIME_LOCAL = 'yyyy-MM-dd';

interface WorkCalendarShiftMatrixRow {
	shiftId: number;
	dayOfWeeks: number[];
	existingIds: Record<number, number>;
}

@Component({
	selector: 'app-work-calendar',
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
		HasPermissionDirective,
		SplitterModule,
		Textarea,
		TabsModule,
		CheckboxModule,
		ToggleButtonModule,
	],
	providers: [MessageService, ConfirmationService],
	standalone: true,
	templateUrl: './work-calendar.component.html',
	styleUrl: './work-calendar.component.scss',
})
export class WorkCalendarComponent extends PermissionAwarePage implements OnInit {
	private readonly workCalendarApi = inject(WorkCalendarApiService);
	private readonly workCalendarShiftApi = inject(WorkCalendarShiftApiService);
	private readonly workCalendarExceptionApi = inject(WorkCalendarExceptionApiService);
	private readonly workCalendarAssignmentApi = inject(WorkCalendarAssignmentApiService);

	private readonly shiftApi = inject(ShiftApiService);
	private readonly factoryApi = inject(FactoryApiService);
	private readonly workshopApi = inject(WorkshopApiService);
	private readonly workCenterApi = inject(WorkCenterApiService);

	private readonly messages = inject(MessageService);
	private readonly confirm = inject(ConfirmationService);
	readonly i18n = inject(I18nService);
	readonly split = inject(SplitStateService);
	readonly loading = computed(() => false);

	statusSeverity = workCalendarStatusOf;
	exceptionTypeSeverity = workCalendarExceptionTypeOf;

	// ─── Lookups ────────────────────────────────────────────────────────────────
	shiftLabel(id?: number | null): string {
		if (id == null) return '';
		const shift = this.shiftApi.items().find(s => s.id === id);
		return shift ? `${shift.shiftCode} · ${shift.shiftName} \n(${shift.startTime} - ${shift.endTime})` : '';
	}

	statusLabel(id?: number | null): string {
		if (id == null) return '';
		const status = WORK_CALENDAR_STATUS.find(s => s.value === id);
		return status ? this.i18n.t(status.labelKey) : '';
	}

	dayOfWeekLabel(id?: number | null): string {
		if (id == null) return '';
		const day = WORK_CALENDAR_DAY_OF_WEEK.find(d => d.value === id);
		return day ? this.i18n.t(day.labelKey) : '';
	}

	exceptionTypeLabel(id?: number | null): string {
		if (id == null) return '';
		const type = WORK_CALENDAR_EXCEPTION_TYPE.find(t => t.value === id);
		return type ? this.i18n.t(type.labelKey) : '';
	}

	objectTypeLabel(id?: number | null): string {
		if (id == null) return '';
		const type = WORK_CALENDAR_OBJECT_TYPE.find(t => t.value === id);
		return type ? this.i18n.t(type.labelKey) : '';
	}

	objectLabel(objectType?: number | null, objectId?: number | null): string {
		if (objectType == null || objectId == null) return '';
		if (objectType === WORK_CALENDAR_OBJECT_TYPE_ENUM.FACTORY) {
			const f = this.factoryApi.items().find(x => x.id === objectId);
			return f ? `${f.factoryCode} · ${f.factoryName}` : '';
		}
		if (objectType === WORK_CALENDAR_OBJECT_TYPE_ENUM.WORKSHOP) {
			const w = this.workshopApi.items().find(x => x.id === objectId);
			return w ? `${w.workshopCode} · ${w.workshopName}` : '';
		}
		if (objectType === WORK_CALENDAR_OBJECT_TYPE_ENUM.WORK_CENTER) {
			const wc = this.workCenterApi.items().find(x => x.id === objectId);
			return wc ? `${wc.workCenterCode} · ${wc.workCenterName}` : '';
		}
		return '';
	}

	readonly shiftOptions = computed(() =>
		this.shiftApi.items().map(s => ({ label: `${s.shiftCode} · ${s.shiftName}\n(${s.startTime} - ${s.endTime})`, value: s.id })),
	);

	readonly statusOptions = computed(() =>
		WORK_CALENDAR_STATUS.map(s => ({ label: this.i18n.t(s.labelKey), value: s.value })),
	);

	readonly dayOfWeekOptions = computed(() =>
		WORK_CALENDAR_DAY_OF_WEEK.map(d => ({ label: this.i18n.t(d.labelKey), value: d.value })),
	);

	readonly exceptionTypeOptions = computed(() =>
		WORK_CALENDAR_EXCEPTION_TYPE.map(t => ({ label: this.i18n.t(t.labelKey), value: t.value })),
	);

	readonly objectTypeOptions = computed(() =>
		WORK_CALENDAR_OBJECT_TYPE.map(t => ({ label: this.i18n.t(t.labelKey), value: t.value })),
	);

	readonly factoryOptions = computed(() =>
		this.factoryApi.items().map(f => ({ label: `${f.factoryCode} · ${f.factoryName}`, value: f.id })),
	);

	readonly workshopOptions = computed(() =>
		this.workshopApi.items().map(w => ({ label: `${w.workshopCode} · ${w.workshopName}`, value: w.id })),
	);

	readonly workCenterOptions = computed(() =>
		this.workCenterApi.items().map(wc => ({ label: `${wc.workCenterCode} · ${wc.workCenterName}`, value: wc.id })),
	);

	objectOptionsFor(objectType?: number | null) {
		if (objectType === WORK_CALENDAR_OBJECT_TYPE_ENUM.FACTORY) return this.factoryOptions();
		if (objectType === WORK_CALENDAR_OBJECT_TYPE_ENUM.WORKSHOP) return this.workshopOptions();
		if (objectType === WORK_CALENDAR_OBJECT_TYPE_ENUM.WORK_CENTER) return this.workCenterOptions();
		return [];
	}

	// ─── Selection ──────────────────────────────────────────────────────────────
	readonly selectedCalendar = signal<WorkCalendarDto | null>(null);
	readonly selectedShift = signal<WorkCalendarShiftDto | null>(null);
	readonly selectedException = signal<WorkCalendarExceptionDto | null>(null);
	readonly selectedAssignment = signal<WorkCalendarAssignmentDto | null>(null);

	readonly workCalendars = computed(() => this.workCalendarApi.items());

	readonly workCalendarShifts = computed(() => {
		const id = this.selectedCalendar()?.id;
		if (id == null) return [];
		return this.workCalendarShiftApi.items().filter(e => e.workCalendarId === id);
	});

	readonly workCalendarExceptions = computed(() => {
		const id = this.selectedCalendar()?.id;
		if (id == null) return [];
		return this.workCalendarExceptionApi.items().filter(e => e.workCalendarId === id);
	});

	readonly workCalendarAssignments = computed(() => {
		const id = this.selectedCalendar()?.id;
		if (id == null) return [];
		return this.workCalendarAssignmentApi.items().filter(e => e.workCalendarId === id);
	});

	// ─── Global filter ──────────────────────────────────────────────────────────
	private readonly calendarTable = viewChild<Table>('calendarTable');
	private readonly shiftTable = viewChild<Table>('shiftTable');
	private readonly exceptionTable = viewChild<Table>('exceptionTable');
	private readonly assignmentTable = viewChild<Table>('assignmentTable');

	readonly filterFields: Record<EntityKind, string[]> = {
		workCalendar: ['calendarCode', 'calendarName', 'description'],
		workCalendarShift: ['dayOfWeek', 'shiftId'],
		workCalendarException: ['exceptionName', 'exceptionDate', 'description'],
		workCalendarAssignment: ['objectType', 'objectId'],
	};

	applyFilter(kind: EntityKind, value: string): void {
		const table = {
			workCalendar: this.calendarTable(),
			workCalendarShift: this.shiftTable(),
			workCalendarException: this.exceptionTable(),
			workCalendarAssignment: this.assignmentTable(),
		}[kind];
		table?.filterGlobal(value, 'contains');
	}

	onFiltered(kind: EntityKind, rows: unknown[] | null | undefined): void {
		const visible = (rows ?? []) as { id: number }[];
		if (kind === 'workCalendar') {
			this.selectedCalendar.set(this._reconcile(this.selectedCalendar(), visible as WorkCalendarDto[]));
		} else if (kind === 'workCalendarShift') {
			this.selectedShift.set(this._reconcile(this.selectedShift(), visible as WorkCalendarShiftDto[]));
		} else if (kind === 'workCalendarException') {
			this.selectedException.set(this._reconcile(this.selectedException(), visible as WorkCalendarExceptionDto[]));
		} else if (kind === 'workCalendarAssignment') {
			this.selectedAssignment.set(this._reconcile(this.selectedAssignment(), visible as WorkCalendarAssignmentDto[]));
		}
	}

	selectCalendar(calendar: WorkCalendarDto): void {
		if (this.selectedCalendar()?.id === calendar.id) return;
		this.selectedCalendar.set(calendar);
	}

	selectShift(shift: WorkCalendarShiftDto): void {
		if (this.selectedShift()?.id === shift.id) return;
		this.selectedShift.set(shift);
	}

	selectException(exception: WorkCalendarExceptionDto): void {
		if (this.selectedException()?.id === exception.id) return;
		this.selectedException.set(exception);
	}

	selectAssignment(assignment: WorkCalendarAssignmentDto): void {
		if (this.selectedAssignment()?.id === assignment.id) return;
		this.selectedAssignment.set(assignment);
	}

	constructor() {
		super(PERMISSIONS.workCalendar);

		effect(() => {
			const calendars = this.workCalendars();
			untracked(() => this.selectedCalendar.set(this._reconcile(this.selectedCalendar(), calendars)));
		});

		effect(() => {
			const shifts = this.workCalendarShifts();
			untracked(() => this.selectedShift.set(this._reconcile(this.selectedShift(), shifts)));
		});

		effect(() => {
			const exceptions = this.workCalendarExceptions();
			untracked(() => this.selectedException.set(this._reconcile(this.selectedException(), exceptions)));
		});

		effect(() => {
			const assignments = this.workCalendarAssignments();
			untracked(() => this.selectedAssignment.set(this._reconcile(this.selectedAssignment(), assignments)));
		});
	}

	ngOnInit(): void {
		this.reload();
	}

	reload(): void {
		forkJoin({
			workCalendars: this.workCalendarApi.load(),
			workCalendarShifts: this.workCalendarShiftApi.load(),
			workCalendarExceptions: this.workCalendarExceptionApi.load(),
			workCalendarAssignments: this.workCalendarAssignmentApi.load(),
			shifts: this.shiftApi.load(),
			factories: this.factoryApi.load(),
			workshops: this.workshopApi.load(),
			workCenters: this.workCenterApi.load(),
		}).subscribe({
			error: (err: HttpErrorResponse) => this._fail(this.i18n.t('workCalendar.err.load'), err),
		});
	}

	// ─── Dialog ─────────────────────────────────────────────────────────────────
	readonly dialogOpen = signal(false);
	readonly editingId = signal<number | null>(null);
	readonly saving = signal(false);
	readonly formError = signal('');

	form = this._emptyForm();

	readonly shiftRows = signal<WorkCalendarShiftMatrixRow[]>([]);
	readonly exceptionRows = signal<WorkCalendarExceptionDto[]>([]);
	readonly assignmentRows = signal<WorkCalendarAssignmentDto[]>([]);

	private _tempItemId = -1;

	readonly dialogTitle = computed(() =>
		this.i18n.t(this.editingId() ? 'plant.dialog.edit' : 'plant.dialog.add', {
			entity: this.i18n.t('workCalendar.lower'),
		}),
	);

	openCreate(): void {
		this.editingId.set(null);
		this.formError.set('');

		this.form = {
			...this._emptyForm(),
			calendarCode: this._nextCalendarCode(),
		};

		const defaultShift = this.shiftApi.items().map(s => ({
			...this._emptyShiftRow(),
			shiftId: s.id,
		}));

		this.shiftRows.set(defaultShift);
		this.exceptionRows.set([]);
		this.assignmentRows.set([]);

		this.dialogOpen.set(true);
	}

	openEdit(): void {
		const row = this.selectedCalendar();
		if (!row) return;
		this.editingId.set(row.id);
		this.formError.set('');

		this.form = {
			calendarCode: row.calendarCode,
			calendarName: row.calendarName,
			calendarDate: this._toLocalInput(row.calendarDate) ?? formatDate(new Date(), DATETIME_LOCAL, 'en-US'),
			effectiveFrom: this._toLocalInput(row.effectiveFrom) ?? formatDate(new Date(), DATETIME_LOCAL, 'en-US'),
			effectiveTo: this._toLocalInput(row.effectiveTo),
			description: row.description ?? null,
			status: row.status,
		};

		const calendarShifts = this._groupShiftRows(row.id);
		if (calendarShifts.length <= 0) {
			const defaultShift = this.shiftApi.items().map(s => ({
				...this._emptyShiftRow(),
				shiftId: s.id,
			}));

			this.shiftRows.set(defaultShift);
		} else this.shiftRows.set(calendarShifts);

		this.exceptionRows.set(
			this.workCalendarExceptionApi.items()
				.filter(d => d.workCalendarId === row.id)
				.map(d => ({
					...d,
					exceptionDate: this._toLocalInput(d.exceptionDate) ?? formatDate(new Date(), DATETIME_LOCAL, 'en-US'),
				})),
		);

		this.assignmentRows.set(
			this.workCalendarAssignmentApi.items()
				.filter(d => d.workCalendarId === row.id)
				.map(d => ({
					...d,
					effectiveFrom: this._toLocalInput(d.effectiveFrom) ?? formatDate(new Date(), DATETIME_LOCAL, 'en-US'),
					effectiveTo: this._toLocalInput(d.effectiveTo),
				})),
		);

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

		this._saveCalendar(id).subscribe({
			next: () => {
				this.saving.set(false);
				this.dialogOpen.set(false);
				this.reload();
				this._ok(this.i18n.t(id ? 'plant.ok.updated' : 'plant.ok.created', {
					entity: this.i18n.t('workCalendar.lower'),
				}));
			},
			error: (err: HttpErrorResponse) => {
				this.saving.set(false);
				this.formError.set(
					err.error?.message
					|| this.i18n.t('plant.err.saveFailed', { entity: this.i18n.t('workCalendar.lower') }),
				);
			},
		});
	}

	askDelete(): void {
		const row = this.selectedCalendar();
		if (!row) return;

		this.confirm.confirm({
			header: this.i18n.t('plant.confirm.title', { entity: this.i18n.t('workCalendar.lower') }),
			message: `${this.i18n.t('plant.confirm.message', { label: row.calendarCode })} ${this.i18n.t('common.notUndoable')}`,
			acceptLabel: this.i18n.t('common.delete'),
			rejectLabel: this.i18n.t('common.cancel'),
			acceptButtonStyleClass: 'p-button-danger',
			rejectButtonStyleClass: 'p-button-text',
			accept: () => this.workCalendarApi.remove(row.id).subscribe({
				next: () => {
					this.reload();
					this._ok(this.i18n.t('plant.ok.deleted', { label: row.calendarCode }));
				},
				error: (err: HttpErrorResponse) =>
					this._fail(this.i18n.t('plant.err.deleteFailed', { entity: this.i18n.t('workCalendar.lower') }), err),
			}),
		});
	}

	// ─── Child grids ────────────────────────────────────────────────────────────
	addShiftRow(): void {
		this.shiftRows.update(rows => [...rows, this._emptyShiftRow()]);
	}

	removeShiftRow(row: WorkCalendarShiftMatrixRow): void {
		this.shiftRows.update(rows => rows.filter(r => r !== row));
	}

	addExceptionRow(): void {
		this.exceptionRows.update(rows => [...rows, this._emptyExceptionRow()]);
	}

	removeExceptionRow(row: WorkCalendarExceptionDto): void {
		this.exceptionRows.update(rows => rows.filter(r => r !== row));
	}

	addAssignmentRow(): void {
		this.assignmentRows.update(rows => [...rows, this._emptyAssignmentRow()]);
	}

	removeAssignmentRow(row: WorkCalendarAssignmentDto): void {
		this.assignmentRows.update(rows => rows.filter(r => r !== row));
	}

	onObjectTypeChange(objectType: number, row: WorkCalendarAssignmentDto): void {
		row.objectType = objectType;
		row.objectId = 0;
	}

	// ─── Internals ──────────────────────────────────────────────────────────────
	private _emptyForm() {
		return {
			calendarCode: '',
			calendarName: '',
			calendarDate: formatDate(new Date(), DATETIME_LOCAL, 'en-US') as string | null,
			effectiveFrom: formatDate(new Date(), DATETIME_LOCAL, 'en-US'),
			effectiveTo: null as string | null,
			description: null as string | null,
			status: WORK_CALENDAR_STATUS_ENUM.DRAFT,
		};
	}

	private _emptyShiftRow(): WorkCalendarShiftMatrixRow {
		return {
			shiftId: 0,
			dayOfWeeks: [],
			existingIds: {},
		};
	}

	private _groupShiftRows(calendarId: number): WorkCalendarShiftMatrixRow[] {
		const map = new Map<number, WorkCalendarShiftMatrixRow>();
		for (const item of this.workCalendarShiftApi.items()) {
			if (item.workCalendarId !== calendarId) continue;
			let entry = map.get(item.shiftId);
			if (!entry) {
				entry = { shiftId: item.shiftId, dayOfWeeks: [], existingIds: {} };
				map.set(item.shiftId, entry);
			}
			if (!entry.dayOfWeeks.includes(item.dayOfWeek)) {
				entry.dayOfWeeks.push(item.dayOfWeek);
			}
			entry.existingIds[item.dayOfWeek] = item.id;
		}
		return Array.from(map.values());
	}

	private _emptyExceptionRow(): WorkCalendarExceptionDto {
		return {
			id: this._tempItemId--,
			workCalendarId: this.editingId() ?? 0,
			exceptionDate: formatDate(new Date(), DATETIME_LOCAL, 'en-US'),
			exceptionName: '',
			exceptionType: WORK_CALENDAR_EXCEPTION_TYPE_ENUM.HOLIDAY,
			isWorking: false,
			description: null,
		};
	}

	private _emptyAssignmentRow(): WorkCalendarAssignmentDto {
		return {
			id: this._tempItemId--,
			workCalendarId: this.editingId() ?? 0,
			objectType: WORK_CALENDAR_OBJECT_TYPE_ENUM.FACTORY,
			objectId: 0,
			effectiveFrom: formatDate(new Date(), DATETIME_LOCAL, 'en-US'),
			effectiveTo: null,
		};
	}

	private _validate(): string {
		const calendarCode = this.form.calendarCode.trim();
		const calendarName = this.form.calendarName.trim();

		if (!calendarCode) {
			return this.i18n.t('workCalendar.err.calendarCodeRequired');
		}

		if (!calendarName) {
			return this.i18n.t('workCalendar.err.calendarNameRequired');
		}

		if (!this.form.effectiveFrom) {
			return this.i18n.t('workCalendar.err.effectiveFromRequired');
		}

		const clash = this.workCalendars().find(
			c => c.calendarCode.toLowerCase() === calendarCode.toLowerCase() && c.id !== this.editingId(),
		);

		return clash
			? this.i18n.t('workCalendar.err.calendarCodeTaken', { calendarCode })
			: '';
	}

	private _saveCalendar(id: number | null): Observable<WorkCalendarDto> {
		const calendarId = id ?? 0;
		const body: WorkCalendarRequest = {
			calendarCode: this.form.calendarCode.trim(),
			calendarName: this.form.calendarName.trim(),
			calendarDate: this.form.calendarDate ?? null,
			effectiveFrom: this.form.effectiveFrom,
			effectiveTo: this.form.effectiveTo ?? null,
			description: this.form.description ?? null,
			status: this.form.status,
			workCalendarShifts: this.shiftRows()
				.filter(r => r.shiftId > 0)
				.flatMap(r =>
					r.dayOfWeeks.map(dayOfWeek => ({
						id: r.existingIds[dayOfWeek] ?? 0,
						workCalendarId: calendarId,
						shiftId: r.shiftId,
						dayOfWeek,
					})),
				),
			workCalendarExceptions: this.exceptionRows().map(r => ({
				id: r.id <= 0 ? 0 : r.id,
				workCalendarId: calendarId,
				exceptionDate: r.exceptionDate,
				exceptionName: r.exceptionName,
				exceptionType: r.exceptionType,
				isWorking: r.isWorking,
				description: r.description ?? null,
			})),
			workCalendarAssignments: this.assignmentRows().map(r => ({
				id: r.id <= 0 ? 0 : r.id,
				workCalendarId: calendarId,
				objectType: r.objectType,
				objectId: r.objectId,
				effectiveFrom: r.effectiveFrom,
				effectiveTo: r.effectiveTo ?? null,
			})),
		};

		return id ? this.workCalendarApi.update(id, body) : this.workCalendarApi.create(body);
	}

	private _nextCalendarCode(): string {
		const prefix = 'WC';
		const datePart = formatDate(new Date(), 'yyyyMMdd', 'en-US');
		const prefixWithDate = `${prefix}_${datePart}_`;

		const existing = this.workCalendars().filter(r => r.calendarCode.startsWith(prefixWithDate));

		let stt = 1;
		if (existing.length > 0) {
			const numbers = existing
				.map(r => {
					const match = r.calendarCode.match(new RegExp(`^${prefix}_${datePart}_(\\d+)$`));
					return match ? Number(match[1]) : 0;
				})
				.filter(n => n > 0);

			if (numbers.length > 0) {
				stt = Math.max(...numbers) + 1;
			}
		}

		return `${prefixWithDate}${String(stt).padStart(3, '0')}`;
	}

	private _toLocalInput(value: string | null | undefined): string | null {
		if (!value) return null;
		const date = new Date(value);
		return isNaN(date.getTime()) ? null : formatDate(date, DATETIME_LOCAL, 'en-US');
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
