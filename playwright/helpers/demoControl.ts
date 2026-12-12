import type { BrowserContext, Page } from '@playwright/test';

export interface DemoPageMeta {
  roleLabel: string;
  roleColor: string;
}

export interface DemoHudState {
  paused: boolean;
  stepLabel: string;
  roleLabel: string;
  roleColor: string;
  isActiveWindow: boolean;
}

export function isInteractiveDemoEnabled(): boolean {
  if (process.env.DEMO_HUD === 'true') return true;
  if (process.env.DEMO_HUD === 'false') return false;
  return process.env.HEADLESS !== 'true';
}

const trackedPages = new Map<Page, DemoPageMeta>();
const exposedContexts = new WeakSet<BrowserContext>();
const wrappedGotoPages = new WeakSet<Page>();

let isPaused = false;
let stepOncePending = false;
let activePage: Page | null = null;
let currentStepLabel = 'Đang chạy kiểm thử...';
let resumeResolvers: Array<() => void> = [];

function resolveAllWaiters(): void {
  const waiters = resumeResolvers;
  resumeResolvers = [];
  for (const resolve of waiters) {
    resolve();
  }
}

function getHudStateForPage(page: Page): DemoHudState {
  const meta = trackedPages.get(page) ?? {
    roleLabel: 'PLAYWRIGHT',
    roleColor: '#2563eb',
  };
  return {
    paused: isPaused,
    stepLabel: currentStepLabel,
    roleLabel: meta.roleLabel,
    roleColor: meta.roleColor,
    isActiveWindow: activePage === null || activePage === page,
  };
}

async function syncHudToPage(page: Page): Promise<void> {
  if (!isInteractiveDemoEnabled() || page.isClosed()) return;
  const state = getHudStateForPage(page);
  await page
    .evaluate((nextState: DemoHudState) => {
      const fn = (window as unknown as { __pwDemoRenderHud?: (s: DemoHudState) => void }).__pwDemoRenderHud;
      if (typeof fn === 'function') {
        fn(nextState);
      }
    }, state)
    .catch(() => {});
}

async function broadcastHudState(): Promise<void> {
  if (!isInteractiveDemoEnabled()) return;
  const tasks: Promise<void>[] = [];
  for (const page of trackedPages.keys()) {
    if (page.isClosed()) {
      trackedPages.delete(page);
      continue;
    }
    tasks.push(syncHudToPage(page));
  }
  await Promise.all(tasks);
}

export function toggleDemoPause(): boolean {
  isPaused = !isPaused;
  stepOncePending = false;
  if (!isPaused) {
    console.log('[DEMO-CONTROL] ▶ Tiếp tục chạy test');
    resolveAllWaiters();
  } else {
    console.log('[DEMO-CONTROL] ⏸ Đã tạm dừng test (bấm "Tiếp tục" hoặc Alt+P để chạy tiếp)');
  }
  void broadcastHudState();
  return isPaused;
}

export function stepDemoOnce(): void {
  if (!isPaused) return;
  stepOncePending = true;
  console.log('[DEMO-CONTROL] ⏭ Chạy tiếp 1 bước rồi tạm dừng lại');
  resolveAllWaiters();
  void broadcastHudState();
}

export function isDemoPaused(): boolean {
  return isPaused;
}

export async function waitIfPaused(page?: Page): Promise<void> {
  if (!isInteractiveDemoEnabled()) return;

  if (stepOncePending) {
    stepOncePending = false;
    isPaused = true;
    await broadcastHudState();
  }

  if (!isPaused) return;

  if (page && !page.isClosed()) {
    await page.bringToFront().catch(() => {});
    await broadcastHudState();
  }

  await new Promise<void>((resolve) => {
    resumeResolvers.push(resolve);
  });
}

/**
 * Đưa cửa sổ Chrome chứa `page` lên trên cùng, cập nhật nhãn bước trên HUD
 * và chờ nếu người dùng đang bấm Tạm dừng.
 */
export async function activatePage(page: Page, stepLabel?: string): Promise<void> {
  if (stepLabel) {
    currentStepLabel = stepLabel;
  }
  activePage = page;

  if (!page.isClosed()) {
    await page.bringToFront().catch(() => {});
  }

  if (isInteractiveDemoEnabled()) {
    await broadcastHudState();
    await waitIfPaused(page);
  }
}

/**
 * Chờ `ms` theo từng lát cắt nhỏ (150ms) để phản hồi nút Tạm dừng gần như tức thì.
 */
