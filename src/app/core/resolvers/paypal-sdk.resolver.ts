import { ResolveFn } from '@angular/router';
import { environment } from '@environments/environment';
import { PayPalSdkService } from '@core/services/checkout/paypal-sdk.service';
import { inject } from '@angular/core';

export const paypalSdkResolver: ResolveFn<void> = async () => {
  try {
    await inject(PayPalSdkService).load(environment.paypalClientId);
  } catch (error) {
    // Keep checkout available so the PayPal component can report or retry the SDK error.
    console.error('Could not preload the PayPal SDK.', error);
  }
};
