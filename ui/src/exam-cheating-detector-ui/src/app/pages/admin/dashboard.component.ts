import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { ExamService } from '../../services/exam.service';
import { AlertService } from '../../services/alert.service';
import { ActivityMonitorService } from '../../services/activity-monitor.service';
import { AuthService } from '../../services/auth.service';
import { ThemeService } from '../../services/theme.service';
import { ToastService } from '../../services/toast.service';
import { ExamListResponse, ExamResponse, ExamStatus } from '../../models/exam.model';
import { AlertResponse } from '../../models/alert.model';
import { ActivityLogResponse } from '../../models/activity.model';
import { getApiErrorMessage } from '../../utils/api-error';

type AlertFilter = 'all' | 'unacknowledged' | 'high' | 'standard';
type ExamStatusFilter = 'all' | ExamStatus;
type SortDirection = 'asc' | 'desc';
type ExamSortKey = 'studentName' | 'status' | 'startTime' | 'endTime';
type AlertSortKey = 'severity' | 'isAcknowledged' | 'createdAt' | 'examId';

const PAGE_SIZE = 6;

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss'
})
export class AdminDashboardComponent implements OnInit {
  private examService = inject(ExamService);
  private alertService = inject(AlertService);
  private activityService = inject(ActivityMonitorService);
  private authService = inject(AuthService);
  themeService = inject(ThemeService);
  private toastService = inject(ToastService);

  exams = signal<ExamListResponse[]>([]);
  alerts = signal<AlertResponse[]>([]);
  loading = signal(false);
  detailLoading = signal(false);
  error = signal('');
  adminName = signal('');

  examSearch = signal('');
  examStatusFilter = signal<ExamStatusFilter>('all');
  alertFilter = signal<AlertFilter>('all');
  examPage = signal(1);
  alertPage = signal(1);
  selectedExam = signal<ExamResponse | null>(null);
  selectedActivityLogs = signal<ActivityLogResponse[]>([]);
  selectedExamAlerts = signal<AlertResponse[]>([]);

  private examSort = signal<{ key: ExamSortKey; direction: SortDirection }>({ key: 'startTime', direction: 'desc' });
  private alertSort = signal<{ key: AlertSortKey; direction: SortDirection }>({ key: 'createdAt', direction: 'desc' });

  stats = computed(() => {
    const exams = this.exams();
    const alerts = this.alerts();
    const completed = exams.filter((exam) => exam.status === 'Completed').length;

    return {
      totalExams: exams.length,
      activeExams: exams.filter((exam) => exam.status === 'Active').length,
      completedExams: completed,
      totalAlerts: alerts.length,
      highAlerts: alerts.filter((alert) => alert.severity === 'High').length,
      unacknowledgedAlerts: alerts.filter((alert) => !alert.isAcknowledged).length
    };
  });

  filteredExams = computed(() => {
    const term = this.examSearch().trim().toLowerCase();
    const status = this.examStatusFilter();
    const sort = this.examSort();

    return this.exams()
      .filter((exam) => {
        const matchesTerm =
          !term ||
          exam.studentName.toLowerCase().includes(term) ||
          exam.id.toString().includes(term) ||
          exam.studentId.toString().includes(term);
        const matchesStatus = status === 'all' || exam.status === status;
        return matchesTerm && matchesStatus;
      })
      .sort((left, right) => this.compareExam(left, right, sort.key, sort.direction));
  });

  pagedExams = computed(() => {
    const start = (this.examPage() - 1) * PAGE_SIZE;
    return this.filteredExams().slice(start, start + PAGE_SIZE);
  });

  examTotalPages = computed(() => Math.max(1, Math.ceil(this.filteredExams().length / PAGE_SIZE)));

  filteredAlerts = computed(() => {
    const filter = this.alertFilter();
    const sort = this.alertSort();

    return this.alerts()
      .filter((alert) => {
        if (filter === 'unacknowledged') return !alert.isAcknowledged;
        if (filter === 'high') return alert.severity === 'High';
        if (filter === 'standard') return alert.severity === 'Standard';
        return true;
      })
      .sort((left, right) => this.compareAlert(left, right, sort.key, sort.direction));
  });

  pagedAlerts = computed(() => {
    const start = (this.alertPage() - 1) * PAGE_SIZE;
    return this.filteredAlerts().slice(start, start + PAGE_SIZE);
  });

  alertTotalPages = computed(() => Math.max(1, Math.ceil(this.filteredAlerts().length / PAGE_SIZE)));

  ngOnInit(): void {
    this.adminName.set(this.authService.getFullName() || 'Admin');
    this.loadData();
  }

  loadData(showToast = false): void {
    this.loading.set(true);
    this.error.set('');

    forkJoin({
      exams: this.examService.getAllExams(),
      alerts: this.alertService.getAllAlerts()
    }).subscribe({
      next: ({ exams, alerts }) => {
        this.exams.set(exams);
        this.alerts.set(alerts);
        this.examPage.set(1);
        this.alertPage.set(1);
        this.loading.set(false);
        if (showToast) {
          this.toastService.success('Dashboard refreshed');
        }
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(getApiErrorMessage(err, 'Failed to load dashboard data.'));
      }
    });
  }

