import React, { createContext, useContext, useReducer } from 'react';
import { SCREEN_STATES } from '../utils/constants';

// Initial state - voice-flow UI state machine only
const initialState = {
  // Current screen state
  screenState: SCREEN_STATES.IDLE,

  // Event being created
  pendingEvent: null,

  // Partial transcript while listening
  partialTranscript: '',

  // Error information
  error: null,

  // Permission status
  permissions: {
    microphone: null,
    calendar: null,
    speechAvailable: null,
  },
};

// Action types
const ActionTypes = {
  START_LISTENING: 'START_LISTENING',
  STOP_LISTENING: 'STOP_LISTENING',
  START_REVIEWING: 'START_REVIEWING',
  START_PROCESSING: 'START_PROCESSING',
  SET_PENDING_EVENT: 'SET_PENDING_EVENT',
  SHOW_SUCCESS: 'SHOW_SUCCESS',
  SET_ERROR: 'SET_ERROR',
  RESET: 'RESET',
  SET_PARTIAL_TRANSCRIPT: 'SET_PARTIAL_TRANSCRIPT',
  SET_PERMISSIONS: 'SET_PERMISSIONS',
};

// Reducer
function appReducer(state, action) {
  switch (action.type) {
    case ActionTypes.START_LISTENING:
      return {
        ...state,
        screenState: SCREEN_STATES.LISTENING,
        partialTranscript: '',
        error: null,
      };

    case ActionTypes.STOP_LISTENING:
      return {
        ...state,
        screenState: SCREEN_STATES.PROCESSING,
      };

    case ActionTypes.START_REVIEWING:
      return {
        ...state,
        screenState: SCREEN_STATES.REVIEWING,
        partialTranscript: action.payload || state.partialTranscript,
      };

    case ActionTypes.START_PROCESSING:
      return {
        ...state,
        screenState: SCREEN_STATES.PROCESSING,
        partialTranscript: '',
      };

    case ActionTypes.SET_PARTIAL_TRANSCRIPT:
      return {
        ...state,
        partialTranscript: action.payload,
      };

    case ActionTypes.SET_PENDING_EVENT:
      return {
        ...state,
        screenState: SCREEN_STATES.CONFIRMING,
        pendingEvent: action.payload,
        partialTranscript: '',
      };

    case ActionTypes.SHOW_SUCCESS:
      return {
        ...state,
        screenState: SCREEN_STATES.SUCCESS,
      };

    case ActionTypes.SET_ERROR:
      return {
        ...state,
        screenState: SCREEN_STATES.ERROR,
        error: action.payload,
        pendingEvent: null,
      };

    case ActionTypes.RESET:
      return {
        ...state,
        screenState: SCREEN_STATES.IDLE,
        pendingEvent: null,
        partialTranscript: '',
        error: null,
      };

    case ActionTypes.SET_PERMISSIONS:
      return {
        ...state,
        permissions: {
          ...state.permissions,
          ...action.payload,
        },
      };

    default:
      return state;
  }
}

// Create context
const AppContext = createContext(null);

// Provider component
export function AppProvider({ children }) {
  const [state, dispatch] = useReducer(appReducer, initialState);

  // Action creators
  const actions = {
    startListening: () => dispatch({ type: ActionTypes.START_LISTENING }),

    stopListening: () => dispatch({ type: ActionTypes.STOP_LISTENING }),

    startReviewing: (transcript) =>
      dispatch({ type: ActionTypes.START_REVIEWING, payload: transcript }),

    startProcessing: () => dispatch({ type: ActionTypes.START_PROCESSING }),

    setPartialTranscript: (text) =>
      dispatch({ type: ActionTypes.SET_PARTIAL_TRANSCRIPT, payload: text }),

    setPendingEvent: (event) =>
      dispatch({ type: ActionTypes.SET_PENDING_EVENT, payload: event }),

    showSuccess: () => dispatch({ type: ActionTypes.SHOW_SUCCESS }),

    setError: (error) =>
      dispatch({ type: ActionTypes.SET_ERROR, payload: error }),

    reset: () => dispatch({ type: ActionTypes.RESET }),

    setPermissions: (permissions) =>
      dispatch({ type: ActionTypes.SET_PERMISSIONS, payload: permissions }),
  };

  return (
    <AppContext.Provider value={{ state, actions }}>
      {children}
    </AppContext.Provider>
  );
}

// Hook to use the context
export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}

// Export action types for external use if needed
export { ActionTypes };
