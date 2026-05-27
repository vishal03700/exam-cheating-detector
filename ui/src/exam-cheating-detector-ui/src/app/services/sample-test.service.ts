import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { SampleTestResponse, SampleTestResultResponse, SampleTestSubmitRequest } from '../models/sample-test.model';

@Injectable({
  providedIn: 'root'
})
export class SampleTestService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/sample-test`;

  getQuestions(): Observable<SampleTestResponse> {
    return this.http.get<SampleTestResponse>(`${this.apiUrl}/questions`);
  }

  submitAnswers(request: SampleTestSubmitRequest): Observable<SampleTestResultResponse> {
    return this.http.post<SampleTestResultResponse>(`${this.apiUrl}/submit`, request);
  }
}
