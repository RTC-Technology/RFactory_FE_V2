import { Injectable, inject, signal } from '@angular/core';
import { MenuItem, MessageService } from 'primeng/api';
import { I18nService } from '../../../core/services/i18n.service';

export const TABLE_COPY_INTERACTIVE_SELECTOR =
	'input, textarea, select, button, a, p-select, p-inputnumber, p-datepicker, p-checkbox, p-toggleswitch, .p-tablecheckbox, .p-radiobutton';
export const TABLE_COPY_CELL_SELECTOR =
	'.p-datatable:not(.grid--edit) .p-datatable-tbody > tr > td, .p-treetable:not(.grid--edit) .p-treetable-tbody > tr > td';
export const TABLE_COPY_ACTIVE_CELL_CLASS = 'cell--active';
export const TABLE_COPY_TOAST_KEY = 'table-copy';

export interface TableContextMenuContext {
	event: MouseEvent;
	td: HTMLTableCellElement;
	tr: HTMLTableRowElement | null;
	cellText: string;
	rowText: string;
	/** Copy the clicked cell value (uses manual selection or [title] if clamped). */
	copyCell: () => void;
	/** Copy the full row as tab-separated values for Excel. */
	copyRow: () => void;
}

export type TableContextMenuFactory = (ctx: TableContextMenuContext) => MenuItem[];

type MenuOpener = (event: MouseEvent, items: MenuItem[]) => void;

@Injectable({ providedIn: 'root' })
export class TableContextMenuService {
	private readonly i18n = inject(I18nService);
	private opener: MenuOpener | null = null;
	private messageService: MessageService | null = null;

	readonly activeCell = signal<HTMLTableCellElement | null>(null);

	/** Called once by TableCopyMenuComponent at app root. */
	registerHost(opener: MenuOpener, messageService: MessageService): () => void {
		this.opener = opener;
		this.messageService = messageService;
		return () => {
			if (this.opener === opener) this.opener = null;
			if (this.messageService === messageService) this.messageService = null;
		};
	}

	/** Open the shared PrimeNG context menu at the mouse event coordinates. */
	open(event: MouseEvent, items: MenuItem[]): void {
		if (!items.length || !this.opener) return;
		event.preventDefault();
		event.stopPropagation();
		this.opener(event, items);
	}

	findReadonlyCell(target: EventTarget | null): HTMLTableCellElement | null {
		const el = target instanceof Element ? target : null;
		if (!el) return null;
		if (el.closest(TABLE_COPY_INTERACTIVE_SELECTOR)) return null;

		const td = el.closest<HTMLTableCellElement>(TABLE_COPY_CELL_SELECTOR);
		if (!td) return null;
		if (td.hasAttribute('colspan') || td.closest('tr')?.hasAttribute('pRowGroupHeader')) return null;
		return td;
	}

	setActiveCell(td: HTMLTableCellElement | null): void {
		const prev = this.activeCell();
		if (prev === td) return;
		prev?.classList.remove(TABLE_COPY_ACTIVE_CELL_CLASS);
		this.activeCell.set(td);
		td?.classList.add(TABLE_COPY_ACTIVE_CELL_CLASS);
	}

	buildContext(event: MouseEvent, td: HTMLTableCellElement): TableContextMenuContext {
		const selected = window.getSelection()?.toString().trim() ?? '';
		const cellText = selected || this.extractCellText(td);
		const tr = td.closest('tr');
		const rowText = tr ? this.extractRowText(tr) : '';

		return {
			event,
			td,
			tr,
			cellText,
			rowText,
			copyCell: () => this.copy(cellText),
			copyRow: () => this.copy(rowText),
		};
	}

	buildCopyItems(ctx: Pick<TableContextMenuContext, 'cellText' | 'rowText' | 'copyCell' | 'copyRow'>): MenuItem[] {
		const items: MenuItem[] = [];
		if (ctx.cellText) {
			items.push({
				label: this.i18n.t('common.copyCell'),
				icon: 'pi pi-copy',
				command: () => ctx.copyCell(),
			});
		}
		if (ctx.rowText) {
			items.push({
				label: this.i18n.t('common.copyRow'),
				icon: 'pi pi-list',
				command: () => ctx.copyRow(),
			});
		}
		return items;
	}

	extractCellText(td: HTMLTableCellElement): string {
		// Prefer explicit [title] on clamped text so truncated cells copy full content.
		const titled = td.querySelector<HTMLElement>('.cell-clamp[title], [title]');
		const titleVal = titled?.getAttribute('title')?.trim();
		if (titleVal && titleVal !== '—' && titleVal !== '-') {
			return titleVal;
		}
		const text = (td.innerText || td.textContent || '').replace(/\s+/g, ' ').trim();
		if (!text || text === '—' || text === '-') return '';
		return text;
	}

	extractRowText(tr: HTMLTableRowElement): string {
		const cells = Array.from(tr.querySelectorAll<HTMLTableCellElement>(':scope > td'));
		const values = cells
			.filter(cell =>
				!cell.classList.contains('col-select') &&
				!cell.classList.contains('col-check') &&
				!cell.classList.contains('col-act')
			)
			.map(cell => this.extractCellText(cell));
		return values.some(Boolean) ? values.map(v => this.escapeTsvCell(v)).join('\t') : '';
	}

	/**
	 * Escape a cell value for Excel/Sheets TSV paste so embedded newlines, tabs,
	 * or quotes stay inside a single cell instead of breaking rows/columns.
	 */
	private escapeTsvCell(value: string): string {
		const normalized = value.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
		if (/[\t\n"]/.test(normalized)) {
			return `"${normalized.replace(/"/g, '""')}"`;
		}
		return normalized;
	}

	copy(value: string): void {
		if (!value) return;
		const done = () => this.messageService?.add({
			key: TABLE_COPY_TOAST_KEY,
			severity: 'success',
			summary: this.i18n.t('common.success'),
			detail: this.i18n.t('common.copied'),
			life: 1800,
		});

		if (navigator.clipboard?.writeText) {
			navigator.clipboard.writeText(value).then(done, () => this.fallbackCopy(value, done));
		} else {
			this.fallbackCopy(value, done);
		}
	}

	private fallbackCopy(text: string, onSuccess: () => void): void {
		const el = document.createElement('textarea');
		el.value = text;
		el.style.position = 'fixed';
		el.style.opacity = '0';
		document.body.appendChild(el);
		el.select();
		try {
			if (document.execCommand('copy')) onSuccess();
		} finally {
			document.body.removeChild(el);
		}
	}
}
