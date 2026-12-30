import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { SelectModule } from 'primeng/select';
import { catchError, forkJoin, of } from 'rxjs';
import { IconComponent } from '../../shared/components/icon.component';
import { I18nService } from '../../core/services/i18n.service';
import { AuthService } from '../../core/services/auth.service';
import { PERMISSIONS } from '../../core/auth/permissions';
import { ProductionOrderApiService } from '../../core/services/production-order-api.service';
import { DetailedProductionPlanApiService } from '../../core/services/detailed-production-plan-api.service';
import { MachineApiService } from '../../core/services/equipment-api.service';
import { MachineDto } from '../../domain/models/equipment.model';
import { DetailedProductionPlanDto } from '../../domain/models/detailed-production-plan.model';
import {
  ProductionOrderDto,
  ProductionOrderOperationDto,
} from '../../domain/models/production-order.model';
import {
  GanttChartComponent,
  GanttGroup,
  GanttStatusOption,
  GanttTask,
  PartialGanttConfig,
} from '../../shared/gantt-chart';

export type DashboardGanttMode = 'orders' | 'operations' | 'plans';
export type DashboardMachineFilter = number | 'unassigned' | null;

export interface DashboardFilterOption<T = number> {
  label: string;
  value: T;
}

const MAX_HYDRATED_ORDERS = 30;
const ISO_DATE_PREFIX_RE = /^(\d{4}-\d{2}-\d{2})/;

/**
 * Formats a local Date into `YYYY-MM-DD` using local calendar fields (avoids UTC day shift
 * around midnight in UTC+7).
 */
export function toLocalIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Normalizes backend date strings (with or without time/timezone suffix) into strict
 * `YYYY-MM-DD` for `GanttChartComponent`, whose `parseIsoDateMs` splits strictly on `-`.
 */
export interface DashboardGanttTaskData {
  route: string;
  entityId: number;
}