  setExamSearch(value: string): void {
    this.examSearch.set(value);
    this.examPage.set(1);
  }

  setExamStatus(value: string): void {
    const status: ExamStatusFilter = value === 'Active' || value === 'Completed' ? value : 'all';
    this.examStatusFilter.set(status);
    this.examPage.set(1);
  }

  setAlertFilter(filter: AlertFilter): void {
    this.alertFilter.set(filter);
    this.alertPage.set(1);
  }

  toggleExamSort(key: ExamSortKey): void {
    const current = this.examSort();
    this.examSort.set({
      key,
      direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc'
    });
  }

  toggleAlertSort(key: AlertSortKey): void {
    const current = this.alertSort();
    this.alertSort.set({
      key,
      direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc'
    });
  }

  examSortLabel(key: ExamSortKey): string {
    const sort = this.examSort();
    return sort.key === key ? (sort.direction === 'asc' ? 'up' : 'down') : 'sort';
  }

  alertSortLabel(key: AlertSortKey): string {
    const sort = this.alertSort();
    return sort.key === key ? (sort.direction === 'asc' ? 'up' : 'down') : 'sort';
  }

  changeExamPage(delta: number): void {
    this.examPage.set(this.clampPage(this.examPage() + delta, this.examTotalPages()));
  }

  changeAlertPage(delta: number): void {
    this.alertPage.set(this.clampPage(this.alertPage() + delta, this.alertTotalPages()));
  }

  openExamDetail(exam: ExamListResponse): void {
    this.selectedExam.set(exam);
    this.selectedActivityLogs.set([]);
    this.selectedExamAlerts.set([]);
    this.detailLoading.set(true);

    forkJoin({
      exam: this.examService.getExam(exam.id),
      logs: this.activityService.getLogs(exam.id),
      alerts: this.alertService.getAlertsByExam(exam.id)
    }).subscribe({
      next: ({ exam, logs, alerts }) => {
        this.selectedExam.set(exam);
        this.selectedActivityLogs.set(logs);
        this.selectedExamAlerts.set(alerts);
        this.detailLoading.set(false);
      },
      error: (err) => {
        this.detailLoading.set(false);
        this.toastService.error('Unable to load exam detail', getApiErrorMessage(err, 'Please try again.'));
      }
    });
  }

  closeExamDetail(): void {
    this.selectedExam.set(null);
    this.selectedActivityLogs.set([]);
    this.selectedExamAlerts.set([]);
  }

  acknowledgeAlert(alertId: number): void {
    this.alertService.acknowledgeAlert(alertId).subscribe({
      next: (updatedAlert) => {
        this.alerts.update((alerts) => alerts.map((alert) => (alert.id === alertId ? updatedAlert : alert)));
        this.selectedExamAlerts.update((alerts) => alerts.map((alert) => (alert.id === alertId ? updatedAlert : alert)));
        this.toastService.success('Alert acknowledged');
      },
      error: (err) => {
        this.toastService.error('Acknowledge failed', getApiErrorMessage(err, 'The alert could not be acknowledged.'));
      }
    });
  }

  onLogout(): void {
    this.authService.logout();
  }

  estimatedRisk(logs = this.selectedActivityLogs()): number {
    const weights: Record<string, number> = {
      TAB_SWITCH: 3,
      WINDOW_BLUR: 2,
      COPY: 3,
      PASTE: 3,
      RIGHT_CLICK: 1,
      IDLE_TIMEOUT: 4,
      FULLSCREEN_EXIT: 4,
      KEYBOARD_SHORTCUT: 3
    };

    return logs.reduce((total, log) => total + (weights[log.eventType] || 1), 0);
  }

  trackById(_: number, item: { id: number }): number {
    return item.id;
  }

  private compareExam(left: ExamListResponse, right: ExamListResponse, key: ExamSortKey, direction: SortDirection): number {
    const modifier = direction === 'asc' ? 1 : -1;
    const leftValue = key.includes('Time') ? new Date(left[key] || 0).getTime() : left[key];
    const rightValue = key.includes('Time') ? new Date(right[key] || 0).getTime() : right[key];
    return this.compareValues(leftValue, rightValue) * modifier;
  }

  private compareAlert(left: AlertResponse, right: AlertResponse, key: AlertSortKey, direction: SortDirection): number {
    const modifier = direction === 'asc' ? 1 : -1;
    const leftValue = key === 'createdAt' ? new Date(left.createdAt).getTime() : left[key];
    const rightValue = key === 'createdAt' ? new Date(right.createdAt).getTime() : right[key];
    return this.compareValues(leftValue, rightValue) * modifier;
  }

  private compareValues(left: string | number | boolean | null, right: string | number | boolean | null): number {
    if (left === right) return 0;
    if (left === null) return -1;
    if (right === null) return 1;
    if (typeof left === 'string' && typeof right === 'string') {
      return left.localeCompare(right);
    }
    return left > right ? 1 : -1;
  }

  private clampPage(page: number, totalPages: number): number {
    return Math.min(Math.max(page, 1), totalPages);
  }
}
