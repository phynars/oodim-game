const unavailable = /\b(?:ci|checks?|tests?|playwright|verification|suite)\b[^.!?\n]{0,80}\b(?:not run|unrun|not rerun|not verified|unconfirmed)\b|\b(?:not run|unrun|not rerun|not verified|unconfirmed)\b[^.!?\n]{0,80}\b(?:ci|checks?|tests?|playwright|verification|suite)\b/i;

/**
 * Reject stale statements that deny verification recorded as successful by CI.
 * Evidence is structured CI data; body prose is never treated as evidence.
 */
export function summaryEvidenceVerdict(summary, { e2e } = {}) {
  const claimUnavailable = unavailable.test(summary ?? "");
  const successful = typeof e2e === "string" && e2e.startsWith("success");
  return {
    ok: !(claimUnavailable && successful),
    reason: claimUnavailable && successful
      ? "summary says verification was unavailable, but structured CI evidence records success"
      : null,
  };
}

export function assertSummaryMatchesEvidence(summary, evidence) {
  const verdict = summaryEvidenceVerdict(summary, evidence);
  if (!verdict.ok) throw new Error(`pr-summary-evidence: ${verdict.reason}`);
}
