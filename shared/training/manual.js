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
        return WorkoutEngine.resolvePlan(WorkoutEngine.getExercisesForBodyPart(key), key).map(result => result.meta.id);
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
        const todayStr = TimeEngine.getTodayStr();
        const existing = this.getEntry(todayStr);
        if (existing) {
          const bodyPart = (existing.pkgKey === 'leg' ? 'legs' : existing.pkgKey);
          WorkoutEngine.openCustomSplit(existing.code, existing.title, existing.exerciseIds, todayStr, false, bodyPart);
          App.switchTab('workout');
          return;
        }
        const activePkg = preselectPkg || 'push';
        const selectedSet = new Set(this.getExercisesForPackage(activePkg));

        const pkgButtonsHtml = this.PACKAGES.map(p => {
          const isSel = p.key === activePkg;
          return `<button type="button" class="btn ${isSel ? 'btn-primary' : 'btn-secondary'} btn-xs" style="padding:8px 10px; text-align:left; display:flex; flex-direction:column; gap:2px;" onclick="ManualScheduleController.openStartTodayModal('${p.key}')">
            <strong>${p.label} (${p.code})</strong>
            <span style="font-size:11px; opacity:0.85;">${p.desc}</span>
          </button>`;
        }).join('');

        const exIds = this.getExercisesForPackage(activePkg);
        const exListHtml = exIds.map(id => {
          const meta = EXERCISE_MAP.get(id);
          const checked = selectedSet.has(meta.id) || selectedSet.has(id) ? 'checked' : '';
          return `<label style="display:flex; align-items:center; gap:8px; padding:8px 10px; border:1px solid var(--border); border-radius:10px; cursor:pointer; background:var(--surface-2, rgba(255,255,255,0.03));">
            <input type="checkbox" class="manual-ex-check" value="${meta.id}" ${checked} style="width:16px; height:16px;" />
            <span style="display:flex; flex-direction:column; flex:1; min-width:0;">
              <strong style="font-size:12px;">${meta.name}</strong>
              <small style="font-size:11px; color:var(--text-secondary);">${meta.muscle || activePkg.toUpperCase()}</small>
            </span>
          </label>`;
        }).join('');

        const bodyHtml = `
          <div style="font-size:12px; color:var(--text-secondary); margin-bottom:8px;">Tanggal: <strong>${todayStr}</strong></div>
          <div style="font-size:12px; font-weight:700; margin-bottom:6px;">1. Pilih Paket Latihan:</div>
          <div style="display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:6px; margin-bottom:12px;">
            ${pkgButtonsHtml}
          </div>
          <div style="font-size:12px; font-weight:700; margin-bottom:6px;">2. Gerakan yang Akan Dilakukan:</div>
          <div id="manual-ex-checklist" style="display:flex; flex-direction:column; gap:6px; max-height:210px; overflow-y:auto;">
            ${exListHtml || (State.settings.lang === 'en' ? 'No matching exercises. Select another package.' : 'Tidak ada gerakan yang sesuai. Pilih paket lain.')}
          </div>
        `;

        DecisionModal.open(
          'Mau Latihan apa hari ini?',
          bodyHtml,
          [
            {
              label: 'Mulai Latihan Sekarang',
              cls: 'btn-primary',
              onClick: () => {
                const checks = [...document.querySelectorAll('#manual-ex-checklist .manual-ex-check:checked')];
                const chosenIds = checks.map(el => el.value).filter(Boolean);
                if (!chosenIds.length) return WorkoutEngine.showUnavailable();
                const finalIds = chosenIds;
                const pkgMeta = this.PACKAGES.find(p => p.key === activePkg) || this.PACKAGES[0];
                const store = this.ensureStore();
                const isNewDay = !store[todayStr] && !(State.schedule?.completedDates || {})[todayStr];
                const projectedWeekCount = this.getWeekScheduledCount(todayStr, true);

                const launchSession = () => {
                  store[todayStr] = {
                    pkgKey: pkgMeta.key,
                    code: pkgMeta.code,
                    title: `${pkgMeta.label} (${pkgMeta.desc})`,
                    exerciseIds: finalIds,
                    updatedAt: new Date().toISOString()
                  };
                  SyncEngine.markDirty();
                  State.schedule._manualRev = (State.schedule._manualRev || 0) + 1;
                  ScheduleEngine._calDirty = true;
                  if (typeof App !== 'undefined' && App._tabDirty) {
                    App._tabDirty.home = true;
                    App._tabDirty.workout = true;
                  }
                  const bodyPart = (pkgMeta.key === 'leg' ? 'legs' : pkgMeta.key);
                  WorkoutEngine.openCustomSplit(pkgMeta.code, `${pkgMeta.label} (${pkgMeta.desc})`, finalIds, todayStr, false, bodyPart);
                  App.switchTab('workout');
                };

                if (isNewDay && projectedWeekCount >= 6) {
                  setTimeout(() => this.promptManualSixSevenWarning(projectedWeekCount, launchSession), 40);
                  return;
                }
                launchSession();
              }
            }
          ]
        );
      },

      openDayPicker(dateStr, preselectPkg = null) {
        const existing = this.getEntry(dateStr);
        const activePkg = preselectPkg || existing?.pkgKey || 'push';
        const useSavedExercises = Boolean(existing && existing.pkgKey === activePkg && Array.isArray(existing.exerciseIds) && existing.exerciseIds.length);
        const selectedSet = new Set(useSavedExercises ? existing.exerciseIds : this.getExercisesForPackage(activePkg));

        const pkgButtonsHtml = this.PACKAGES.map(p => {
          const isSel = p.key === activePkg;
          return `<button type="button" class="btn ${isSel ? 'btn-primary' : 'btn-secondary'} btn-xs" style="padding:8px 10px; text-align:left; display:flex; flex-direction:column; gap:2px;" onclick="ManualScheduleController._switchPopupPackage('${dateStr}', '${p.key}')">
            <strong>${p.label} (${p.code})</strong>
            <span style="font-size:11px; opacity:0.85;">${p.desc}</span>
          </button>`;
        }).join('');

        const exIds = this.getExercisesForPackage(activePkg);
        const exListHtml = exIds.map(id => {
          const meta = EXERCISE_MAP.get(id);
          const checked = selectedSet.has(meta.id) || selectedSet.has(id) ? 'checked' : '';
          return `<label style="display:flex; align-items:center; gap:8px; padding:8px 10px; border:1px solid var(--border); border-radius:10px; cursor:pointer; background:var(--surface-2, rgba(255,255,255,0.03));">
            <input type="checkbox" class="manual-ex-check" value="${meta.id}" ${checked} style="width:16px; height:16px;" />
            <span style="display:flex; flex-direction:column; flex:1; min-width:0;">
              <strong style="font-size:12px;">${meta.name}</strong>
              <small style="font-size:11px; color:var(--text-secondary);">${meta.muscle || activePkg.toUpperCase()}</small>
            </span>
          </label>`;
        }).join('');

        const bodyHtml = `
          <div style="font-size:12px; color:var(--text-secondary); margin-bottom:8px;">Tanggal: <strong>${dateStr}</strong></div>
          <div style="font-size:12px; font-weight:700; margin-bottom:6px;">1. Pilih Paket Latihan:</div>
          <div style="display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:6px; margin-bottom:12px;">
            ${pkgButtonsHtml}
          </div>
          <div style="font-size:12px; font-weight:700; margin-bottom:6px;">2. Gerakan yang Akan Dilakukan:</div>
          <div id="manual-ex-checklist" style="display:flex; flex-direction:column; gap:6px; max-height:210px; overflow-y:auto;">
            ${exListHtml || (State.settings.lang === 'en' ? 'No matching exercises. Select another package.' : 'Tidak ada gerakan yang sesuai. Pilih paket lain.')}
          </div>
        `;

        const actions = [
          {
            label: 'Simpan Jadwal',
            cls: 'btn-primary',
            onClick: () => this.saveSelection(dateStr, activePkg)
          }
        ];
        if (existing) {
          actions.push({
            label: 'Hapus Jadwal',
            cls: 'btn-secondary',
            onClick: () => this.removeEntry(dateStr)
          });
        }

        DecisionModal.open('Mau Latihan apa hari ini?', bodyHtml, actions);
      },

      _switchPopupPackage(dateStr, pkgKey) {
        this.openDayPicker(dateStr, pkgKey);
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
        const checks = [...document.querySelectorAll('#manual-ex-checklist .manual-ex-check:checked')];
        const chosenIds = checks.map(el => el.value).filter(Boolean);
        if (!chosenIds.length) return WorkoutEngine.showUnavailable();
        const finalIds = chosenIds;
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
          App._refreshScheduleFast();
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
            label: 'Mulai Latihan Ini',
            cls: 'btn-primary',
            onClick: () => {
              const bodyPart = (entry.pkgKey === 'leg' ? 'legs' : entry.pkgKey);
              WorkoutEngine.openCustomSplit(entry.code, entry.title, entry.exerciseIds, dateStr, false, bodyPart);
              App.switchTab('workout');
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

