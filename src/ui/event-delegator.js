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
