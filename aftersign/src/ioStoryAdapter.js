/**
 * Compatibility boundary between the served AFTERSIGN runtime and legacy
 * Io-story modules. Legacy ownership remains unchanged; main.js consumes this
 * local surface instead.
 */

export { chooseIoReturningSessionLine } from "../../packages/aftersign/src/ioReturningSession";
export { getIoReturningSessionRecognitionLines } from "../../apps/web/src/aftersign/ioReturningSessionLines.ts";
export {
  buildIoContinueBeats,
  IO_RETURN_TONE_OPTIONS,
} from "../../apps/web/src/aftersign/story/ioContinueBeats.ts";
export { renderJobAcceptedAcknowledgement } from "../../apps/web/src/aftersign/aftersignJobAcceptedRender.ts";
export { stampIoSecondPacketPointer } from "../../apps/web/src/aftersign/ioSecondPacketPointerRender.ts";
export { aftersignRouteOutcomeLine } from "../../apps/web/src/aftersign/aftersignRouteOutcomeCopy.js";
export { aftersignDeliveryCompleteLine } from "../../apps/web/src/aftersign/aftersignDeliveryCompleteCopy.js";
export {
  aftersignPacketRecallLine,
  aftersignPacketRecallToken,
} from "../../apps/web/src/aftersign/aftersignPacketRecallCopy.js";
export { stampPacketRecallLine } from "../../apps/web/src/aftersign/aftersignPacketRecallRender.ts";
