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
  markStateDirty,
  publishState,
  clone,
  getMobileMovePadController,
}) => {
  const setMoveInput = (x, z, source = "script") => {
    state.movement.input = normalizeMoveInput(x, z, source, MOVEMENT);
    publishState();
  };

  const syncMobileMovePad = () => {
    const mobileMovePadController = getMobileMovePadController();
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

  return {
    setMoveInput,
    setMobileMovePadInput,
    syncMobileMovePad,
    resetMovementAccumulator: () => {
      movementAccumulator = 0;
    },
    stepMovement,
    stepMovementFixed,
    stepCameraRig,
  };
};
