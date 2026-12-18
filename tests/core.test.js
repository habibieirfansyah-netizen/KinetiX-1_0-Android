'use strict';
var assert = require('assert');
var core = require('../src/core');

// 1. Strength Engine Tests
assert.strictEqual(core.strength.calcE1RM(100, 8, 2), 133.3, 'calcE1RM mismatch');
assert.strictEqual(core.strength.calcE1RM(80, 1, 0), 80, '1RM exact single mismatch');
assert.strictEqual(core.strength.roundToIncrement(63.4, 2.5), 62.5, 'roundToIncrement mismatch');

var up = core.strength.suggestNextSetLoad({
  weight: 60, reps: 12, rir: 2, targetRepMin: 8, targetRepMax: 12, targetRir: 2, increment: 2.5
});
assert.strictEqual(up.action, 'increase_load');
assert.strictEqual(up.suggestedWeight, 62.5);
assert.strictEqual(up.targetReps, 8);

var overshot = core.strength.suggestNextSetLoad({
  weight: 80, reps: 8, rir: 0, targetRepMin: 8, targetRepMax: 12, targetRir: 2, increment: 2.5
});
assert.strictEqual(overshot.action, 'reduce_load');
assert.strictEqual(overshot.suggestedWeight, 77.5);

var assisted = core.strength.suggestNextSetLoad({
  weight: 30, reps: 12, rir: 2, targetRepMin: 8, targetRepMax: 12, targetRir: 2, increment: 5, isAssisted: true
});
assert.strictEqual(assisted.action, 'decrease_assistance');
assert.strictEqual(assisted.suggestedWeight, 25);

var deload = core.strength.detectPlateauAndDeload({
  e1rmHistory: [100, 100.2, 100.3], trainingDaysPerWeek: 6, readinessScore: 75
});
assert.strictEqual(deload.plateauDetected, true);
assert.strictEqual(deload.needsDeload, false);
assert.strictEqual(deload.cnsWarning, false);
assert.strictEqual(deload.deloadIntensityFactor, 1);

// 2. Biometric Engine Tests
assert.strictEqual(core.biometric.calculateAge('1997-07-07', '2026-12-02'), 29);
assert.strictEqual(core.biometric.calculateAge('1997-07-07', '2026-07-06'), 28);

var bmiRes = core.biometric.calculateBMI(72, 175);
assert.strictEqual(bmiRes.bmi, 23.5);
assert.strictEqual(bmiRes.category, 'normal');

var whrRes = core.biometric.calculateWHR(82, 96, 'male');
assert.strictEqual(whrRes.whr, 0.85);
assert.strictEqual(whrRes.risk, 'moderate');

var biaValid = core.biometric.validateBodyCompositionSum(72, 12.5, 59.3);
assert.strictEqual(biaValid.valid, true);
var biaInvalid = core.biometric.validateBodyCompositionSum(72, 18.0, 60.0);
assert.strictEqual(biaInvalid.valid, false);

var proj = core.biometric.projectGoalTimeline({
  currentWeightKg: 70, targetWeightKg: 73, goalType: 'hypertrophy'
});
assert.strictEqual(proj.status, 'on_track');
assert.strictEqual(proj.estimatedWeeks, 10);

// 3. Nutrition Engine Tests
var devBmr = core.nutrition.calculateBMR({ weightKg: 72, heightCm: 175, ageYears: 29, sex: 'male', deviceBmr: 1710 });
assert.strictEqual(devBmr.bmr, 1710);
assert.strictEqual(devBmr.source, 'device');

var calcBmr = core.nutrition.calculateBMR({ weightKg: 72, heightCm: 175, ageYears: 29, sex: 'male' });
assert.strictEqual(calcBmr.bmr, 1674);
assert.strictEqual(calcBmr.source, 'mifflin_st_jeor');

var trainMacros = core.nutrition.calculateAdaptiveTargets({
  bmr: 1700, activityMultiplier: 1.55, goalType: 'hypertrophy', isTrainingDay: true, weightKg: 72
});
var restMacros = core.nutrition.calculateAdaptiveTargets({
  bmr: 1700, activityMultiplier: 1.55, goalType: 'hypertrophy', isTrainingDay: false, weightKg: 72
});
assert.ok(trainMacros.targetCalories > restMacros.targetCalories, 'Training day kcal must exceed rest day');
assert.strictEqual(trainMacros.proteinG, 137);

console.log('ALL 18 CORE UNIT TESTS PASSED!');

// 4. Extended Logic Audit Regression Tests
var rirSurplusUp = core.strength.suggestNextSetLoad({
  weight: 60, reps: 8, rir: 5, targetRepMin: 8, targetRepMax: 12, targetRir: 2, increment: 2.5
});
assert.strictEqual(rirSurplusUp.action, 'increase_load', 'High RIR surplus must trigger load increase');
assert.strictEqual(rirSurplusUp.suggestedWeight, 62.5, 'Surplus is limited to one selected increment');
assert.strictEqual(rirSurplusUp.targetReps, 8);

var microIncUp = core.strength.suggestNextSetLoad({
  weight: 10, reps: 12, rir: 2, targetRepMin: 8, targetRepMax: 12, targetRir: 2, increment: 2.5
});
assert.strictEqual(microIncUp.suggestedWeight, 10, 'No automatic increase above ten percent');

var singleDipNoFalsePlateau = core.strength.detectPlateauAndDeload({
  e1rmHistory: [100, 108, 100.4], trainingDaysPerWeek: 4, readinessScore: 80
});
assert.strictEqual(singleDipNoFalsePlateau.plateauDetected, false, 'Single off-day dip must not trigger false plateau');

var obeseMacroCap = core.nutrition.calculateAdaptiveTargets({
  bmr: 2000, activityMultiplier: 1.4, goalType: 'fat_loss', isTrainingDay: false, weightKg: 125, heightCm: 170, trainingDaysPerWeek: 3
});
var macroKcalSum = (obeseMacroCap.proteinG * 4) + (obeseMacroCap.fatG * 9) + (obeseMacroCap.carbsG * 4);
assert.ok(macroKcalSum <= obeseMacroCap.targetCalories + 15, 'Macro calorie sum must not overflow target calories');

var aggressiveLoss = core.biometric.projectGoalTimeline({
  currentWeightKg: 75, targetWeightKg: 65, goalType: 'fat_loss', weeklyRateKg: -1.5
});
assert.strictEqual(aggressiveLoss.isAggressiveRate, true, 'Loss >1% BW/week must flag aggressive rate');

console.log('ALL EXTENDED LOGIC AUDIT TESTS PASSED!');
