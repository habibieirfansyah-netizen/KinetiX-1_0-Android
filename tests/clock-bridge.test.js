'use strict';
var assert = require('assert');
var fs = require('fs');
var vm = require('vm');

var html = fs.readFileSync('KinetiX.html', 'utf8');
var bridgeMatch = html.match(/<script>\s*\/\* #MODULE: NATIVE_CLOCK_BRIDGE \*\/[\s\S]*?<\/script>/);
assert.ok(bridgeMatch, 'NATIVE_CLOCK_BRIDGE must exist in KinetiX.html');

var jsBody = bridgeMatch[0].replace(/^<script>|<\/script>$/g, '');
var syncedSw = null, syncedTm = null;
var sb = {
  window: {
    Capacitor: {
      Plugins: {
        KinetixTimer: {
          requestNotificationPermission: function () {},
          syncStopwatch: function (p) { syncedSw = p; },
          syncTimer: function (p) { syncedTm = p; },
          addListener: function () {}
        }
      }
    }
  },
  document: {
    getElementById: function (id) {
      if (id === 'session-stopwatch-display') return { textContent: '01:05:30' };
      if (id === 'stopwatch-status-label') return { textContent: 'TIMER LATIHAN BERJALAN' };
      if (id === 'rest-timer-box') return { style: {}, dataset: {}, classList: { contains: function () { return false; } }, querySelectorAll: function () { return []; } };
      if (id === 'timer-pause-btn') return { textContent: 'Jeda' };
      if (id === 'timer-display') return { textContent: '01:30' };
      if (id === 'timer-status-text') return { textContent: 'ISTIRAHAT BERJALAN' };
      if (id === 'wo-title') return { textContent: 'Push A (Chest, Shoulders & Triceps)' };
      return null;
    },
    addEventListener: function () {}
  },
  localStorage: { setItem: function () {} },
  setTimeout: setTimeout
};
vm.createContext(sb);
vm.runInContext(jsBody, sb);

assert.strictEqual(sb.window.KinetixNativeClock.parseDisplayMs('01:30'), 90000);
assert.strictEqual(sb.window.KinetixNativeClock.parseDisplayMs('01:05:30'), 3930000);
assert.strictEqual(sb.window.KinetixNativeClock.formatDisplayMs(3930000), '01:05:30');

sb.window.KinetixNativeClock.syncToNative(true);
assert.strictEqual(syncedSw.state, 'running');
assert.strictEqual(syncedSw.elapsedMs, 3930000);
assert.strictEqual(syncedTm.state, 'running');
assert.strictEqual(syncedTm.remainingMs, 90000);

console.log('ALL NATIVE CLOCK BRIDGE TESTS PASSED!');
