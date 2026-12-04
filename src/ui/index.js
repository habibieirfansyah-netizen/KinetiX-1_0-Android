/* KinetiX UI Entrypoint */
'use strict';

var dom = require('./dom-patcher');
var events = require('./event-delegator');
var tabs = require('./tab-controllers');

module.exports = {
  version: '1.0.0',
  dom: dom,
  events: events,
  tabs: tabs
};
