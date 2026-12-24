import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { cambiosSinGuardarGuard, ComponenteConCambios } from './cambios-sin-guardar-guard';

describe('cambiosSinGuardarGuard', () => {
  it('allows navigation when there are no unsaved changes', () => {
    const component: ComponenteConCambios = { hayCambiosSinGuardar: () => false };
    const result = TestBed.runInInjectionContext(() => cambiosSinGuardarGuard(
      component,
      {} as ActivatedRouteSnapshot,
      {} as RouterStateSnapshot,
      {} as RouterStateSnapshot,
    ));
    expect(result).toBe(true);
  });
});
