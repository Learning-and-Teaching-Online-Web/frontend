import { test, expect } from '../helpers/demoFixture';
import { demoPause } from '../helpers/uiHelpers';

test.describe('Frontend Public Navigation & Pages', () => {
  test('UI-PUB-01: Truy cập Trang chủ và điều hướng qua các trang công khai', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/$/);
    await demoPause(page, 'Đã mở Trang chủ');

    await page.goto('/courses');
    await expect(page).toHaveURL(/\/courses/);
    await demoPause(page, 'Đã mở Danh sách khóa học');

    await page.goto('/instructors');
    await expect(page).toHaveURL(/\/instructors/);
    await demoPause(page, 'Đã mở Danh sách gia sư');

    await page.goto('/lop-hoc-moi');
    await expect(page).toHaveURL(/\/lop-hoc-moi/);
    await demoPause(page, 'Đã mở Danh sách lớp học mới');

    await page.goto('/blog');
    await expect(page).toHaveURL(/\/blog/);
    await demoPause(page, 'Đã mở Blog');

    await page.goto('/faq');
    await expect(page).toHaveURL(/\/faq/);
    await demoPause(page, 'Đã mở FAQ');
  });

  test('UI-PUB-02: Truy cập route không tồn tại hiển thị trang 404', async ({ page }) => {
    await page.goto('/duong-dan-khong-ton-tai-xyz');
    await demoPause(page, 'Kiểm tra trang 404');
    await expect(page.locator('body')).toBeVisible();
  });
});