export async function interruptibleWait(page: Page, ms: number): Promise<void> {
  if (ms <= 0) {
    await waitIfPaused(page);
    return;
  }

  const sliceMs = 150;
  let remaining = ms;
  while (remaining > 0) {
    await waitIfPaused(page);
    const step = Math.min(sliceMs, remaining);
    if (page.isClosed()) return;
    await page.waitForTimeout(step);
    remaining -= step;
  }
  await waitIfPaused(page);
}

/**
 * Script chạy trong trình duyệt để vẽ thanh điều khiển nổi bên trong Closed Shadow DOM,
 * đảm bảo không bao giờ làm nhiễu selector (getByRole/locator/getByText) của bài test.
 */
function browserHudInitScript(initialMeta: DemoPageMeta): void {
  const HOST_ID = '__pw-demo-control-host__';

  type HudState = {
    paused: boolean;
    stepLabel: string;
    roleLabel: string;
    roleColor: string;
    isActiveWindow: boolean;
  };

  type DemoWindow = Window & {
    __pwDemoTogglePause?: () => Promise<boolean>;
    __pwDemoStepNext?: () => Promise<void>;
    __pwDemoGetState?: () => Promise<HudState>;
    __pwDemoRenderHud?: (state: HudState) => void;
    __pwDemoKeyBound?: boolean;
  };

  const win = window as DemoWindow;
  let shadowRootRef: ShadowRoot | null = null;

  let currentState: HudState = {
    paused: false,
    stepLabel: 'Đang chạy kiểm thử...',
    roleLabel: initialMeta.roleLabel,
    roleColor: initialMeta.roleColor,
    isActiveWindow: true,
  };

  function ensureHost(): ShadowRoot | null {
    if (!document.documentElement) return null;
    let host = document.getElementById(HOST_ID);
    if (host && shadowRootRef) {
      return shadowRootRef;
    }
    if (host && !shadowRootRef) {
      host.remove();
    }

    host = document.createElement('div');
    host.id = HOST_ID;
    host.setAttribute('data-pw-demo-hud', 'true');
    host.style.position = 'fixed';
    host.style.right = '16px';
    host.style.bottom = '16px';
    host.style.zIndex = '2147483647';
    host.style.pointerEvents = 'none';
    host.style.fontFamily = 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif';

    const shadow = host.attachShadow({ mode: 'closed' });
    shadow.innerHTML = `
      <style>
        .hud {
          pointer-events: auto;
          display: flex;
          flex-direction: column;
          gap: 8px;
          min-width: 260px;
          max-width: 380px;
          padding: 10px 12px;
          border-radius: 12px;
          background: rgba(15, 23, 42, 0.92);
          color: #f8fafc;
          box-shadow: 0 10px 28px rgba(0, 0, 0, 0.35);
          border: 2px solid #2563eb;
          backdrop-filter: blur(8px);
          transition: border-color 0.2s ease, opacity 0.2s ease;
          user-select: none;
        }
        .hud.inactive {
          opacity: 0.72;
        }
        .hud.paused {
          border-color: #f59e0b !important;
          box-shadow: 0 0 0 3px rgba(245, 158, 11, 0.28), 0 10px 28px rgba(0, 0, 0, 0.45);
        }
        .header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }
        .role-pill {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 2px 8px;
          border-radius: 999px;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.4px;
          color: #ffffff;
          background: #2563eb;
        }
        .status-tag {
          font-size: 11px;
          font-weight: 700;
          padding: 2px 7px;
          border-radius: 6px;
          background: rgba(34, 197, 94, 0.2);
          color: #86efac;
        }
        .status-tag.paused {
          background: rgba(245, 158, 11, 0.22);
          color: #fde68a;
        }
        .step {
          font-size: 12px;
          line-height: 1.35;
          color: #e2e8f0;
          word-break: break-word;
        }
        .controls {
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .btn {
          flex: 1;
          border: none;
          border-radius: 8px;
          padding: 7px 10px;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          transition: transform 0.1s ease, filter 0.15s ease;
        }
        .btn:hover {
          filter: brightness(1.1);
        }
        .btn:active {
          transform: scale(0.97);
        }
        .btn-pause {
          background: #f59e0b;
          color: #111827;
        }
        .btn-resume {
          background: #22c55e;
          color: #052e16;
        }
        .btn-step {
          background: #334155;
          color: #f8fafc;
        }
        .hint {
          font-size: 10px;
          color: #94a3b8;
          text-align: right;
        }
      </style>
      <div class="hud" id="hud-box">
        <div class="header">
          <span class="role-pill" id="role-pill">PLAYWRIGHT</span>
          <span class="status-tag" id="status-tag">ĐANG CHẠY</span>
        </div>
        <div class="step" id="step-text">Đang chạy kiểm thử...</div>
        <div class="controls">
          <button type="button" class="btn btn-pause" id="btn-toggle">⏸ Tạm dừng</button>
          <button type="button" class="btn btn-step" id="btn-step" style="display:none;">⏭ Bước tiếp</button>
        </div>
        <div class="hint">Phím tắt: Alt + P</div>
      </div>
    `;

    const toggleBtn = shadow.getElementById('btn-toggle');
    const stepBtn = shadow.getElementById('btn-step');

    toggleBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      if (typeof win.__pwDemoTogglePause === 'function') {
        void win.__pwDemoTogglePause();
      }
    });

    stepBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      if (typeof win.__pwDemoStepNext === 'function') {
        void win.__pwDemoStepNext();
      }
    });

    document.documentElement.appendChild(host);
    shadowRootRef = shadow;
    return shadow;
  }

  function render(state: HudState): void {
    currentState = state;
    const shadow = ensureHost();
    if (!shadow) return;

    const box = shadow.getElementById('hud-box');
    const rolePill = shadow.getElementById('role-pill');
    const statusTag = shadow.getElementById('status-tag');
    const stepText = shadow.getElementById('step-text');
    const toggleBtn = shadow.getElementById('btn-toggle');
    const stepBtn = shadow.getElementById('btn-step');

    if (box) {
      box.style.borderColor = state.roleColor;
      box.classList.toggle('paused', state.paused);
      box.classList.toggle('inactive', !state.isActiveWindow && !state.paused);
    }
    if (rolePill) {
      rolePill.textContent = state.roleLabel;
      rolePill.style.background = state.roleColor;
    }
    if (statusTag) {
      statusTag.textContent = state.paused ? 'ĐANG TẠM DỪNG' : state.isActiveWindow ? 'ĐANG CHẠY' : 'CHỜ LƯỢT';
      statusTag.classList.toggle('paused', state.paused);
    }
    if (stepText) {
      stepText.textContent = state.stepLabel;
    }
    if (toggleBtn) {
      toggleBtn.textContent = state.paused ? '▶ Tiếp tục' : '⏸ Tạm dừng';
      toggleBtn.className = state.paused ? 'btn btn-resume' : 'btn btn-pause';
    }
    if (stepBtn) {
      stepBtn.style.display = state.paused ? 'inline-block' : 'none';
    }
  }

  win.__pwDemoRenderHud = render;

  if (!win.__pwDemoKeyBound) {
    win.__pwDemoKeyBound = true;
    window.addEventListener(
      'keydown',
      (e: KeyboardEvent) => {
        if (e.altKey && (e.key === 'p' || e.key === 'P')) {
          e.preventDefault();
          if (typeof win.__pwDemoTogglePause === 'function') {
            void win.__pwDemoTogglePause();
          }
        }
      },
      true
    );
  }

  const bootstrap = () => {
    render(currentState);
    if (typeof win.__pwDemoGetState === 'function') {
      void win.__pwDemoGetState().then((s) => render(s)).catch(() => {});
    }
  };

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', bootstrap, { once: true });
  } else {
    bootstrap();
  }
}

