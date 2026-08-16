const actionByPattern = {
  "Anterior-loaded squat":
    "Hold the load in front of your torso, sit down between your hips, then drive through your feet to stand while keeping your trunk braced.",
  "Anti-extension":
    "Brace your abdomen and keep your ribs and pelvis aligned while your arms or body move away from your center without letting the lower back arch.",
  "Anti-extension isometric":
    "Create full-body tension and hold a neutral trunk position without allowing the lower back to arch or the ribs to flare.",
  "Anti-extension/Anti-rotation":
    "Keep the torso rigid while the limbs move, resisting both lower-back arching and any twisting of the hips or shoulders.",
  "Anti-rotation":
    "Brace the trunk and resist being turned by the resistance while keeping the shoulders and pelvis square.",
  "Anti-rotation isometric":
    "Hold the extended position against sideways cable or band tension without allowing the torso to rotate.",
  "Backward locomotion":
    "Face the implement, keep tension on it, and take controlled backward steps by driving through the feet and extending the knees.",
  "Ballistic hip hinge":
    "Hinge the hips back, then snap them forward powerfully so hip extension moves the load; the arms guide rather than lift it.",
  "Decline press":
    "Lie on a declined bench, lower the resistance toward the lower chest with control, then press it away until the elbows are extended.",
  "Diagonal press":
    "Press the resistance forward and upward along its diagonal path while keeping the ribs down and the shoulder controlled.",
  "Diagonal pull":
    "Pull the handles down and back toward the torso, driving the elbows along the machine's diagonal path before returning under control.",
  Dip: "Support your body on parallel handles, lower by bending the elbows to a comfortable depth, then press back to full support without bouncing.",
  "Downward adduction":
    "Bring the cable handles down and inward in a wide arc, squeeze the chest, then return slowly without losing shoulder control.",
  "Elbow extension":
    "Keep the upper arm mostly fixed, straighten the elbow against resistance, then return slowly without letting the shoulder take over.",
  "Elbow extension overhead":
    "Hold the upper arms beside or behind the head, bend the elbows into a controlled stretch, then straighten them without flaring excessively.",
  "Elbow extension press":
    "Lower the resistance by bending the elbows in a hybrid press-and-extension path, then drive it back up primarily by straightening the arms.",
  "Elbow flexion":
    "Keep the upper arms stable, curl the resistance by bending the elbows, squeeze at the top, then lower it under control.",
  "Elbow flexion neutral":
    "Maintain a palms-in grip, keep the upper arms steady, curl the resistance toward the shoulders, then lower slowly.",
  "Elbow flexion pronated":
    "Use a palms-down grip, keep the elbows controlled, curl the resistance upward, then lower it without bending the wrists.",
  "Elbow flexion/Supination":
    "Curl the dumbbells while rotating the palms upward, then turn the palms down for the controlled lowering phase.",
  "Frontal-plane lunge":
    "Step out to the side, sit into the stepping hip while the other leg stays longer, then push the floor away to return.",
  "Frontal-plane squat":
    "Shift into one hip and squat laterally while the opposite leg stays extended, then drive back to the center under control.",
  "Grip isometric":
    "Grip the implement as hard as needed and hold it motionless for a timed set while keeping the wrists neutral and posture tall.",
  "High horizontal press":
    "From a bench setup, lower the resistance toward the upper chest with controlled elbows, then press it back up without bouncing.",
  "High horizontal pull":
    "Pull with the elbows high and out toward shoulder level, pause briefly across the rear shoulders and upper back, then return slowly.",
  "High incline press":
    "Use a steep incline bench, lower the resistance toward the upper chest or shoulders, then press upward with a stable torso.",
  "Hip abduction":
    "Move the working leg or knees outward against resistance while keeping the pelvis level, then return slowly without swinging.",
  "Hip adduction":
    "Draw the working leg inward toward the midline against resistance while keeping the pelvis stable, then return under control.",
  "Hip extension":
    "Drive the hips into extension by squeezing the glutes, finish with the pelvis controlled, then return without overextending the lower back.",
  "Hip flexion/posterior tilt":
    "Raise the legs while curling the pelvis toward the ribs, avoiding a loose swing or simply lifting from the hips.",
  "Hip hinge":
    "Brace your trunk, push the hips back while keeping the load close, then stand by driving the hips forward without rounding the back.",
  "Hip hinge/Knee extension":
    "Start over the implement with a braced torso, push through the floor while extending the knees and hips, then lower it under control.",
  "Hip hinge/Spinal extension":
    "Hinge forward from the hips with a braced trunk, then extend back to a strong neutral position without hyperextending the spine.",
  "Hip-dominant press":
    "Use the specified foot position, lower the platform through a controlled hip and knee bend, then press it away without lifting the pelvis.",
  "Hip-dominant squat":
    "Sit the hips back and down with a braced torso, reach a controlled depth, then drive through the whole foot to stand.",
  "Horizontal abduction":
    "With soft elbows, sweep the arms out and back until they align with the torso, then return slowly without shrugging.",
  "Horizontal adduction":
    "Keep a slight elbow bend and bring the arms together in a wide hugging arc, then open them under control to a comfortable stretch.",
  "Horizontal adduction press":
    "Press the resistance forward and across the torso, actively bringing the upper arm toward the midline before returning slowly.",
  "Horizontal locomotion":
    "Lean into or attach to the sled, brace the torso, and drive it over a fixed distance with strong, controlled steps.",
  "Horizontal press":
    "From a stable chest-press position, lower the resistance toward the chest with control, then press it away until the arms are extended.",
  "Horizontal pull":
    "Brace the torso and pull the resistance toward the body by driving the elbows back, then return until the shoulder blades can protract naturally.",
  "Horizontal pull/Anti-rotation":
    "Hold a rigid plank while rowing one weight toward the ribs, keeping the hips and shoulders square before changing sides.",
  "Incline press":
    "Lie on an inclined bench, lower the resistance toward the upper chest, then press upward while keeping the shoulders stable.",
  "Knee extension":
    "Straighten the knee against resistance, squeeze the quadriceps at the top, then return slowly through a comfortable range.",
  "Knee flexion":
    "Keep the hips stable and curl the heel toward the body by bending the knee, then lengthen the leg under control.",
  "Knee flexion/Hip extension":
    "Keep the hips extended while bending the knees to pull the body or pad, then lower slowly without losing trunk position.",
  "Knee-dominant press":
    "Place the feet as specified, lower with deep controlled knee flexion, then press the platform away while keeping the feet planted.",
  "Knee-dominant squat":
    "Let the knees travel forward as you squat down with the heels planted, then drive through the feet to stand with a braced torso.",
  "Lateral anti-flexion":
    "Hold the body in a straight side-on line and resist letting the hips drop or the torso bend toward the floor.",
  "Loaded carry":
    "Secure the load in the stated position and walk a consistent distance with short controlled steps, a braced trunk, and tall posture.",
  "Loaded carry/Anti-lateral flexion":
    "Carry the load on one side while staying upright and resisting any sideways lean; repeat the same distance on both sides.",
  "Partial hip extension":
    "Work through the upper portion of hip extension, keeping continuous glute tension and avoiding excessive lower-back arching.",
  "Partial hip hinge":
    "Lift from the elevated start by extending the hips with a braced torso, then return the bar to the supports under control.",
  "Plantar flexion bent-knee":
    "Keep the knees bent, lower the heels into a controlled stretch, then push through the balls of the feet to rise as high as possible.",
  "Plantar flexion straight-knee":
    "Keep the knees nearly straight, lower the heels into a controlled stretch, then rise onto the balls of the feet without bouncing.",
  "Posterior pelvic tilt":
    "Curl the pelvis toward the ribs to lift the hips, then lower slowly without relying on momentum from the legs.",
  "Posterior pelvic tilt/Hip flexion":
    "Raise the knees or feet and finish by curling the pelvis upward, then lower under control without swinging.",
  "Rotation/Anti-rotation":
    "Move the cable diagonally across the body with controlled trunk rotation, then resist being pulled out of position on the return.",
  "Scapular elevation":
    "Keep the arms long and lift the shoulders straight upward toward the ears, pause, then lower them fully without rolling.",
  "Scapular elevation/upward rotation":
    "Keep the arms overhead and elevate the shoulder blades toward the ears, then lower them while maintaining stable elbows and ribs.",
  "Scapular retraction":
    "Keep the chest supported and arms mostly straight while squeezing the shoulder blades back, then let them move forward under control.",
  "Scapular upward rotation":
    "Raise the arms in a Y-shaped path while allowing the shoulder blades to rotate upward, then lower slowly without shrugging aggressively.",
  "Shoulder abduction":
    "Raise the arms out to the sides with soft elbows until roughly shoulder height, then lower slowly without swinging the torso.",
  "Shoulder abduction/Overhead raise":
    "Raise the arms in a wide arc from the sides toward overhead, controlling the shoulder blades and avoiding body momentum.",
  "Shoulder extension":
    "Keep the elbows nearly fixed and pull the resistance from overhead down toward the hips, then return into a controlled stretch.",
  "Shoulder flexion":
    "Raise the resistance forward to about shoulder height with soft elbows, then lower it slowly without leaning back.",
  "Spinal extension":
    "From the supported hinge position, extend the torso to a neutral line, then lower under control without hyperextending at the top.",
  "Spinal flexion":
    "Shorten the distance between the ribs and pelvis by curling the spine against resistance, then return slowly without pulling with the arms.",
  "Spinal flexion/Hip flexion":
    "Curl the torso upward through a controlled range while the hips assist, then lower vertebra by vertebra without bouncing.",
  Squat:
    "Sit down between the hips with the feet planted and torso braced, reach a controlled depth, then drive through the floor to stand.",
  "Squat from pins":
    "Set the bar on safety pins near the bottom position, brace before each repetition, then stand from a dead stop and return carefully.",
  "Staggered hip hinge":
    "Use the exercise's staggered stance, brace the trunk, and extend the hips to lift the bar while keeping the load balanced and controlled.",
  "Unilateral hip extension":
    "Drive through one foot to extend the working hip while keeping the pelvis level, then lower under control before changing sides.",
  "Unilateral hip hinge":
    "Balance on the working leg, reach the hips back while keeping the pelvis square, then stand by extending that hip.",
  "Unilateral knee-dominant press":
    "Use one leg to lower the platform through a controlled knee bend, then press it away while keeping the foot and pelvis stable.",
  "Unilateral knee-dominant squat":
    "Balance on one leg, bend the knee to lower under control, then drive through that foot to return without the knee collapsing inward.",
  "Unilateral squat":
    "Use the specified split or single-leg stance, lower through the front hip and knee, then push through the working foot to rise.",
  "Unilateral-biased hip extension":
    "Let the front or working leg produce most of the force as you extend the hips, keeping the pelvis level and the assisting foot light.",
  "Unilateral-biased hip hinge":
    "Keep most of your weight on the front leg, hinge the hips back into a hamstring stretch, then extend the hip to stand.",
  "Upward adduction":
    "Bring the cable handles upward and inward in a sweeping arc, squeeze the upper chest, then return slowly to the starting stretch.",
  "Vertical press":
    "Brace the torso, press the resistance from shoulder level to overhead, then lower it under control without excessive back arching.",
  "Vertical pull":
    "Pull the elbows down toward the sides to bring the bar or body upward, then return through a controlled full stretch.",
  "Wide-stance squat":
    "Take a wide stance with the knees tracking over the toes, squat to a controlled depth, then drive through the feet to stand.",
  "Wrist extension":
    "Support the forearms with palms down, lift the backs of the hands by extending the wrists, then lower slowly through the available range.",
  "Wrist flexion":
    "Support or stabilize the forearms, curl the palms toward you by flexing the wrists, then lower slowly into a controlled stretch.",
  "Wrist flexion/extension":
    "Wind the roller by alternating controlled wrist flexion and extension, then reverse it without letting the weight free-fall.",
};

