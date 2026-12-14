/* KinetiX Core: Biometric, Body Composition & Goal Projection Engine */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.KinetixCore = root.KinetixCore || {};
  root.KinetixCore.biometric = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  function roundTo(val, decimals) {
    var factor = Math.pow(10, decimals || 0);
    return Math.round((Number(val) || 0) * factor) / factor;
  }

  function parseISODateParts(str) {
    var m = String(str || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return null;
    return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
  }

  function calculateAge(birthDateStr, refDateInput) {
    var b = parseISODateParts(birthDateStr);
    if (!b) return null;
    var r;
    if (typeof refDateInput === 'string') {
      r = parseISODateParts(refDateInput);
    }
    if (!r) {
      var now = refDateInput instanceof Date ? refDateInput : new Date();
      r = { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() };
    }
    var age = r.y - b.y;
    if (r.m < b.m || (r.m === b.m && r.d < b.d)) age -= 1;
    return Math.max(0, age);
  }

  function calculateBMI(weightKg, heightCm) {
    var w = Number(weightKg) || 0;
    var hCm = Number(heightCm) || 0;
    if (w <= 0 || hCm <= 0) return { bmi: 0, category: 'invalid' };
    var hM = hCm / 100;
    var bmi = roundTo(w / (hM * hM), 1);
    var category = 'normal';
    if (bmi < 18.5) category = 'underweight';
    else if (bmi < 25.0) category = 'normal';
    else if (bmi < 30.0) category = 'overweight';
    else category = 'obese';
    return { bmi: bmi, category: category };
  }

  function calculateWHR(waistCm, hipCm, sex) {
    var waist = Number(waistCm) || 0;
    var hip = Number(hipCm) || 0;
    if (waist <= 0 || hip <= 0) return { whr: 0, risk: 'invalid' };
    var whr = roundTo(waist / hip, 2);
    var isFemale = String(sex || '').toLowerCase() === 'female';
    var risk = 'low';
    if (isFemale) {
      if (whr >= 0.85) risk = 'high';
      else if (whr >= 0.80) risk = 'moderate';
    } else {
      if (whr >= 0.90) risk = 'high';
      else if (whr >= 0.85) risk = 'moderate';
    }
    return { whr: whr, risk: risk };
  }

  function validateBodyCompositionSum(weightKg, fatMassKg, fatFreeMassKg, toleranceKg) {
    var w = Number(weightKg);
    var fm = Number(fatMassKg);
    var ffm = Number(fatFreeMassKg);
    var tol = toleranceKg !== undefined ? Number(toleranceKg) : 1.5;
    if (!w || isNaN(fm) || isNaN(ffm) || fatMassKg === null || fatFreeMassKg === null || fatMassKg === '' || fatFreeMassKg === '') {
      return { valid: true, skipped: true, diffKg: 0 };
    }
    var diff = roundTo(Math.abs((fm + ffm) - w), 2);
    return {
      valid: diff <= tol,
      skipped: false,
      diffKg: diff
    };
  }

  function projectGoalTimeline(opts) {
    var o = opts || {};
    var cur = Number(o.currentWeightKg) || 0;
    var target = Number(o.targetWeightKg) || 0;
    if (cur <= 0 || target <= 0) {
      return { status: 'missing_target', weeklyRateKg: 0, estimatedWeeks: null, isAggressiveRate: false };
    }
    var diffKg = roundTo(target - cur, 2);
    if (Math.abs(diffKg) < 0.2) {
      return { status: 'reached', weeklyRateKg: 0, estimatedWeeks: 0, isAggressiveRate: false };
    }

    var goal = String(o.goalType || 'hypertrophy').toLowerCase();
    var defaultRates = {
      hypertrophy: 0.3,
      weightgain: 0.4,
      fat_loss: -0.5,
      fatloss: -0.5,
      cutting: -0.5,
      strength: 0.15,
      maintenance: 0
    };
    var rate = o.weeklyRateKg !== undefined && o.weeklyRateKg !== null && Number(o.weeklyRateKg) !== 0
      ? Number(o.weeklyRateKg)
      : (defaultRates[goal] !== undefined ? defaultRates[goal] : (diffKg > 0 ? 0.3 : -0.4));

    if ((diffKg > 0 && rate <= 0) || (diffKg < 0 && rate >= 0)) {
      return { status: 'direction_mismatch', weeklyRateKg: roundTo(rate, 2), estimatedWeeks: null, isAggressiveRate: false };
    }

    var maxSafeLossPerWeek = cur * 0.01;
    var maxSafeGainPerWeek = cur * 0.005;
    var isAggressiveRate = (rate < 0 && Math.abs(rate) > maxSafeLossPerWeek) || (rate > 0 && rate > maxSafeGainPerWeek);
    var weeks = Math.ceil(Math.abs(diffKg / rate));
    return {
      status: 'on_track',
      diffKg: diffKg,
      weeklyRateKg: roundTo(rate, 2),
      estimatedWeeks: weeks,
      isAggressiveRate: isAggressiveRate
    };
  }

  return {
    calculateAge: calculateAge,
    calculateBMI: calculateBMI,
    calculateWHR: calculateWHR,
    validateBodyCompositionSum: validateBodyCompositionSum,
    projectGoalTimeline: projectGoalTimeline
  };
});
