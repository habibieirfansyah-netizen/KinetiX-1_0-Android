    const LoadIntelligence = {
      getSimilarityScore(baseMeta, candMeta) {
        if (!baseMeta || !candMeta) return 0;
        if (baseMeta.id === candMeta.id) return 100;
        let score = 0;
        if (baseMeta.bodyPart === candMeta.bodyPart) score += 35;
        if (String(baseMeta.muscle || '').toLowerCase() === String(candMeta.muscle || '').toLowerCase()) score += 45;
        if (Boolean(baseMeta.isCompound) === Boolean(candMeta.isCompound)) score += 15;
        const baseTokens = new Set(String(baseMeta.name || '').toLowerCase().split(/[^a-z]+/).filter(w => w.length > 3));
        const candTokens = String(candMeta.name || '').toLowerCase().split(/[^a-z]+/).filter(w => w.length > 3);
        score += Math.min(20, candTokens.filter(t => baseTokens.has(t)).length * 10);
        return score;
      },
      getLastPerformance(exId, beforeDateStr = null) {
        const targetMeta = EXERCISE_MAP.get(exId);
        if (!targetMeta) return null;
        const rawCompleted = State.schedule.completedDates || {};
        const cKeys = Object.keys(rawCompleted);
        const cacheKey = cKeys.join('|');
        if (this._sortedSessionsKey !== cacheKey || !this._sortedSessionsCache || this._sortedSessionsCache.some(rec => rawCompleted[rec.dateStr] !== rec)) {
          this._sortedSessionsKey = cacheKey;
          this._sortedSessionsCache = Object.values(rawCompleted)
            .filter(rec => rec && rec.dateStr)
            .sort((a, b) => b.dateStr.localeCompare(a.dateStr));
        }
        const sessions = beforeDateStr
          ? this._sortedSessionsCache.filter(rec => rec.dateStr < beforeDateStr)
          : this._sortedSessionsCache;
        for (const rec of sessions) {
          const found = (rec.exercises || []).find(item => item.exId === exId && (item.sets || []).some(s => s.done));
          if (found) {
            const doneSets = found.sets.filter(s => s.done);
            const bestSet = doneSets.reduce((best, cur) => {
              const cVal = cur.w > 0 ? cur.w * (1 + (cur.r + cur.rir) / 30) : cur.r;
              const bVal = best.w > 0 ? best.w * (1 + (best.r + best.rir) / 30) : best.r;
              return cVal >= bVal ? cur : best;
            }, doneSets[0]);
            return { matchType: 'exact', dateStr: rec.dateStr, sourceMeta: targetMeta, bestSet, doneSets, complete: doneSets.length === found.sets.length };
          }
        }
        return null;
      },
      getRecommendedNextLoadKg(exId, beforeDateStr = null) {
        const meta = EXERCISE_MAP.get(exId);
        if (!meta || meta.assisted) return null;
        const inc = parseFloat(State.settings.increment) || 2.5;
        const gp = BiometricEngine.getGoalProfile();
        const history = this.getLastPerformance(exId, beforeDateStr);

        if (!history) return null;
        if (State.trainingProfile) {
          if (history.matchType !== 'exact') return null;
          const today = TimeEngine.getTodayStr();
          const c = AdaptiveTraining.context(State,today,beforeDateStr || today);
          if (!c.eligible || c.returning) return null;
          const kg = AdaptiveTraining.next(c,meta,gp,UnitHelper.toKg(inc));
          return {kg:kg ?? 0,source:'exact',history};
        }
        const lastW = Number(history.bestSet?.w) || 0;
        if (lastW <= 0) return { kg: 0, source: history.matchType, history };
        let suggestedKg = lastW;
        if (history.matchType === 'exact') {
          const allTop = history.complete && history.doneSets.length > 0 && history.doneSets.every(s => canProgressSet(s, gp));
          const tooHard = history.doneSets.some(s => s.rir < gp.targetRir - 1);
          const dispW = UnitHelper.toDisplay(lastW);
          if (allTop) suggestedKg = UnitHelper.toKg(nextLoad(dispW, inc));
          else if (tooHard && dispW > inc) suggestedKg = UnitHelper.toKg(Math.round((dispW - inc) * 100) / 100);
        }
        return { kg: suggestedKg, source: history.matchType, history };
      }
    };

