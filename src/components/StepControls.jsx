import './StepControls.css';

export default function StepControls({ animationMode, animationQueue, dispatch }) {
  const hasSteps = animationQueue.length > 0;

  return (
    <div className="step-controls">
      <label>Mode:</label>
      <div className="mode-toggle">
        <button
          className={animationMode === 'instant' ? 'active' : ''}
          onClick={() => dispatch({ type: 'SET_MODE', mode: 'instant' })}
        >
          Instant
        </button>
        <button
          className={animationMode === 'step' ? 'active' : ''}
          onClick={() => dispatch({ type: 'SET_MODE', mode: 'step' })}
        >
          Step-by-Step
        </button>
      </div>

      {animationMode === 'step' && (
        <>
          <button
            className="step-btn"
            onClick={() => dispatch({ type: 'STEP_FORWARD' })}
            disabled={!hasSteps}
          >
            Next Step
          </button>
          <button
            className="step-btn"
            onClick={() => dispatch({ type: 'SKIP_ANIMATION' })}
            disabled={!hasSteps}
          >
            Skip
          </button>
          {hasSteps && (
            <span className="step-info">{animationQueue.length} steps remaining</span>
          )}
        </>
      )}
    </div>
  );
}
