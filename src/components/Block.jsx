import { WSIZE, DSIZE } from '../simulation/constants.js';
import { encodeHeader, headerHex } from '../simulation/heapEngine.js';
import './Block.css';

// Format a number as binary with a given minimum width
function toBin(val, minBits = 8) {
  const s = val.toString(2);
  return s.padStart(Math.max(minBits, s.length), '0');
}

export default function Block({ block, highlighted }) {
  const { size, allocated, type, allocId, offset } = block;

  const typeClass = type === 'regular'
    ? (allocated ? 'allocated' : 'free')
    : type;

  const className = `block ${typeClass}${highlighted ? ' highlight' : ''}`;

  // Compute display width proportional to size, with minimum
  const widthPx = type === 'padding'
    ? 60
    : type === 'epilogue'
      ? 60
      : Math.max(80, Math.min(220, 50 + size * 0.8));

  const rawHeaderVal = type === 'padding'
    ? 0
    : type === 'epilogue'
      ? encodeHeader(0, true)
      : encodeHeader(size, allocated);

  const hexStr = '0x' + rawHeaderVal.toString(16);
  const payloadSize = type === 'regular' ? size - DSIZE : null;

  // Binary breakdown: size bits | alloc bit
  const sizeBits = type === 'padding' ? '0000' : toBin(size, 4);
  const allocBit = allocated ? '1' : '0';

  let label;
  if (type === 'padding') label = 'PAD';
  else if (type === 'prologue') label = 'PROLOGUE';
  else if (type === 'epilogue') label = 'EPILOGUE';
  else label = allocated ? 'ALLOC' : 'FREE';

  const showHeaderDetail = type !== 'padding';

  return (
    <div className={className} style={{ width: widthPx }}>
      {/* Header section */}
      <div className="block-header">
        <div className="header-hex">{hexStr}</div>
        {showHeaderDetail && (
          <div className="header-detail">
            <span className="header-bits" title="size bits | alloc bit">
              {sizeBits}<span className="alloc-bit">{allocBit}</span>
            </span>
            <span className="header-breakdown">
              size={size} | a={allocBit}
            </span>
          </div>
        )}
        <div className="header-label">HEADER ({WSIZE}B)</div>
      </div>

      {/* Payload section */}
      <div className="block-payload">
        <span className="block-type">{label}</span>
        {payloadSize !== null && (
          <span className="block-size">{payloadSize}B payload</span>
        )}
        {allocId != null && (
          <span className="block-alloc-id">#{allocId}</span>
        )}
        {type === 'regular' && (
          <span className="block-size">{size}B total</span>
        )}
        {type === 'prologue' && (
          <span className="block-size">{size}B (hdr+ftr)</span>
        )}
      </div>

      {/* Footer section */}
      {type !== 'padding' && type !== 'epilogue' && (
        <div className="block-footer">
          <div className="footer-hex">{hexStr}</div>
          <div className="footer-label">FOOTER ({WSIZE}B)</div>
        </div>
      )}

      <span className="block-offset">+{offset}</span>
    </div>
  );
}
