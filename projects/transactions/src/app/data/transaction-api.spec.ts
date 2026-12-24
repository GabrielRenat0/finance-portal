import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { NewTransaction, Transaction } from './transaction';
import { TransactionApi } from './transaction-api';

const url = environment.apiUrl;

const newSalary: NewTransaction = {
  description: 'Salário',
  amount: 3000,
  type: 'income',
  category: 'Trabalho',
  date: '2026-12-05',
};
const salary: Transaction = { id: 1, ...newSalary };

describe('TransactionApi', () => {
  let api: TransactionApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(TransactionApi);
    http = TestBed.inject(HttpTestingController);
  });

  it('should list transactions', () => {
    let result: Transaction[] = [];

    api.list().subscribe((transactions) => (result = transactions));
    http.expectOne({ method: 'GET', url }).flush([salary]);

    expect(result).toEqual([salary]);
    // Falha o teste se sobrou alguma requisição que ninguém esperava.
    http.verify();
  });

  it('should get a transaction by id', () => {
    let result: Transaction | undefined;

    api.get(1).subscribe((transaction) => (result = transaction));
    http.expectOne({ method: 'GET', url: `${url}/1` }).flush(salary);

    expect(result).toEqual(salary);
    http.verify();
  });

  it('should create a transaction', () => {
    let result: Transaction | undefined;

    api.create(newSalary).subscribe((transaction) => (result = transaction));
    const request = http.expectOne({ method: 'POST', url });
    request.flush(salary);

    expect(request.request.body).toEqual(newSalary);
    expect(result).toEqual(salary);
    http.verify();
  });

  it('should update a transaction', () => {
    api.update(salary).subscribe();
    const request = http.expectOne({ method: 'PUT', url: `${url}/1` });
    request.flush(salary);

    expect(request.request.body).toEqual(salary);
    http.verify();
  });

  it('should remove a transaction', () => {
    let removed = false;

    api.remove(1).subscribe(() => (removed = true));
    http.expectOne({ method: 'DELETE', url: `${url}/1` }).flush({});

    expect(removed).toBe(true);
    http.verify();
  });
});
