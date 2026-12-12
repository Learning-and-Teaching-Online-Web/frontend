import { defineConfig, devices } from '@playwright/test';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, 'playwright/.env.test') });

const slowMo = Number(process.env.SLOW_MO ?? 800);
const headless = process.env.HEADLESS === 'true';
const isInteractiveDemo =
  process.env.DEMO_HUD === 'true' || (process.env.DEMO_HUD !== 'false' && !headless);

export default defineConfig({
  testDir: './playwright/tests',
  // Khi chạy chế độ quan sát có nút Tạm dừng (headed), tắt timeout để người dùng dừng xem bao lâu cũng được
  timeout: isInteractiveDemo ? 0 : 60_000,
  expect: {
    timeout: 10_000,
  },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright/report', open: 'never' }],
  ],
  use: {
    baseURL: process.env.FRONTEND_URL || 'http://localhost:5173',
    headless,
    viewport: { width: 1366, height: 768 },
    launchOptions: {
      slowMo,
    },
    actionTimeout: 15_000,
    navigationTimeout: 20_000,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