export function toGanttIsoDate(value?: string | null, fallbackIso?: string): string {
  const safeFallback = fallbackIso ?? toLocalIsoDate(new Date());
  if (!value) return safeFallback;
  const trimmed = value.trim();
  if (!trimmed) return safeFallback;

  const prefixMatch = ISO_DATE_PREFIX_RE.exec(trimmed);
  if (prefixMatch) {
    return prefixMatch[1];
  }

  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return toLocalIsoDate(parsed);
  }
  return safeFallback;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, SelectModule, IconComponent, GanttChartComponent],
  template: `
    <div class="page page--dashboard">
      <div class="page__header">
        <h1 class="page__title">{{ i18n.t('dashboard.title') }}</h1>
        <p class="page__sub">{{ i18n.t('dashboard.subtitle') }}</p>
      </div>

      <div class="stats-grid">
        @for (stat of stats; track stat.labelKey) {
          <div class="stat-card" [style.--accent]="stat.color">
            <div class="stat-card__icon"><app-icon [value]="stat.icon" /></div>
            <div class="stat-card__body">
              <div class="stat-card__value">{{ stat.value }}</div>
              <div class="stat-card__label">{{ i18n.t(stat.labelKey) }}</div>
            </div>
            <div class="stat-card__trend" [class.trend--up]="stat.up">
              {{ stat.up ? '▲' : '▼' }} {{ stat.change }}
            </div>
          </div>
        }
      </div>

      <section class="glass-card gantt-section">
        <div class="gantt-section__header">
          <div>
            <h3 class="gantt-section__title">{{ i18n.t('dashboard.gantt.title') }}</h3>
            <p class="gantt-section__sub">{{ i18n.t('dashboard.gantt.subtitle') }}</p>
          </div>

          @if (canViewAny()) {
            <div class="gantt-section__actions">
              <div class="gantt-mode-tabs" role="tablist">
                @if (canViewOrders()) {
                  <button
                    type="button"
                    class="gantt-mode-tab"
                    [class.gantt-mode-tab--active]="ganttMode() === 'orders'"
                    (click)="setGanttMode('orders')"
                  >
                    {{ i18n.t('dashboard.gantt.mode.orders') }}
                  </button>
                  <button
                    type="button"
                    class="gantt-mode-tab"
                    [class.gantt-mode-tab--active]="ganttMode() === 'operations'"
                    (click)="setGanttMode('operations')"
                  >
                    {{ i18n.t('dashboard.gantt.mode.operations') }}
                  </button>
                }
                @if (canViewPlans()) {
                  <button
                    type="button"
                    class="gantt-mode-tab"
                    [class.gantt-mode-tab--active]="ganttMode() === 'plans'"
                    (click)="setGanttMode('plans')"
                  >
                    {{ i18n.t('dashboard.gantt.mode.plans') }}
                  </button>
                }
              </div>

              <button type="button" class="gantt-action-btn" (click)="refreshGantt()" [disabled]="isLoading()">
                {{ i18n.t('dashboard.gantt.refresh') }}
              </button>
              <button type="button" class="gantt-action-btn gantt-action-btn--primary" (click)="openActiveModule()">
                {{ i18n.t('dashboard.gantt.openPage') }}
              </button>
            </div>
          }
        </div>

        @if (!canViewAny()) {
          <div class="gantt-notice">{{ i18n.t('dashboard.gantt.noPermission') }}</div>
        } @else {
          @if (canViewOrders()) {
            <div class="gantt-filter-bar">
              <div class="gantt-filter-item">
                <label class="gantt-filter-label" for="dash-filter-order">
                  {{ i18n.t('dashboard.gantt.filter.order') }}
                </label>
                <p-select
                  inputId="dash-filter-order"
                  [options]="orderFilterOptions()"
                  optionLabel="label"
                  optionValue="value"
                  [ngModel]="selectedOrderFilter()"
                  (ngModelChange)="onOrderFilterChange($event)"
                  [showClear]="true"
                  [filter]="true"
                  filterBy="label"
                  appendTo="body"
                  styleClass="gantt-filter-select"
                  [placeholder]="i18n.t('dashboard.gantt.filter.allOrders')"
                />
              </div>

              <div class="gantt-filter-item">
                <label class="gantt-filter-label" for="dash-filter-device">
                  {{ i18n.t('dashboard.gantt.filter.device') }}
                </label>
                <p-select
                  inputId="dash-filter-device"
                  [options]="machineFilterOptions()"
                  optionLabel="label"
                  optionValue="value"
                  [ngModel]="selectedMachineFilter()"
                  (ngModelChange)="onMachineFilterChange($event)"
                  [showClear]="true"
                  [filter]="true"
                  filterBy="label"
                  appendTo="body"
                  styleClass="gantt-filter-select"
                  [placeholder]="i18n.t('dashboard.gantt.filter.allDevices')"
                />
              </div>

              @if (hasActiveFilters()) {
                <button type="button" class="gantt-action-btn gantt-filter-clear" (click)="clearFilters()">
                  {{ i18n.t('dashboard.gantt.filter.clear') }}
                </button>
              }
            </div>
          }

          <div class="gantt-kpi-bar">
            <span class="gantt-kpi-chip">
              {{ i18n.t('dashboard.gantt.kpi.total') }}: <strong>{{ ganttSummary().total }}</strong>
            </span>
            <span class="gantt-kpi-chip gantt-kpi-chip--progress">
              {{ i18n.t('dashboard.gantt.kpi.inProgress') }}: <strong>{{ ganttSummary().inProgress }}</strong>
            </span>
            <span class="gantt-kpi-chip gantt-kpi-chip--done">
              {{ i18n.t('dashboard.gantt.kpi.completed') }}: <strong>{{ ganttSummary().completed }}</strong>
            </span>
            @if (ganttSummary().delayed > 0) {
              <span class="gantt-kpi-chip gantt-kpi-chip--delayed">
                {{ i18n.t('dashboard.gantt.kpi.delayed') }}: <strong>{{ ganttSummary().delayed }}</strong>
              </span>
            }
            @if (isLoading()) {
              <span class="gantt-loading-text">
                {{ loadingOperations() && selectedMachineFilter() !== null ? i18n.t('dashboard.gantt.filter.loadingOps') : i18n.t('dashboard.gantt.loading') }}
              </span>
            }
          </div>

          <app-gantt-chart
            [groups]="ganttGroups()"
            [tasks]="ganttTasks()"
            [referenceDate]="todayIso"
            [statuses]="ganttStatuses()"
            [config]="ganttConfig()"
            (taskDoubleClicked)="onGanttTaskDoubleClicked($event)"
          />
        }
      </section>

      <div class="dashboard-grid">
        <div class="glass-card activity-card">
          <h3>{{ i18n.t('dashboard.recentActivity') }}</h3>
          <ul class="activity-list">
            @for (a of activities; track a.key) {
              <li class="activity-item">
                <span class="activity-dot" [style.background]="a.color"></span>
                <div>
                  <div class="activity-text">{{ i18n.t(a.key) }}</div>
                  <div class="activity-time">{{ i18n.t(a.timeKey, { n: a.n }) }}</div>
                </div>
              </li>
            }
          </ul>
        </div>

        <div class="glass-card chart-card">
          <h3>{{ i18n.t('dashboard.performance') }}</h3>
          <div class="bar-chart">
            @for (b of bars; track b.month) {
              <div class="bar-wrap">
                <div class="bar" [style.height]="b.h + '%'" [style.background]="b.color"></div>
                <span class="bar-label">{{ i18n.t('month.' + b.month) }}</span>
              </div>
            }
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page { animation: fadeUp 0.3s ease; }
    .page__header { margin-bottom: 24px; }
    .page__title { font-size: 22px; font-weight: 700; color: var(--text-primary); margin: 0 0 4px; }
    .page__sub { color: var(--text-muted); margin: 0; font-size: 11px; }

    .stats-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
      gap: 16px;
      margin-bottom: 24px;
    }
    .stat-card {
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 18px 20px;
      background: var(--card-bg);
      border: 1px solid var(--border);
      border-radius: 12px;
      transition: transform 0.15s, box-shadow 0.15s;
      &:hover { transform: translateY(-2px); box-shadow: 0 8px 24px rgba(0,0,0,0.3); }
    }
    .stat-card__icon { width: 40px; height: 40px; border-radius: 10px; background: color-mix(in srgb, var(--accent) 15%, transparent); display:flex; align-items:center; justify-content:center; color:var(--accent); ::ng-deep svg{width:20px;height:20px;} }
    .stat-card__body { flex:1; }
    .stat-card__value { font-size: 22px; font-weight: 700; color: var(--text-primary); }
    .stat-card__label { font-size: 11px; color: var(--text-muted); }
    .stat-card__trend { font-size: 11px; color: var(--text-muted); }
    .trend--up { color: #34d399 !important; }

    .gantt-section { margin-bottom: 24px; }
    .gantt-section__header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
      margin-bottom: 12px;
    }
    .gantt-section__title { margin: 0 0 4px !important; }
    .gantt-section__sub { margin: 0; font-size: 11px; color: var(--text-muted); }
    .gantt-section__actions { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }

    .gantt-filter-bar {
      display: flex;
      align-items: flex-end;
      flex-wrap: wrap;
      gap: 12px;
      padding: 10px 12px;
      margin-bottom: 12px;
      border-radius: 8px;
      border: 1px solid var(--border);
      background: color-mix(in srgb, var(--border) 18%, transparent);
    }
    .gantt-filter-item {
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-width: 240px;
      flex: 1 1 240px;
      max-width: 340px;
    }
    .gantt-filter-label {
      font-size: 11px;
      font-weight: 600;
      color: var(--text-muted);
    }
    ::ng-deep .gantt-filter-select {
      width: 100%;
    }
    .gantt-filter-clear {
      height: 36px;
    }

    .gantt-mode-tabs {
      display: inline-flex;
      padding: 3px;
      background: color-mix(in srgb, var(--border) 35%, transparent);
      border: 1px solid var(--border);
      border-radius: 8px;
      gap: 2px;
    }
    .gantt-mode-tab {
      border: none;
      background: transparent;
      color: var(--text-muted);
      font-size: 12px;
      font-weight: 500;
      padding: 5px 10px;
      border-radius: 6px;
      cursor: pointer;
      transition: background 0.15s, color 0.15s;
    }
    .gantt-mode-tab--active {
      background: var(--card-bg);
      color: var(--text-primary);
      box-shadow: 0 1px 3px rgba(0,0,0,0.2);
    }

    .gantt-action-btn {
      border: 1px solid var(--border);
      background: transparent;
      color: var(--text-primary);
      font-size: 12px;
      font-weight: 500;
      padding: 6px 12px;
      border-radius: 8px;
      cursor: pointer;
      transition: background 0.15s, border-color 0.15s;
      &:hover:not(:disabled) { background: color-mix(in srgb, var(--border) 35%, transparent); }
      &:disabled { opacity: 0.5; cursor: not-allowed; }
    }
    .gantt-action-btn--primary {
      background: #6366f1;
      border-color: #6366f1;
      color: #fff;
      &:hover:not(:disabled) { background: #4f46e5; border-color: #4f46e5; }
    }

    .gantt-kpi-bar {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 12px;
    }
    .gantt-kpi-chip {
      font-size: 11px;
      color: var(--text-muted);
      padding: 4px 10px;
      border-radius: 999px;
      border: 1px solid var(--border);
      background: color-mix(in srgb, var(--border) 20%, transparent);
      strong { color: var(--text-primary); font-weight: 600; }
    }
    .gantt-kpi-chip--progress { border-color: rgba(99, 102, 241, 0.45); color: #818cf8; }
    .gantt-kpi-chip--done { border-color: rgba(16, 185, 129, 0.45); color: #34d399; }
    .gantt-kpi-chip--delayed { border-color: rgba(239, 68, 68, 0.45); color: #f87171; }
    .gantt-loading-text { font-size: 11px; color: var(--text-muted); margin-left: auto; }
    .gantt-notice {
      padding: 18px;
      border-radius: 8px;
      border: 1px dashed var(--border);
      color: var(--text-muted);
      font-size: 12px;
      text-align: center;
    }

    .dashboard-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    @media (max-width: 768px) { .dashboard-grid { grid-template-columns: 1fr; } }
    .glass-card { background: var(--card-bg); border: 1px solid var(--border); border-radius: 12px; padding: 20px; }
    .glass-card h3 { margin: 0 0 16px; font-size: 14px; font-weight: 600; color: var(--text-primary); }

    .activity-list { list-style:none; padding:0; margin:0; display:flex; flex-direction:column; gap:12px; }
    .activity-item { display:flex; align-items:flex-start; gap:10px; }
    .activity-dot { width:8px; height:8px; border-radius:50%; flex-shrink:0; margin-top:4px; }
    .activity-text { font-size:11px; color:var(--text-primary); }
    .activity-time { font-size:11px; color:var(--text-muted); margin-top:2px; }

    .bar-chart { display:flex; align-items:flex-end; gap:8px; height:120px; padding-top:8px; }
    .bar-wrap { display:flex; flex-direction:column; align-items:center; gap:4px; flex:1; height:100%; justify-content:flex-end; }
    .bar { width:100%; border-radius:4px 4px 0 0; transition: height 0.6s ease; min-height:4px; }
    .bar-label { font-size:10px; color:var(--text-muted); }

    @keyframes fadeUp { from { opacity:0; transform:translateY(12px); } to { opacity:1; transform:translateY(0); } }
  `],
})
export class DashboardComponent implements OnInit {
  readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly productionOrderApi = inject(ProductionOrderApiService);
  private readonly detailedPlanApi = inject(DetailedProductionPlanApiService);
  private readonly machineApi = inject(MachineApiService);

