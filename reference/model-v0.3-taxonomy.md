# Muscle Stimulus Engine v0.3 — exercise taxonomy

## Release scope

- Active model: `0.3`
- Exercises: 320 (unchanged from v0.2)
- Non-zero exercise-muscle coefficients: 1,266 (unchanged from v0.2)
- Main categories: 7
- Practical subcategories: 24

This is a taxonomy-only release. Exercise IDs, names, movement patterns,
equipment, confidence, notes, and every ECT coefficient are inherited from
v0.2. The classification therefore changes how exercises are found, not how
their muscle stimulus is calculated.

## Classification rule

Each exercise receives exactly one main category based on its fundamental
movement and one practical subcategory. Secondary muscle involvement is kept in
`ect_per_working_set`; it never creates a hybrid category.

| Main category | Subcategories |
| --- | --- |
| Chest | Upper Chest, Mid Chest, Lower Chest |
| Back | Lats, Upper Back, Traps, Lower Back |
| Shoulders | Front Delts, Side Delts, Rear Delts |
| Arms | Biceps, Triceps, Forearms |
| Legs | Squats & Lunges, Deadlifts & Hinges, Quads, Hamstrings, Glutes & Hips, Sleds |
| Calves | Straight-Knee Calves, Bent-Knee Calves |
| Core | Crunches & Raises, Core Stability, Loaded Carries |

Examples:

- `Close-Grip Bench Press` is `Chest → Mid Chest`; its direct triceps stimulus
  remains unchanged.
- `Face Pull` is `Shoulders → Rear Delts`.
- `Barbell Shrug` is `Back → Traps`.
- `Trap Bar Deadlift` is `Legs → Deadlifts & Hinges`.
- `Suitcase Carry` is `Core → Loaded Carries`.

The taxonomy intentionally avoids small anatomical labels such as rhomboid
variants. Those regions may still receive ECT internally without becoming
navigation categories.