const exactDetails = {
  "Barbell Bench Press":
    "Lie on a flat bench with your eyes under the bar, plant your feet, lower the bar to the mid-chest, and press it back above the shoulders.",
  "Dumbbell Bench Press":
    "Lie on a flat bench with a dumbbell in each hand, lower them beside the chest, then press them upward while keeping the shoulders controlled.",
  "Machine Chest Press":
    "Adjust the seat so the handles align with the mid-chest, press them forward, then return until the chest is comfortably stretched.",
  "Smith Machine Bench Press":
    "Position the bench so the fixed bar reaches the mid-chest, lower it under control, then press straight up along the rails.",
  "Chest Dip (forward lean)":
    "Lean the torso forward on parallel bars, let the elbows bend as the chest lowers between the handles, then press back up.",
  "Push-Up":
    "Start in a straight high-plank position, lower the chest between the hands, then push the floor away without letting the hips sag.",
  "Weighted Push-Up":
    "Perform a strict push-up with a securely placed plate, vest, or band adding resistance while keeping the body rigid.",
  "Pec Deck Fly":
    "Sit with the upper arms supported by the machine pads, bring the arms together in front of the chest, then open them slowly.",
  "Svend Press / Plate Press":
    "Squeeze one or two plates between the palms at chest height, press them straight forward while maintaining inward pressure, then return.",
  "Wide-Grip Lat Pulldown":
    "Sit under the cable, take a wide overhand grip, pull the bar toward the upper chest by driving the elbows down, then return slowly.",
  "Neutral-Grip Lat Pulldown":
    "Use parallel handles, keep the torso mostly upright, pull the elbows toward the ribs, then allow a controlled overhead stretch.",
  "Close Supinated Lat Pulldown":
    "Take a close palms-up grip, pull the bar toward the upper chest with the elbows close, then extend the arms under control.",
  "Pull-Up (pronated)":
    "Hang from the bar with palms facing away, pull the elbows down until the chin clears the bar, then lower to a full controlled hang.",
  "Chin-Up (supinated)":
    "Hang with palms facing you, pull the chest toward the bar using the back and arms, then lower without dropping.",
  "Assisted Pull-Up":
    "Use the machine platform or knee pad to reduce bodyweight, perform a full pull-up, and control the return to straight arms.",
  "Straight-Arm Cable Pulldown":
    "Stand facing a high cable with nearly straight elbows, sweep the handle down to the thighs, then return overhead without bending the arms much.",
  "Machine Pullover":
    "Secure the torso in the pullover machine, drive the arm pad or handles from overhead toward the ribs, then return into a controlled stretch.",
  "Barbell Bent-Over Row":
    "Hinge until the torso is inclined, brace firmly, pull the bar toward the lower ribs, then lower it without changing torso angle.",
  "Pendlay Row":
    "Start each repetition with the bar motionless on the floor, keep the torso near horizontal, pull to the lower chest, then reset.",
  "Chest-Supported T-Bar Row":
    "Lie against the chest pad, pull the T-bar handles toward the ribs, squeeze the upper back, then lower until the arms are long.",
  "T-Bar Row (unsupported)":
    "Hinge over the T-bar with a braced trunk, row the handle toward the abdomen, then lower without letting the back round.",
  "Seated Cable Row (neutral)":
    "Sit tall with a neutral handle, pull it toward the lower ribs while driving the elbows back, then reach forward under control.",
  "One-Arm Dumbbell Row":
    "Support yourself on a bench, pull one dumbbell toward the hip without twisting the torso, then lower into a full stretch.",
  "Machine High Row":
    "Sit against the pad and pull the high handles down and back toward the upper ribs, then return until the arms are extended.",
  "Inverted Row":
    "Hang beneath a fixed bar with the body straight, pull the chest to the bar, then lower while keeping the hips from sagging.",
  "Face Pull":
    "Set a rope near face height, pull it toward the forehead while spreading the hands and rotating the shoulders outward, then return slowly.",
  "Reverse Pec Deck":
    "Face the machine pad, keep the elbows slightly bent, sweep the handles backward until the arms align with the torso, then return slowly.",
  "Barbell Shrug":
    "Stand tall holding the bar, elevate the shoulders straight toward the ears, pause briefly, then lower them fully without rolling.",
  "Farmer Carry":
    "Hold heavy implements at both sides and walk with short controlled steps, strong grip, tall posture, and minimal side-to-side sway.",
  "Prone Y-Raise":
    "Lie face down on a bench and raise light weights in a Y shape with thumbs up, letting the shoulder blades rotate upward.",
  "Standing Barbell Overhead Press":
    "Stand with the bar at the upper chest, brace the glutes and abdomen, press it overhead, then lower it to the shoulders.",
  "Seated Dumbbell Shoulder Press":
    "Sit against a bench with dumbbells at shoulder height, press them overhead, then lower them under control without overarching.",
  "Arnold Press":
    "Start seated with palms facing you in front of the shoulders, rotate the palms outward as you press overhead, then reverse the motion.",
  "Upright Row (wide grip)":
    "Use a wide grip and pull the bar or cable upward with the elbows leading until the upper arms approach shoulder height, then lower slowly.",
  "Barbell Curl":
    "Stand with a palms-up grip, keep the upper arms close to the torso, curl the bar toward the shoulders, then lower without swinging.",
  "Incline Dumbbell Curl":
    "Lie back on an incline bench with the arms hanging behind the torso, curl the dumbbells without moving the elbows forward, then lower fully.",
  "Preacher Curl":
    "Brace the upper arms on the preacher pad, curl the resistance toward the shoulders, then lower slowly without lifting the arms from the pad.",
  "Bayesian Cable Curl":
    "Face away from a low cable with the working arm slightly behind the torso, curl the handle while keeping the shoulder fixed, then lower slowly.",
  "Spider Curl":
    "Lie chest-down on an incline bench with the arms hanging vertically, curl the weights without swinging, then lower to straight elbows.",
  "Cable Triceps Pushdown":
    "Stand at a high cable with the elbows pinned near the ribs, push the handle down until the arms are straight, then return slowly.",
  "Rope Triceps Pushdown":
    "Keep the elbows fixed at your sides, press the rope down and separate its ends near lockout, then return under control.",
  "Overhead Cable Triceps Extension":
    "Face away from the cable with the upper arms beside the head, bend the elbows into a stretch, then straighten them overhead.",
  "EZ-Bar Skull Crusher":
    "Lie on a bench with the upper arms angled slightly back, bend the elbows to lower the EZ bar behind the forehead, then extend them.",
  "Bench Dip (upright)":
    "Place the hands on a bench behind you, keep the torso close to it, bend the elbows to lower, then press back up through the palms.",
  "High-Bar Back Squat":
    "Place the bar on the upper traps, brace, squat down between the hips with the knees tracking over the toes, then stand.",
  "Low-Bar Back Squat":
    "Set the bar across the rear shoulders, hinge slightly as you squat to depth, then drive the hips and chest up together.",
  "Front Squat":
    "Hold the bar on the front shoulders with elbows high, squat between the hips while staying upright, then drive to standing.",
  "Hack Squat":
    "Set the shoulders and back against the machine, lower the sled through a deep controlled knee bend, then press through the platform.",
  "Pendulum Squat":
    "Brace against the machine pad, ride the platform's arc into a deep squat, then extend the knees and hips without bouncing.",
  "Bulgarian Split Squat":
    "Place the rear foot on a bench, lower the back knee while loading the front leg, then drive through the front foot to rise.",
  "Walking Lunge":
    "Step forward into a controlled lunge, lower the rear knee, then push through the front foot and continue into the next step.",
  "Step-Up":
    "Place one whole foot on a box, drive through that leg to stand on it, then lower slowly without pushing excessively from the floor leg.",
  "Romanian Deadlift":
    "Start standing with the load, keep soft knees, push the hips back until the hamstrings are stretched, then drive the hips forward.",
  "Stiff-Leg Deadlift":
    "Use only a slight knee bend, hinge the hips back as the bar travels down the legs, then stand by extending the hips.",
  "Conventional Deadlift":
    "Stand with the bar over mid-foot, brace, push the floor away to lift it while keeping it close, then return it under control.",
  "Sumo Deadlift":
    "Take a wide stance with hands inside the knees, brace and push the floor apart, then extend the knees and hips to stand.",
  "Trap-Bar Deadlift":
    "Stand inside the trap bar, brace, push through the floor to extend the knees and hips, then lower the handles with control.",
  "Barbell Hip Thrust":
    "Rest the upper back on a bench with the bar across the hips, lower the pelvis, then drive the hips up until the torso is level.",
  "Glute Bridge":
    "Lie on the floor with knees bent, press through the feet to lift the hips, squeeze the glutes, then lower without overarching.",
  "Cable Pull-Through":
    "Face away from a low cable with the rope between the legs, hinge back, then drive the hips forward to stand tall.",
  "Seated Leg Curl":
    "Adjust the machine so the knee aligns with its pivot, curl the pad down and back, then return slowly into a hamstring stretch.",
  "Nordic Hamstring Curl":
    "Anchor the ankles, keep the hips extended, lower the body forward as slowly as possible, then use the hamstrings to return or assist with the hands.",
  "Copenhagen Adduction":
    "Support the upper leg on a bench in a side-plank position, lift the lower leg toward it, and keep the hips elevated and aligned.",
  "Standing Calf Raise":
    "Stand in the machine with knees nearly straight, lower the heels into a full stretch, then rise as high as possible without bouncing.",
  "Seated Calf Raise":
    "Sit with the knees bent under the thigh pad, lower the heels into a stretch, then press through the balls of the feet.",
  "Cable Crunch":
    "Kneel below a high cable, hold the rope near the head, curl the ribs toward the pelvis, then return without pulling with the arms.",
  "Hanging Leg Raise":
    "Hang from a bar, raise the legs under control, and finish by curling the pelvis toward the ribs rather than only flexing the hips.",
  "Reverse Crunch":
    "Lie on your back with the knees bent, curl the pelvis off the floor toward the ribs, then lower slowly without swinging the legs.",
  "Ab Wheel Rollout":
    "Start kneeling with the wheel below the shoulders, roll forward while keeping the trunk braced, then pull back without letting the lower back sag.",
  Plank:
    "Support yourself on the forearms and toes, squeeze the glutes and abdomen, and hold a straight body line without letting the hips drop.",
  "Pallof Press":
    "Stand side-on to a cable or band, press the handle away from the chest, and resist being rotated toward the anchor.",
  "Side Plank":
    "Support the body on one forearm and the side of the feet, lift the hips into a straight line, and hold without rotating.",
};

