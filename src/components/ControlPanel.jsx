import { useState, useRef } from 'react';
import './ControlPanel.css';

export default function ControlPanel({ blocks, dispatch, traceOps, traceIndex }) {
  const [mallocSize, setMallocSize] = useState('32');
  const [freeId, setFreeId] = useState('');
  const [reallocId, setReallocId] = useState('');
  const [reallocSize, setReallocSize] = useState('64');
  const fileInputRef = useRef(null);

  const allocatedBlocks = blocks.filter(b => b.type === 'regular' && b.allocated);

  function handleMalloc() {
    const size = parseInt(mallocSize);
    if (!size || size <= 0) return;
    dispatch({ type: 'MALLOC', size });
  }

  function handleFree() {
    const allocId = parseInt(freeId);
    if (!allocId) return;
    dispatch({ type: 'FREE', allocId });
    setFreeId('');
  }

  function handleRealloc() {
    const allocId = parseInt(reallocId);
    const size = parseInt(reallocSize);
    if (!allocId || !size || size <= 0) return;
    dispatch({ type: 'REALLOC', allocId, size });
  }

  function handleReset() {
    dispatch({ type: 'INIT' });
    setFreeId('');
    setReallocId('');
  }

  function handleFileLoad(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      dispatch({ type: 'LOAD_TRACE', text: ev.target.result });
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  function handleTraceStep() {
    dispatch({ type: 'TRACE_STEP' });
  }

  const hasTrace = traceOps && traceOps.length > 0;
  const traceFinished = hasTrace && traceIndex >= traceOps.length;

  return (
    <div className="control-panel">
      <h2>Operations</h2>

      <div className="control-group">
        <div className="control-field">
          <label>Size (bytes)</label>
          <input
            type="number"
            value={mallocSize}
            onChange={e => setMallocSize(e.target.value)}
            min="1"
            onKeyDown={e => e.key === 'Enter' && handleMalloc()}
          />
        </div>
        <button className="btn btn-primary" onClick={handleMalloc}>malloc</button>

        <div className="control-divider" />

        <div className="control-field">
          <label>Block #</label>
          <select value={freeId} onChange={e => setFreeId(e.target.value)}>
            <option value="">select...</option>
            {allocatedBlocks.map(b => (
              <option key={b.allocId} value={b.allocId}>#{b.allocId}</option>
            ))}
          </select>
        </div>
        <button className="btn btn-free" onClick={handleFree} disabled={!freeId}>free</button>

        <div className="control-divider" />

        <div className="control-field">
          <label>Block #</label>
          <select value={reallocId} onChange={e => setReallocId(e.target.value)}>
            <option value="">select...</option>
            {allocatedBlocks.map(b => (
              <option key={b.allocId} value={b.allocId}>#{b.allocId}</option>
            ))}
          </select>
        </div>
        <div className="control-field">
          <label>New size</label>
          <input
            type="number"
            value={reallocSize}
            onChange={e => setReallocSize(e.target.value)}
            min="1"
            style={{ width: 70 }}
          />
        </div>
        <button className="btn btn-realloc" onClick={handleRealloc} disabled={!reallocId}>realloc</button>

        <div className="control-divider" />

        <button className="btn btn-danger" onClick={handleReset}>Reset</button>
      </div>

      <div className="trace-section">
        <label>Trace file:</label>
        <input
          ref={fileInputRef}
          type="file"
          accept=".rep,.txt"
          onChange={handleFileLoad}
          style={{ display: 'none' }}
        />
        <button className="btn" onClick={() => fileInputRef.current.click()}>
          Load .rep
        </button>
        {hasTrace && (
          <>
            <button className="btn btn-primary" onClick={handleTraceStep} disabled={traceFinished}>
              {traceFinished ? 'Done' : `Step (${traceIndex}/${traceOps.length})`}
            </button>
            <span className="trace-info">
              {traceFinished
                ? `All ${traceOps.length} operations complete`
                : `Next: ${traceOps[traceIndex]?.type}${traceOps[traceIndex]?.size ? `(${traceOps[traceIndex].size})` : ''}`}
            </span>
          </>
        )}
      </div>
    </div>
  );
}
