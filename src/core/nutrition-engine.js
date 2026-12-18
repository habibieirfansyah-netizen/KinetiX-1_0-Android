/* KinetiX Core: Adaptive TDEE & Macro Nutrition Engine */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.KinetixCore = root.KinetixCore || {};
  root.KinetixCore.nutrition = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  function roundTo(val, decimals) {
    var factor = Math.pow(10, decimals || 0);
    return Math.round((Number(val) || 0) * factor) / factor;
  }

  function calculateBMR(opts) {
    var o = opts || {};
    var dev = Number(o.deviceBmr) || 0;
    if (dev >= 900 && dev <= 4500) {
      return { bmr: Math.round(dev), source: 'device' };
    }
    var w = Math.max(0, Number(o.weightKg) || 0);
    var h = Math.max(0, Number(o.heightCm) || 0);
    var age = Math.max(0, Number(o.ageYears) || 25);
    var isFemale = String(o.sex || '').toLowerCase() === 'female';
    var raw = (10 * w) + (6.25 * h) - (5 * age) + (isFemale ? -161 : 5);
    return { bmr: Math.max(0, Math.round(raw)), source: 'mifflin_st_jeor' };
  }

  function calculateAdaptiveTargets(opts) {
    var o = opts || {};
    var bmr = Math.max(0, Number(o.bmr) || 0);
    var mult = Number(o.activityMultiplier) > 0 ? Number(o.activityMultiplier) : 1.55;
    var adj = Number(o.tdeeAdjustmentKcal) || 0;
    var weightKg = Math.max(30, Number(o.weightKg) || 70);
    var heightCm = Number(o.heightCm) > 0 ? Number(o.heightCm) : 0;
    var goal = String(o.goalType || 'hypertrophy').toLowerCase();
    var isTraining = o.isTrainingDay !== false;
    var trainDays = Math.min(7, Math.max(0, o.trainingDaysPerWeek !== undefined ? Number(o.trainingDaysPerWeek) : 4));

    var goalOffsets = {
      hypertrophy: 220,
      weightgain: 450,
      fat_loss: -420,
      fatloss: -420,
      cutting: -420,
      strength: 120,
      endurance: 50,
      power: 150,
      athletic: 150,
      maintenance: 0
    };

    var baseTdee = (bmr * mult) + adj;
    var goalOffset = goalOffsets[goal] !== undefined ? goalOffsets[goal] : 0;
    var weeklyAvgRaw = ((trainDays * 1.08) + ((7 - trainDays) * 0.92)) / 7;
    var normFactor = weeklyAvgRaw > 0 ? weeklyAvgRaw : 1;
    var dayMultiplier = roundTo((isTraining ? 1.08 : 0.92) / normFactor, 4);
    var targetCalories = Math.max(1100, Math.round((baseTdee + goalOffset) * dayMultiplier));

    var refWeightKg = weightKg;
    if (heightCm > 0) {
      var hM = heightCm / 100;
      var bmi = weightKg / (hM * hM);
      if (bmi >= 30) {
        var idealKg = 25 * hM * hM;
        refWeightKg = idealKg + 0.4 * (weightKg - idealKg);
      }
    }

    var proteinPerKg = ({fat_loss:2,fatloss:2,cutting:2,strength:1.8,athletic:1.8,power:1.8,endurance:1.6,general:1.6,maintenance:1.6})[goal] || 1.9;
    var proteinG = Math.round(refWeightKg * proteinPerKg);
    var fatG = Math.round((targetCalories * 0.25) / 9);
    if ((proteinG * 4) + (fatG * 9) > targetCalories) {
      fatG = Math.max(20, Math.round((targetCalories * 0.15) / 9));
    }
    proteinG = Math.min(proteinG, Math.max(0, Math.floor((targetCalories - fatG * 9)/4)));
    var remainingKcal = targetCalories - (proteinG * 4) - (fatG * 9);
    var carbsG = Math.max(0, Math.round(remainingKcal / 4));

    return {
      baseTdee: Math.round(baseTdee),
      dayMultiplier: dayMultiplier,
      targetCalories: targetCalories,
      proteinG: proteinG,
      carbsG: carbsG,
      fatG: fatG
    };
  }

  function scaleIngredientPortion(baseMacro, multiplier) {
    var m = Math.max(0, Number(multiplier) || 0);
    var b = baseMacro || {};
    return {
      kcal: Math.round((Number(b.kcal) || 0) * m),
      protein: roundTo((Number(b.protein) || 0) * m, 1),
      carbs: roundTo((Number(b.carbs) || 0) * m, 1),
      fat: roundTo((Number(b.fat) || 0) * m, 1),
      qty: roundTo(m, 1)
    };
  }

  return {
    calculateBMR: calculateBMR,
    calculateAdaptiveTargets: calculateAdaptiveTargets,
    scaleIngredientPortion: scaleIngredientPortion
  };
});
