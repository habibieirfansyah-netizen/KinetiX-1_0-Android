/* KinetiX Core: Strength & Personal Trainer Progression Engine */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.KinetixCore = root.KinetixCore || {};
  root.KinetixCore.strength = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  function roundTo(val, decimals) {
    var factor = Math.pow(10, decimals || 0);
    return Math.round((Number(val) || 0) * factor) / factor;
  }

  function roundToIncrement(weight, increment) {
    var w = Number(weight) || 0;
    var inc = Number(increment) > 0 ? Number(increment) : 2.5;
    return roundTo(Math.round(w / inc) * inc, 2);
  }

  function calcE1RM(weight, reps, rir) {
    var w = Number(weight) || 0;
    var r = Math.max(0, Number(reps) || 0);
    var reserve = Math.max(0, Number(rir) || 0);
    if (w <= 0 || r <= 0) return 0;
    var effectiveReps = r + reserve;
    if (effectiveReps <= 1) return roundTo(w, 1);
    return roundTo(w * (1 + effectiveReps / 30), 1);
  }

  function suggestNextSetLoad(opts) {
    var o = opts || {};
    var weight = Math.max(0, Number(o.weight) || 0);
    var reps = Math.max(0, Number(o.reps) || 0);
    var rir = Math.max(0, Number(o.rir) || 0);
    var minRep = Math.max(1, Number(o.targetRepMin) || 8);
    var maxRep = Math.max(minRep, Number(o.targetRepMax) || 12);
    var targetRir = Math.max(0, Number(o.targetRir) || 2);
    var inc = Number(o.increment) > 0 ? Number(o.increment) : 2.5;

    if (o.isAssisted) {
      if (reps >= maxRep && rir >= targetRir) {
        var lessAssist = Math.max(0, roundToIncrement(weight - inc, inc));
        return {
          action: 'decrease_assistance',
          deltaWeight: roundTo(lessAssist - weight, 2),
          suggestedWeight: lessAssist,
          targetReps: minRep,
          reasonKey: 'assisted_progress'
        };
      }
      if (reps < minRep || rir < targetRir - 1) {
        var moreAssist = roundToIncrement(weight + inc, inc);
        return {
          action: 'increase_assistance',
          deltaWeight: roundTo(moreAssist - weight, 2),
          suggestedWeight: moreAssist,
          targetReps: minRep,
          reasonKey: 'assisted_deload'
        };
      }
      return {
        action: 'hold_build_reps',
        deltaWeight: 0,
        suggestedWeight: weight,
        targetReps: Math.min(maxRep, reps + 1),
        reasonKey: 'assisted_hold'
      };
    }

    if (o.isBodyweight && weight === 0) {
      if (reps >= maxRep && rir >= targetRir) {
        return {
          action: 'add_external_load',
          deltaWeight: inc,
          suggestedWeight: inc,
          targetReps: minRep,
          reasonKey: 'bw_add_load'
        };
      }
      return {
        action: 'hold_build_reps',
        deltaWeight: 0,
        suggestedWeight: 0,
        targetReps: Math.min(maxRep, reps + 1),
        reasonKey: 'bw_build_reps'
      };
    }

    if (rir < targetRir - 1) {
      var reduced = Math.max(0, roundToIncrement(weight - inc, inc));
      return {
        action: 'reduce_load',
        deltaWeight: roundTo(reduced - weight, 2),
        suggestedWeight: reduced,
        targetReps: minRep,
        reasonKey: 'rir_overshot'
      };
    }

    if (reps < minRep) {
      return {
        action: 'hold_build_reps',
        deltaWeight: 0,
        suggestedWeight: weight,
        targetReps: minRep,
        reasonKey: 'below_rep_min'
      };
    }

    if (reps >= maxRep && rir >= targetRir) {
      var nextLoad = roundToIncrement(weight + inc, inc);
      return {
        action: 'increase_load',
        deltaWeight: roundTo(nextLoad - weight, 2),
        suggestedWeight: nextLoad,
        targetReps: minRep,
        reasonKey: 'double_progression_up'
      };
    }

    return {
      action: 'hold_build_reps',
      deltaWeight: 0,
      suggestedWeight: weight,
      targetReps: Math.min(maxRep, reps + 1),
      reasonKey: 'build_reps_in_zone'
    };
  }

  function detectPlateauAndDeload(opts) {
    var o = opts || {};
    var history = Array.isArray(o.e1rmHistory) ? o.e1rmHistory.map(Number).filter(function (n) { return n > 0; }) : [];
    var daysPerWeek = Number(o.trainingDaysPerWeek) || 3;
    var readiness = o.readinessScore !== undefined ? Number(o.readinessScore) : 85;

    var cnsWarning = daysPerWeek >= 6 || readiness < 60;
    var plateauDetected = false;
    var pctChange = 0;

    if (history.length >= 3) {
      var latest = history[history.length - 1];
      var baseline = history[history.length - 3];
      if (baseline > 0) {
        pctChange = roundTo(((latest - baseline) / baseline) * 100, 2);
        if (pctChange <= 0.5) plateauDetected = true;
      }
    }

    var needsDeload = plateauDetected || readiness < 55;
    return {
      needsDeload: needsDeload,
      cnsWarning: cnsWarning,
      plateauDetected: plateauDetected,
      e1rmCycleChangePct: pctChange,
      deloadIntensityFactor: needsDeload ? 0.9 : 1.0,
      deloadTargetRir: needsDeload ? 3 : 2
    };
  }

  function summarizeWorkoutSession(exercises, prevExercises) {
    var list = Array.isArray(exercises) ? exercises : [];
    var totalVolume = 0;
    var completedSets = 0;
    var rirSum = 0;
    var rirCount = 0;

    list.forEach(function (ex) {
      (ex.sets || []).forEach(function (s) {
        if (!s || !s.completed) return;
        var w = Math.max(0, Number(s.weight) || 0);
        var r = Math.max(0, Number(s.reps) || 0);
        completedSets += 1;
        totalVolume += w * r;
        if (s.rir !== undefined && s.rir !== null && s.rir !== '') {
          rirSum += Number(s.rir) || 0;
          rirCount += 1;
        }
      });
    });

    var prevVolume = 0;
    if (Array.isArray(prevExercises)) {
      prevExercises.forEach(function (ex) {
        (ex.sets || []).forEach(function (s) {
          if (!s || !s.completed) return;
          prevVolume += (Math.max(0, Number(s.weight) || 0)) * (Math.max(0, Number(s.reps) || 0));
        });
      });
    }

    var volumeDeltaPct = prevVolume > 0 ? roundTo(((totalVolume - prevVolume) / prevVolume) * 100, 1) : null;
    return {
      totalVolume: roundTo(totalVolume, 1),
      completedSets: completedSets,
      avgRir: rirCount > 0 ? roundTo(rirSum / rirCount, 1) : null,
      volumeDeltaPct: volumeDeltaPct
    };
  }

  return {
    roundToIncrement: roundToIncrement,
    calcE1RM: calcE1RM,
    suggestNextSetLoad: suggestNextSetLoad,
    detectPlateauAndDeload: detectPlateauAndDeload,
    summarizeWorkoutSession: summarizeWorkoutSession
  };
});
