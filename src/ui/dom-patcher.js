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
