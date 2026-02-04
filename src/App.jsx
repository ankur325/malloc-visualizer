import { useReducer, useEffect } from 'react';
import { heapReducer, initialState } from './simulation/heapReducer.js';
import HeapStrip from './components/HeapStrip.jsx';
import ControlPanel from './components/ControlPanel.jsx';
import ConceptPanel from './components/ConceptPanel.jsx';
import OperationLog from './components/OperationLog.jsx';
import StepControls from './components/StepControls.jsx';
import './App.css';

export default function App() {
  const [state, dispatch] = useReducer(heapReducer, initialState);

  // Clear highlights after a delay
  useEffect(() => {
    if (state.highlightIds.length > 0 && state.animationQueue.length === 0) {
      const timer = setTimeout(() => dispatch({ type: 'CLEAR_HIGHLIGHT' }), 2000);
      return () => clearTimeout(timer);
    }
  }, [state.highlightIds, state.animationQueue.length]);

  return (
    <div className="app">
      <header className="app-header">
        <div>
          <h1>Malloc Lab Heap Simulator</h1>
          <span className="subtitle">Interactive visualization of dynamic memory allocation</span>
        </div>
      </header>

      <div className="main-area">
        <StepControls
          animationMode={state.animationMode}
          animationQueue={state.animationQueue}
          dispatch={dispatch}
        />
        <ControlPanel
          blocks={state.blocks}
          dispatch={dispatch}
          traceOps={state.traceOps}
          traceIndex={state.traceIndex}
        />
        <HeapStrip
          blocks={state.blocks}
          highlightIds={state.highlightIds}
        />
        <ConceptPanel explanation={state.explanation} />
      </div>

      <div className="sidebar">
        <OperationLog log={state.log} />
      </div>
    </div>
  );
}
