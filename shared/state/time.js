    /* =========================================================================
       #MODULE: TIME_ENGINE
       ========================================================================= */
        const TimeEngine = {
      now: new Date(),
      syncDeviceTime() {
        this.now = new Date();
      },
      getTodayStr() {
        this.syncDeviceTime();
        const y = this.now.getFullYear();
        const m = String(this.now.getMonth() + 1).padStart(2, '0');
        const d = String(this.now.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
      },
      formatDisplayDate() {
        this.syncDeviceTime();
        return `${DAY_FULL[this.now.getDay()]}, ${this.now.getDate()} ${MONTH_NAMES[this.now.getMonth()]} ${this.now.getFullYear()}`;
      }
    };

