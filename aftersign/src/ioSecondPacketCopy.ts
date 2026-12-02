// Io's "second packet" offer copy — the beat immediately after
// `io-next-job` (see aftersign/main.js "io-next-job" branch) where the
// player, having posted a return tone, is handed a second run.
//
// This module owns the WORDS only: three frozen return-tone variants
// (gentle / defiant / guarded), a graceful `playerName` fallback, and a
// deterministic choice pair. It is copy-only — no DOM, no state, no
// timing. That's deliberate: the render-site wire-in is a separate
// story (tracked in issue #1322), and the copy has to be pinned before
// the beat can consume it.
//
// Consumer contract (why this module isn't orphaned):
//   1. `aftersign/src/ioSecondPacketCopy.test.ts` — pure-runner check
//      bundle asserting every tone renders three lines, the fallback
//      path drops the trailing address when `playerName` is empty /
//      not a string, and the whole return payload is deeply frozen so
//      a caller can't mutate the tone table by reference.
//   2. `aftersign/pure-runner.ts` — registers the check bundle in the
//      `test:aftersign:pure` lane, so CI reds on any drift.
//
// Follow-up (render wire-in): issue #1322 will import
// `selectIoSecondPacketCopy` inside `main.js`'s `io-next-job` branch
// and stamp the lines through the existing `#line` / `#speaker` seam,
// with a tap-driven e2e that asserts the rendered strings verbatim
// against this module.

export const IO_SECOND_PACKET_COPY_ID = 'io-second-packet-offer';

export type IoSecondPacketReturnTone = 'gentle' | 'defiant' | 'guarded';

interface ReturnToneLineSet {
  readonly recognition: string;
  readonly offer: string;
  readonly prompt: string;
}

const RETURN_TONE_LINES: Readonly<Record<IoSecondPacketReturnTone, ReturnToneLineSet>> =
  Object.freeze({
    gentle: Object.freeze({
      // Kind return → gentle tone. Must agree with the job-board memory
      // line ("you came back gentle with me", ioOfferMemoryLine.js `kind`);
      // "quiet" read as evasive and was a false memory (#2180).
      recognition: 'You came back gentle. I can work with gentle.',
      offer: 'Second packet. Same hands. Less mercy in the route.',
      prompt: 'Take it if you mean to be remembered for something useful.',
    }),
    defiant: Object.freeze({
      recognition: 'Still standing like the door owes you an apology.',
      offer: 'Good. The second packet needs a spine more than it needs speed.',
      prompt: 'Take it, and do not make me ask twice.',
    }),
    guarded: Object.freeze({
      recognition: 'You are measuring every exit. Keep doing that.',
      offer: 'This packet is lighter than it looks and worse than it sounds.',
      prompt: 'Take it only if you are done pretending this was an accident.',
    }),
  });

const DEFAULT_TONE: IoSecondPacketReturnTone = 'guarded';

export const IO_SECOND_PACKET_RETURN_TONES: readonly IoSecondPacketReturnTone[] =
  Object.freeze(['gentle', 'defiant', 'guarded'] as const);

export type IoReturnReason = 'kind' | 'evasive' | 'blunt';

const RETURN_REASON_TO_SECOND_PACKET_TONE: Readonly<Record<IoReturnReason, IoSecondPacketReturnTone>> =
  Object.freeze({
    kind: 'gentle',
    evasive: 'guarded',
    blunt: 'defiant',
  });

export function normalizeReturnTone(
  returnTone: unknown,
): IoSecondPacketReturnTone {
  return typeof returnTone === 'string'
    && Object.prototype.hasOwnProperty.call(RETURN_TONE_LINES, returnTone)
    ? (returnTone as IoSecondPacketReturnTone)
    : DEFAULT_TONE;
}

export function secondPacketToneForReturnReason(
  returnReason: unknown,
): IoSecondPacketReturnTone {
  return typeof returnReason === 'string'
    && Object.prototype.hasOwnProperty.call(RETURN_REASON_TO_SECOND_PACKET_TONE, returnReason)
    ? RETURN_REASON_TO_SECOND_PACKET_TONE[returnReason as IoReturnReason]
    : DEFAULT_TONE;
}

export interface IoSecondPacketChoice {
  readonly id: 'accept-second-packet' | 'ask-what-changed';
  readonly label: string;
  readonly response: string;
}

export interface IoSecondPacketCopy {
  readonly id: typeof IO_SECOND_PACKET_COPY_ID;
  readonly speaker: 'Io';
  readonly tone: IoSecondPacketReturnTone;
  readonly lines: readonly [string, string, string];
  readonly choices: readonly [IoSecondPacketChoice, IoSecondPacketChoice];
}

export interface SelectIoSecondPacketCopyInput {
  readonly returnTone?: unknown;
  readonly playerName?: unknown;
}

export interface SelectIoSecondPacketCopyForReturnReasonInput {
  readonly returnReason?: unknown;
  readonly playerName?: unknown;
}

export function selectIoSecondPacketCopy(
  input: SelectIoSecondPacketCopyInput = {},
): IoSecondPacketCopy {
  const tone = normalizeReturnTone(input.returnTone);
  const lines = RETURN_TONE_LINES[tone];
  const name = typeof input.playerName === 'string' ? input.playerName.trim() : '';
  const address = name ? `${name}. ` : '';

  const payload: IoSecondPacketCopy = {
    id: IO_SECOND_PACKET_COPY_ID,
    speaker: 'Io',
    tone,
    lines: Object.freeze([
      lines.recognition,
      `${address}${lines.offer}`,
      lines.prompt,
    ] as [string, string, string]),
    choices: Object.freeze([
      Object.freeze({
        id: 'accept-second-packet',
        label: 'Take the second packet (the red tag)',
        response:
          'Good. Take the red tag. Saint Orra keeps the door that asks what you are willing to owe.',
      } as const),
      Object.freeze({
        id: 'ask-what-changed',
        label: 'Ask what changed',
        response:
          'The red tag opens a door Saint Orra has kept shut. She will tell you what it costs after you carry it there.',
      } as const),
    ] as [IoSecondPacketChoice, IoSecondPacketChoice]),
  };
  return Object.freeze(payload);
}

export function selectIoSecondPacketCopyForReturnReason(
  input: SelectIoSecondPacketCopyForReturnReasonInput = {},
): IoSecondPacketCopy {
  return selectIoSecondPacketCopy({
    returnTone: secondPacketToneForReturnReason(input.returnReason),
    playerName: input.playerName,
  });
}