  readonly todayIso = toLocalIsoDate(new Date());

  readonly canViewOrders = computed(() => this.auth.hasPermission(PERMISSIONS.productionOrder.view));
  readonly canViewPlans = computed(() => this.auth.hasPermission(PERMISSIONS.detailedProductionPlan.view));
  readonly canViewMachines = computed(() => this.auth.hasPermission(PERMISSIONS.machine.view));
  readonly canViewAny = computed(() => this.canViewOrders() || this.canViewPlans());

  readonly ganttMode = signal<DashboardGanttMode>(
    this.auth.hasPermission(PERMISSIONS.productionOrder.view) ? 'orders' : 'plans',
  );
  readonly selectedMachineFilter = signal<DashboardMachineFilter>(null);
  readonly selectedOrderFilter = signal<number | null>(null);
  readonly hasActiveFilters = computed(
    () => this.selectedMachineFilter() !== null || this.selectedOrderFilter() !== null,
  );

  readonly orders = signal<ProductionOrderDto[]>([]);
  readonly detailedPlans = signal<DetailedProductionPlanDto[]>([]);
  readonly machines = signal<MachineDto[]>([]);
  private readonly hydratedOrdersById = signal<Record<number, ProductionOrderDto>>({});
  private readonly loadingOrders = signal(false);
  private readonly loadingPlans = signal(false);
  private readonly loadingMachines = signal(false);
  private readonly loadingOpsCount = signal(0);
  readonly loadingOperations = computed(() => this.loadingOpsCount() > 0);
  private operationsHydrated = false;

