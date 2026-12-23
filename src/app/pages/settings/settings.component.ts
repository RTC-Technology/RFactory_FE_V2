import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PermissionAwarePage } from '../../core/auth/permission-aware-page';
import { TabService } from '../../core/services/tab.service';
import { I18nService } from '../../core/services/i18n.service';
import { SystemSettingApiService } from '../../core/services/system-setting-api.service';
import {
  DEFAULT_DISASSEMBLY_SETTINGS,
  DEFAULT_PACKING_SETTINGS,
  DEFAULT_QC_WAREHOUSE_SETTINGS,
  DisassemblySettingsDto,
  PACKING_VARIANCE_POLICIES,
  PackingSettingsDto,
  QC_AUTO_CREATE_QUALITIES,
  QC_PRODUCTION_STATUS_RULES,
  QcWarehouseSettingsDto,
} from '../../domain/models/system-setting.model';
import { Lang } from '../../core/i18n/translations';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="page">
      <div class="page__header">
        <h1 class="page__title">{{ i18n.t('settings.title') }}</h1>
        <p class="page__sub">{{ i18n.t('settings.subtitle') }}</p>
      </div>

      <div class="settings-layout">
        <div class="glass-card settings-panel">
          <h3>{{ i18n.t('settings.general') }}</h3>
          <div class="form-group">
            <label>{{ i18n.t('settings.appName') }}</label>
            <input class="form-input" value="RFactory MES"/>
          </div>
          <div class="form-group">
            <label>{{ i18n.t('settings.theme') }}</label>
            <select class="form-input">
              <option>{{ i18n.t('settings.themeLight') }}</option>
              <option>{{ i18n.t('settings.themeDark') }}</option>
            </select>
          </div>
          <div class="form-group">
            <!-- Unlike the two above, this one is live: it drives I18nService directly
                 rather than waiting on a Save that is not wired up yet. -->
            <label for="settings-lang">{{ i18n.t('settings.language') }}</label>
            <select id="settings-lang" class="form-input"
                    [value]="i18n.lang()" (change)="onLangChange($event)">
              <option value="vi">{{ i18n.t('settings.langVi') }}</option>
              <option value="en">{{ i18n.t('settings.langEn') }}</option>
            </select>
          </div>
          <button class="btn btn--primary">{{ i18n.t('settings.save') }}</button>
        </div>

        <!-- QC trước nhập kho (Guide #8): the gate that decides whether warehouse receipts
             can be created at all, so it sits next to the general settings. -->
        <div class="glass-card settings-panel">
          <h3>{{ i18n.t('settings.qc.title') }}</h3>
          <p class="settings-panel__desc">{{ i18n.t('settings.qc.desc') }}</p>

          @if (!auth.hasPermission(perms.settings.edit)) {
          <p class="hint">{{ i18n.t('settings.qc.readOnlyHint') }}</p>
          }

          @if (qcError()) {
          <div class="settings-error">{{ qcError() }}</div>
          }
          @if (qcSaved()) {
          <div class="settings-ok">{{ qcSaved() }}</div>
          }

          <label class="check">
            <input type="checkbox"
                   [checked]="qcSettings().requireBeforeWarehouseReceipt"
                   [disabled]="qcBusy()"
                   (change)="patchQcSettings('requireBeforeWarehouseReceipt', $any($event.target).checked)" />
            <span>
              <strong>{{ i18n.t('settings.qc.requireBeforeWarehouseReceipt') }}</strong>
              <em>{{ i18n.t('settings.qc.requireBeforeWarehouseReceiptHint') }}</em>
            </span>
          </label>

          <label class="check">
            <input type="checkbox"
                   [checked]="qcSettings().deductInspectedQtyOnReceipt"
                   [disabled]="qcBusy()"
                   (change)="patchQcSettings('deductInspectedQtyOnReceipt', $any($event.target).checked)" />
            <span>
              <strong>{{ i18n.t('settings.qc.deductInspectedQtyOnReceipt') }}</strong>
              <em>{{ i18n.t('settings.qc.deductInspectedQtyOnReceiptHint') }}</em>
            </span>
          </label>

          <div class="form-group">
            <label for="settings-qc-rule">{{ i18n.t('settings.qc.productionStatusRule') }}</label>
            <select id="settings-qc-rule" class="form-input"
                    [value]="qcSettings().productionStatusRule"
                    [disabled]="qcBusy()"
                    (change)="patchQcSettings('productionStatusRule', $any($event.target).value)">
              @for (opt of qcRuleOptions(); track opt.value) {
              <option [value]="opt.value">{{ opt.label }}</option>
              }
            </select>
            <span class="hint">{{ i18n.t('settings.qc.productionStatusRuleHint') }}</span>
          </div>

          <label class="check">
            <input type="checkbox"
                   [checked]="qcSettings().autoCreateReceipt"
                   [disabled]="qcBusy()"
                   (change)="patchQcSettings('autoCreateReceipt', $any($event.target).checked)" />
            <span>
              <strong>{{ i18n.t('settings.qc.autoCreateReceipt') }}</strong>
              <em>{{ i18n.t('settings.qc.autoCreateReceiptHint') }}</em>
            </span>
          </label>

          <div class="form-group settings-qualities">
            <label>{{ i18n.t('settings.qc.autoCreateReceiptBy') }}</label>
            @for (opt of qcQualityOptions(); track opt.value) {
            <label class="check check--tight">
              <input type="checkbox"
                     [checked]="isQualitySelected(opt.value)"
                     [disabled]="qcBusy() || !qcSettings().autoCreateReceipt"
                     (change)="toggleAutoCreateQuality(opt.value, $any($event.target).checked)" />
              <span>{{ opt.label }}</span>
            </label>
            }
            <span class="hint">{{ i18n.t('settings.qc.autoCreateReceiptByHint') }}</span>
          </div>

          <div class="settings-actions">
            <button class="btn btn--primary" [disabled]="qcBusy()" (click)="saveQcSettings()">
              {{ qcSaving() ? i18n.t('common.saving') : i18n.t('settings.qc.save') }}
            </button>
            <button class="btn btn--ghost btn--sm" [disabled]="qcLoading() || qcSaving()" (click)="loadQcSettings()">
              {{ i18n.t('common.reload') }}
            </button>
          </div>
        </div>

        <!-- Đóng gói sau sản xuất (AMIS Packing) -->
        <div class="glass-card settings-panel">
          <h3>{{ i18n.t('settings.packing.title') }}</h3>
          <p class="settings-panel__desc">{{ i18n.t('settings.packing.desc') }}</p>

          @if (packingError()) {
          <div class="settings-error">{{ packingError() }}</div>
          }
          @if (packingSaved()) {
          <div class="settings-ok">{{ packingSaved() }}</div>
          }

          <label class="check">
            <input type="checkbox"
                   [checked]="packingSettings().enableManagement"
                   [disabled]="packingBusy()"
                   (change)="patchPackingSettings('enableManagement', $any($event.target).checked)" />
            <span>
              <strong>{{ i18n.t('settings.packing.enableManagement') }}</strong>
              <em>{{ i18n.t('settings.packing.enableManagementHint') }}</em>
            </span>
          </label>

          @if (packingSettings().enableManagement) {
          <label class="check">
            <input type="checkbox"
                   [checked]="packingSettings().enableMinMaxConversion"
                   [disabled]="packingBusy()"
                   (change)="patchPackingSettings('enableMinMaxConversion', $any($event.target).checked)" />
            <span>
              <strong>{{ i18n.t('settings.packing.enableMinMaxConversion') }}</strong>
              <em>{{ i18n.t('settings.packing.enableMinMaxConversionHint') }}</em>
            </span>
          </label>

          @if (packingSettings().enableMinMaxConversion) {
          <div class="form-group">
            <label for="settings-packing-policy">{{ i18n.t('settings.packing.variancePolicy') }}</label>
            <select id="settings-packing-policy" class="form-input"
                    [value]="packingSettings().prePackQtyVariancePolicy"
                    [disabled]="packingBusy()"
                    (change)="patchPackingSettings('prePackQtyVariancePolicy', $any($event.target).value)">
              @for (opt of packingPolicyOptions(); track opt.value) {
              <option [value]="opt.value">{{ opt.label }}</option>
              }
            </select>
          </div>
          }
          }

          <div class="settings-actions">
            <button class="btn btn--primary" [disabled]="packingBusy()" (click)="savePackingSettings()">
              {{ packingSaving() ? i18n.t('common.saving') : i18n.t('settings.packing.save') }}
            </button>
            <button class="btn btn--ghost btn--sm" [disabled]="packingLoading() || packingSaving()" (click)="loadPackingSettings()">
              {{ i18n.t('common.reload') }}
            </button>
          </div>
        </div>

        <!-- Quản lý Lệnh tháo dỡ (AMIS Disassembly) -->
        <div class="glass-card settings-panel">
          <h3>{{ i18n.t('settings.disassembly.title') }}</h3>
          <p class="settings-panel__desc">{{ i18n.t('settings.disassembly.desc') }}</p>

          @if (disError()) {
          <div class="settings-error">{{ disError() }}</div>
          }
          @if (disSaved()) {
          <div class="settings-ok">{{ disSaved() }}</div>
          }

          <label class="check">
            <input type="checkbox"
                   [checked]="disSettings().enableManagement"
                   [disabled]="disBusy()"
                   (change)="patchDisassemblyEnable($any($event.target).checked)" />
            <span>
              <strong>{{ i18n.t('settings.disassembly.enableManagement') }}</strong>
              <em>{{ i18n.t('settings.disassembly.enableManagementHint') }}</em>
            </span>
          </label>

          <div class="settings-actions">
            <button class="btn btn--primary" [disabled]="disBusy()" (click)="saveDisassemblySettings()">
              {{ disSaving() ? i18n.t('common.saving') : i18n.t('settings.disassembly.save') }}
            </button>
            <button class="btn btn--ghost btn--sm" [disabled]="disLoading() || disSaving()" (click)="loadDisassemblySettings()">
              {{ i18n.t('common.reload') }}
            </button>
          </div>
        </div>

        <!-- Menu declaration moved to its own page; this keeps the old entry point discoverable. -->
        <div class="glass-card settings-panel pointer">
          <div>
            <h3>{{ i18n.t('settings.menuCard.title') }}</h3>
            <p class="pointer__sub">{{ i18n.t('settings.menuCard.desc') }}</p>
          </div>
          <button class="btn btn--ghost btn--sm" (click)="openMenuManager()">
            {{ i18n.t('settings.menuCard.open') }}
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page{animation:fadeUp 0.3s ease;}
    .page__header{margin-bottom:24px;}
    .page__title{font-size:22px;font-weight:700;color:var(--text-primary);margin:0 0 4px;}
    .page__sub{color:var(--text-muted);margin:0;font-size:13px;}
    .glass-card{background:var(--card-bg);border:1px solid var(--border);border-radius:12px;padding:24px;}
    .settings-layout{display:flex;flex-direction:column;gap:16px;}
    .settings-panel h3{margin:0 0 20px;font-size:15px;font-weight:700;color:var(--text-primary);}
    .form-group{display:flex;flex-direction:column;gap:6px;margin-bottom:16px;}
    label{font-size:12px;font-weight:600;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.5px;}
    .form-input{padding:9px 12px;border-radius:8px;border:1px solid var(--border);background:var(--input-bg);color:var(--text-primary);font-size:13px;outline:none;&:focus{border-color:var(--accent);}}
    .btn{padding:9px 20px;border-radius:8px;border:none;font-size:13px;font-weight:600;cursor:pointer;transition:opacity 0.15s;&:hover{opacity:0.85;}}
    .btn--primary{background:var(--accent);color:#fff;}
    .btn--ghost{background:transparent;border:1px solid var(--border);color:var(--text-secondary);}
    .btn--sm{padding:6px 14px;font-size:12px;}
    .pointer{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;}
    .pointer h3{margin:0 0 4px;}
    .pointer__sub{margin:0;font-size:12.5px;color:var(--text-muted);}
    .settings-panel__desc{margin:-12px 0 18px;font-size:12.5px;color:var(--text-muted);line-height:1.5;}
    .check{display:flex;align-items:flex-start;gap:9px;margin-bottom:14px;cursor:pointer;font-weight:400;text-transform:none;letter-spacing:normal;}
    .check input{margin-top:2px;width:15px;height:15px;accent-color:var(--accent);cursor:pointer;}
    .check span{display:flex;flex-direction:column;gap:2px;font-size:13px;color:var(--text-primary);}
    .check strong{font-weight:600;color:var(--text-primary);}
    .check em{font-style:normal;font-size:12px;color:var(--text-muted);line-height:1.45;}
    .check--tight{margin-bottom:6px;}
    .check--tight span{font-size:12.5px;color:var(--text-secondary);}
    .settings-qualities{margin-top:4px;}
    .settings-error{padding:8px 12px;margin-bottom:14px;border-radius:8px;font-size:12.5px;color:var(--text-danger);background:color-mix(in srgb, #dc3545 12%, transparent);}
    .settings-ok{padding:8px 12px;margin-bottom:14px;border-radius:8px;font-size:12.5px;color:#15803d;background:color-mix(in srgb, #22c55e 14%, transparent);}
    .settings-actions{display:flex;align-items:center;gap:10px;}
    .hint{font-size:11.5px;color:var(--text-muted);line-height:1.45;}
    .btn:disabled{opacity:0.55;cursor:not-allowed;}
    @keyframes fadeUp{from{opacity:0;transform:translateY(12px);}to{opacity:1;transform:translateY(0);}}
  `]
})
export class SettingsComponent extends PermissionAwarePage implements OnInit {
  private readonly tabService = inject(TabService);
  private readonly systemSettingApi = inject(SystemSettingApiService);
  readonly i18n = inject(I18nService);

  // ─── KTCL trước nhập kho (Guide #8) ─────────────────────────────────────────
  // Server-side settings, so the page cannot decide anything on its own: it loads the
  // current values, lets the operator edit a copy and writes the whole object back.

  readonly qcSettings = signal<QcWarehouseSettingsDto>({ ...DEFAULT_QC_WAREHOUSE_SETTINGS });
  readonly qcLoading = signal(false);
  readonly qcSaving = signal(false);
  readonly qcError = signal('');
  readonly qcSaved = signal('');

  /** `true` while a request is in flight, or when the user may only read the settings. */
  readonly qcBusy = computed(() =>
    this.qcLoading() || this.qcSaving() || !this.auth.hasPermission(this.perms.settings.edit));

  readonly qcRuleOptions = computed(() =>
    QC_PRODUCTION_STATUS_RULES.map(r => ({ value: r.value, label: this.i18n.t(r.labelKey) })));

  readonly qcQualityOptions = computed(() =>
    QC_AUTO_CREATE_QUALITIES.map(q => ({ value: q.value, label: this.i18n.t(q.labelKey) })));

  // ─── Đóng gói sau sản xuất (AMIS Packing) ───────────────────────────────────
  readonly packingSettings = signal<PackingSettingsDto>({ ...DEFAULT_PACKING_SETTINGS });
  readonly packingLoading = signal(false);
  readonly packingSaving = signal(false);
  readonly packingError = signal('');
  readonly packingSaved = signal('');

  readonly packingBusy = computed(() =>
    this.packingLoading() || this.packingSaving() || !this.auth.hasPermission(this.perms.settings.edit));

  readonly packingPolicyOptions = computed(() =>
    PACKING_VARIANCE_POLICIES.map(p => ({ value: p.value, label: this.i18n.t(p.labelKey) })));

  // ─── Quản lý tháo dỡ (AMIS Disassembly) ─────────────────────────────────────
  readonly disSettings = signal<DisassemblySettingsDto>({ ...DEFAULT_DISASSEMBLY_SETTINGS });
  readonly disLoading = signal(false);
  readonly disSaving = signal(false);
  readonly disError = signal('');
  readonly disSaved = signal('');

  readonly disBusy = computed(() =>
    this.disLoading() || this.disSaving() || !this.auth.hasPermission(this.perms.settings.edit));

  constructor() {
    // No entity passed: `settings` grants view/edit only, and this screen has no
    // add/delete of its own — everything on it writes through another page.
    super();
  }

  ngOnInit(): void {
    this.loadQcSettings();
    this.loadPackingSettings();
    this.loadDisassemblySettings();
  }

  loadDisassemblySettings(): void {
    this.disLoading.set(true);
    this.disError.set('');
    this.disSaved.set('');
    this.systemSettingApi.getDisassemblySettings().subscribe({
      next: s => {
        this.disLoading.set(false);
        this.disSettings.set({ enableManagement: s?.enableManagement ?? false });
      },
      error: (err: HttpErrorResponse) => {
        this.disLoading.set(false);
        this.disError.set(err.error?.message || this.i18n.t('settings.disassembly.errLoad'));
      },
    });
  }

  patchDisassemblyEnable(val: boolean): void {
    this.disSettings.set({ enableManagement: val });
    this.disSaved.set('');
  }

  saveDisassemblySettings(): void {
    this.disSaving.set(true);
    this.disError.set('');
    this.disSaved.set('');
    this.systemSettingApi.updateDisassemblySettings(this.disSettings()).subscribe({
      next: s => {
        this.disSaving.set(false);
        this.disSettings.set(s);
        this.disSaved.set(this.i18n.t('settings.disassembly.saved'));
      },
      error: (err: HttpErrorResponse) => {
        this.disSaving.set(false);
        this.disError.set(err.error?.message || this.i18n.t('settings.disassembly.errSave'));
      },
    });
  }

  loadPackingSettings(): void {
    this.packingLoading.set(true);
    this.packingError.set('');
    this.packingSaved.set('');

    this.systemSettingApi.getPackingSettings().subscribe({
      next: settings => {
        this.packingLoading.set(false);
        this.packingSettings.set({
          enableManagement: settings?.enableManagement ?? false,
          enableMinMaxConversion: settings?.enableMinMaxConversion ?? false,
          prePackQtyVariancePolicy: settings?.prePackQtyVariancePolicy ?? 'WarnAndAllow',
        });
      },
      error: (err: HttpErrorResponse) => {
        this.packingLoading.set(false);
        this.packingError.set(err.error?.message || this.i18n.t('settings.packing.errLoad'));
      },
    });
  }

  patchPackingSettings<K extends keyof PackingSettingsDto>(key: K, value: PackingSettingsDto[K]): void {
    this.packingSettings.update(s => ({ ...s, [key]: value }));
    this.packingSaved.set('');
  }

  savePackingSettings(): void {
    this.packingSaving.set(true);
    this.packingError.set('');
    this.packingSaved.set('');

    this.systemSettingApi.updatePackingSettings(this.packingSettings()).subscribe({
      next: saved => {
        this.packingSaving.set(false);
        this.packingSettings.set(saved);
        this.packingSaved.set(this.i18n.t('settings.packing.saved'));
      },
      error: (err: HttpErrorResponse) => {
        this.packingSaving.set(false);
        this.packingError.set(err.error?.message || this.i18n.t('settings.packing.errSave'));
      },
    });
  }

  loadQcSettings(): void {
    this.qcLoading.set(true);
    this.qcError.set('');
    this.qcSaved.set('');

    this.systemSettingApi.getQcWarehouseSettings().subscribe({
      next: settings => {
        this.qcLoading.set(false);
        this.qcSettings.set(this._normalizeQcSettings(settings));
      },
      error: (err: HttpErrorResponse) => {
        this.qcLoading.set(false);
        this.qcError.set(err.error?.message || this.i18n.t('settings.qc.errLoad'));
      },
    });
  }

  /** One flag at a time; the rest of the object is carried over untouched. */
  patchQcSettings<K extends keyof QcWarehouseSettingsDto>(key: K, value: QcWarehouseSettingsDto[K]): void {
    this.qcSettings.update(settings => ({ ...settings, [key]: value }));
    this.qcSaved.set('');
  }

  isQualitySelected(value: string): boolean {
    return this.qcSettings().autoCreateReceiptBy.includes(value);
  }

  toggleAutoCreateQuality(value: string, checked: boolean): void {
    const current = this.qcSettings().autoCreateReceiptBy;
    const next = checked
      ? Array.from(new Set([...current, value]))
      : current.filter(v => v !== value);

    this.patchQcSettings('autoCreateReceiptBy', next);
  }

  saveQcSettings(): void {
    const settings = this.qcSettings();

    if (settings.autoCreateReceipt && settings.autoCreateReceiptBy.length === 0) {
      this.qcError.set(this.i18n.t('settings.qc.errQualitiesRequired'));
      return;
    }

    this.qcSaving.set(true);
    this.qcError.set('');
    this.qcSaved.set('');

    this.systemSettingApi.updateQcWarehouseSettings(settings).subscribe({
      next: saved => {
        this.qcSaving.set(false);
        this.qcSettings.set(this._normalizeQcSettings(saved));
        this.qcSaved.set(this.i18n.t('settings.qc.saved'));
      },
      error: (err: HttpErrorResponse) => {
        this.qcSaving.set(false);
        this.qcError.set(err.error?.message || this.i18n.t('settings.qc.errSave'));
      },
    });
  }

  /**
   * The server owns these values, but a column added later can still arrive `null`; merging
   * over the defaults keeps the checkboxes and the `autoCreateReceiptBy.includes(...)` test
   * from blowing up on a payload that is only partially filled.
   */
  private _normalizeQcSettings(
    settings: Partial<QcWarehouseSettingsDto> | null | undefined): QcWarehouseSettingsDto {
    const source = settings ?? {};
    const defaults = DEFAULT_QC_WAREHOUSE_SETTINGS;

    return {
      requireBeforeWarehouseReceipt: source.requireBeforeWarehouseReceipt ?? defaults.requireBeforeWarehouseReceipt,
      productionStatusRule: source.productionStatusRule || defaults.productionStatusRule,
      deductInspectedQtyOnReceipt: source.deductInspectedQtyOnReceipt ?? defaults.deductInspectedQtyOnReceipt,
      autoCreateReceipt: source.autoCreateReceipt ?? defaults.autoCreateReceipt,
      autoCreateReceiptBy: source.autoCreateReceiptBy ?? defaults.autoCreateReceiptBy,
    };
  }

  onLangChange(event: Event): void {
    this.i18n.setLang((event.target as HTMLSelectElement).value as Lang);
  }

  openMenuManager(): void {
    this.tabService.openTab({
      id: 'menu-manager',
      title: this.i18n.t('menu.title'),
      route: '/menu-manager',
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>`,
    });
  }
}
