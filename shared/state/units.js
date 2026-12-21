    /* =========================================================================
       #MODULE: UNIT_CONVERTER
       ========================================================================= */
    function canProgressSet(st, gp) {
      const [min, max] = gp.repRange;
      const r = Number(st.r), rir = Number(st.rir);
      return st.rir != null && st.rir !== '' && Number.isInteger(rir) && rir >= 0 && rir <= 10 &&
        Number.isInteger(r) && r >= min && r <= 100 && rir >= gp.targetRir &&
        (r >= max || rir >= gp.targetRir + 2);
    }

    // Product guardrail, not a prediction of readiness. Never invent smaller plates.
    function nextLoad(current, step) {
      if (!(current > 0 && step > 0 && Number.isFinite(step))) return current;
      const next = Math.round((current + step) * 100) / 100;
      return next <= current * 1.10 + 1e-8 ? next : current;
    }

    function setScore(st) {
      return st.w > 0 ? Number(st.w) * (1 + (Number(st.r) + Number(st.rir)) / 30) : Number(st.r);
    }

    // Each exercise contributes at most one estimate per date. Never compare loads across lifts.
    function trainingTrend(log, catalog, lang) {
      const en = lang === 'en', series = new Map();
      const dates = Object.keys(log).sort().slice(-42);
      for (const date of dates) {
        const peaks = new Map();
        for (const ex of log[date]?.exercises || []) {
          const meta = catalog.get(ex.exId);
          if (!meta || meta.assisted) continue;
          for (const st of ex.sets || []) {
            if (!st.done || !(st.w > 0 && st.r > 0) || st.rir == null || st.rir === '' ||
                !(st.rir >= 0 && st.rir <= 10) || !Number.isFinite(setScore(st))) continue;
            peaks.set(ex.exId, Math.max(peaks.get(ex.exId) || 0, setScore(st)));
          }
        }
        for (const [id, value] of peaks) {
          if (!series.has(id)) series.set(id, []);
          series.get(id).push(value);
        }
      }
      const trends = [];
      for (const values of series.values()) {
        if (values.length < 3) continue;
        const [a,b,c] = values.slice(-3);
        const first = (b/a-1)*100, last = (c/b-1)*100;
        trends.push({delta:(c/a-1)*100, flat:Math.abs(first)<=0.5 && Math.abs(last)<=0.5,
          down:first < -0.5 && last < -0.5});
      }
      if (!trends.length) return {trendLabel:'—', trendCount:0, plateauStatus:en
        ? 'Log the same weighted exercise on three dates with reps and RIR to see a trend.'
        : 'Catat gerakan berbeban yang sama pada tiga tanggal beserta repetisi dan RIR untuk melihat tren.'};
      const mean = trends.reduce((sum,t) => sum+t.delta,0)/trends.length;
      const majority = key => trends.filter(t => t[key]).length > trends.length/2;
      const message = majority('down')
        ? (en ? 'Performance declined twice. Review recovery and workload before deciding on a deload.' : 'Performa turun dua kali. Tinjau pemulihan dan beban latihan sebelum memutuskan deload.')
        : majority('flat')
        ? (en ? 'Performance is stable. Check progress again next session.' : 'Performa stabil. Periksa lagi pada sesi berikutnya.')
        : (en ? 'No consistent plateau detected.' : 'Belum terlihat plateau yang konsisten.');
      return {trendLabel:(mean>=0.05?'+':'')+mean.toFixed(1)+'%', trendCount:trends.length,
        plateauStatus:(en ? 'Average change over the last three logs per exercise. ' : 'Rata-rata perubahan dari tiga catatan terakhir per gerakan. ')+message};
    }

    const UnitHelper = {
      KG_TO_LBS: 2.20462,
      toDisplay(kgVal) {
        if (State.settings.unit === 'lbs') return Math.round(kgVal * this.KG_TO_LBS * 10) / 10;
        return Math.round(kgVal * 100) / 100;
      },
      toKg(dispVal) {
        if (State.settings.unit === 'lbs') return dispVal / this.KG_TO_LBS;
        return dispVal;
      },
      roundToIncrement(dispVal) {
        const inc = parseFloat(State.settings.increment) || 2.5;
        return Math.round(dispVal / inc) * inc;
      }
    };

