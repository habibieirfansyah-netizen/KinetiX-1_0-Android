    /* =========================================================================
       #MODULE: SCIENCE_CONSTANTS_AND_CATALOGS
       ========================================================================= */
    /**
 * ============================================================================
 * KINETIX CORE APPLICATION ARCHITECTURE (OFFLINE-FIRST SINGLE-FILE BUNDLE)
 * ============================================================================
 * Alur Data & Siklus Render Utama:
 * 1. Master Catalogs   : GOAL_PROFILES, INJURY_OPTIONS, EXERCISE_DB, MEAL_CATALOG
 * 2. Core Infrastructure: TimeEngine -> StorageVault -> SyncEngine -> UnitHelper -> State
 * 3. Auth & Pro Layer  : ProAnalyticsEngine, AuthEngine
 * 4. OCR & Scale Parser: readScaleFile() -> ScaleData -> ReceiptImport (multi-page PDF/image)
 * 5. Domain Engines    : QuestEngine, BiometricEngine, ScheduleEngine, LoadIntelligence,
 *                        WorkoutEngine, TimerEngine, NutritionEngine, AiCoach
 * 6. UI & Presentation : App.renderAll() -> PhonePicker (native mobile dialogs),
 *                        PhoneStore (tab & viewport state), LocalizationEngine (ID/EN)
 *
 * Catatan untuk Engineer:
 * - Mutasi state harus menandai SyncEngine.markDirty() agar tersimpan ke StorageVault.
 * - Dialog interaktif (seperti PhonePicker.injuryMulti) memperbarui DOM secara lokal
 *   terlebih dahulu dan menunda App.renderAll() hingga dialog ditutup demi 60fps.
 * ============================================================================
 */
const GOAL_PROFILES = {
      hypertrophy: {
        label: 'Hypertrophy',
        repRange: [8, 12],
        targetRir: 2,
        compoundRest: 90,
        kcalDelta: 220,
        protPerKg: 1.9,
        preferredMealTag: 'high_protein',
        scienceNote: 'Parameter awal program dewasa. Sesuaikan dengan teknik, pemulihan, dan kemampuan individu.'
      },
      weightgain: {
        label: 'Surplus Massa (Bulking Sehat)',
        repRange: [6, 10],
        targetRir: 2,
        compoundRest: 135,
        kcalDelta: 450,
        protPerKg: 1.9,
        preferredMealTag: 'calorie_dense',
        scienceNote: 'Parameter awal program dewasa. Sesuaikan dengan teknik, pemulihan, dan kemampuan individu.'
      },
      fatloss: {
        label: 'Fat Loss',
        repRange: [10, 15],
        targetRir: 2,
        compoundRest: 75,
        kcalDelta: -420,
        protPerKg: 2.0,
        preferredMealTag: 'visceral_safe',
        scienceNote: 'Parameter awal program dewasa. Sesuaikan dengan teknik, pemulihan, dan kemampuan individu.'
      },
      strength: {
        label: 'Maximal Strength',
        repRange: [4, 6],
        targetRir: 2,
        compoundRest: 150,
        kcalDelta: 120,
        protPerKg: 1.8,
        preferredMealTag: 'high_protein',
        scienceNote: 'Parameter awal program dewasa. Sesuaikan dengan teknik, pemulihan, dan kemampuan individu.'
      },
      endurance: {
        label: 'Endurance',
        repRange: [15, 20],
        targetRir: 3,
        compoundRest: 45,
        kcalDelta: 50,
        protPerKg: 1.6,
        preferredMealTag: 'budget',
        scienceNote: 'Parameter awal program dewasa. Sesuaikan dengan teknik, pemulihan, dan kemampuan individu.'
      },
      athletic: {
        label: 'Athletic Power',
        repRange: [5, 8],
        targetRir: 3,
        compoundRest: 120,
        kcalDelta: 150,
        protPerKg: 1.8,
        preferredMealTag: 'high_protein',
        scienceNote: 'Parameter awal program dewasa. Sesuaikan dengan teknik, pemulihan, dan kemampuan individu.'
      },
      general: {
        label: 'General Fitness',
        repRange: [10, 12],
        targetRir: 3,
        compoundRest: 75,
        kcalDelta: 0,
        protPerKg: 1.6,
        preferredMealTag: 'visceral_safe',
        scienceNote: 'Parameter awal program dewasa. Sesuaikan dengan teknik, pemulihan, dan kemampuan individu.'
      }
    };

    const INJURY_OPTIONS = [
      { id: 'shoulder', label: 'Nyeri Bahu' },
      { id: 'lower_back', label: 'Punggung Bawah' },
      { id: 'knee', label: 'Lutut' },
      { id: 'wrist', label: 'Pergelangan Tangan' },
      { id: 'elbow', label: 'Siku' },
      { id: 'neck', label: 'Leher' },
      { id: 'ankle', label: 'Pergelangan Kaki' }
    ];

    const EXERCISE_DB = (window.__KX_EXERCISE_DB__ || []);
const EXERCISE_MAP = new Map(EXERCISE_DB.map(ex => [ex.id, ex]));
const getExerciseMeta = (id, fallback = EXERCISE_DB[0]) => (id ? EXERCISE_MAP.get(id) : null) || fallback;
    // Primary movers and supporting regions used by the schedule and share card.
