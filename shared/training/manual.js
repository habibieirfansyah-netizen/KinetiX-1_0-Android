    /* =========================================================================
       #MODULE: MANUAL_SCHEDULE_CONTROLLER
       ========================================================================= */
    const ManualScheduleController = {
      PACKAGES: [
        { key: 'push',  code: 'PSH', label: 'Push',      desc: 'Dada, Bahu & Tricep' },
        { key: 'pull',  code: 'PLL', label: 'Pull',      desc: 'Punggung & Bicep' },
        { key: 'legs',  code: 'LEG', label: 'Leg',       desc: 'Quad, Hamstring, Glute & Betis' },
        { key: 'upper', code: 'UPR', label: 'Upper',     desc: 'Tubuh Bagian Atas (Dada, Punggung, Bahu)' },
        { key: 'lower', code: 'LWR', label: 'Lower',     desc: 'Tubuh Bagian Bawah (Kaki & Core)' },
        { key: 'full',  code: 'FB',  label: 'Full Body', desc: 'Seluruh Tubuh & Stabilitas' }
      ],

      getExercisesForPackage(pkgKey) {
        const key = pkgKey === 'leg' ? 'legs' : pkgKey;
        const ids = WorkoutEngine.getExercisesForBodyPart(key);
        return WorkoutEngine.previewMovements(ids,key).map(row=>row.meta.id);
      },

      isManual() {
        return Boolean(State?.schedule?.isManualMode);
      },

      ensureStore() {
        if (!State.schedule.manualDates || typeof State.schedule.manualDates !== 'object') {
          State.schedule.manualDates = {};
        }
        return State.schedule.manualDates;
      },

      getEntry(dateStr) {
        const store = this.ensureStore();
        return store[dateStr] || null;
      },

      openStartTodayModal(preselectPkg = 'push') {
        const date = TimeEngine.getTodayStr(), entry = this.getEntry(date);
        if (entry) return this.launch(date,entry);
        this.openDayPicker(date,preselectPkg,true);
      },

      clearUnusedPreview(dateStr) {
        const current=WorkoutEngine.activeSession;
        if(!current || current.dateStr!==dateStr || current.readOnly || current.started || current.durationSec ||
           WorkoutEngine.stopwatchRunning || (current.manualSession && !current.customPlan))return;
        if(current.exercises.some(e=>e.pain || e.sets.some(s=>s.done || s.isExtra || s.effort || s.w || s.r || Object.values(s.entered||{}).some(Boolean))))return;
        WorkoutEngine.activeSession=null;
        State.workoutDraft=null;
      },

      launch(date,entry) {
        const current = WorkoutEngine.activeSession;
        if (current && (WorkoutEngine.isSessionStarted(current) || current.exercises.some(e=>e.sets.some(s=>Object.values(s.entered||{}).some(Boolean))))) return App.switchTab('workout');
        WorkoutEngine.openCustomSplit(entry.code,entry.title,entry.exerciseIds,date,false,'full',true,true);
      },

      openDayPicker(dateStr, preselectPkg = null, start = false) {
        const existing = this.getEntry(dateStr);
        const pkg = this.PACKAGES.find(p=>p.key===(preselectPkg || existing?.pkgKey)) || this.PACKAGES[0];
        const saved = existing?.pkgKey === pkg.key && Array.isArray(existing.exerciseIds) && existing.exerciseIds.length>0;
        const ids = saved ? existing.exerciseIds : this.getExercisesForPackage(pkg.key);
        this.draft = {dateStr,pkg,start,rows:[...new Set(ids)].map(id=>({id,checked:true}))};
        this.renderDraft();
      },

      tr(id,en) { return State.settings.lang === 'en' ? en : id; },

      renderDraft() {
        const {dateStr,pkg,start} = this.draft;
        const t = this.tr;
        const names = ['Chest, shoulders, triceps','Back and biceps','Quads, hamstrings, glutes and calves','Upper body','Legs and core','Whole body'];
        const packs = this.PACKAGES.map((p,i)=>`<button type="button" class="btn ${pkg===p?'btn-primary':'btn-secondary'} btn-xs" aria-pressed="${pkg===p}" onclick="ManualScheduleController.switchPackage(${i})">
          <strong>${p.label} (${p.code})</strong><small>${t(p.desc,names[i])}</small></button>`).join('');
        const actions = [{label:start?t('Mulai latihan','Start workout'):t('Simpan jadwal','Save schedule'),cls:'btn-primary',
          onClick:()=>this.saveSelection(dateStr,pkg.key)}];
        if (this.getEntry(dateStr)) actions.push({label:t('Hapus jadwal','Remove schedule'),cls:'btn-secondary',onClick:()=>this.removeEntry(dateStr)});
        DecisionModal.open(t('Atur latihan','Plan workout')+' · '+dateStr,
          `<div class="kx-packs">${packs}</div>
          <div id="manual-ex-checklist"></div>
          <button type="button" class="btn btn-secondary btn-full" id="kx-add-move" onclick="ManualScheduleController.search(-1)">＋ ${t('Tambah gerakan','Add exercise')}</button>`,actions);
        this.renderRows();
      },

      switchPackage(index) {
        const d=this.draft, pkg=this.PACKAGES[index];
        if (!pkg || d.pkg===pkg) return;
        d.packages ||= new Map();
        d.packages.set(d.pkg.key,d.rows);
        d.pkg=pkg;
        d.rows=d.packages.get(pkg.key) || this.getExercisesForPackage(pkg.key).map(id=>({id,checked:true}));
        this.renderDraft();
      },

      renderRows() {
        const list=document.getElementById('manual-ex-checklist'), t=this.tr;
        const {rows}=this.draft;
        list.innerHTML=rows.map(({id,checked},i)=>{
          const meta=EXERCISE_MAP.get(id), safe=WorkoutEngine.available(meta);
          const name=escapeHTMLText(meta?.name || t('Tidak tersedia','Unavailable'));
          return `<div class="kx-move" data-pos="${i}">
            <button type="button" class="kx-grip" aria-label="${t('Geser atau ketuk untuk mengurutkan','Drag or tap to reorder')} ${name}" aria-haspopup="dialog">
              <svg width="18" height="24" viewBox="0 0 18 24" fill="currentColor" aria-hidden="true">${[5,12,19].map(y=>`<circle cx="6" cy="${y}" r="1.6"/><circle cx="12" cy="${y}" r="1.6"/>`).join('')}</svg>
            </button>
            <label><input type="checkbox" class="manual-ex-check" ${safe&&checked?'checked':''} ${safe?'':'disabled'} onchange="ManualScheduleController.draft.rows[${i}].checked=this.checked">
              <span><strong>${name}</strong><small>${safe?escapeHTMLText(meta.muscle || ''):t('Ganti gerakan ini','Replace this exercise')}</small></span></label>
            <button type="button" class="kx-find" aria-label="${t('Ganti','Replace')} ${name}" onclick="ManualScheduleController.search(${i})">
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="6.8"/><path d="m15 15 6 6"/></svg>
            </button></div>`;
        }).join('') || `<p class="card-sub">${t('Tidak ada gerakan bawaan yang sesuai dengan alat dan batasanmu.','No default exercises match your equipment and exclusions.')}</p>`;
        list.querySelectorAll('.kx-grip').forEach((handle,i)=>this.bindGrip(handle,i,list));
        const save=document.querySelector('#decision-actions .btn-primary');
        if (save) {
          const validate=()=>{save.disabled=!rows.some(r=>r.checked && WorkoutEngine.available(EXERCISE_MAP.get(r.id)));};
          list.onchange=validate;
          validate();
        }
      },

      move(from,to) {
        const rows=this.draft.rows;
        if (from===to || from<0 || to<0 || from>=rows.length || to>=rows.length) return;
        rows.splice(to,0,rows.splice(from,1)[0]);
      },

      bindGrip(handle,index,list) {
        let origin, target, dragged=false;
        const row=handle.parentElement;
        const finish=(commit)=>{
          row.classList.remove('kx-dragging');
          list.querySelectorAll('.kx-drop').forEach(el=>el.classList.remove('kx-drop'));
          if (commit && target!==index) {
            this.move(index,target);
            this.renderRows();
            list.children[target].scrollIntoView({block:'nearest'});
          }
        };
        handle.onpointerdown=e=>{
          if(!e.isPrimary || e.button!==0)return;
          origin=e.clientY;target=index;dragged=false;
          handle.setPointerCapture(e.pointerId);
        };
        handle.onpointermove=e=>{
          if (!handle.hasPointerCapture(e.pointerId) || (Math.abs(e.clientY-origin)<5 && !dragged)) return;
          dragged=true;row.classList.add('kx-dragging');
          const box=list.getBoundingClientRect();
          if(e.clientY<box.top+26)list.scrollTop-=10;
          if(e.clientY>box.bottom-26)list.scrollTop+=10;
          let distance=Infinity;
          Array.from(list.children).forEach((el,j)=>{
            const rect=el.getBoundingClientRect(),delta=Math.abs(e.clientY-rect.top-rect.height/2);
            if(delta<distance){target=j;distance=delta;}
            el.classList.remove('kx-drop');
          });
          list.children[target].classList.add('kx-drop');
        };
        handle.onpointerup=e=>{if(handle.hasPointerCapture(e.pointerId))finish(dragged);};
        handle.onpointercancel=()=>finish(false);
        handle.onkeydown=e=>{
          if (!['ArrowUp','ArrowDown'].includes(e.key))return;
          e.preventDefault();
          target=index+(e.key==='ArrowUp'?-1:1);
          if(list.children[target]){finish(true);list.children[target].querySelector('button').focus();}
        };
        handle.onclick=e=>{
          if (dragged && e.detail) return;
          const t=this.tr, options=[];
          if(index)options.push({label:t('Geser ke atas','Move up'),cls:'btn-secondary',onClick:()=>{this.move(index,index-1);this.renderDraft();}});
          if(index+1<this.draft.rows.length)options.push({label:t('Geser ke bawah','Move down'),cls:'btn-secondary',onClick:()=>{this.move(index,index+1);this.renderDraft();}});
          options.push({label:t('Hapus gerakan','Remove exercise'),cls:'btn-secondary',onClick:()=>{this.draft.rows.splice(index,1);this.renderDraft();}},
            {label:t('Kembali','Back'),cls:'btn-primary',onClick:()=>this.renderDraft()});
          DecisionModal.open(t('Atur gerakan','Edit exercise'),escapeHTMLText(EXERCISE_MAP.get(this.draft.rows[index].id)?.name||''),options);
        };
      },

      search(index) {
        const t=this.tr, d=this.draft;
        const part=EXERCISE_MAP.get(d.rows[index]?.id)?.bodyPart || d.pkg.key;
        const used=new Set(d.rows.map(r=>r.id));
        const options=WorkoutEngine.getExerciseCatalogSorted().filter(ex=>!used.has(ex.id))
          .sort((a,b)=>Number(b.bodyPart===part)-Number(a.bodyPart===part));
        DecisionModal.open(index<0?t('Tambah gerakan','Add exercise'):t('Ganti gerakan','Replace exercise'),
          `<input id="kx-move-query" class="input-field" type="search" aria-label="${t('Cari gerakan','Search exercises')}" placeholder="${t('Nama gerakan atau otot','Exercise or muscle')}"><div id="kx-move-results"></div>`,
          [{label:t('Kembali','Back'),cls:'btn-secondary',onClick:()=>this.renderDraft()}]);
        const field=document.getElementById('kx-move-query'), results=document.getElementById('kx-move-results');
        field.oninput=()=>{
          const q=field.value.trim().toLowerCase();
          results.replaceChildren();
          for(const ex of options){
            if(![ex.name,ex.muscle,ex.bodyPart].join(' ').toLowerCase().includes(q))continue;
            const button=document.createElement('button');
            button.type='button';button.className='kx-choice';
            button.innerHTML='<strong>'+escapeHTMLText(ex.name)+'</strong><small>'+escapeHTMLText(ex.muscle||'')+'</small>';
            button.onclick=()=>{
              d.rows.splice(index<0?d.rows.length:index,index<0?0:1,{id:ex.id,checked:true});
              this.renderDraft();
              document.getElementById('manual-ex-checklist').children[index<0?d.rows.length-1:index]?.scrollIntoView({block:'nearest'});
            };
            results.append(button);
          }
          if(!results.childElementCount) results.textContent=t('Tidak ada gerakan yang cocok.','No matching exercises.');
          results.scrollTop=0;
        };
        field.oninput();
      },

      promptManualSixSevenWarning(count,commit) {
        const t=this.tr;
        DecisionModal.open(t('Periksa jadwal','Review schedule'),t('Hari latihan minggu ini','Training days this week')+' · '+count,
          [{label:t('Kembali','Back'),cls:'btn-secondary',onClick:()=>this.renderDraft()},
           {label:t('Simpan','Save'),cls:'btn-primary',onClick:commit}]);
      },

      getWeekDateStrings(dateStr) {
        const parts = String(dateStr || '').split('-').map(Number);
        if (parts.length !== 3) return [dateStr];
        const base = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
        const dow = base.getUTCDay(); // 0 = Min .. 6 = Sab
        const sunday = new Date(base);
        sunday.setUTCDate(base.getUTCDate() - dow);
        const dates = [];
        for (let i = 0; i < 7; i++) {
          const d = new Date(sunday);
          d.setUTCDate(sunday.getUTCDate() + i);
          dates.push(d.toISOString().slice(0, 10));
        }
        return dates;
      },

      getWeekScheduledCount(dateStr, includeDate = false) {
        const store = this.ensureStore();
        const completed = State.schedule?.completedDates || {};
        const weekDates = this.getWeekDateStrings(dateStr);
        let count = 0;
        for (const d of weekDates) {
          if (store[d] || completed[d] || (includeDate && d === dateStr)) count++;
        }
        return count;
      },

      getMaxWeeklyScheduledCount() {
        const store = this.ensureStore();
        const allDates = new Set([
          TimeEngine.getTodayStr(),
          ...Object.keys(store)
        ]);
        let maxCount = 0;
        for (const d of allDates) {
          const c = this.getWeekScheduledCount(d, false);
          if (c > maxCount) maxCount = c;
        }
        return maxCount;
      },

      saveSelection(dateStr, pkgKey) {
        const {rows,start}=this.draft;
        const finalIds=[...new Set(rows.filter(r=>r.checked && WorkoutEngine.available(EXERCISE_MAP.get(r.id))).map(r=>r.id))];
        if(!finalIds.length) return this.renderDraft();
        const pkgMeta = this.PACKAGES.find(p => p.key === pkgKey) || this.PACKAGES[0];
        const store = this.ensureStore();
        const isNewDay = !store[dateStr] && !(State.schedule?.completedDates || {})[dateStr];
        const projectedWeekCount = this.getWeekScheduledCount(dateStr, true);

        const commitSave = () => {
          store[dateStr] = {
            pkgKey: pkgMeta.key,
            code: pkgMeta.code,
            title: `${pkgMeta.label} (${pkgMeta.desc})`,
            exerciseIds: finalIds,
            updatedAt: new Date().toISOString()
          };
          SyncEngine.markDirty();
          State.schedule._manualRev = (State.schedule._manualRev || 0) + 1;
          ScheduleEngine._calDirty = true;
          if (typeof App !== 'undefined') {
            if (typeof App.markTabDirty === 'function') { App.markTabDirty('home'); App.markTabDirty('workout'); }
            else if (App._tabDirty && typeof App._tabDirty === 'object') { App._tabDirty.home = true; App._tabDirty.workout = true; }
          }
          this.clearUnusedPreview(dateStr);
          App._refreshScheduleFast();
          if(start)this.launch(dateStr,store[dateStr]);
        };

        if (isNewDay && projectedWeekCount >= 6) {
          setTimeout(() => {
            ManualScheduleController.promptManualSixSevenWarning(projectedWeekCount, commitSave);
          }, 40);
          return;
        }
        commitSave();
      },

      removeEntry(dateStr) {
        const store = this.ensureStore();
        delete store[dateStr];
        this.clearUnusedPreview(dateStr);
        SyncEngine.markDirty();
        State.schedule._manualRev = (State.schedule._manualRev || 0) + 1;
        ScheduleEngine._calDirty = true;
        if (typeof App !== 'undefined') {
          if (typeof App.markTabDirty === 'function') { App.markTabDirty('home'); App.markTabDirty('workout'); }
          else if (App._tabDirty && typeof App._tabDirty === 'object') { App._tabDirty.home = true; App._tabDirty.workout = true; }
        }
        App._refreshScheduleFast();
      },

      openPastDateMenu(dateStr) {
        const entry = this.getEntry(dateStr);
        if (!entry) {
          WorkoutEngine.startManualSession(dateStr);
          return;
        }
        const rows = (entry.exerciseIds || []).map((id, idx) => {
          const meta = EXERCISE_MAP.get(id) || { name: id, muscle: '' };
          return `<li style="padding:5px 0; border-bottom:1px solid var(--border);">
            <strong>${idx + 1}. ${meta.name}</strong>
            <div style="font-size:11px; color:var(--text-secondary);">${meta.muscle || entry.title}</div>
          </li>`;
        }).join('');

        const bodyHtml = `
          <div style="margin-bottom:8px;">
            <span class="badge badge-info">${entry.code}</span>
            <strong style="margin-left:6px;">${entry.title}</strong>
          </div>
          <div style="font-size:12px; color:var(--text-secondary); margin-bottom:8px;">Tanggal terlewat: <strong>${dateStr}</strong>. Gunakan <strong>Set Latihan Manual</strong> untuk mencatat riwayat latihan pada tanggal ini.</div>
          <ul style="list-style:none; padding:0; margin:0; max-height:190px; overflow-y:auto;">${rows}</ul>
        `;

        DecisionModal.open(
          'Set Latihan Manual (Hari Terlewat)',
          bodyHtml,
          [
            {
              label: 'Set Latihan Manual',
              cls: 'btn-primary',
              onClick: () => WorkoutEngine.startManualSession(dateStr)
            },
            {
              label: 'Hapus Jadwal Rencana',
              cls: 'btn-secondary',
              onClick: () => this.removeEntry(dateStr)
            }
          ]
        );
      },

      openSavedDetail(dateStr) {
        const todayStr = TimeEngine.getTodayStr();
        if (dateStr < todayStr) {
          this.openPastDateMenu(dateStr);
          return;
        }
        const entry = this.getEntry(dateStr);
        if (!entry) {
          this.openDayPicker(dateStr);
          return;
        }
        const isToday = (dateStr === todayStr);
        const rows = (entry.exerciseIds || []).map((id, idx) => {
          const meta = EXERCISE_MAP.get(id) || { name: id, muscle: '' };
          return `<li style="padding:5px 0; border-bottom:1px solid var(--border);">
            <strong>${idx + 1}. ${meta.name}</strong>
            <div style="font-size:11px; color:var(--text-secondary);">${meta.muscle || entry.title}</div>
          </li>`;
        }).join('');

        const futureNote = isToday
          ? ''
          : `<div style="font-size:11px; color:var(--text-secondary); background:var(--bg-surface-2); border:1px solid var(--border-subtle); border-radius:10px; padding:8px 10px; margin-bottom:8px;">Jadwal ini untuk tanggal mendatang (<strong>${dateStr}</strong>). Sesi latihan hanya dapat dimulai pada hari-H.</div>`;

        const bodyHtml = `
          <div style="margin-bottom:8px;">
            <span class="badge badge-info">${entry.code}</span>
            <strong style="margin-left:6px;">${entry.title}</strong>
          </div>
          <div style="font-size:12px; color:var(--text-secondary); margin-bottom:6px;">Tanggal: <strong>${dateStr}</strong> • ${entry.exerciseIds.length} Gerakan</div>
          ${futureNote}
          <ul style="list-style:none; padding:0; margin:0; max-height:210px; overflow-y:auto;">${rows}</ul>
        `;

        const actions = [];
        if (isToday) {
          actions.push({
            label: State.trainingProfile && !AdaptiveTraining.eligible(State,TimeEngine.getTodayStr()) && !AdaptiveTraining.canTimeLog(State,TimeEngine.getTodayStr()) ? this.tr('Catat latihan','Log workout') : this.tr('Buka latihan','Open workout'),
            cls: 'btn-primary',
            onClick: () => {
              this.launch(dateStr,entry);
            }
          });
        }
        actions.push({
          label: 'Ubah Paket / Gerakan',
          cls: isToday ? 'btn-secondary' : 'btn-primary',
          onClick: () => this.openDayPicker(dateStr, entry.pkgKey)
        });
        actions.push({
          label: 'Hapus Jadwal',
          cls: 'btn-secondary',
          onClick: () => this.removeEntry(dateStr)
        });

        DecisionModal.open('Detail Jadwal Latihan', bodyHtml, actions);
      }
    };

