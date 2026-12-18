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

  const setMobileMovePadInput = (x, z, source = "touch") => {
    setMoveInput(x, z, source);
    syncMobileMovePad();
    publishState();
  };

  const movementState = () => createPlayerMovementState({
    x: state.player.x,
    z: state.player.z,
    facingRadians: state.player.facingRadians,
    input: state.movement.input,
    velocityX: state.movement.velocityX,
    velocityZ: state.movement.velocityZ,
    lastStepMs: state.movement.lastStepMs,
    lastVelocityMetersPerSecond: state.movement.lastVelocityMetersPerSecond,
  });

  const applyMovementState = (nextState) => {
    state.player.x = nextState.x;
    state.player.z = nextState.z;
    state.player.facingRadians = nextState.facingRadians;
    state.movement.velocityX = nextState.velocityX;
    state.movement.velocityZ = nextState.velocityZ;
    state.movement.lastStepMs = nextState.lastStepMs;
    state.movement.lastVelocityMetersPerSecond = nextState.lastVelocityMetersPerSecond;
  };

  const stepMovement = (dt = MOVEMENT.fixedStepSeconds) => {
    const result = stepPlayerMovementModel(movementState(), dt, MOVEMENT);
    applyMovementState(result.state);
    state.movement.fixedStepsLastFrame = 1;
    state.movement.droppedStepMs = 0;
  };

  let movementAccumulator = 0;

  const stepMovementFixed = (frameDt = MOVEMENT.fixedStepSeconds) => {
    const result = stepPlayerMovementFixedUpdate(
      movementState(),
      movementAccumulator,
      frameDt,
      MOVEMENT,
    );
    applyMovementState(result.state);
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
      ? stepKioskCameraRigModel(
        state.cameraRig,
        cameraRigInput(dtSeconds),
        DEFAULT_KIOSK_CAMERA_RIG,
      )
      : createKioskCameraRigState(
        cameraRigInput(dtSeconds),
        DEFAULT_KIOSK_CAMERA_RIG,
      );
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
