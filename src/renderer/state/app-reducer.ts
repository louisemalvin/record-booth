import type { AppState } from '../../shared/types';

export type FinalizationState = 'idle' | 'pending' | 'succeeded' | 'failed';
export type DeviceKind = 'video' | 'audio';
export type DeviceRecoveryReason = 'disconnected' | 'stalled';
export type FaultReason =
  | 'storage-full'
  | 'output-unavailable'
  | 'recording-failed'
  | 'finalization-pending';

export interface DeviceRecoveryState {
  kind: 'device';
  device: DeviceKind;
  reason: DeviceRecoveryReason;
  finalization: FinalizationState;
}

export interface FaultState {
  kind: 'fault';
  reason: FaultReason;
  technicalMessage: string;
  finalization: 'failed';
}

export interface NoIssueState {
  kind: 'none';
  finalization: FinalizationState;
}

export type LifecycleIssue = NoIssueState | DeviceRecoveryState | FaultState;

export interface AppViewState {
  state: AppState;
  issue: LifecycleIssue;
}

export type AppAction =
  | { type: 'START_BOOTH' }
  | { type: 'BEGIN_SESSION' }
  | { type: 'START_RECORDING' }
  | { type: 'STOP_RECORDING' }
  | { type: 'WRAP_COMPLETE' }
  | { type: 'END_COMPLETE' }
  | { type: 'RECOVERY_COMPLETED' }
  | { type: 'FINALIZATION_PENDING' }
  | { type: 'FINALIZATION_SUCCEEDED' }
  | {
      type: 'DEVICE_INTERRUPTED';
      device: DeviceKind;
      reason: DeviceRecoveryReason;
    }
  | {
      type: 'FAIL';
      message: string;
      reason: FaultReason;
    };

export const initialAppViewState: AppViewState = {
  state: 'setup',
  issue: { kind: 'none', finalization: 'idle' }
};

export function faultReasonFromMessage(message: string): FaultReason {
  const normalized = message.toLowerCase();

  if (normalized.includes('enospc') || normalized.includes('no space')) {
    return 'storage-full';
  }

  if (
    normalized.includes('output folder') ||
    normalized.includes('output directory') ||
    normalized.includes('eacces') ||
    normalized.includes('eperm') ||
    normalized.includes('enoent') ||
    normalized.includes('eio') ||
    normalized.includes('enotdir') ||
    normalized.includes('eisdir') ||
    normalized.includes('erofs') ||
    normalized.includes('read-only')
  ) {
    return 'output-unavailable';
  }

  if (normalized.includes('could not be finalized') || normalized.includes('finalization timeout')) {
    return 'finalization-pending';
  }

  return 'recording-failed';
}

export function faultPresentation(reason: FaultReason): {
  heading: string;
  instruction: string;
} {
  switch (reason) {
    case 'storage-full':
      return {
        heading: 'Storage is full',
        instruction: 'Restart the booth after freeing space.'
      };
    case 'output-unavailable':
      return {
        heading: 'Output folder unavailable',
        instruction: 'Restart the booth and check the selected folder.'
      };
    case 'finalization-pending':
      return {
        heading: 'Recording could not be finalized',
        instruction: 'Restart the booth before recording another message.'
      };
    case 'recording-failed':
    default:
      return {
        heading: 'Recording failed',
        instruction: 'Restart the booth before recording another message.'
      };
  }
}

export function deviceRecoveryPresentation(recovery: DeviceRecoveryState): {
  heading: string;
  instruction: string;
} {
  if (recovery.device === 'video' && recovery.reason === 'stalled') {
    return {
      heading: 'Camera feed stopped',
      instruction: 'Reconnect the selected camera. The booth will resume automatically.'
    };
  }

  if (recovery.device === 'video') {
    return {
      heading: 'Camera disconnected',
      instruction: 'Reconnect the selected camera. The booth will resume automatically.'
    };
  }

  return {
    heading: 'Microphone disconnected',
    instruction: 'Reconnect the selected microphone. The booth will resume automatically.'
  };
}

function noIssue(finalization: FinalizationState = 'idle'): NoIssueState {
  return { kind: 'none', finalization };
}

function withFinalization(
  issue: LifecycleIssue,
  finalization: FinalizationState
): LifecycleIssue {
  if (issue.kind === 'device') {
    return { ...issue, finalization };
  }

  if (issue.kind === 'none') {
    return { kind: 'none', finalization };
  }

  return issue;
}

export function appReducer(state: AppViewState, action: AppAction): AppViewState {
  switch (action.type) {
    case 'START_BOOTH':
      return { state: 'idle', issue: noIssue() };
    case 'BEGIN_SESSION':
      return state.state === 'idle' && state.issue.kind === 'none'
        ? { state: 'ready', issue: noIssue() }
        : state;
    case 'START_RECORDING':
      return state.state === 'ready' && state.issue.kind === 'none'
        ? { state: 'recording', issue: noIssue() }
        : state;
    case 'STOP_RECORDING':
      return state.state === 'recording' && state.issue.kind !== 'fault'
        ? { state: 'wrapping', issue: withFinalization(state.issue, 'pending') }
        : state;
    case 'WRAP_COMPLETE':
      return state.state === 'wrapping' && state.issue.kind === 'none'
        ? { state: 'end', issue: state.issue }
        : state;
    case 'END_COMPLETE':
      if (state.state !== 'end') {
        return state;
      }

      if (state.issue.kind === 'none' && state.issue.finalization === 'succeeded') {
        return { state: 'idle', issue: noIssue() };
      }

      if (state.issue.kind === 'none' && state.issue.finalization === 'pending') {
        return {
          state: 'error',
          issue: {
            kind: 'fault',
            reason: 'finalization-pending',
            technicalMessage: 'Recording could not be finalized before the ending countdown completed.',
            finalization: 'failed'
          }
        };
      }

      return state;
    case 'RECOVERY_COMPLETED':
      if (state.issue.kind !== 'device' || state.issue.finalization !== 'succeeded') {
        return state;
      }

      if (state.state === 'setup') {
        return { state: 'setup', issue: noIssue() };
      }

      return state.state === 'error' ? state : { state: 'idle', issue: noIssue() };
    case 'FINALIZATION_PENDING':
      return state.issue.kind === 'fault'
        ? state
        : { ...state, issue: withFinalization(state.issue, 'pending') };
    case 'FINALIZATION_SUCCEEDED':
      return state.issue.kind === 'fault'
        ? state
        : { ...state, issue: withFinalization(state.issue, 'succeeded') };
    case 'DEVICE_INTERRUPTED': {
      if (state.issue.kind === 'fault') {
        return state;
      }

      const finalization: FinalizationState =
        state.issue.finalization === 'pending' || state.state === 'recording'
          ? 'pending'
          : 'succeeded';

      return {
        ...state,
        issue: {
          kind: 'device',
          device: action.device,
          reason: action.reason,
          finalization
        }
      };
    }
    case 'FAIL':
      if (state.issue.kind === 'fault') {
        return state;
      }

      return {
        state: 'error',
        issue: {
          kind: 'fault',
          reason: action.reason,
          technicalMessage: action.message,
          finalization: 'failed'
        }
      };
    default:
      return state;
  }
}
