import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { ActivityEventType, ActivityLogRequest, ActivityLogResponse } from '../models/activity.model';
import { ToastService } from './toast.service';

@Injectable({
  providedIn: 'root'
})
export class ActivityMonitorService {
  private http = inject(HttpClient);
  private toastService = inject(ToastService);
  private apiUrl = `${environment.apiUrl}/activity`;
  private examId: number = 0;
  private lastActivityTime: number = 0;
  private idleCheckInterval: ReturnType<typeof setInterval> | null = null;
  private monitoring = false;
  private eventLogFailureNotified = false;
  private warningCooldowns = new Map<string, number>();
  private readonly idleTimeoutMs = 3 * 60 * 1000;
  private readonly warningCooldownMs = 5000;

  startMonitoring(examId: number): void {
    this.stopMonitoring();
    this.examId = examId;
    this.lastActivityTime = Date.now();
    this.monitoring = true;
    this.eventLogFailureNotified = false;
    this.warningCooldowns.clear();

    document.addEventListener('visibilitychange', this.onVisibilityChange);
    document.addEventListener('copy', this.onCopy);
    document.addEventListener('paste', this.onPaste);
    document.addEventListener('contextmenu', this.onRightClick);
    document.addEventListener('fullscreenchange', this.onFullscreenChange);
    document.addEventListener('mousemove', this.onActivity);
    document.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('blur', this.onWindowBlur);

    this.idleCheckInterval = setInterval(this.checkIdle, 30000);
  }

  stopMonitoring(): void {
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    document.removeEventListener('copy', this.onCopy);
    document.removeEventListener('paste', this.onPaste);
    document.removeEventListener('contextmenu', this.onRightClick);
    document.removeEventListener('fullscreenchange', this.onFullscreenChange);
    document.removeEventListener('mousemove', this.onActivity);
    document.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('blur', this.onWindowBlur);

    if (this.idleCheckInterval) {
      clearInterval(this.idleCheckInterval);
      this.idleCheckInterval = null;
    }

    this.monitoring = false;
    this.examId = 0;
  }

  logActivity(request: ActivityLogRequest): Observable<ActivityLogResponse> {
    return this.http.post<ActivityLogResponse>(`${this.apiUrl}/log`, request);
  }

  getLogs(examId: number): Observable<ActivityLogResponse[]> {
    return this.http.get<ActivityLogResponse[]>(`${this.apiUrl}/${examId}`);
  }

  recordEvent(eventType: ActivityEventType, detail: string, showWarning = true): void {
    if (!this.monitoring || this.examId <= 0) {
      return;
    }

    const request: ActivityLogRequest = {
      examId: this.examId,
      eventType,
      eventDetail: detail
    };

    if (showWarning) {
      this.showWarning(eventType, detail);
    }

    this.persistEvent(request);
  }

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.logEvent('TAB_SWITCH', 'Student switched tab');
    }
  };

  private onWindowBlur = (): void => {
    this.logEvent('WINDOW_BLUR', 'Window lost focus');
  };

  private onCopy = (event: ClipboardEvent): void => {
    event.preventDefault();
    this.logEvent('COPY', 'Copy blocked');
  };

  private onPaste = (event: ClipboardEvent): void => {
    event.preventDefault();
    this.logEvent('PASTE', 'Paste blocked');
  };

  private onRightClick = (event: MouseEvent): void => {
    event.preventDefault();
    this.logEvent('RIGHT_CLICK', 'Right click blocked');
  };

  private onFullscreenChange = (): void => {
    if (this.monitoring && !document.fullscreenElement) {
      this.logEvent('FULLSCREEN_EXIT', 'Fullscreen exited');
    }
  };

  private onActivity = (): void => {
    this.lastActivityTime = Date.now();
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    this.lastActivityTime = Date.now();

    if (!this.isBlockedShortcut(event)) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    this.logEvent('KEYBOARD_SHORTCUT', `Keyboard shortcut blocked: ${this.describeShortcut(event)}`);
  };

  private checkIdle = (): void => {
    const now = Date.now();
    if (this.monitoring && now - this.lastActivityTime >= this.idleTimeoutMs) {
      this.logEvent('IDLE_TIMEOUT', 'No activity for 3 minutes');
      this.lastActivityTime = now;
    }
  };

  private logEvent(eventType: ActivityEventType, detail: string): void {
    this.recordEvent(eventType, detail);
  }

  private persistEvent(request: ActivityLogRequest): void {
    this.logActivity(request).subscribe({
      error: () => {
        if (!this.eventLogFailureNotified) {
          this.eventLogFailureNotified = true;
          this.toastService.warning('Monitoring event not saved', 'Check the API connection if this continues.');
        }
      }
    });
  }

  private isBlockedShortcut(event: KeyboardEvent): boolean {
    const key = event.key.toLowerCase();
    const hasModifier = event.ctrlKey || event.metaKey;
    const blockedModifiedKeys = ['a', 'c', 'p', 'r', 's', 'u', 'v', 'x'];
    const blockedDevToolsKeys = ['c', 'i', 'j'];

    return event.key === 'F12' ||
      (hasModifier && blockedModifiedKeys.includes(key)) ||
      (hasModifier && event.shiftKey && blockedDevToolsKeys.includes(key));
  }

  private describeShortcut(event: KeyboardEvent): string {
    const parts: string[] = [];
    if (event.ctrlKey) parts.push('Ctrl');
    if (event.metaKey) parts.push('Ctrl');
    if (event.altKey) parts.push('Alt');
    if (event.shiftKey) parts.push('Shift');
    parts.push(event.key.length === 1 ? event.key.toUpperCase() : event.key);
    return parts.join('+');
  }

  private showWarning(eventType: ActivityEventType, detail: string): void {
    const now = Date.now();
    const cooldownKey = eventType.toString();
    const lastShown = this.warningCooldowns.get(cooldownKey) || 0;

    if (now - lastShown < this.warningCooldownMs) {
      return;
    }

    this.warningCooldowns.set(cooldownKey, now);
    this.toastService.warning('Exam rule warning', detail);
  }
}
