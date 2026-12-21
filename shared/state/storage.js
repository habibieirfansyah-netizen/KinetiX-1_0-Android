    /* =========================================================================
       #MODULE: STORAGE_AND_SYNC
       ========================================================================= */
        const StorageVault = {
      KEY: 'kinetix_prod_state_v1',
      save(state) {
        try {
          localStorage.setItem(this.KEY, JSON.stringify(state));
        } catch (e) {
          try {
            if (Array.isArray(state.aiHistory) && state.aiHistory.length > 20) {
              state.aiHistory = state.aiHistory.slice(-20);
              localStorage.setItem(this.KEY, JSON.stringify(state));
            }
          } catch (err) {
            console.warn('Storage save skipped:', err);
          }
        }
      },
      load() {
        try {
          const raw = localStorage.getItem(this.KEY);
          
          return raw ? JSON.parse(raw) : null;
        } catch (_) {
          return null;
        }
      }
    };

    function kxClone(value, seen = new WeakMap()) {
      if (value === null || typeof value !== 'object') return value;
      if (typeof structuredClone === 'function') {
        try { return structuredClone(value); } catch (_) {}
      }
      if (value instanceof Date) return new Date(value.getTime());
      if (seen.has(value)) return seen.get(value);
      if (Array.isArray(value)) {
        const arr = [];
        seen.set(value, arr);
        for (let i = 0; i < value.length; i++) arr[i] = kxClone(value[i], seen);
        return arr;
      }
      const out = {};
      seen.set(value, out);
      Object.keys(value).forEach(key => {
        out[key] = kxClone(value[key], seen);
      });
      return out;
    }

    const SyncEngine = {
      timer: null,
      _pending: false,
      flush() {
        if (this.timer) {
          clearTimeout(this.timer);
          this.timer = null;
        }
        if (!this._pending) return;
        this._pending = false;
        PhoneStore.save();
      },
      markDirty(immediate = false) {
        State.lastSyncedTime = new Date().toISOString();
        this._pending = true;
        if (immediate) {
          this.flush();
          return;
        }
        if (this.timer) clearTimeout(this.timer);
        this.timer = setTimeout(() => {
          this.timer = null;
          if (!this._pending) return;
          this._pending = false;
          if (typeof requestIdleCallback === 'function') {
            requestIdleCallback(() => PhoneStore.save(), { timeout: 600 });
          } else {
            PhoneStore.save();
          }
        }, 320);
      }
    };
    window.addEventListener('pagehide', () => SyncEngine.flush());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') SyncEngine.flush();
    });

