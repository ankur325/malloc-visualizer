import Block from './Block.jsx';
import './HeapStrip.css';

export default function HeapStrip({ blocks, highlightIds }) {
  return (
    <div className="heap-strip-container">
      <h2>Heap Memory Layout</h2>
      <div className="heap-strip">
        {blocks.map(block => (
          <Block
            key={block.id}
            block={block}
            highlighted={highlightIds.includes(block.id)}
          />
        ))}
      </div>
      <div className="heap-info">
        <span><span className="legend-dot alloc" /> Allocated</span>
        <span><span className="legend-dot free" /> Free</span>
        <span><span className="legend-dot special" /> Prologue / Epilogue</span>
        <span>Total heap: {blocks[blocks.length - 1]?.offset || 0} bytes</span>
      </div>
    </div>
  );
}