  readonly isLoading = computed(
    () =>
      this.loadingOrders() ||
      this.loadingPlans() ||
      this.loadingMachines() ||
      this.loadingOperations(),
  );

  ngOnInit(): void {
    this.loadProductionData();
  }

  setGanttMode(mode: DashboardGanttMode): void {
    if (mode === 'plans' && !this.canViewPlans()) return;
    if ((mode === 'orders' || mode === 'operations') && !this.canViewOrders()) return;
    this.ganttMode.set(mode);
    if (mode === 'operations') {
      this.ensureOperationsHydrated();
    }
  }

  onOrderFilterChange(orderId: number | null): void {
    const normalized = orderId ?? null;
    this.selectedOrderFilter.set(normalized);
    if (normalized !== null) {
      this.ensureOrderHydrated(normalized);
    }
  }

  onMachineFilterChange(machineFilter: DashboardMachineFilter): void {
    const normalized = machineFilter ?? null;
    this.selectedMachineFilter.set(normalized);
    if (normalized !== null) {
      if (this.ganttMode() === 'plans' && this.canViewOrders()) {
        this.ganttMode.set('operations');
      }
      this.ensureOperationsHydrated();
      const orderId = this.selectedOrderFilter();
      if (orderId !== null) {
        this.ensureOrderHydrated(orderId);
      }
    }
  }

