import type { AppState } from '../../shared/types';

export interface AppViewState {
  state: AppState;
  errorMessage: string | null;
  errorHeading: string | null;
  errorInstruction: string | null;
}

export type AppAction =
  | { type: 'START_BOOTH' }
  | { type: 'BEGIN_SESSION' }
  | { type: 'START_RECORDING' }
  | { type: 'STOP_RECORDING' }
  | { type: 'WRAP_COMPLETE' }
  | { type: 'END_COMPLETE' }
  | { type: 'RETURN_TO_IDLE' }
  | { type: 'RETURN_TO_SETUP' }
  | {
      type: 'FAIL';
      message: string;
      heading?: string;
      instruction?: string;
    };

export const initialAppViewState: AppViewState = {
  state: 'setup',
  errorMessage: null,
  errorHeading: null,
  errorInstruction: null
};

export function appReducer(state: AppViewState, action: AppAction): AppViewState {
  switch (action.type) {
    case 'START_BOOTH':
      return {
        state: 'idle',
        errorMessage: null,
        errorHeading: null,
        errorInstruction: null
      };
    case 'BEGIN_SESSION':
      return state.state === 'idle'
        ? {
            state: 'ready',
            errorMessage: null,
            errorHeading: null,
            errorInstruction: null
          }
        : state;
    case 'START_RECORDING':
      return state.state === 'ready'
        ? {
            state: 'recording',
            errorMessage: null,
            errorHeading: null,
            errorInstruction: null
          }
        : state;
    case 'STOP_RECORDING':
      return state.state === 'recording'
        ? {
            state: 'wrapping',
            errorMessage: null,
            errorHeading: null,
            errorInstruction: null
          }
        : state;
    case 'WRAP_COMPLETE':
      return state.state === 'wrapping'
        ? {
            state: 'end',
            errorMessage: null,
            errorHeading: null,
            errorInstruction: null
          }
        : state;
    case 'END_COMPLETE':
      return state.state === 'end'
        ? {
            state: 'idle',
            errorMessage: null,
            errorHeading: null,
            errorInstruction: null
          }
        : state;
    case 'RETURN_TO_IDLE':
      return {
        state: 'idle',
        errorMessage: null,
        errorHeading: null,
        errorInstruction: null
      };
    case 'RETURN_TO_SETUP':
      return initialAppViewState;
    case 'FAIL':
      return {
        state: 'error',
        errorMessage: action.message,
        errorHeading: action.heading ?? null,
        errorInstruction: action.instruction ?? null
      };
    default:
      return state;
  }
}
