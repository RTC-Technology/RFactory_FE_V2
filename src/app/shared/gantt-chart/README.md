# `@rfactory/gantt-chart`

Thư viện biểu đồ Gantt dùng chung cho các màn hình Angular trong dự án.

## Cách sử dụng trong component khác

```ts
import { Component, signal } from '@angular/core';
import {
  GanttChartComponent,
  GanttGroup,
  GanttTask,
  PartialGanttConfig,
} from '@rfactory/gantt-chart';

@Component({
  selector: 'app-my-schedule',
  standalone: true,
  imports: [GanttChartComponent],
  template: `
    <app-gantt-chart
      [groups]="groups()"
      [tasks]="tasks()"
      [config]="ganttConfig"
      [selectedTaskId]="selectedId()"
      (taskSelected)="onSelect($event)"
    />
  `,
})
export class MyScheduleComponent {
  groups = signal<GanttGroup[]>([
    { id: 'g1', title: 'Dây chuyền 1', subtitle: '4 công đoạn' },
  ]);

  tasks = signal<GanttTask[]>([
    {
      id: 't1',
      code: 'WO-01',
      title: 'Gia công',
      groupId: 'g1',
      startDate: '2026-12-01',
      endDate: '2026-12-05',
      progress: 60,
      status: 'in_progress',
      assignee: 'Nguyễn Văn A',
    },
  ]);

  ganttConfig: PartialGanttConfig = {
    defaultViewMode: 'day',
    showLegend: true,
  };

  selectedId = signal<string | null>(null);
  onSelect(task: GanttTask) {
    this.selectedId.set(task.id);
  }
}
```

## Tùy biến template (tùy chọn)

Bạn có thể truyền `#taskRowTemplate` hoặc `#taskBarTemplate` vào bên trong `<app-gantt-chart>`:

```html
<app-gantt-chart [groups]="groups()" [tasks]="tasks()">
  <ng-template #taskRowTemplate let-task>
    <span>{{ task.code }} - {{ task.title }}</span>
  </ng-template>
  <ng-template #taskBarTemplate let-task>
    <span class="gantt-task-bar__label">{{ task.code }} ({{ task.progress }}%)</span>
  </ng-template>
</app-gantt-chart>
```

## API

### Inputs
- `groups: GanttGroup[]` — Danh sách nhóm/dây chuyền.
- `tasks: GanttTask[]` — Danh sách công việc/mốc thời gian.
- `referenceDate: string` — Ngày mốc "Hôm nay" (`YYYY-MM-DD`). Mặc định là ngày hiện tại.
- `selectedTaskId: string | null` — ID công việc đang chọn.
- `config: PartialGanttConfig` — Cấu hình giao diện, kích thước cột, màu trạng thái, nhãn i18n.

### Outputs
- `taskSelected: GanttTask` — Khi click chọn 1 công việc.
- `taskDoubleClicked: GanttTask` — Khi double-click 1 công việc.
- `viewModeChanged: GanttViewMode` — Khi đổi chế độ xem (`day` | `week` | `month`).
- `groupToggled: GanttGroupToggleEvent` — Khi đóng/mở 1 nhóm.
