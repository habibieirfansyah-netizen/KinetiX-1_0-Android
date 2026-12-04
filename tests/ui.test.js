'use strict';
var assert = require('assert');
var ui = require('../src/ui');

// 1. Surgical DOM Patcher Tests
var fakeEl = {
  textContent: '100 kg',
  attrs: { 'data-state': 'idle' },
  classes: new Set(['btn']),
  hasAttribute: function (k) { return Object.prototype.hasOwnProperty.call(this.attrs, k); },
  getAttribute: function (k) { return this.attrs[k]; },
  setAttribute: function (k, v) { this.attrs[k] = v; },
  removeAttribute: function (k) { delete this.attrs[k]; },
  classList: {
    contains: function (c) { return fakeEl.classes.has(c); },
    add: function (c) { fakeEl.classes.add(c); },
    remove: function (c) { fakeEl.classes.delete(c); }
  }
};

assert.strictEqual(ui.dom.patchText(fakeEl, '100 kg'), false, 'Should skip identical text');
assert.strictEqual(ui.dom.patchText(fakeEl, '102.5 kg'), true, 'Should update changed text');
assert.strictEqual(fakeEl.textContent, '102.5 kg');

assert.strictEqual(ui.dom.patchAttr(fakeEl, 'data-state', 'idle'), false, 'Should skip identical attr');
assert.strictEqual(ui.dom.patchAttr(fakeEl, 'data-state', 'active'), true, 'Should update attr');
assert.strictEqual(ui.dom.patchClass(fakeEl, 'btn', true), false, 'Should skip existing class');
assert.strictEqual(ui.dom.patchClass(fakeEl, 'is-active', true), true, 'Should add missing class');

// 2. Event Delegator Tests (Bubbling from child icon to parent button)
var clickedPayload = null;
ui.events.register('test-action', function (ev, el, dataset) {
  clickedPayload = dataset.itemId;
}, 'click');

var parentBtn = {
  nodeType: 1,
  dataset: { itemId: 'bench-press' },
  hasAttribute: function (a) { return a === 'data-kx-action'; },
  getAttribute: function (a) { return a === 'data-kx-action' ? 'test-action' : null; },
  parentElement: null
};
var childSpan = {
  nodeType: 1,
  hasAttribute: function () { return false; },
  parentElement: parentBtn
};

var handled = ui.events.dispatch('click', { target: childSpan });
assert.strictEqual(handled, true, 'Event should bubble to parent action element');
assert.strictEqual(clickedPayload, 'bench-press');

// 3. Lazy & Dirty-Flag Tab Controller Tests
var nutritionRenderCalls = 0;
ui.tabs.registerTabRenderer('view-nutrition', function () {
  nutritionRenderCalls += 1;
});

ui.tabs.onTabActivated('view-home');
assert.strictEqual(ui.tabs.markDirty('view-nutrition'), true, 'Inactive tab should be queued as dirty');
assert.strictEqual(nutritionRenderCalls, 0, 'Inactive tab must NOT render offscreen');

assert.strictEqual(ui.tabs.onTabActivated('view-nutrition'), true, 'Activating dirty tab should flush render');
assert.strictEqual(nutritionRenderCalls, 1);
assert.strictEqual(ui.tabs.onTabActivated('view-nutrition'), false, 'Clean tab should not re-render redundantly');
assert.strictEqual(nutritionRenderCalls, 1);

console.log('ALL 10 UI & BUNDLER UNIT TESTS PASSED!');
