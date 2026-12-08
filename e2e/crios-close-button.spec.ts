/**
 * WebKit regression for Chrome on iOS.
 *
 * The Jest coverage stubs the iframe probe, because jsdom runs listeners
 * inside a sandboxed iframe. This loads the built bundle in real WebKit
 * with a CriOS user agent, which fails the Safari user-agent check, and
 * asserts the SDK close button is painted on the parent page.
 *
 * Requires index.js. Run `yarn webpack` first.
 */
import fs from 'fs';
import http from 'http';
import path from 'path';
import { expect, test, type Page } from '@playwright/test';

const PAGE = `<!doctype html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <script src="/sdk.js"></script>
</head>
<body>
  <script>
    window.show = (options = {}) => {
      const sdk = window['@iterable/web-sdk'];
      const { triggerDisplayMessages } = sdk.getInAppMessages(
        {
          count: 1,
          packageName: 'webkit-regression',
          rightOffset: options.rightOffset,
          closeButton: {
            position: 'top-right',
            color: '#000',
            size: '24px',
            isRequiredToDismissMessage: true
          }
        },
        { display: 'deferred' }
      );
      return triggerDisplayMessages([
        {
          messageId: 'm1',
          campaignId: 1,
          createdAt: Date.now(),
          expiresAt: Date.now() + 1e9,
          priorityLevel: 300.5,
          read: false,
          saveToInbox: false,
          trigger: { type: 'immediate' },
          content: {
            html: '<div style="padding:24px;background:#fff">Hello</div>',
            inAppDisplaySettings: {
              bgColor: { hex: '#000000', alpha: 0.5 },
              shouldAnimate: !!options.shouldAnimate
            },
            webInAppDisplaySettings: { position: options.position || 'Center' }
          }
        }
      ]);
    };
  </script>
</body>
</html>`;

let server: http.Server;
let baseURL: string;

test.beforeAll(async () => {
  const sdkPath = path.join(__dirname, '..', 'index.js');
  if (!fs.existsSync(sdkPath)) {
    throw new Error('Missing index.js. Run yarn webpack before this test.');
  }
  const sdk = fs.readFileSync(sdkPath);
  server = http.createServer((req, res) => {
    if (req.url?.startsWith('/sdk.js')) {
      res.setHeader('content-type', 'application/javascript');
      res.end(sdk);
      return;
    }
    res.setHeader('content-type', 'text/html; charset=utf-8');
    res.end(PAGE);
  });
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Test server failed to bind');
  }
  baseURL = `http://127.0.0.1:${address.port}`;
});

test.afterAll(async () => {
  if (!server) return;
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

type ShowOptions = {
  position?: string;
  shouldAnimate?: boolean;
  rightOffset?: string;
};

const openMessage = async (
  page: Page,
  beforeShow?: () => void,
  options: ShowOptions = {}
) => {
  await page.route('**/*', (route) => {
    const { hostname } = new URL(route.request().url());
    if (hostname === '127.0.0.1' || hostname === 'localhost') {
      route.continue();
      return;
    }
    route.abort();
  });
  await page.goto(baseURL);
  if (beforeShow) await page.evaluate(beforeShow);
  await page.evaluate(
    (showOptions) =>
      (window as unknown as { show: (o: ShowOptions) => Promise<void> }).show(
        showOptions
      ),
    options
  );
};

test('Chrome on iOS paints the SDK close button on the parent page', async ({
  page
}) => {
  await openMessage(page);

  const parentButton = page.locator('#close-x-button');
  const frameButton = page
    .frameLocator('#iterable-iframe')
    .locator('#close-x-button');

  await expect(parentButton).toHaveCount(1);
  await expect(frameButton).toHaveCount(0);

  await parentButton.click();
  await expect(page.locator('#iterable-iframe')).toHaveCount(0);
});

test('Chrome on iOS keeps the SDK close button on the message when the page scrolls', async ({
  page
}) => {
  await openMessage(page, () => {
    const filler = document.createElement('div');
    filler.style.height = '4000px';
    document.body.appendChild(filler);
    window.scrollTo(0, 800);
  });

  await expect(page.locator('#close-x-button')).toHaveCount(1);
  /* let the iframe finish resizing to its content before measuring */
  await page.waitForTimeout(300);

  const buttonOffset = () =>
    page.evaluate(() => {
      const button = document.getElementById('close-x-button');
      const iframe = document.getElementById('iterable-iframe');
      if (!button || !iframe) return null;
      const buttonRect = button.getBoundingClientRect();
      const iframeRect = iframe.getBoundingClientRect();
      return {
        top: Math.round(buttonRect.top - iframeRect.top),
        left: Math.round(buttonRect.left - iframeRect.left)
      };
    });

  const opened = await buttonOffset();
  expect(opened?.top).toBeGreaterThanOrEqual(0);

  await page.evaluate(() => window.scrollBy(0, 600));
  await expect.poll(buttonOffset).toEqual(opened);
});

const closeButtonIsOnMessage = (page: Page) =>
  page.evaluate(() => {
    const button = document
      .getElementById('close-x-button')
      ?.getBoundingClientRect();
    const iframe = document
      .getElementById('iterable-iframe')
      ?.getBoundingClientRect();
    if (!button || !iframe) return false;
    return (
      button.left >= iframe.left &&
      button.right <= iframe.right &&
      button.top >= iframe.top &&
      button.bottom <= iframe.bottom
    );
  });

test('Chrome on iOS paints the SDK close button on a message that slides in', async ({
  page
}) => {
  await openMessage(page, undefined, {
    position: 'TopRight',
    shouldAnimate: true
  });

  await expect(page.locator('#close-x-button')).toHaveCount(1);
  expect(await closeButtonIsOnMessage(page)).toBe(true);
});

test('Chrome on iOS paints the SDK close button on the message on an RTL page', async ({
  page
}) => {
  /* wide enough that the message is not full width */
  await page.setViewportSize({ width: 1280, height: 800 });
  await openMessage(
    page,
    () => {
      document.documentElement.dir = 'rtl';
    },
    { position: 'TopRight', rightOffset: '200px' }
  );

  await expect(page.locator('#close-x-button')).toHaveCount(1);
  expect(await closeButtonIsOnMessage(page)).toBe(true);
});

test('Chrome on iOS removes the SDK close button when Escape dismisses the message', async ({
  page
}) => {
  await openMessage(page);
  await expect(page.locator('#close-x-button')).toHaveCount(1);

  await page.keyboard.press('Escape');

  await expect(page.locator('#iterable-iframe')).toHaveCount(0);
  await expect(page.locator('#close-x-button')).toHaveCount(0);
  await expect(page.locator('#absolute-dismiss-button')).toHaveCount(0);
});

test('Chromium keeps the SDK close button inside the iframe', async ({
  page
}) => {
  await openMessage(page);

  const parentButton = page.locator('#close-x-button');
  const frameButton = page
    .frameLocator('#iterable-iframe')
    .locator('#close-x-button');

  await expect(parentButton).toHaveCount(0);
  await expect(frameButton).toHaveCount(1);

  /*
    The iframe starts as a 1px placeholder and the SDK sets its final size
    and z-index together. A click the overlay intercepts before that never
    recovers in Playwright, so wait for the layout first.
  */
  await expect(page.locator('#iterable-iframe')).toHaveCSS('z-index', '9999');
  await frameButton.click();
  await expect(page.locator('#iterable-iframe')).toHaveCount(0);
});
