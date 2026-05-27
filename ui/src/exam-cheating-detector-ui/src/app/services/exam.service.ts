import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { ExamResponse, ExamListResponse } from '../models/exam.model';

@Injectable({
  providedIn: 'root'
})
export class ExamService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/exam`;

  startExam(): Observable<ExamResponse> {
    return this.http.post<ExamResponse>(`${this.apiUrl}/start`, {});
  }

  endExam(examId: number): Observable<ExamResponse> {
    return this.http.patch<ExamResponse>(`${this.apiUrl}/${examId}/end`, {});
  }

  getActiveExam(): Observable<ExamResponse> {
    return this.http.get<ExamResponse>(`${this.apiUrl}/active`);
  }

  getAllExams(): Observable<ExamListResponse[]> {
    return this.http.get<ExamListResponse[]>(this.apiUrl);
  }

  getExam(examId: number): Observable<ExamResponse> {
    return this.http.get<ExamResponse>(`${this.apiUrl}/${examId}`);
  }
}
