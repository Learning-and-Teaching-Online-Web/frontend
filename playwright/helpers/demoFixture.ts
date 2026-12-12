import { test as base, expect } from '@playwright/test';
import { attachDemoControl } from './demoControl';

export const test = base.extend({
  page: async ({ page }, use) => {
    await attachDemoControl(page, {
      roleLabel: 'PLAYWRIGHT E2E',
      roleColor: '#2563eb',
    });
    await use(page);
  },
});

export { expect };