  clearFilters(): void {
    this.selectedOrderFilter.set(null);
    this.selectedMachineFilter.set(null);
  }

  refreshGantt(): void {
    this.operationsHydrated = false;
    this.hydratedOrdersById.set({});
    this.loadProductionData();
  }

  openActiveModule(): void {
    const target = this.ganttMode() === 'plans' ? '/detailed-production-plans' : '/production-order';
    this.router.navigateByUrl(target);
  }

  onGanttTaskDoubleClicked(task: GanttTask): void {
    const route = (task.data as DashboardGanttTaskData | undefined)?.route;
    this.router.navigateByUrl(route || (this.ganttMode() === 'plans' ? '/detailed-production-plans' : '/production-order'));
  }

  readonly orderFilterOptions = computed<DashboardFilterOption<number>[]>(() =>
    this.orders().map(order => ({
      value: order.id,
      label: order.productName ? `${order.orderNo} · ${order.productName}` : order.orderNo,
    })),
  );

  readonly machineFilterOptions = computed<DashboardFilterOption<number | 'unassigned'>[]>(() => {
    const byId = new Map<number, string>();
    for (const m of this.machines()) {
      const label = m.machineCode ? `${m.machineCode} · ${m.machineName}` : m.machineName;
      byId.set(m.id, label);
    }

    let hasUnassigned = false;
    for (const order of this.resolvedOrders()) {
      for (const op of order.operations ?? []) {
        if (op.machineId != null) {
          if (!byId.has(op.machineId)) {
            byId.set(op.machineId, op.machineName?.trim() || `#${op.machineId}`);
          }
        } else {
          hasUnassigned = true;
        }
      }
    }

    const options: DashboardFilterOption<number | 'unassigned'>[] = [...byId.entries()]
      .sort((a, b) => a[1].localeCompare(b[1]))
      .map(([value, label]) => ({ value, label }));

    if (hasUnassigned || this.selectedMachineFilter() === 'unassigned') {
      options.push({
        value: 'unassigned',
        label: this.i18n.t('dashboard.gantt.unassignedMachine'),
      });
    }
    return options;
  });

  readonly ganttConfig = computed<PartialGanttConfig>(() => {
    const mode = this.ganttMode();
    const leftHeaderKey =
      mode === 'operations'
        ? 'dashboard.gantt.leftHeader.operations'
        : mode === 'plans'
          ? 'dashboard.gantt.leftHeader.plans'
          : 'dashboard.gantt.leftHeader.orders';
    return {
      editable: false,
      defaultViewMode: 'day',
      maxHeight: 460,
      showDependencies: mode === 'operations',
      tooltipWidth: 'max-content',
      labels: {
        leftHeaderTitle: this.i18n.t(leftHeaderKey),
      },
    };
  });

  readonly ganttStatuses = computed<GanttStatusOption[]>(() => {
    const mode = this.ganttMode();
    if (mode === 'operations') {
      return [
        { value: 1, label: this.i18n.t('dashboard.gantt.opStatus.pending'), color: '#64748b' },
        { value: 2, label: this.i18n.t('dashboard.gantt.opStatus.inProgress'), color: '#6366f1' },
        { value: 3, label: this.i18n.t('dashboard.gantt.opStatus.completed'), color: '#10b981' },
        { value: 4, label: this.i18n.t('dashboard.gantt.opStatus.skipped'), color: '#f59e0b' },
      ];
    }
    if (mode === 'plans') {
      return [
        { value: 1, label: this.i18n.t('dashboard.gantt.planStatus.draft'), color: '#64748b' },
        { value: 2, label: this.i18n.t('dashboard.gantt.planStatus.approved'), color: '#0ea5e9' },
        { value: 3, label: this.i18n.t('dashboard.gantt.planStatus.inProgress'), color: '#6366f1' },
        { value: 4, label: this.i18n.t('dashboard.gantt.planStatus.completed'), color: '#10b981' },
        { value: 5, label: this.i18n.t('dashboard.gantt.planStatus.cancelled'), color: '#ef4444' },
      ];
    }
    return [
      { value: 1, label: this.i18n.t('productionOrder.status.draft'), color: '#64748b' },
      { value: 2, label: this.i18n.t('productionOrder.status.released'), color: '#0ea5e9' },
      { value: 3, label: this.i18n.t('productionOrder.status.inProgress'), color: '#6366f1' },
      { value: 7, label: this.i18n.t('productionOrder.status.paused'), color: '#f59e0b' },
      { value: 4, label: this.i18n.t('productionOrder.status.completed'), color: '#10b981' },
      { value: 5, label: this.i18n.t('productionOrder.status.cancelled'), color: '#ef4444' },
      { value: 6, label: this.i18n.t('productionOrder.status.closed'), color: '#475569' },
    ];
  });

