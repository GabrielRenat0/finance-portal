import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { NewTransaction, Transaction } from './transaction';

@Injectable({ providedIn: 'root' })
export class TransactionApi {
  private readonly http = inject(HttpClient);
  private readonly url = 'http://localhost:3000/transactions';

  list(): Observable<Transaction[]> {
    return this.http.get<Transaction[]>(this.url);
  }

  create(transaction: NewTransaction): Observable<Transaction> {
    return this.http.post<Transaction>(this.url, transaction);
  }
}
