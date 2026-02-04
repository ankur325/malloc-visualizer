import { useEffect, useRef } from 'react';
import './OperationLog.css';

export default function OperationLog({ log }) {
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [log.length]);

  return (
    <div className="operation-log">
      <h2>Operation Log</h2>
      <div className="log-entries">
        {log.length === 0 && (
          <div style={{ color: 'var(--text-dim)', fontStyle: 'italic' }}>
            No operations yet. Use the controls above to interact with the heap.
          </div>
        )}
        {log.map(entry => (
          <div key={entry.id} className="log-entry">
            <span className="log-text">{entry.text}</span>
            {entry.detail && <span className="log-detail">{entry.detail}</span>}
          </div>
        ))}
        <div ref={endRef} />
      </div>
    </div>
  );
}
