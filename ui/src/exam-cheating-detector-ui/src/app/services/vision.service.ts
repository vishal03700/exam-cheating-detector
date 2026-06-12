import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { environment } from '../../environments/environment';

interface VisionAnnotateResponse {
  responses?: Array<{
    faceAnnotations?: unknown[];
    localizedObjectAnnotations?: Array<{
      name?: string;
      score?: number;
    }>;
    error?: {
      message?: string;
    };
  }>;
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

export interface VisionAnalysisResult {
  faceCount: number;
  multipleFacesDetected: boolean;
  mobilePhoneDetected: boolean;
  objectNames: string[];
  errorMessage?: string;
  disabled?: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class VisionService {
  private http = inject(HttpClient);
  private apiKey = environment.googleVisionApiKey?.trim() || '';
  private endpoint = 'https://vision.googleapis.com/v1/images:annotate';

  analyzeImage(base64Image: string): Observable<VisionAnalysisResult> {
    if (!base64Image || !this.hasConfiguredApiKey()) {
      return of({
        faceCount: 0,
        multipleFacesDetected: false,
        mobilePhoneDetected: false,
        objectNames: [],
        disabled: true
      });
    }

    return this.http.post<VisionAnnotateResponse>(
      this.endpoint,
      {
        requests: [
          {
            image: {
              content: base64Image
            },
            features: [
              { type: 'FACE_DETECTION' },
              { type: 'OBJECT_LOCALIZATION' }
            ]
          }
        ]
      },
      {
        headers: new HttpHeaders({
          'X-Goog-Api-Key': this.apiKey
        })
      }
    ).pipe(
      map((response) => {
        const annotation = response.responses?.[0];
        const objectNames = (annotation?.localizedObjectAnnotations || [])
          .map((item) => item.name?.trim() || '')
          .filter((name) => !!name);

        return {
          faceCount: annotation?.faceAnnotations?.length || 0,
          multipleFacesDetected: (annotation?.faceAnnotations?.length || 0) > 1,
          mobilePhoneDetected: objectNames.some((name) => this.isPhoneObject(name)),
          objectNames,
          errorMessage: annotation?.error?.message
        };
      }),
      catchError((error) => of({
        faceCount: 0,
        multipleFacesDetected: false,
        mobilePhoneDetected: false,
        objectNames: [],
        errorMessage: this.formatRequestError(error)
      }))
    );
  }

  hasConfiguredApiKey(): boolean {
    return !!this.apiKey && this.apiKey !== 'YOUR_GOOGLE_VISION_API_KEY';
  }

  private isPhoneObject(name: string): boolean {
    return /(cell phone|mobile phone|smartphone|telephone|phone)/i.test(name);
  }

  private formatRequestError(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const providerMessage = this.extractProviderErrorMessage(error.error);
      if (providerMessage) {
        return providerMessage;
      }

      if (error.status === 0) {
        return 'The browser could not reach Google Vision. Check network access, ad blockers, and browser security settings.';
      }

      if (error.status === 400) {
        return 'Google Vision rejected the image request.';
      }

      if (error.status === 403) {
        return 'Google Vision rejected the API key. Confirm that the Vision API is enabled and the browser referrer is allowed.';
      }

      if (error.status) {
        return `Google Vision request failed with status ${error.status}.`;
      }
    }

    return 'Vision analysis request failed.';
  }

  private extractProviderErrorMessage(errorBody: unknown): string | null {
    if (!errorBody || typeof errorBody !== 'object') {
      return null;
    }

    const providerError = (errorBody as { error?: { message?: unknown } }).error;
    return typeof providerError?.message === 'string' ? providerError.message : null;
  }
}
