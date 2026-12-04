import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface TagOption {
  id: string;
  name: string;
  description: string;
  type: string;
}

@Injectable({ providedIn: 'root' })
export class TagsService {
  private readonly apiUrl = 'http://localhost:1083/tags';

  constructor(private readonly http: HttpClient) {}

  listar(): Observable<TagOption[]> {
    return this.http.get<TagOption[]>(this.apiUrl);
  }
}