  readonly filteredOrders = computed<ProductionOrderDto[]>(() => {
    const orderFilter = this.selectedOrderFilter();
    const machineFilter = this.selectedMachineFilter();
    let list = this.resolvedOrders();

    if (orderFilter !== null) {
      list = list.filter(o => o.id === orderFilter);
    }
    if (machineFilter !== null) {
      if (this.loadingOperations()) {
        return [];
      }
      list = list.filter(o => (o.operations ?? []).some(op => this.matchesMachine(op, machineFilter)));
    }
    return list;
  });

  readonly filteredPlans = computed<DetailedProductionPlanDto[]>(() => {
    const orderFilter = this.selectedOrderFilter();
    let list = this.detailedPlans();
    if (orderFilter !== null) {
      list = list.filter(p => (p.schedules ?? []).some(s => s.productionOrderId === orderFilter));
    }
    return list;
  });

  readonly ganttGroups = computed<GanttGroup[]>(() => {
    const mode = this.ganttMode();
    const groups: GanttGroup[] = [];
    const seen = new Set<string>();

    if (mode === 'orders') {
      const unassigned = this.i18n.t('dashboard.gantt.unassignedLine');
      for (const order of this.filteredOrders()) {
        const id = order.lineId != null ? `line-${order.lineId}` : 'line-unassigned';
        if (seen.has(id)) continue;
        seen.add(id);
        groups.push({ id, title: order.lineName?.trim() || unassigned });
      }
      return groups;
    }

    if (mode === 'operations') {
      const machineFilter = this.selectedMachineFilter();
      const unassigned = this.i18n.t('dashboard.gantt.unassignedMachine');
      for (const order of this.filteredOrders()) {
        for (const op of order.operations ?? []) {
          if (machineFilter !== null && !this.matchesMachine(op, machineFilter)) continue;
          const id = op.machineId != null ? `machine-${op.machineId}` : 'machine-unassigned';
          if (seen.has(id)) continue;
          seen.add(id);
          groups.push({ id, title: op.machineName?.trim() || unassigned });
        }
      }
      return groups;
    }

    const unassigned = this.i18n.t('dashboard.gantt.unassignedWorkshop');
    for (const plan of this.filteredPlans()) {
      const id = plan.workshopId != null ? `ws-${plan.workshopId}` : 'ws-unassigned';
      if (seen.has(id)) continue;
      seen.add(id);
      groups.push({ id, title: plan.workshopName?.trim() || unassigned });
    }
    return groups;
  });

  readonly ganttTasks = computed<GanttTask<DashboardGanttTaskData>[]>(() => {
    const mode = this.ganttMode();
    if (mode === 'orders') return this.mapOrdersToGanttTasks();
    if (mode === 'operations') return this.mapOperationsToGanttTasks();
    return this.mapPlansToGanttTasks();
  });

  readonly ganttSummary = computed(() => {
    const tasks = this.ganttTasks();
    const mode = this.ganttMode();
    const inProgressStatus = mode === 'operations' ? 2 : 3;
    const completedStatus = mode === 'operations' ? 3 : 4;
    const closedOrCancelled = mode === 'operations' ? [3, 4] : [4, 5, 6];

    return {
      total: tasks.length,
      inProgress: tasks.filter(t => Number(t.status) === inProgressStatus).length,
      completed: tasks.filter(t => Number(t.status) === completedStatus).length,
      delayed: tasks.filter(
        t => t.endDate < this.todayIso && !closedOrCancelled.includes(Number(t.status)) && t.progress < 100,
      ).length,
    };
  });

  private matchesMachine(
    op: ProductionOrderOperationDto,
    filter: Exclude<DashboardMachineFilter, null>,
  ): boolean {
    return filter === 'unassigned' ? op.machineId == null : op.machineId === filter;
  }

  private resolvedOrders(): ProductionOrderDto[] {
    const hydrated = this.hydratedOrdersById();
    return this.orders().map(order => hydrated[order.id] ?? order);
  }

  private loadProductionData(): void {
    if (this.canViewOrders()) {
      this.loadingOrders.set(true);
      this.productionOrderApi
        .load()
        .pipe(catchError(() => of([] as ProductionOrderDto[])))
        .subscribe(list => {
          this.orders.set(list);
          this.loadingOrders.set(false);
          if (this.ganttMode() === 'operations' || this.selectedMachineFilter() !== null) {
            this.ensureOperationsHydrated();
          }
          const orderId = this.selectedOrderFilter();
          if (orderId !== null) {
            this.ensureOrderHydrated(orderId);
          }
        });
    }

    if (this.canViewMachines()) {
      this.loadingMachines.set(true);
      this.machineApi
        .load()
        .pipe(catchError(() => of([] as MachineDto[])))
        .subscribe(list => {
          this.machines.set(list);
          this.loadingMachines.set(false);
        });
    }

    if (this.canViewPlans()) {
      this.loadingPlans.set(true);
      this.detailedPlanApi
        .load()
        .pipe(catchError(() => of([] as DetailedProductionPlanDto[])))
        .subscribe(list => {
          this.detailedPlans.set(list);
          this.loadingPlans.set(false);
        });
    }
  }

