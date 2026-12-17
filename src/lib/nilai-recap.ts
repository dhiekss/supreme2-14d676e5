type RecapObjective = { id: string; bobot: number | null };

// Keep the displayed recap and Excel export on the same existing weighted formula.
export function finalGrade(studentId: string, objectives: RecapObjective[], values: Record<string, string>) {
  const totalWeight = objectives.reduce((sum, objective) => sum + Number(objective.bobot ?? 0), 0);
  let weighted = 0;
  let hasGrade = false;
  for (const objective of objectives) {
    const raw = values[`${studentId}:${objective.id}`];
    if (raw !== undefined && raw !== "" && Number.isFinite(Number(raw))) {
      weighted += Number(raw) * Number(objective.bobot ?? 0);
      hasGrade = true;
    }
  }
  const score = hasGrade && totalWeight > 0 ? weighted / totalWeight : null;
  const predicate = score === null ? "" : score >= 90 ? "A" : score >= 80 ? "B" : score >= 75 ? "C" : "D";
  return { score, predicate };
}