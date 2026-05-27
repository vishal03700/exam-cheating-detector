import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { AlertResponse } from '../models/alert.model';

@Injectable({
  providedIn: 'root'
})
export class AlertService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/alerts`;

  getAllAlerts(): Observable<AlertResponse[]> {
    return this.http.get<AlertResponse[]>(this.apiUrl);
  }

  getAlertsByExam(examId: number): Observable<AlertResponse[]> {
    return this.http.get<AlertResponse[]>(`${this.apiUrl}/exam/${examId}`);
  }

  acknowledgeAlert(alertId: number): Observable<AlertResponse> {
    return this.http.patch<AlertResponse>(`${this.apiUrl}/${alertId}/ack`, {});
  }
}
