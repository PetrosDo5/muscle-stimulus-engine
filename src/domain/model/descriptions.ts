export function getExerciseShortDescription(description: string) {
  const firstSentenceEnd = description.indexOf(". ");
  const actionDescription =
    firstSentenceEnd === -1
      ? description
      : description.slice(firstSentenceEnd + 2);
  const secondSentenceEnd = actionDescription.indexOf(". ");

  return secondSentenceEnd === -1
    ? actionDescription
    : actionDescription.slice(0, secondSentenceEnd + 1);
}
