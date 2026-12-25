// WO-011. Product defaults for adult resistance training, not medical clearance.
const AdaptiveTraining = (() => {
  const levels = ['first','beginner','intermediate','advanced'];
  const preferences = ['new','new','regular','experienced'];
  function normalize(state) {
    const p = state.trainingProfile || {};
    for (const session of Object.values(state.schedule.completedDates || {})) {
      for (const item of session?.exercises || []) {
        const d = item.adaptive;
        if (d && !d.logOnly && (!Array.isArray(d.range) || d.range.length !== 2 ||
            !d.range.every(x=>Number.isInteger(x) && x>0 && x<=100) ||
            !Number.isInteger(d.target) || d.target<0 || d.target>10 ||
            !Number.isInteger(d.sets) || d.sets<1 || d.sets>3)) delete item.adaptive;
      }
    }
    const old = state.user.experience;
    const saved = levels.includes(p.level) ? p.level : levels.includes(old) ? old :
      state.gamification.preferences.experience === 'experienced' ? 'advanced' : 'unknown';
    const level = saved === 'first' ? 'beginner' : saved;
    state.trainingProfile = {
      version: 1, level, returning: p.returning === true,
      safety: ['ok','limited','stop'].includes(p.safety) ? p.safety : 'unset',
      resetOn: /^\d{4}-\d{2}-\d{2}$/.test(p.resetOn) ? p.resetOn : '',
      recovery: 'normal'
    };
    state.user.experience = level === 'unknown' ? '' : level;
    state.gamification.preferences.experience = preferences[levels.indexOf(level)] || 'new';
    return state.trainingProfile;
  }
  function adult(state, today) {
    const dob = state.user.dob;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dob) || !today) return false;
    const d = new Date(dob+'T00:00:00Z');
    if (!Number.isFinite(+d) || d.toISOString().slice(0,10) !== dob) return false;
    const age = Number(today.slice(0,4)) - Number(dob.slice(0,4)) - Number(today.slice(5) < dob.slice(5));
    return age >= 18 && age <= 120;
  }
  function eligible(state,today) {
    return state.trainingProfile?.safety==='ok' && adult(state,today);
  }
  // These are empty input rows, never completed work or a prescription.
  function logRows(state) {
    const level=state.trainingProfile?.level;
    return {logOnly:true,sets:level==='advanced'?3:level==='intermediate'?2:1};
  }
  function canTimeLog(state,today) {
    // Optional DOB controls personalized advice, not a neutral workout clock.
    const status=state.trainingProfile?.safety;
    return (status==='unset' || status==='ok') && (!state.user.dob || adult(state,today));
  }
  function context(state, today, before = today) {
    const p = state.trainingProfile;
    const sessions = Object.values(state.schedule.completedDates || {})
      .filter(s => s?.dateStr && s.dateStr < before && s.dateStr <= today && !s.manualSession && !s.logOnly &&
        s.exercises?.some(e => e.sets?.some(x => x.done)))
      .sort((a,b) => b.dateStr.localeCompare(a.dateStr));
    const recent = sessions.filter(s => !p.resetOn || s.dateStr > p.resetOn);
    const gap = (a,b) => (Date.parse(a)-Date.parse(b))/86400000;
    let streak = 0, last = before;
    for (const s of recent) {
      if (gap(last,s.dateStr) >= 28) break;
      streak++; last = s.dateStr;
    }
    const returning = (p.returning || streak < recent.length) && streak < 3;
    const tier = Math.max(1,levels.indexOf(p.level));
    const minutes = Number(state.gamification.preferences.sessionMinutes);
    return {eligible: eligible(state,today), tier, returning, low:p.recovery === 'low',
      minutes:[30,45,60,75].includes(minutes) ? minutes : 45,
      goal:state.user.goal, sessions:recent.slice(0,streak), equipment:state.user.equipment};
  }
  function exposures(c,id) {
    // All consumers use at most the two most recent completed exposures.
    const found=[];
    for(const s of c.sessions){
      const item=s.exercises.find(e=>e.exId===id && e.sets?.some(x=>x.done));
      if(item)found.push({item,date:s.dateStr});
      if(found.length===2)break;
    }
    return found;
  }
  function rank(c,meta) {
    const stable = /machine|supported|cable|seated|leg press|goblet/i.test(meta.name);
    const complex = /barbell|jump|plyo|snatch|clean|deadlift/i.test(meta.name);
    return (exposures(c,meta.id).length ? 4 : 0) +
      (c.returning ? Number(stable)-2*Number(complex) : 0);
  }
  function dose(c,meta,gp) {
    if (!c.eligible) return null;
    const history = exposures(c,meta.id);
    const hard = history[0]?.item.sets.some(x => x.done && (x.effort === 'hard' || x.rir === 0));
    const cautious = c.returning || c.low || hard;
    const familiar = history.length >= 2;
    const beginner = c.tier === 1;
    const baseSets = beginner ? 1+Number(familiar) : c.tier===3 || (familiar && meta.isCompound) ? 3 : 2;
    const sets = cautious ? Math.min(baseSets,familiar && !hard && !c.low ? 2 : 1) : baseSets;
    const range = (beginner || cautious || !familiar) && gp.repRange[0] < 6 ? [8,10] : [...gp.repRange];
    return {sets, range, goal:c.goal, equipment:c.equipment, cautious,
      target:Math.max(gp.targetRir, beginner || cautious || !familiar ? 3 : 2),
      rest:Math.max(meta.isCompound ? 90 : 60,gp.compoundRest-(meta.isCompound ? 0 : 30))};
  }
  function fit(c,rows,gp) {
    if (!c.eligible) return [];
    // Reserve one set per movement before allocating additional sets.
    // Identical time budgets and filters yield identical movement lists at every level.
    const plan = [];
    let remaining = c.minutes*60-300;
    const work = Math.max(60,gp.repRange[1]*4);
    for (const row of rows.slice(0,Math.floor(c.minutes/15)+1)) {
      const minimum = work+(plan.length ? 120 : 0);
      if (remaining<minimum) break;
      remaining-=minimum;
      plan.push({...row,adaptive:dose(c,row.meta,gp)});
    }
    let seconds = 300;
    for (const [index,row] of plan.entries()) {
      const d=row.adaptive;
      const extra=Math.min(d.sets-1,Math.floor(remaining/(work+d.rest)));
      d.sets=1+extra;
      remaining-=extra*(work+d.rest);
      seconds+=(index ? 120 : 0)+work+extra*(work+d.rest);
      row.estimatedSeconds=seconds;
    }
    return plan;
  }
  function next(c,meta,gp,step) {
    if (!meta || !c.eligible || c.returning || c.low || meta.assisted || !Number.isFinite(step) || step <= 0) return null;
    const pair = exposures(c,meta.id).slice(0,2);
    const kg = pair[0]?.item.sets[0]?.w;
    if (pair.length !== 2 || pair[0].date === pair[1].date || !(kg > 0) || !Number.isFinite(kg)) return null;
    const d = dose(c,meta,gp);
    if (d.cautious || step > kg*0.10 + 1e-9) return null;
    for (const {item} of pair) {
      const a = item.adaptive;
      if (!a || a.logOnly || a.cautious || a.goal !== c.goal || a.equipment !== c.equipment ||
          item.technique !== true || item.pain || item.sets.length !== a.sets || a.sets !== pair[0].item.adaptive.sets ||
          a.range?.[1] !== d.range[1] || !item.sets.every(x => x.done && x.w === kg &&
            x.r >= d.range[1] && x.r <= 100 && Number.isInteger(x.rir) &&
            x.rir >= Math.max(a.target,d.target) && x.rir <= 10 && !x.effort)) return null;
    }
    return Math.round((kg+step)*10000)/10000;
  }
  return {normalize,eligible,logRows,canTimeLog,context,rank,dose,fit,next};
})();
