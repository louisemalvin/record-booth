import type { AppState } from '../../shared/types';

export interface AppViewState {
  state: AppState;
  errorMessage: string | null;
}

export type AppAction =
  | { type: 'START_BOOTH' }
  | { type: 'BEGIN_SESSION' }
  | { type: 'START_RECORDING' }
  | { type: 'STOP_RECORDING' }
  | { type: 'SAVE_COMPLETE' }
  | { type: 'SAVE_FAILED'; message: string }
  | { type: 'END_COMPLETE' }
  | { type: 'RETURN_TO_SETUP' }
  | { type: 'FAIL'; message: string }
  | { type: 'CLEAR_ERROR' };

export const initialAppViewState: AppViewState = {
  state: 'setup',
  errorMessage: null
};

export function appReducer(state: AppViewState, action: AppAction): AppViewState {
  switch (action.type) {
    case 'START_BOOTH':
      return { state: 'idle', errorMessage: null };
    case 'BEGIN_SESSION':
      return state.state === 'idle' ? { state: 'ready', errorMessage: null } : state;
    case 'START_RECORDING':
      return state.state === 'ready' ? { state: 'recording', errorMessage: null } : state;
    case 'STOP_RECORDING':
      return state.state === 'recording' ? { state: 'saving', errorMessage: null } : state;
    case 'SAVE_COMPLETE':
      return state.state === 'saving' ? { state: 'end', errorMessage: null } : state;
    case 'SAVE_FAILED':
      return state.state === 'saving'
        ? { state: 'error', errorMessage: action.message }
        : state;
    case 'END_COMPLETE':
      return state.state === 'end' ? { state: 'idle', errorMessage: null } : state;
    case 'RETURN_TO_SETUP':
      return { state: 'setup', errorMessage: null };
    case 'FAIL':
      return { state: 'error', errorMessage: action.message };
    case 'CLEAR_ERROR':
      return { state: 'setup', errorMessage: null };
    default:
      return state;
  }
}