const usefulNote = (note) => {
  if (!note) return "";
  const usefulClauses = note
    .split(/;\s*/)
    .filter(
      (clause) =>
        !/\bECT\b|score assumes|score represents|counted fractionally|direct .* credit|tracked muscle category|^one (working )?set is/i.test(
          clause,
        ),
    );
  const result = usefulClauses.join("; ").trim();
  if (!result) return "";
  return result.endsWith(".") ? result : `${result}.`;
};

const readablePattern = (pattern) =>
  pattern.replaceAll("/", " and ").toLowerCase();

const readableEquipment = (equipment) =>
  equipment
    .replaceAll("/", " or ")
    .toLowerCase()
    .replaceAll("ez bar", "EZ bar")
    .replaceAll("ghd", "GHD")
    .replaceAll("trx", "TRX")
    .replaceAll("t-bar", "T-bar");

export const describeExercise = (exercise) => {
  const action =
    exactDetails[exercise.name] ?? actionByPattern[exercise.movement_pattern];
  if (!action) {
    throw new Error(
      `${exercise.exercise_id} has no description rule for ${exercise.movement_pattern}.`,
    );
  }

  const pattern = readablePattern(exercise.movement_pattern);
  const article = /^[aeiou]/i.test(pattern) ? "an" : "a";
  const introduction = `${exercise.name} is ${article} ${pattern} exercise using ${readableEquipment(exercise.equipment)}.`;
  const detail = usefulNote(exercise.notes);
  return [introduction, action, detail].filter(Boolean).join(" ");
};

export const descriptionPatternCount = Object.keys(actionByPattern).length;
