// Persist the conversational evidence for follow-ups, but expose only a
// resolved frame to consumers. Old snapshots store pendingBudget in state.
export function usableIntake(intake) {
  if (intake?.ready!==true || !intake.state || intake.budgetPaused || intake.needsQuote || intake.departurePaused ||
      intake.pendingDeparture || intake.state.pendingBudget) return;
  const {start,end,starts,people,budget,goals}=intake.state;
  return {start,end,starts,people,budget,goals};
}
