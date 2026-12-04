/* Auto-bundled by siapkan-apk.js */
/* KinetiX UI: Surgical DOM Patcher & Frame Scheduler */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.KinetixUI = root.KinetixUI || {};
  root.KinetixUI.dom = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  var scheduledTasks = new Map();
  var rafId = null;

  function patchText(el, nextText) {
    if (!el) return false;
    var val = nextText === undefined || nextText === null ? '' : String(nextText);
    if (el.textContent === val) return false;
    el.textContent = val;
    return true;
  }

  function patchAttr(el, attrName, nextVal) {
    if (!el || !attrName) return false;
    if (nextVal === null || nextVal === undefined || nextVal === false) {
      if (!el.hasAttribute || !el.hasAttribute(attrName)) return false;
      el.removeAttribute(attrName);
      return true;
    }
    var val = String(nextVal);
    if (el.getAttribute && el.getAttribute(attrName) === val) return false;
    el.setAttribute(attrName, val);
    return true;
  }

  function patchClass(el, className, force) {
    if (!el || !el.classList || !className) return false;
    var has = el.classList.contains(className);
    var next = Boolean(force);
    if (has === next) return false;
    if (next) el.classList.add(className);
    else el.classList.remove(className);
    return true;
  }

  function scheduleFrame(taskKey, fn) {
    if (typeof fn !== 'function') return;
    scheduledTasks.set(String(taskKey || 'default'), fn);
    if (rafId !== null) return;
    var sched = typeof requestAnimationFrame === 'function'
      ? requestAnimationFrame
      : function (cb) { return setTimeout(cb, 16); };
    rafId = sched(function () {
      rafId = null;
      var batch = Array.from(scheduledTasks.values());
      scheduledTasks.clear();
      for (var i = 0; i < batch.length; i++) {
        batch[i]();
      }
    });
  }

  return {
    patchText: patchText,
    patchAttr: patchAttr,
    patchClass: patchClass,
    scheduleFrame: scheduleFrame
  };
});

/* KinetiX UI: Centralized Event Delegation Engine */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.KinetixUI = root.KinetixUI || {};
  root.KinetixUI.events = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  var handlers = {
    click: new Map(),
    change: new Map(),
    input: new Map()
  };
  var boundDoc = null;

  function findActionTarget(startNode, eventType) {
    var attr = eventType === 'click' ? 'data-kx-action' : ('data-kx-' + eventType);
    var cur = startNode;
    while (cur && cur.nodeType === 1) {
      if (cur.hasAttribute && cur.hasAttribute(attr)) {
        return { el: cur, action: cur.getAttribute(attr) };
      }
      if (eventType !== 'click' && cur.hasAttribute && cur.hasAttribute('data-kx-action')) {
        return { el: cur, action: cur.getAttribute('data-kx-action') };
      }
      cur = cur.parentElement;
    }
    return null;
  }

  function dispatch(eventType, event) {
    if (!event || !event.target) return false;
    var hit = findActionTarget(event.target, eventType);
    if (!hit || !hit.action) return false;
    var map = handlers[eventType];
    var fn = map && map.get(hit.action);
    if (typeof fn !== 'function') return false;
    fn(event, hit.el, hit.el.dataset || {});
    return true;
  }

  function register(actionName, fn, eventType) {
    var type = eventType || 'click';
    if (!handlers[type]) handlers[type] = new Map();
    handlers[type].set(String(actionName), fn);
  }

  function unregister(actionName, eventType) {
    var type = eventType || 'click';
    if (handlers[type]) handlers[type].delete(String(actionName));
  }

  function attach(doc) {
    var targetDoc = doc || (typeof document !== 'undefined' ? document : null);
    if (!targetDoc || boundDoc === targetDoc) return;
    boundDoc = targetDoc;
    ['click', 'change', 'input'].forEach(function (evType) {
      targetDoc.addEventListener(evType, function (ev) {
        dispatch(evType, ev);
      }, false);
    });
  }

  return {
    register: register,
    unregister: unregister,
    dispatch: dispatch,
    attach: attach
  };
});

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

