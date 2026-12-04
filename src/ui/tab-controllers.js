/* KinetiX UI: Lazy & Dirty-Flag Tab Lifecycle Controllers */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.KinetixUI = root.KinetixUI || {};
  root.KinetixUI.tabs = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  var TAB_IDS = ['view-home', 'view-workout', 'view-nutrition', 'view-biometric', 'view-profile'];
  var activeTabId = 'view-home';
  var dirtyFlags = new Set();
  var renderHooks = new Map();
  var renderCounts = {};

  function normalizeTabId(tabOrView) {
    var s = String(tabOrView || '').trim();
    if (!s) return 'view-home';
    return s.indexOf('view-') === 0 ? s : ('view-' + s);
  }

  function registerTabRenderer(tabOrView, renderFn) {
    var id = normalizeTabId(tabOrView);
    if (typeof renderFn === 'function') {
      renderHooks.set(id, renderFn);
    }
  }

  function markDirty(tabOrView) {
    var id = normalizeTabId(tabOrView);
    if (id === activeTabId) {
      flushTab(id);
      return false;
    }
    dirtyFlags.add(id);
    return true;
  }

  function markAllDirtyExceptActive() {
    for (var i = 0; i < TAB_IDS.length; i++) {
      if (TAB_IDS[i] !== activeTabId) {
        dirtyFlags.add(TAB_IDS[i]);
      }
    }
  }

  function flushTab(tabOrView) {
    var id = normalizeTabId(tabOrView);
    dirtyFlags.delete(id);
    var hook = renderHooks.get(id);
    if (typeof hook === 'function') {
      renderCounts[id] = (renderCounts[id] || 0) + 1;
      hook(id);
      return true;
    }
    return false;
  }

  function onTabActivated(tabOrView) {
    var id = normalizeTabId(tabOrView);
    activeTabId = id;
    if (dirtyFlags.has(id)) {
      return flushTab(id);
    }
    return false;
  }

  function getStats() {
    return {
      activeTabId: activeTabId,
      dirtyTabs: Array.from(dirtyFlags),
      renderCounts: Object.assign({}, renderCounts)
    };
  }

  return {
    TAB_IDS: TAB_IDS,
    normalizeTabId: normalizeTabId,
    registerTabRenderer: registerTabRenderer,
    markDirty: markDirty,
    markAllDirtyExceptActive: markAllDirtyExceptActive,
    flushTab: flushTab,
    onTabActivated: onTabActivated,
    getStats: getStats
  };
});
