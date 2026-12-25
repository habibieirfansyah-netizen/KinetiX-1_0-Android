// WO-012. An elapsed-time visualization, not a physiological measurement.
// Weights and hours are product heuristics. See docs/WO-012.md.
const RecoveryEngine = (() => {
  const HOUR = 3600000;
  const regionNames = {
    frontShoulder:['Bahu depan','Front shoulders'], rearShoulder:['Bahu belakang','Rear shoulders'],
    upperBack:['Punggung atas','Upper back'], lats:['Latissimus','Lats'], lowerBack:['Punggung bawah','Lower back']
  };
  function regions(key,id) {
    if (key==='shoulders') {
      if (/lateral_raise|upright_row|overhead|arnold|shoulder_press|pike/.test(id)) return ['frontShoulder','rearShoulder'];
      return [/row|pull|reverse|rear_delt|prone|snow_angel|kickback/.test(id)?'rearShoulder':'frontShoulder'];
    }
    if (key==='back') {
      if (/rdl|deadlift|back_extension|kickback/.test(id)) return ['lowerBack'];
      if (/shrug|face_pull|reverse_fly|rear_delt|reverse_cable|upright_row|prone_[yw]_raise|lateral_raise/.test(id)) return ['upperBack'];
      if (/pulldown|pull_up|chin_up|sweep|pullover|hanging/.test(id)) return ['lats'];
      return ['upperBack','lats'];
    }
    return [key];
  }
  function pathRegion(group,index) {
    if (group==='shoulders') return index<2?'frontShoulder':'rearShoulder';
    if (group==='back') return index<4?'upperBack':index<6?'lats':'lowerBack';
    return group;
  }
  function label(key,en) {
    return (regionNames[key] || MUSCLE_LABELS[key])?.[en?1:0] || key;
  }
  function involved(id) {
    if(typeof id!=='string' || !Object.prototype.hasOwnProperty.call(MUSCLE_MAP,LEGACY_MOVES[id] || id))return new Map();
    const canonical=LEGACY_MOVES[id] || id, map=MUSCLE_MAP[canonical];
    const weights=new Map();
    for(const key of map?.supporting || []) for(const region of regions(key,canonical)) weights.set(region,0.5);
    for(const key of map?.primary || []) for(const region of regions(key,canonical)) weights.set(region,1);
    return weights;
  }
  function intensity(set) {
    if (set.effort==='hard' || set.rir===0) return 1.5;
    if (set.rir===1) return 1.25;
    if (set.effort==='easy' || Number.isInteger(set.rir) && set.rir>=4) return 0.8;
    return 1;
  }
  function stimulus(session) {
    const totals=new Map();
    for(const item of session?.exercises || []) {
      if(!Array.isArray(item?.sets))continue;
      const sets=item.sets.filter(s=>s?.done===true);
      if(!sets.length && !item.pain)continue;
      for(const [key,weight] of involved(item.exId)) {
        const row=totals.get(key) || {direct:0,indirect:0,units:0,pain:false};
        row[weight===1?'direct':'indirect']+=sets.length;
        row.units+=weight*sets.reduce((sum,set)=>sum+intensity(set),0);
        row.pain ||= item.pain===true;
        totals.set(key,row);
      }
    }
    return totals;
  }
  function event(session,date,now,live=false) {
    if(live)return {session,at:now,live:true,approx:false};
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return null;
    const start=new Date(date+'T00:00:00').getTime();
    if(!Number.isFinite(start) || start>now)return null;
    const end=new Date(date+'T23:59:59.999').getTime();
    const at=Date.parse(session?.finishedAt);
    // Allow midnight crossings and timezone changes, but reject unrelated timestamps.
    if(!session?.manualSession && Number.isFinite(at) && at<=now && at>=start-24*HOUR && at<=end+24*HOUR)
      return {session,at,approx:false};
    return {session,at:Math.min(now,end),approx:true};
  }
  function estimate(schedule,active,now=Date.now()) {
    const events=[];
    // A timestamp can cross midnight by up to 24 hours. Leave an extra timezone margin.
    const oldest=new Date(now-39*24*HOUR).toISOString().slice(0,10);
    for(const date of Object.keys(schedule.completedDates || {})) {
      if(date<oldest)continue;
      const session=schedule.completedDates[date];
      const e=event(session,date,now);
      if(e && e.at>=now-35*24*HOUR)events.push({...e,date});
    }
    if(active && !active.readOnly && !active.manualSession && !schedule.completedDates?.[active.dateStr])
      events.push(event(active,active.dateStr,now,true));
    const rows=new Map();
    for(const e of events.sort((a,b)=>a.at-b.at)) {
      for(const [key,dose] of stimulus(e.session)) {
        const old=rows.get(key);
        const remaining=old?Math.max(0,(old.until-e.at)/HOUR):0;
        const hours=Math.min(96,24+5*dose.units+0.65*remaining);
        const until=Math.max(old?.until || 0,e.at+hours*HOUR);
        rows.set(key,{...dose,at:e.at,until,live:!!e.live,lastDate:e.live?old?.lastDate:e.date,
          approx:e.approx || !!(remaining && old.approx),carry:remaining>0,
          painAt:dose.pain?e.at:old?.painAt,pain:dose.pain || !!(old?.painAt>=now-7*24*HOUR)});
      }
    }
    for(const [key,row] of rows){
      if(row.at<now-7*24*HOUR){rows.delete(key);continue;}
      row.progress=row.pain || row.live ? 0 : Math.min(1,Math.max(0,(now-row.at)/(row.until-row.at)));
      row.remaining=Math.max(0,(row.until-now)/HOUR);
      row.color=color(row.progress);
    }
    return rows;
  }
  // A continuous hue sweep with no boundaries between colour categories.
  function color(progress) {
    const t=Math.max(0,Math.min(1,progress));
    return 'hsl('+(136*t).toFixed(6)+', 88%, '+(59-12*t).toFixed(5)+'%)';
  }
  function overlap(rows,ids) {
    const keys=new Set();
    for(const id of ids) for(const key of involved(id).keys()) {
      const row=rows.get(key);
      if(row && !row.live && (row.pain || row.progress<1))keys.add(key);
    }
    return [...keys].sort((a,b)=>Number(rows.get(b).pain)-Number(rows.get(a).pain)||rows.get(b).remaining-rows.get(a).remaining);
  }
  function sessionLabel(date,today,en) {
    if(!date)return '';
    // Count local calendar boundaries, independent of session time and DST.
    const day=Date.parse(date+'T00:00:00Z');
    const days=(Date.parse(today+'T00:00:00Z')-day)/86400000;
    if(!Number.isInteger(days) || days<0)return '';
    const formatted=new Date(day).toLocaleDateString(en?'en-US':'id-ID',
      {day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
    const elapsed=days===0?(en?'Today':'Hari ini'):
      en?(days===1?'1 day ago':days+' days ago'):days+' hari lalu';
    return formatted+' · '+elapsed;
  }
  return {sessionLabel,estimate,stimulus,involved,pathRegion,label,color,overlap};
})();
