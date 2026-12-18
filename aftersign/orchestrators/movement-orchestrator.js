// Coordinates movement and camera state through main.js-owned runtime dependencies.
// The model primitives remain injected so this module does not own the served state graph.
export const createMovementOrchestrator = ({
  state,
  MOVEMENT,
  DEFAULT_KIOSK_CAMERA_RIG,
  normalizeMoveInput,
  createPlayerMovementState,
  stepPlayerMovementModel,
  stepPlayerMovementFixedUpdate,
  stepKioskCameraRigModel,
  createKioskCameraRigState,
  MOBILE_MOVE_PAD,
  checkMobileMovePadFeel,
  checkPlayerMovementFeel,
  createMobileInputController,
  markStateDirty,
  publishState,
  clone,
}) => {
  let mobileMovePadController = null;

  const setMoveInput = (x, z, source = "script") => {
    state.movement.input = normalizeMoveInput(x, z, source, MOVEMENT);
    publishState();
  };

  const syncMobileMovePad = () => {
    if (!mobileMovePadController) {
      return;
    }
    state.movement.mobilePad = mobileMovePadController.snapshot();
    markStateDirty();
  };

  // `source` reuses the existing "touch" literal from MovementInputSource
  // (aftersign/src/playerMovementFeel.ts) instead of introducing a new
  // "touch-pad" string — Soren's nit on PR #1029. main.js is plain JS so a
  // contract-drift would slip past typecheck; keep the union honest here.
  const setMobileMovePadInput = (x, z, source = "touch") => {
    setMoveInput(x, z, source);
    syncMobileMovePad();
    publishState();
  };

  const stepMovement = (dt = MOVEMENT.fixedStepSeconds) => {
    const movementState = createPlayerMovementState({
      x: state.player.x,
      z: state.player.z,
      facingRadians: state.player.facingRadians,
      input: state.movement.input,
      velocityX: state.movement.velocityX,
      velocityZ: state.movement.velocityZ,
      lastStepMs: state.movement.lastStepMs,
      lastVelocityMetersPerSecond: state.movement.lastVelocityMetersPerSecond,
    });
    const result = stepPlayerMovementModel(movementState, dt, MOVEMENT);
    state.player.x = result.state.x;
    state.player.z = result.state.z;
    state.player.facingRadians = result.state.facingRadians;
    state.movement.velocityX = result.state.velocityX;
    state.movement.velocityZ = result.state.velocityZ;
    state.movement.lastStepMs = result.state.lastStepMs;
    state.movement.lastVelocityMetersPerSecond = result.state.lastVelocityMetersPerSecond;
    // Legacy single-step wrapper: by construction we ran exactly one
    // fixed step this call. Deriving from `lastStepMs > 0` was cosmetic
    // (a duration masquerading as a count) — happened to yield 1 for
    // any real step, 0 only if a caller passed dt=0. Set the count
    // directly so the field reads intent-first.
    state.movement.fixedStepsLastFrame = 1;
    state.movement.droppedStepMs = 0;
  };

  let movementAccumulator = 0;

  const stepMovementFixed = (frameDt = MOVEMENT.fixedStepSeconds) => {
    const movementState = createPlayerMovementState({
      x: state.player.x,
      z: state.player.z,
      facingRadians: state.player.facingRadians,
      input: state.movement.input,
      velocityX: state.movement.velocityX,
      velocityZ: state.movement.velocityZ,
      lastStepMs: state.movement.lastStepMs,
      lastVelocityMetersPerSecond: state.movement.lastVelocityMetersPerSecond,
    });
    const result = stepPlayerMovementFixedUpdate(movementState, movementAccumulator, frameDt, MOVEMENT);
    state.player.x = result.state.x;
    state.player.z = result.state.z;
    state.player.facingRadians = result.state.facingRadians;
    state.movement.velocityX = result.state.velocityX;
    state.movement.velocityZ = result.state.velocityZ;
    state.movement.lastStepMs = result.state.lastStepMs;
    state.movement.lastVelocityMetersPerSecond = result.state.lastVelocityMetersPerSecond;
    state.movement.fixedStepsLastFrame = result.steps;
    state.movement.droppedStepMs = result.droppedSeconds * 1000;
    movementAccumulator = result.remainderSeconds;
    return result;
  };

  const cameraRigInput = (dtSeconds = MOVEMENT.fixedStepSeconds) => ({
    playerX: state.player.x,
    playerZ: state.player.z,
    facingRadians: state.player.facingRadians,
    velocityX: state.movement.velocityX,
    velocityZ: state.movement.velocityZ,
    dtSeconds,
  });

  const stepCameraRig = (dtSeconds = MOVEMENT.fixedStepSeconds) => {
    state.cameraRig = state.cameraRig
      ? stepKioskCameraRigModel(state.cameraRig, cameraRigInput(dtSeconds), DEFAULT_KIOSK_CAMERA_RIG)
      : createKioskCameraRigState(cameraRigInput(dtSeconds), DEFAULT_KIOSK_CAMERA_RIG);
    markStateDirty();
    publishState();
    return clone(state.cameraRig);
  };

  const assertFeelContract = () => {
    checkMobileMovePadFeel(MOBILE_MOVE_PAD);
    return checkPlayerMovementFeel(MOVEMENT);
  };

  // Moved from resetSliceSave: clears the movement lane and the camera rig
  // so a fresh slice starts at rest.
  const resetMovementState = () => {
    state.movement.input = { x: 0, z: 0, source: "none", active: false };
    state.movement.velocityX = 0;
    state.movement.velocityZ = 0;
    state.movement.lastStepMs = 0;
    state.movement.lastVelocityMetersPerSecond = 0;
    state.movement.fixedStepsLastFrame = 0;
    state.movement.droppedStepMs = 0;
    state.movement.mobilePad = mobileMovePadController
      ? mobileMovePadController.snapshot()
      : {
          active: false,
          input: { x: 0, z: 0, knobX: 0, knobY: 0, magnitude: 0 },
          feel: { ...MOBILE_MOVE_PAD },
        };
    movementAccumulator = 0;
    state.cameraRig = null;
  };

  const attachMobileMovePad = ({ root, knob }) => {
    mobileMovePadController = createMobileInputController({
      root,
      knob,
      onInput: setMobileMovePadInput,
      feel: MOBILE_MOVE_PAD,
    });
    syncMobileMovePad();
  };

  const pressedKeys = new Set();
  const syncKeyboardInput = () => {
    const x = Number(pressedKeys.has("KeyD") || pressedKeys.has("ArrowRight")) - Number(pressedKeys.has("KeyA") || pressedKeys.has("ArrowLeft"));
    const z = Number(pressedKeys.has("KeyS") || pressedKeys.has("ArrowDown")) - Number(pressedKeys.has("KeyW") || pressedKeys.has("ArrowUp"));
    setMoveInput(x, z, x || z ? "keyboard" : "none");
  };

  const attachKeyboardInput = (target) => {
    target.addEventListener("keydown", (event) => {
      pressedKeys.add(event.code);
      syncKeyboardInput();
    });
    target.addEventListener("keyup", (event) => {
      pressedKeys.delete(event.code);
      syncKeyboardInput();
    });
  };

  return {
    setMoveInput,
    assertFeelContract,
    resetMovementState,
    attachMobileMovePad,
    attachKeyboardInput,
    stepMovement,
    stepMovementFixed,
    stepCameraRig,
  };
};