/**
 * Gắn Demo Control HUD + Auto Bring-to-Front cho một Page.
 */
export async function attachDemoControl(page: Page, meta: DemoPageMeta): Promise<void> {
  trackedPages.set(page, meta);
  page.once('close', () => {
    trackedPages.delete(page);
    if (activePage === page) {
      activePage = null;
    }
  });

  // Wrap page.goto để mỗi lần điều hướng đều tự động đưa cửa sổ Chrome này lên đầu & kiểm tra Pause
  if (!wrappedGotoPages.has(page)) {
    wrappedGotoPages.add(page);
    const originalGoto = page.goto.bind(page);
    page.goto = (async (url: string, options?: Parameters<Page['goto']>[1]) => {
      await activatePage(page, `${meta.roleLabel}: Mở trang ${url}`);
      const res = await originalGoto(url, options);
      await syncHudToPage(page);
      return res;
    }) as Page['goto'];
  }

  if (!isInteractiveDemoEnabled()) {
    return;
  }

  const context = page.context();
  if (!exposedContexts.has(context)) {
    exposedContexts.add(context);
    await context.exposeFunction('__pwDemoTogglePause', () => toggleDemoPause()).catch(() => {});
    await context.exposeFunction('__pwDemoStepNext', () => stepDemoOnce()).catch(() => {});
    await context.exposeFunction('__pwDemoGetState', () => getHudStateForPage(page)).catch(() => {});
  }

  await page.addInitScript(browserHudInitScript, meta);
  // Inject ngay nếu trang đã có document
  await page.evaluate(browserHudInitScript, meta).catch(() => {});
  await syncHudToPage(page);
}
