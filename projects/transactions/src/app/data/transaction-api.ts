import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { NewTransaction, Transaction } from './transaction';

@Injectable({ providedIn: 'root' })
export class TransactionApi {
  private readonly http = inject(HttpClient);
  private readonly url = environment.apiUrl;

  list(): Observable<Transaction[]> {
    return this.http.get<Transaction[]>(this.url);
  }

  get(id: number): Observable<Transaction> {
    return this.http.get<Transaction>(`${this.url}/${id}`);
  }

  create(transaction: NewTransaction): Observable<Transaction> {
    return this.http.post<Transaction>(this.url, transaction);
  }

  update(transaction: Transaction): Observable<Transaction> {
    return this.http.put<Transaction>(`${this.url}/${transaction.id}`, transaction);
  }

  remove(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
