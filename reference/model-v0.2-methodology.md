# Muscle Stimulus Engine v0.2 — exercise expansion methodology

## Release scope

- Active model: `0.2`
- Muscles/regions: 22 (unchanged from v0.1)
- Exercises: 320 total
- New exercises: 200 (`EX121`–`EX320`)
- Non-zero exercise-muscle coefficients: 1,266
- Scale: 10 ECT is one full direct working-set equivalent

The 120 original exercises and all of their coefficients remain byte-for-byte
unchanged inside v0.2. Existing completed workouts retain their stored model
version. The expansion adds exercise selection without rewriting historical
results or changing weekly targets.

## Calibration rules

1. A prime mover receives 8–10 ECT when a hard set can reasonably be limited by
   that muscle through the intended technique.
2. A meaningful synergist receives 4–7 ECT. Stabilizers and smaller indirect
   contributions usually receive 1–3 ECT.
3. Coefficients do not sum to 10 or 100. A compound set can be a meaningful set
   for several muscles at once.
4. Closely related new exercises were anchored to the existing v0.1 movement
   family, then adjusted only where joint position, range of motion, support,
   grip, or unilateral loading materially changes the likely contribution.
5. Evidence from chronic hypertrophy trials was weighted above acute EMG.
   Biomechanics and EMG were used for directional calibration, not treated as
   exact hypertrophy percentages.
6. Dynamic conditioning-style movements, carries, unusual variants, and
   exercises whose stimulus depends strongly on setup receive `Low` or
   `Low-Moderate` confidence and an explicit technique assumption.
7. Weight and repetitions remain progress fields. A logged completed working
   set, not its load or rep count, multiplies the ECT coefficients.

## Key calibration anchors

### Squat, hinge, and glute work

- High-bar, low-bar, front, safety-bar, heel-elevated, belt, box, pin, wide, and
  unilateral squat variations were calibrated around the existing squat
  anchors. Knee-dominant variants retain higher quadriceps scores; deeper or
  longer-stride unilateral variants receive stronger glute contribution.
- Conventional, sumo, trap-bar high/low handle, deficit, snatch-grip, paused,
  block, and rack pulls distinguish knee extension, hip extension, spinal
  isometrics, upper-back loading, and grip rather than assigning every deadlift
  the same row.
- Hip thrust and bridge variants remain direct glute exercises. Squats retain
  meaningful glute credit plus materially more quadriceps/adductor credit.

### Sleds and loaded carries

- `Sled Push`, `Reverse Sled Drag`, `Heavy Prowler March`, `Forward Sled Drag`,
  and `Seated Sled Rope Pull` are present.
- Sled and carry rows are deliberately conservative because surface friction,
  distance, posture, speed, implement sway, and whether local muscle fatigue or
  conditioning limits the set can change the stimulus substantially.

### Upper body and regional selection

- Press angle changes the balance between chest regions and anterior deltoid;
  high inclines are not scored as equivalent to flat chest presses.
- Vertical pulls, elbow-tucked rows, wide-elbow rows, rear-delt rows, shrugs,
  and Y-raises are separated so lats, upper back, rhomboids, rear delts, and
  upper versus mid/lower traps are not treated as a single back score.
- Lateral-raise variants remain direct side-delt work. Shoulder presses remain
  direct front-delt work with partial side-delt and triceps credit.
- Overhead triceps work remains direct triceps work, with exercise notes
  preserving its long-muscle-length rationale without creating an untracked
  triceps-head category.

### Calves and posterior chain

- Straight-knee calf raises are direct gastrocnemius work with fractional
  soleus contribution. Bent-knee variants reverse that emphasis.
- Seated, lying, standing, Nordic, glute-ham, razor, slider, stability-ball,
  Romanian-deadlift, and good-morning patterns expand knee-flexion and hip-hinge
  coverage without counting all hamstring work as identical.

## Research used for directional calibration

These studies support relative exercise-selection decisions. They do not
validate the exact ECT integers.

- Murawa et al. — high-bar versus low-bar squat muscle activation:
  https://pubmed.ncbi.nlm.nih.gov/32551198/
- Van den Tillaar et al. — high-bar versus low-bar 6RM squat biomechanics:
  https://pubmed.ncbi.nlm.nih.gov/33312282/
- Escamilla et al. — sumo versus conventional deadlift EMG:
  https://pubmed.ncbi.nlm.nih.gov/11932579/
- Gundersen et al. — conventional, sumo, and hex-bar deadlift biomechanics:
  https://pubmed.ncbi.nlm.nih.gov/39705135/
- Plotkin et al. — squat versus hip-thrust hypertrophy:
  https://pubmed.ncbi.nlm.nih.gov/37877099/
- Rodríguez-Ridao et al. — bench angle and pectoral/deltoid/triceps activity:
  https://pubmed.ncbi.nlm.nih.gov/33049982/
- Lehman et al. — pulldown and row activation patterns:
  https://pubmed.ncbi.nlm.nih.gov/15228624/
- Campos et al. — deltoid activation across presses, flyes, and lateral raises:
  https://pubmed.ncbi.nlm.nih.gov/33312291/
- Larsen et al. — dumbbell versus cable lateral-raise hypertrophy:
  https://pubmed.ncbi.nlm.nih.gov/40692697/
- Kassiano et al. — preacher versus incline-curl regional adaptations:
  https://pubmed.ncbi.nlm.nih.gov/39809454/
- Maeo et al. — overhead versus neutral-position triceps extensions:
  https://pubmed.ncbi.nlm.nih.gov/35819335/
- Maeo et al. — seated versus prone leg-curl hamstring hypertrophy:
  https://pubmed.ncbi.nlm.nih.gov/33009197/
- Maeo et al. — standing versus seated calf-raise hypertrophy:
  https://pubmed.ncbi.nlm.nih.gov/38156065/

## Limitations

ECT remains a transparent, research-informed product model—not a measured
physiological percentage and not medical advice. Technique, range, anatomy,
effort, stability, equipment geometry, and training status all affect the real
stimulus. The confidence field is part of the model and should remain visible
to users.
