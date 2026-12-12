import { test, expect } from '../helpers/demoFixture';
import { demoPause, loginViaUI } from '../helpers/uiHelpers';

test.describe('Frontend Authentication Flows', () => {
  test('UI-AUTH-01: Chuyển đổi qua lại giữa các tab Đăng nhập, Đăng ký, Quên mật khẩu', async ({ page }) => {
    await page.goto('/auth');
    await expect(page.getByRole('heading', { name: 'Đăng nhập', level: 2 })).toBeVisible();
    await demoPause(page, 'Đang ở tab Đăng nhập');

    await page.getByRole('button', { name: 'Đăng ký' }).click();
    await expect(page.getByRole('heading', { name: 'Đăng ký', level: 2 })).toBeVisible();
    await demoPause(page, 'Đã chuyển sang tab Đăng ký');

    await page.getByRole('button', { name: 'Đăng nhập' }).click();
    await page.getByRole('link', { name: 'Quên mật khẩu?' }).click();
    await expect(page.getByRole('heading', { name: 'Quên Mật Khẩu', level: 2 })).toBeVisible();
    await demoPause(page, 'Đã chuyển sang màn Quên mật khẩu');
  });

  test('UI-AUTH-02: Validate form đăng nhập khi bỏ trống Email hoặc Mật khẩu', async ({ page }) => {
    await page.goto('/auth');
    await page.locator('form button[type="submit"]').click();
    await expect(page.getByText('Vui lòng nhập Email.')).toBeVisible();
    await demoPause(page, 'Hiển thị thông báo thiếu Email');

    await page.getByPlaceholder('Email').fill('test@example.com');
    await page.locator('form button[type="submit"]').click();
    await expect(page.getByText('Vui lòng nhập Mật khẩu.')).toBeVisible();
    await demoPause(page, 'Hiển thị thông báo thiếu Mật khẩu');
  });

  test('UI-AUTH-03: Đăng nhập thành công với tài khoản Học viên', async ({ page }) => {
    const email = process.env.STUDENT_EMAIL;
    const password = process.env.STUDENT_PASSWORD;
    test.skip(!email || !password, 'Thiếu STUDENT_EMAIL hoặc STUDENT_PASSWORD trong playwright/.env.test');

    await loginViaUI(page, email!, password!);
    await page.waitForURL((url) => !url.pathname.startsWith('/auth'), { timeout: 15_000 });
    await demoPause(page, 'Học viên đăng nhập thành công');
  });

  test('UI-AUTH-04: Đăng nhập thành công với tài khoản Gia sư', async ({ page }) => {
    const email = process.env.TUTOR_EMAIL;
    const password = process.env.TUTOR_PASSWORD;
    test.skip(!email || !password, 'Thiếu TUTOR_EMAIL hoặc TUTOR_PASSWORD trong playwright/.env.test');

    await loginViaUI(page, email!, password!);
    await page.waitForURL(/\/teacher\/dashboard/, { timeout: 15_000 });
    await demoPause(page, 'Gia sư đăng nhập và vào Teacher Dashboard thành công');
  });
});