  private ensureOperationsHydrated(): void {
    if (this.operationsHydrated) return;
    const hydrated = this.hydratedOrdersById();
    const candidates = this.orders()
      .filter(o => o.status !== 5 && !o.operations?.length && !hydrated[o.id])
      .slice(0, MAX_HYDRATED_ORDERS);
    if (candidates.length === 0) {
      if (this.orders().length > 0) {
        this.operationsHydrated = true;
      }
      return;
    }

    this.loadingOpsCount.update(c => c + 1);
    forkJoin(
      candidates.map(order =>
        this.productionOrderApi.getById(order.id).pipe(catchError(() => of(order))),
      ),
    ).subscribe(details => {
      const next: Record<number, ProductionOrderDto> = { ...this.hydratedOrdersById() };
      for (const detail of details) {
        next[detail.id] = detail;
      }
      this.hydratedOrdersById.set(next);
      this.operationsHydrated = true;
      this.loadingOpsCount.update(c => Math.max(0, c - 1));
    });
  }

  private ensureOrderHydrated(orderId: number): void {
    const existing = this.hydratedOrdersById()[orderId] ?? this.orders().find(o => o.id === orderId);
    if (!existing || existing.operations?.length) return;

    this.loadingOpsCount.update(c => c + 1);
    this.productionOrderApi
      .getById(orderId)
      .pipe(catchError(() => of(existing)))
      .subscribe(detail => {
        this.hydratedOrdersById.update(prev => ({ ...prev, [detail.id]: detail }));
        this.loadingOpsCount.update(c => Math.max(0, c - 1));
      });
  }

  private mapOrdersToGanttTasks(): GanttTask<DashboardGanttTaskData>[] {
    const qtyLabel = this.i18n.t('dashboard.gantt.qtyMeta');
    const overdueLabel = this.i18n.t('dashboard.gantt.delayedTag');

    return this.filteredOrders().map(order => {
      const startDate = toGanttIsoDate(
        order.plannedStartDate ?? order.actualStartDate ?? order.createdDate,
        this.todayIso,
      );
      const rawEnd = toGanttIsoDate(
        order.plannedEndDate ?? order.actualEndDate ?? order.plannedStartDate ?? order.createdDate,
        startDate,
      );
      const endDate = rawEnd < startDate ? startDate : rawEnd;
      const progress = Math.max(
        0,
        Math.min(
          100,
          Math.round(
            order.progressPercentage ??
              (order.plannedQuantity > 0 ? (order.completedQuantity / order.plannedQuantity) * 100 : 0),
          ),
        ),
      );
      const isOverdue = endDate < this.todayIso && ![4, 5, 6].includes(order.status) && progress < 100;
      const qtySummary = `${qtyLabel}: ${order.completedQuantity}/${order.plannedQuantity}`;
      const note = [isOverdue ? overdueLabel : null, qtySummary, order.remark ?? null].filter(Boolean).join(' · ');

      return {
        id: `order-${order.id}`,
        groupId: order.lineId != null ? `line-${order.lineId}` : 'line-unassigned',
        code: order.orderNo,
        title: order.productName || order.productCode || order.orderNo,
        startDate,
        endDate,
        progress,
        status: order.status,
        assignee: order.factoryName ?? undefined,
        note,
        data: { route: '/production-order', entityId: order.id },
      };
    });
  }

