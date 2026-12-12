import { Page, expect } from '@playwright/test';
import { activatePage, interruptibleWait } from './demoControl';

export const DEMO_PAUSE_MS = Number(process.env.DEMO_PAUSE ?? 1200);

/**
 * Tạm dừng nhẹ để người dùng kịp quan sát UI trên trình duyệt.
 * Đồng thời tự động đưa cửa sổ Chrome hiện tại lên đầu và tôn trọng nút Tạm dừng.
 */
export async function demoPause(page: Page, label?: string, ms: number = DEMO_PAUSE_MS): Promise<void> {
  if (label) {
    console.log(`[UI-STEP] ${label}`);
  }
  await activatePage(page, label);
  if (ms > 0) {
    await interruptibleWait(page, ms);
  }
}

/**
 * Đăng nhập qua giao diện /auth với email và mật khẩu.
 */
export async function loginViaUI(page: Page, email: string, password: string): Promise<void> {
  await activatePage(page, `Đăng nhập với ${email}`);
  await page.goto('/auth');
  await expect(page.getByRole('heading', { name: 'Đăng nhập', level: 2 })).toBeVisible();

  await page.getByPlaceholder('Email').fill(email);
  await page.getByPlaceholder('Mật khẩu').fill(password);

  await demoPause(page, `Đăng nhập với ${email}`, 600);
  await page.locator('form button[type="submit"]').click();
}
