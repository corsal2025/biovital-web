const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = process.env.BIOVITAL_URL || 'http://127.0.0.1:8094/';

(async () => {
  const browser = await chromium.launch({ headless: true, channel: 'chrome' });
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    for (const file of ['', 'privacidad.html', 'terminos.html']) {
      for (const width of [320, 390, 768, 1280, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(new URL(file, origin).href, { waitUntil: 'networkidle' });
        const dimensions = await page.evaluate(() => ({
          viewport: innerWidth,
          content: document.documentElement.scrollWidth
        }));
        assert.ok(dimensions.content <= dimensions.viewport, `${file || 'inicio'} at ${width}px overflows`);
        if (!file) {
          const gaps = await page.locator('#tagline .line').evaluateAll(lines => lines.flatMap(line => {
            const words = [...line.querySelectorAll('.w')];
            return words.slice(1).map((word, index) => {
              const previous = words[index];
              const range = document.createRange();
              range.setStart(previous.firstChild, previous.textContent.trimEnd().length - 1);
              range.setEnd(previous.firstChild, previous.textContent.trimEnd().length);
              const end = range.getBoundingClientRect();
              range.setStart(word.firstChild, 0);
              range.setEnd(word.firstChild, 1);
              const start = range.getBoundingClientRect();
              return start.top === end.top ? start.left - end.right : null;
            }).filter(gap => gap !== null);
          }));
          assert.ok(gaps.length > 0 && gaps.every(gap => gap > 3), `Tagline has visible word spacing at ${width}px`);
        }
      }
      if (file) {
        await page.setViewportSize({ width: 390, height: 844 });
        const menu = page.locator('.legal-menu summary');
        await menu.click();
        assert.ok(await page.getByRole('link', { name: 'Áreas de apoyo', exact: true }).isVisible());
        assert.equal(await page.locator('a[href^="mailto:"]').count(), 0);
      }
    }
    await page.goto(origin, { waitUntil: 'networkidle' });
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.locator('.carousel-slide img').evaluateAll(images => Promise.all(images.map(image => {
        image.loading = 'eager';
        return image.decode();
      })));
      const photos = await page.locator('.carousel-slide img').evaluateAll(images => images.map(image => {
        const style = getComputedStyle(image);
        return { fit: style.objectFit, width: image.clientWidth, height: image.clientHeight, naturalWidth: image.naturalWidth, naturalHeight: image.naturalHeight };
      }));
      assert.equal(photos.length, 6);
      photos.forEach(photo => {
        assert.equal(photo.fit, 'contain', `Complete photo stays visible at ${width}px`);
        const scale = Math.min(photo.width / photo.naturalWidth, photo.height / photo.naturalHeight);
        assert.ok(scale <= 1, `Photo is not enlarged beyond its original pixels at ${width}px`);
      });
    }
    const buttons = await page.locator('.carousel-dots button').evaluateAll(elements =>
      elements.map(element => ({ width: element.offsetWidth, height: element.offsetHeight })));
    assert.equal(buttons.length, 6);
    buttons.forEach(size => assert.ok(size.width >= 44 && size.height >= 44, 'Carousel dot touch target is at least 44px'));
    console.log('PASS: 15 responsive layouts, two legal menus, six carousel touch targets.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
