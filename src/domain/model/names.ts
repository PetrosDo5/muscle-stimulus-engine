const muscleNames: Record<string, string> = {
  Chest_Mid: "Mid chest",
  Chest_Upper: "Upper chest",
  Chest_Lower: "Lower chest",
  Lats: "Lats",
  Upper_Back: "Upper back",
  Rhomboids: "Rhomboids",
  Traps_Upper: "Upper traps",
  Traps_MidLower: "Mid & lower traps",
  Delts_Front: "Front delts",
  Delts_Side: "Side delts",
  Delts_Rear: "Rear delts",
  Biceps: "Biceps",
  Brachialis_Forearms: "Brachialis & forearms",
  Triceps: "Triceps",
  Quads: "Quads",
  Hamstrings: "Hamstrings",
  Glutes: "Glutes",
  Adductors: "Adductors",
  Calves_Gastroc: "Gastrocnemius",
  Calves_Soleus: "Soleus",
  Abs: "Abs",
  Spinal_Erectors: "Spinal erectors",
};

export function getMuscleName(muscleId: string): string {
  return muscleNames[muscleId] ?? muscleId.replaceAll("_", " ");
}
