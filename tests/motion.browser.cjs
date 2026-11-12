const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = process.env.BIOVITAL_URL || 'http://127.0.0.1:8097/';

(async () => {
  const browser = await chromium.launch({ headless: true, channel: 'chrome' });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
      const clear = CanvasRenderingContext2D.prototype.clearRect;
      const fill = CanvasRenderingContext2D.prototype.fillRect;
      CanvasRenderingContext2D.prototype.clearRect = function (...args) {
        if (this.canvas.classList.contains('motion-canvas')) window.motionParticleSizes = [];
        return clear.apply(this, args);
      };
      CanvasRenderingContext2D.prototype.fillRect = function (...args) {
        if (this.canvas.classList.contains('motion-canvas')) window.motionParticleSizes.push(args[2]);
        return fill.apply(this, args);
      };
    });
    await page.route('https://fonts.googleapis.com/**', route => route.abort());
    await page.goto(origin, { waitUntil: 'networkidle' });
    const section = page.locator('.motion-story');
    assert.equal(await section.count(), 1, 'One local motion scene exists');
    const canvas = section.locator('canvas');
    assert.equal(await canvas.getAttribute('aria-hidden'), 'true');
    assert.equal(await canvas.evaluate(el => getComputedStyle(el).pointerEvents), 'none');
    const top = await section.evaluate(el => el.offsetTop);
    const range = await section.evaluate(el => el.offsetHeight - innerHeight);
    const pixels = [];
    for (const progress of [0, .5, 1, .5, 0]) {
      await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), top + range * progress);
      await page.waitForTimeout(160);
      pixels.push(await canvas.evaluate(el => el.toDataURL()));
    }
    assert.notEqual(pixels[0], pixels[1], 'Scroll changes the particle composition');
    assert.notEqual(pixels[1], pixels[2], 'Second morph has a distinct composition');
    const finalProgress = await section.getAttribute('data-motion-progress');
    assert.ok(Number(finalProgress) < .02, 'Reverse scroll returns to the opening form');
    await page.evaluate(() => {
      const nativeFrame = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = callback => nativeFrame(() => callback(1000));
    });
    await page.waitForTimeout(100);
    const pointerTarget = await canvas.evaluate(el => {
      const context = el.getContext('2d');
      const pixels = context.getImageData(0, 0, el.width, el.height).data;
      const rect = el.getBoundingClientRect();
      for (let y = Math.floor(el.height * .35); y < el.height * .7; y += 2) {
        for (let x = Math.floor(el.width * .7); x < el.width * .95; x += 2) {
          if (pixels[(y * el.width + x) * 4 + 3] > 90) {
            return { x: rect.left + x / el.width * rect.width, y: rect.top + y / el.height * rect.height };
          }
        }
      }
      throw Error('Visible particle target not found');
    });
    const beforePointer = await canvas.evaluate(el => el.toDataURL());
    await page.mouse.move(pointerTarget.x, pointerTarget.y);
    await page.waitForTimeout(250);
    assert.notEqual(await canvas.evaluate(el => el.toDataURL()), beforePointer, 'Particles locally react to a fine pointer');
    await page.mouse.move(1, 1);
    await page.waitForTimeout(1200);
    assert.equal(await canvas.evaluate(el => el.toDataURL()), beforePointer, 'Particles return after leaving the scene');
    const depthRange = await page.evaluate(() => Math.max(...motionParticleSizes) / Math.min(...motionParticleSizes));
    assert.ok(depthRange > 2, 'Near particles have visibly greater scale than far particles');
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    const hidden = await canvas.evaluate(el => el.toDataURL());
    await page.waitForTimeout(200);
    assert.equal(await canvas.evaluate(el => el.toDataURL()), hidden, 'Hidden tab stops drawing');
    await page.evaluate(() => {
      delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await page.waitForTimeout(200);
    const stopped = await canvas.evaluate(el => el.toDataURL());
    await page.waitForTimeout(200);
    assert.equal(await canvas.evaluate(el => el.toDataURL()), stopped, 'Animation stops outside the viewport');
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `No overflow at ${width}`);
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await section.scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
    const still = await canvas.evaluate(el => el.toDataURL());
    const reducedBox = await canvas.boundingBox();
    await page.mouse.move(reducedBox.x + reducedBox.width * .7, reducedBox.y + reducedBox.height * .5);
    await page.waitForTimeout(200);
    assert.equal(await canvas.evaluate(el => el.toDataURL()), still, 'Reduced motion is static');
    assert.ok(await section.getByRole('heading').isVisible());
    await section.locator('.motion-link').click();
    assert.equal(new URL(page.url()).hash, '#que-hacemos', 'Canvas leaves the scene link usable');
    const touch = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await touch.addInitScript(() => {
      const nativeFrame = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = callback => nativeFrame(() => callback(1000));
    });
    await touch.goto(origin, { waitUntil: 'networkidle' });
    await touch.locator('.motion-story').scrollIntoViewIfNeeded();
    await touch.waitForTimeout(150);
    const touchCanvas = touch.locator('.motion-canvas');
    const touchBefore = await touchCanvas.evaluate(el => el.toDataURL());
    await touch.locator('.motion-stage').dispatchEvent('pointermove', { pointerType: 'touch', clientX: 200, clientY: 550 });
    await touch.waitForTimeout(150);
    assert.equal(await touchCanvas.evaluate(el => el.toDataURL()), touchBefore, 'Touch does not activate particle repulsion');
    const noJs = await browser.newPage({ javaScriptEnabled: false });
    await noJs.goto(origin, { waitUntil: 'domcontentloaded' });
    await noJs.locator('.motion-story').scrollIntoViewIfNeeded();
    assert.ok(await noJs.locator('.motion-story h2').isVisible(), 'Scene copy works without JavaScript');
    assert.deepEqual(errors, []);
    console.log('PASS: reversible scroll morph, pointer reaction and return, usable CTA, touch fallback, viewport/hidden suspension, static reduced motion, no-JS copy and four responsive widths.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
