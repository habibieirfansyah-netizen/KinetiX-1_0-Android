    const TRAINING_SLOTS = {
      gym: {
        push: [
          ['barbell_incline_bench_press', 'barbell_flat_bench_press', 'machine_chest_press', 'barbell_decline_bench_press', 'flat-smith-bench-press', 'incline-smith-bench-press', 'mid_cable_chest_press'],
          ['shoulder_press_machine', 'barbell_overhead_press', 'smith_shoulder_press'],
          ['cable_lateral_raise', 'cable_front_raise', 'pec_deck_fly_machine', 'high_to_low_cable_crossover', 'low_to_high_cable_fly'],
          ['tricep_rope_pushdown', 'cable_overhead_rope_extension', 'barbell_skullcrusher', 'close_grip_bench_press', 'smith_close_grip_press', 'tricep_dips', 'assisted_dip_machine', 'chest_dips'],
        ],
        pull: [
          ['lat_pulldown', 'pull_up', 'close_reverse_lat_pulldown', 'assisted_pull_up_machine', 'chin_up'],
          ['chest_supported_row', 'seated_cable_row', 'bent_over_barbell_row', 'single_arm_cable_row', 'iso_lateral_row_machine', 'pendlay_row', 'smith_bent_over_row', 'inverted_row'],
          ['cable_face_pull', 'rear_delt_fly_machine', 'reverse_cable_fly', 'straight_arm_pulldown', 'barbell_shrug', 'smith_shrug'],
          ['db_hammer_curl', 'cable_bicep_curl', 'barbell_bicep_curl', 'cable_hammer_rope_curl', 'preacher_curl_machine'],
        ],
        legs: [
          ['leg_press_45', 'barbell_back_squat', 'hack_squat_machine', 'barbell_front_squat', 'barbell_bulgarian_split_squat', 'barbell_lunges', 'smith_bulgarian_split_squat', 'smith_squat', 'smith_reverse_lunges'],
          ['barbell_rdl', 'barbell_hip_thrust', 'conventional_deadlift', 'smith_rdl', 'sumo_deadlift', 'smith_hip_thrust', 'cable_pull_through'],
          ['seated_leg_curl', 'lying_leg_curl', 'leg_extension_machine', 'cable_glute_kickback', 'hip_abductor_machine', 'hip_adductor_machine', 'roman_chair_back_extension'],
          ['standing_calf_raise', 'seated_calf_raise_machine', 'smith_standing_calf_raise'],
        ],
        upper: [
          ['barbell_incline_bench_press', 'barbell_flat_bench_press', 'machine_chest_press'],
          ['lat_pulldown', 'seated_cable_row', 'chin_up'],
          ['shoulder_press_machine', 'db_hammer_curl', 'barbell_overhead_press'],
          ['chest_supported_row', 'cable_face_pull', 'bent_over_barbell_row'],
        ],
        lower: [
          ['leg_press_45', 'hack_squat_machine', 'barbell_back_squat'],
          ['barbell_rdl', 'barbell_hip_thrust', 'conventional_deadlift'],
          ['seated_leg_curl', 'lying_leg_curl', 'leg_extension_machine'],
          ['kneeling_cable_crunch', 'hanging_leg_raise', 'cable_woodchopper', 'captains_chair_leg_raise', 'hanging_knee_raise', 'pallof-press'],
        ],
        full: [
          ['leg_press_45', 'barbell_rdl', 'barbell_back_squat', 'barbell_front_squat'],
          ['barbell_incline_bench_press', 'barbell_flat_bench_press', 'machine_chest_press'],
          ['lat_pulldown', 'chest_supported_row', 'seated_cable_row'],
          ['kneeling_cable_crunch', 'cable_woodchopper', 'hanging_leg_raise'],
        ],
      },
      home: {
        push: [
          ['flat_db_press', 'incline_db_press'],
          ['overhead_db_press', 'db_arnold_press'],
          ['lateral_raise_db', 'db_chest_fly', 'db_front_raise'],
          ['db_tricep_extension', 'db_tricep_kickback'],
        ],
        pull: [
          ['db_one_arm_row', 'db_supported_row'],
          ['db_reverse_fly', 'db_shrug'],
          ['db_hammer_curl', 'incline-dumbbell-bicep-curl', 'standing-dumbbell-bicep-curl', 'db_concentration_curl'],
          ['db_supported_row', 'db_one_arm_row'],
        ],
        legs: [
          ['db_goblet_squat', 'db_sumo_squat', 'db_walking_lunges', 'db_step_ups'],
          ['db_rdl', 'db_glute_bridge'],
          ['db_walking_lunges', 'db_goblet_squat', 'db_step_ups', 'db_sumo_squat'],
          ['db_calf_raise'],
        ],
        upper: [
          ['flat_db_press', 'incline_db_press'],
          ['db_one_arm_row', 'db_supported_row'],
          ['overhead_db_press', 'db_arnold_press'],
          ['db_hammer_curl', 'db_reverse_fly'],
        ],
        lower: [
          ['db_goblet_squat', 'db_walking_lunges', 'db_sumo_squat'],
          ['db_rdl', 'db_glute_bridge'],
          ['db_calf_raise'],
          ['db_russian_twist', 'weighted_sit_up'],
        ],
        full: [
          ['db_goblet_squat', 'db_rdl', 'db_sumo_squat'],
          ['flat_db_press', 'incline_db_press', 'overhead_db_press'],
          ['db_one_arm_row', 'db_supported_row', 'db_reverse_fly'],
          ['db_russian_twist', 'weighted_sit_up'],
        ],
      },
      bodyweight: {
        push: [
          ['push_up', 'knee_push_up'],
          ['pike_push_up'],
          ['close_grip_push_up'],
        ],
        pull: [
          ['prone_lat_sweep', 'prone_w_raise'],
          ['reverse_snow_angel', 'prone_y_raise'],
          ['towel_biceps_curl'],
        ],
        legs: [
          ['bodyweight_squat', 'bodyweight-reverse-lunges'],
          ['single_leg_hip_hinge', 'hamstring_walkout'],
          ['bodyweight_calf_raise'],
        ],
        upper: [
          ['push_up', 'pike_push_up'],
          ['prone_lat_sweep', 'prone_w_raise'],
          ['close_grip_push_up', 'knee_push_up'],
          ['reverse_snow_angel', 'prone_y_raise'],
        ],
        lower: [
          ['bodyweight_squat', 'bodyweight-reverse-lunges'],
          ['single_leg_hip_hinge', 'hamstring_walkout'],
          ['bodyweight_calf_raise'],
          ['dead-bug', 'bicycle-crunch', 'lying-leg-raise', 'mountain-climbers'],
        ],
        full: [
          ['bodyweight_squat', 'single_leg_hip_hinge', 'bodyweight-reverse-lunges'],
          ['push_up', 'pike_push_up', 'knee_push_up'],
          ['prone_lat_sweep', 'reverse_snow_angel', 'prone_w_raise'],
          ['dead-bug', 'bicycle-crunch', 'lying-leg-raise', 'mountain-climbers'],
        ],
      },
    };

    const GOAL_PRIORITIES = {
      strength: ['barbell_flat_bench_press', 'barbell_overhead_press', 'pull_up', 'bent_over_barbell_row', 'barbell_back_squat', 'conventional_deadlift', 'barbell_bicep_curl', 'close_grip_bench_press', 'flat_db_press', 'db_one_arm_row', 'db_rdl', 'db_goblet_squat', 'pike_push_up', 'bodyweight-reverse-lunges', 'single_leg_hip_hinge', 'close_grip_push_up'],
      weightgain: ['barbell_incline_bench_press', 'shoulder_press_machine', 'lat_pulldown', 'chest_supported_row', 'leg_press_45', 'barbell_hip_thrust', 'db_hammer_curl', 'assisted_dip_machine', 'incline_db_press', 'db_supported_row', 'db_sumo_squat', 'db_glute_bridge', 'push_up', 'bodyweight_squat', 'hamstring_walkout'],
      hypertrophy: ['barbell_incline_bench_press', 'shoulder_press_machine', 'lat_pulldown', 'chest_supported_row', 'leg_press_45', 'barbell_rdl', 'db_hammer_curl', 'cable_lateral_raise', 'flat_db_press', 'db_one_arm_row', 'db_goblet_squat', 'db_rdl', 'push_up', 'bodyweight_squat'],
      fatloss: ['machine_chest_press', 'seated_cable_row', 'hack_squat_machine', 'barbell_hip_thrust', 'smith_shoulder_press', 'cable_woodchopper', 'db_walking_lunges', 'db_supported_row', 'db_arnold_press', 'mountain-climbers', 'bodyweight-reverse-lunges', 'hamstring_walkout', 'push_up'],
      endurance: ['machine_chest_press', 'assisted_pull_up_machine', 'seated_cable_row', 'smith_squat', 'cable_pull_through', 'smith_shoulder_press', 'cable_bicep_curl', 'weighted_sit_up', 'db_supported_row', 'lateral_raise_db', 'db_walking_lunges', 'db_glute_bridge', 'knee_push_up', 'hamstring_walkout', 'bicycle-crunch'],
      athletic: ['barbell_flat_bench_press', 'barbell_overhead_press', 'chin_up', 'pendlay_row', 'barbell_front_squat', 'barbell_hip_thrust', 'cable_woodchopper', 'db_one_arm_row', 'overhead_db_press', 'db_step_ups', 'db_rdl', 'pike_push_up', 'bodyweight-reverse-lunges', 'single_leg_hip_hinge', 'mountain-climbers'],
      general: ['machine_chest_press', 'shoulder_press_machine', 'lat_pulldown', 'seated_cable_row', 'leg_press_45', 'barbell_hip_thrust', 'kneeling_cable_crunch', 'flat_db_press', 'db_supported_row', 'db_goblet_squat', 'db_glute_bridge', 'knee_push_up', 'bodyweight_squat', 'dead-bug'],
    };
