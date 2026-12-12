// Privacy-preserving returning-session greeting variation. The save keeps
// only one of these four coarse UTC day periods, never a timestamp.
export const IO_LAST_SEEN_BUCKETS = ["night", "morning", "afternoon", "evening"];

export const lastSeenBucketForDate = (date = new Date()) => {
  const hour = date.getUTCHours();
  if (hour < 6) return "night";
  if (hour < 12) return "morning";
  if (hour < 18) return "afternoon";
  return "evening";
};

export const coerceLastSeenBucket = (value) =>
  IO_LAST_SEEN_BUCKETS.includes(value) ? value : null;

export const IO_RETURN_GREETING_BY_BUCKET = {
  night: { id: "night-return", line: "Night kept the kiosk lit. You found it again." },
  morning: { id: "morning-return", line: "Morning found you back at the kiosk. I noticed." },
  afternoon: { id: "afternoon-return", line: "The afternoon shifted. You returned before it settled." },
  evening: { id: "evening-return", line: "Evening again. The kiosk kept your place." },
};

export const selectIoReturnGreeting = (lastSeenBucket) => {
  const bucket = coerceLastSeenBucket(lastSeenBucket);
  return bucket ? IO_RETURN_GREETING_BY_BUCKET[bucket] : null;
};