  private mapOperationsToGanttTasks(): GanttTask<DashboardGanttTaskData>[] {
    const machineFilter = this.selectedMachineFilter();
    const tasks: GanttTask<DashboardGanttTaskData>[] = [];

    for (const order of this.filteredOrders()) {
      const orderStart = toGanttIsoDate(
        order.plannedStartDate ?? order.actualStartDate ?? order.createdDate,
        this.todayIso,
      );
      const orderEnd = toGanttIsoDate(order.plannedEndDate ?? order.plannedStartDate, orderStart);
      const sortedOps = [...(order.operations ?? [])].sort((a, b) => a.sequence - b.sequence);
      let prevTaskId: string | undefined;

      for (const op of sortedOps) {
        const opId = `order-${order.id}-op-${op.id ?? op.sequence}`;
        if (machineFilter !== null && !this.matchesMachine(op, machineFilter)) {
          prevTaskId = opId;
          continue;
        }

        const startDate = toGanttIsoDate(op.plannedStartDate ?? op.actualStartDate, orderStart);
        const rawEnd = toGanttIsoDate(op.plannedEndDate ?? op.actualEndDate ?? op.plannedStartDate, orderEnd);
        const endDate = rawEnd < startDate ? startDate : rawEnd;
        const progress = op.status === 3 ? 100 : op.status === 2 ? 50 : 0;

        tasks.push({
          id: opId,
          groupId: op.machineId != null ? `machine-${op.machineId}` : 'machine-unassigned',
          code: `${order.orderNo} · #${op.sequence}`,
          title: op.operationName || op.operationCode || `#${op.sequence}`,
          startDate,
          endDate,
          progress,
          status: op.status,
          assignee: op.assignedEmployeeName ?? undefined,
          dependencies: machineFilter === null && prevTaskId ? [prevTaskId] : undefined,
          note: op.remark ?? undefined,
          data: { route: '/production-order', entityId: order.id },
        });
        prevTaskId = opId;
      }
    }
    return tasks;
  }

  private mapPlansToGanttTasks(): GanttTask<DashboardGanttTaskData>[] {
    const qtyLabel = this.i18n.t('dashboard.gantt.qtyMeta');
    return this.filteredPlans().map(plan => {
      const startDate = toGanttIsoDate(plan.fromDate ?? plan.createdDate, this.todayIso);
      const rawEnd = toGanttIsoDate(plan.toDate ?? plan.fromDate, startDate);
      const endDate = rawEnd < startDate ? startDate : rawEnd;
      const progress =
        plan.totalRequiredQuantity > 0
          ? Math.max(0, Math.min(100, Math.round((plan.totalPlannedQuantity / plan.totalRequiredQuantity) * 100)))
          : plan.status === 4
            ? 100
            : 0;

      return {
        id: `plan-${plan.id}`,
        groupId: plan.workshopId != null ? `ws-${plan.workshopId}` : 'ws-unassigned',
        code: plan.planCode,
        title: plan.planName || plan.planCode,
        startDate,
        endDate,
        progress,
        status: plan.status,
        assignee: plan.lineName ?? plan.departmentName ?? undefined,
        note: `${qtyLabel}: ${plan.totalPlannedQuantity}/${plan.totalRequiredQuantity}`,
        data: { route: '/detailed-production-plans', entityId: plan.id },
      };
    });
  }

  // Placeholder figures for general non-production widgets below the Gantt chart.
  stats = [
    { labelKey: 'dashboard.stat.users', value: '12,450', change: '8.2%', up: true, color: '#6366f1', icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>` },
    { labelKey: 'dashboard.stat.revenue', value: '$84,200', change: '12.5%', up: true, color: '#34d399', icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>` },
    { labelKey: 'dashboard.stat.orders', value: '3,620', change: '3.1%', up: false, color: '#f59e0b', icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/></svg>` },
    { labelKey: 'dashboard.stat.conversion', value: '24.8%', change: '1.4%', up: true, color: '#8b5cf6', icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>` },
  ];

  activities = [
    { key: 'dashboard.activity.newUser', timeKey: 'time.minutesAgo', n: 2,  color: '#6366f1' },
    { key: 'dashboard.activity.shipped', timeKey: 'time.minutesAgo', n: 15, color: '#34d399' },
    { key: 'dashboard.activity.payment', timeKey: 'time.hoursAgo',   n: 1,  color: '#f59e0b' },
    { key: 'dashboard.activity.report',  timeKey: 'time.hoursAgo',   n: 3,  color: '#8b5cf6' },
    { key: 'dashboard.activity.update',  timeKey: 'time.hoursAgo',   n: 5,  color: '#06b6d4' },
  ];

  bars = [
    { month: 1, h: 55, color: 'linear-gradient(180deg,#6366f1,#8b5cf6)' },
    { month: 2, h: 70, color: 'linear-gradient(180deg,#6366f1,#8b5cf6)' },
    { month: 3, h: 45, color: 'linear-gradient(180deg,#6366f1,#8b5cf6)' },
    { month: 4, h: 85, color: 'linear-gradient(180deg,#34d399,#06b6d4)' },
    { month: 5, h: 60, color: 'linear-gradient(180deg,#6366f1,#8b5cf6)' },
    { month: 6, h: 90, color: 'linear-gradient(180deg,#f59e0b,#ef4444)' },
    { month: 7, h: 78, color: 'linear-gradient(180deg,#6366f1,#8b5cf6)' },
  ];
}
