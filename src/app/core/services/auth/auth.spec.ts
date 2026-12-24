import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth';

describe('AuthService', () => {
  it('creates the authentication service', () => {
    TestBed.configureTestingModule({ providers: [AuthService] });
    expect(TestBed.inject(AuthService)).toBeTruthy();
  });
});
