export const MCONTINUE_BEATS = Object.freeze({
  RECOGNITION: "io-return-recognition",
  RETURN_TONE: "return-tone-choice",
  NEXT_JOB: "io-next-job",
});

export const MCONTINUE_SCENE_ID = "io-return";

export const sceneIdForMcontinueBeat = (beat) => (
  Object.values(MCONTINUE_BEATS).includes(beat) ? MCONTINUE_SCENE_ID : null
);

export const MCONTINUE_TRANSITIONS = Object.freeze({
  [MCONTINUE_BEATS.RECOGNITION]: MCONTINUE_BEATS.RETURN_TONE,
  [MCONTINUE_BEATS.RETURN_TONE]: MCONTINUE_BEATS.NEXT_JOB,
});

export const mcontinueNextBeat = (beat) => MCONTINUE_TRANSITIONS[beat] ?? null;
