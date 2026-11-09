const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');

function setup() {
  const source = html.match(/\/\* Mobile navigation \*\/([\s\S]*?)\/\* Current section in nav \*\//);
  assert.ok(source, 'Mobile navigation controller exists');
  const listeners = {};
  const attributes = { 'aria-expanded': 'false' };
  const classes = new Set();
  const links = [{ addEventListener: (event, callback) => { listeners.link = callback; } }];
  let focused = false;
  const button = {
    hidden: true,
    setAttribute: (name, value) => { attributes[name] = value; },
    getAttribute: name => attributes[name],
    addEventListener: (event, callback) => { listeners.toggle = callback; },
    focus: () => { focused = true; }
  };
  const header = { classList: {
    add: name => classes.add(name),
    toggle: (name, enabled) => enabled ? classes.add(name) : classes.delete(name)
  } };
  const nav = { querySelectorAll: () => links };
  const document = {
    querySelector: () => header,
    getElementById: id => id === 'menu-toggle' ? button : nav,
    addEventListener: (event, callback) => { listeners.keydown = callback; }
  };
  runInNewContext(source[1], { document });
  return { listeners, button, classes, attributes, isFocused: () => focused };
}

test('mobile navigation opens and closes with its button', () => {
  const menu = setup();
  assert.equal(menu.button.hidden, false);
  assert.ok(menu.classes.has('menu-ready'));
  menu.listeners.toggle();
  assert.equal(menu.attributes['aria-expanded'], 'true');
  assert.ok(menu.classes.has('menu-open'));
  menu.listeners.toggle();
  assert.equal(menu.attributes['aria-expanded'], 'false');
  assert.equal(menu.classes.has('menu-open'), false);
});

test('Escape closes the menu and returns focus to its button', () => {
  const menu = setup();
  menu.listeners.toggle();
  menu.listeners.keydown({ key: 'Escape' });
  assert.equal(menu.attributes['aria-expanded'], 'false');
  assert.equal(menu.isFocused(), true);
});

test('following a navigation link closes the mobile menu', () => {
  const menu = setup();
  menu.listeners.toggle();
  menu.listeners.link();
  assert.equal(menu.attributes['aria-expanded'], 'false');
});

test('navigation follows section order and every destination exists', () => {
  const nav = html.match(/<nav[^>]*id="primary-nav"[\s\S]*?<\/nav>/);
  assert.ok(nav, 'Named navigation exists');
  const ids = [...nav[0].matchAll(/href="#([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(ids, ['que-hacemos', 'como-funciona', 'nosotros', 'charlas', 'preguntas', 'contacto']);
  ids.forEach(id => assert.ok(html.includes('id="' + id + '"')));
});