const EXERCISE_ALIASES = {"barbell_flat_bench_press": "Flat Barbell Bench Press", "barbell_incline_bench_press": "Incline Barbell Bench Press", "barbell_decline_bench_press": "Decline Barbell Bench Press", "flat_db_press": "Flat Dumbbell Press", "incline_db_press": "Incline Dumbbell Press", "smith_bench_press": "Flat / Incline Smith Bench Press", "machine_chest_press": "Chest Press Machine", "mid_cable_chest_press": "Mid-Cable Chest Press", "chest_dips": "Chest Dips", "assisted_dip_machine": "Assisted Dip Machine", "db_chest_fly": "Dumbbell Fly", "db_pullover": "Dumbbell Pullover", "high_to_low_cable_crossover": "High-to-Low Cable Crossover", "low_to_high_cable_fly": "Low-to-High Cable Fly", "pec_deck_fly_machine": "Pec Deck Chest Fly Machine", "barbell_overhead_press": "Overhead Press (Military Press)", "overhead_db_press": "Seated / Standing Dumbbell Shoulder Press", "db_arnold_press": "Arnold Press", "smith_shoulder_press": "Seated Smith Shoulder Press", "shoulder_press_machine": "Shoulder Press Machine", "db_front_raise": "Dumbbell Front Raise", "cable_front_raise": "Cable Front Raise", "lateral_raise_db": "Dumbbell Lateral Raise", "cable_lateral_raise": "Cable Lateral Raise", "close_grip_bench_press": "Close-Grip Bench Press", "smith_close_grip_press": "Smith Close-Grip Press", "tricep_dips": "Tricep Dips", "barbell_skullcrusher": "Skullcrusher (Lying Tricep Extension)", "db_tricep_extension": "Dumbbell Overhead Tricep Extension", "db_tricep_kickback": "Dumbbell Tricep Kickback", "tricep_rope_pushdown": "Cable Tricep Pushdown", "cable_overhead_rope_extension": "Overhead Rope Extension", "lat_pulldown": "Wide-Grip Lat Pulldown", "close_reverse_lat_pulldown": "Lat Pulldown (Close / Reverse Grip)", "pull_up": "Pull-Up", "chin_up": "Chin-Up", "assisted_pull_up_machine": "Assisted Pull-Up Machine", "straight_arm_pulldown": "Straight-Arm Pulldown", "db_one_arm_row": "Single-Arm Dumbbell Row", "single_arm_cable_row": "Single-Arm Cable Row", "bent_over_barbell_row": "Bent-Over Barbell Row", "pendlay_row": "Pendlay Row", "smith_bent_over_row": "Smith Bent-Over Row", "seated_cable_row": "Seated Cable Row", "chest_supported_row": "Chest-Supported Machine Row", "iso_lateral_row_machine": "Iso-Lateral Row Machine", "db_supported_row": "Chest-Supported Dumbbell Row", "inverted_row": "Inverted Row (Palang Rendah)", "cable_face_pull": "Cable Face Pull", "db_reverse_fly": "Rear Delt Fly (Dumbbell)", "reverse_cable_fly": "Reverse Cable Fly", "rear_delt_fly_machine": "Reverse Pec Deck / Rear Delt Fly Machine", "barbell_upright_row": "Barbell Upright Row", "barbell_shrug": "Barbell Shrug", "db_shrug": "Dumbbell Shrug", "smith_shrug": "Smith Shrug", "barbell_bicep_curl": "Barbell Bicep Curl", "db_bicep_curl": "Alternating / Standing Dumbbell Bicep Curl", "db_hammer_curl": "Hammer Curl", "db_concentration_curl": "Concentration Curl", "cable_bicep_curl": "Cable Bicep Curl (Straight Bar / Rope)", "cable_hammer_rope_curl": "Hammer Rope Curl", "preacher_curl_machine": "Preacher Curl Machine", "barbell_back_squat": "Back Squat", "barbell_front_squat": "Front Squat", "smith_squat": "Smith Machine Squat", "hack_squat_machine": "Hack Squat Machine", "leg_press_45": "45° Leg Press Machine", "db_goblet_squat": "Goblet Squat", "db_sumo_squat": "Dumbbell Sumo Squat", "barbell_lunges": "Barbell Lunges", "db_walking_lunges": "Walking Lunges", "smith_reverse_lunges": "Smith Reverse Lunges", "barbell_bulgarian_split_squat": "Barbell Bulgarian Split Squat", "smith_bulgarian_split_squat": "Smith Bulgarian Split Squat", "db_step_ups": "Step-Ups", "leg_extension_machine": "Leg Extension", "conventional_deadlift": "Conventional Deadlift", "sumo_deadlift": "Sumo Deadlift", "barbell_rdl": "Romanian Deadlift (RDL)", "smith_rdl": "Smith Romanian Deadlift (RDL)", "db_rdl": "Dumbbell RDL", "cable_pull_through": "Cable Pull-Through", "seated_leg_curl": "Seated Leg Curl", "lying_leg_curl": "Lying Leg Curl", "barbell_hip_thrust": "Barbell Hip Thrust", "smith_hip_thrust": "Smith Hip Thrust", "cable_glute_kickback": "Cable Kickback (Glutes)", "hip_abductor_machine": "Hip Abductor Machine (Outer Thigh)", "hip_adductor_machine": "Hip Adductor Machine (Inner Thigh)", "roman_chair_back_extension": "Back Extension / Hyperextension (Roman Chair)", "standing_calf_raise": "Standing Calf Raise", "smith_standing_calf_raise": "Smith Standing Calf Raise (dengan pijakan step)", "seated_calf_raise_machine": "Seated Calf Raise", "hanging_leg_raise": "Hanging Leg Raise", "hanging_knee_raise": "Hanging Knee Raise", "captains_chair_leg_raise": "Captain's Chair Leg Raise", "kneeling_cable_crunch": "Kneeling Cable Crunch", "weighted_sit_up": "Weighted Sit-Up", "db_russian_twist": "Russian Twist", "cable_woodchopper": "Cable Woodchopper"};

