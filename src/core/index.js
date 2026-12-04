/* KinetiX Core Entrypoint (Node.js) */
'use strict';

var strength = require('./strength-engine');
var biometric = require('./biometric-engine');
var nutrition = require('./nutrition-engine');

module.exports = {
  version: '1.0.0',
  strength: strength,
  biometric: biometric,
  nutrition: nutrition
};
