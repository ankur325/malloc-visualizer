import { WSIZE, DSIZE, ALIGNMENT, MIN_BLOCK_SIZE, CHUNKSIZE } from './constants.js';

let _nextId = 1;
export function generateId() {
  return _nextId++;
}
export function resetIdCounter() {
  _nextId = 1;
}

// Round up size to nearest multiple of ALIGNMENT
export function alignBlock(size) {
  return Math.ceil(size / ALIGNMENT) * ALIGNMENT;
}

// Total block size needed for a given payload
export function blockSizeForPayload(payloadSize) {
  // block = header(WSIZE) + payload + footer(WSIZE), aligned to ALIGNMENT
  const raw = DSIZE + payloadSize; // header + footer + payload
  const aligned = alignBlock(raw);
  return Math.max(aligned, MIN_BLOCK_SIZE);
}

// Encode header/footer value: size | allocated bit
export function encodeHeader(size, allocated) {
  return size | (allocated ? 1 : 0);
}

// Format header value as hex string
export function headerHex(size, allocated) {
  return '0x' + encodeHeader(size, allocated).toString(16);
}

// Find first free block that fits the required size (first-fit)
export function findFirstFit(blocks, requiredSize) {
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (b.type === 'regular' && !b.allocated && b.size >= requiredSize) {
      return i;
    }
  }
  return -1;
}

// Split a block if remainder is large enough
// Returns [allocatedBlock, remainderBlock] or [allocatedBlock] if no split
export function splitBlock(block, neededSize) {
  const remainder = block.size - neededSize;
  if (remainder >= MIN_BLOCK_SIZE) {
    const allocated = {
      ...block,
      size: neededSize,
      allocated: true,
    };
    const free = {
      id: generateId(),
      offset: block.offset + neededSize,
      size: remainder,
      allocated: false,
      type: 'regular',
      allocId: null,
    };
    return [allocated, free];
  }
  // No split — use entire block
  return [{ ...block, allocated: true }];
}

// Extend heap by adding a new free block before the epilogue
export function extendHeap(blocks, size) {
  const epilogueIdx = blocks.findIndex(b => b.type === 'epilogue');
  const epilogue = blocks[epilogueIdx];
  const extendSize = Math.max(size, CHUNKSIZE);
  const alignedSize = alignBlock(extendSize);

  const newFreeBlock = {
    id: generateId(),
    offset: epilogue.offset,
    size: alignedSize,
    allocated: false,
    type: 'regular',
    allocId: null,
  };

  const newEpilogue = {
    ...epilogue,
    offset: epilogue.offset + alignedSize,
  };

  const newBlocks = [...blocks];
  newBlocks.splice(epilogueIdx, 1, newFreeBlock, newEpilogue);
  return { blocks: newBlocks, newBlockIndex: epilogueIdx, extended: alignedSize };
}

// Coalesce free block at index with adjacent free blocks
// Returns { blocks, steps } where steps describe what happened
export function coalesce(blocks, index) {
  const steps = [];
  const block = blocks[index];
  if (block.allocated || block.type !== 'regular') {
    return { blocks, steps };
  }

  const prev = index > 0 ? blocks[index - 1] : null;
  const next = index < blocks.length - 1 ? blocks[index + 1] : null;

  const prevFree = prev && prev.type === 'regular' && !prev.allocated;
  const nextFree = next && next.type === 'regular' && !next.allocated;

  let newBlocks = [...blocks];

  if (prevFree && nextFree) {
    // Case 4: both neighbors free — merge all three
    const merged = {
      id: generateId(),
      offset: prev.offset,
      size: prev.size + block.size + next.size,
      allocated: false,
      type: 'regular',
      allocId: null,
    };
    steps.push({
      type: 'coalesce_case4',
      description: `Case 4: Both neighbors free. Merging blocks at offsets ${prev.offset}, ${block.offset}, ${next.offset} (total ${merged.size} bytes)`,
      mergedIds: [prev.id, block.id, next.id],
      resultId: merged.id,
    });
    newBlocks.splice(index - 1, 3, merged);
  } else if (prevFree) {
    // Case 3: previous neighbor free
    const merged = {
      id: generateId(),
      offset: prev.offset,
      size: prev.size + block.size,
      allocated: false,
      type: 'regular',
      allocId: null,
    };
    steps.push({
      type: 'coalesce_case3',
      description: `Case 3: Previous neighbor free. Merging blocks at offsets ${prev.offset} and ${block.offset} (total ${merged.size} bytes)`,
      mergedIds: [prev.id, block.id],
      resultId: merged.id,
    });
    newBlocks.splice(index - 1, 2, merged);
  } else if (nextFree) {
    // Case 2: next neighbor free
    const merged = {
      id: generateId(),
      offset: block.offset,
      size: block.size + next.size,
      allocated: false,
      type: 'regular',
      allocId: null,
    };
    steps.push({
      type: 'coalesce_case2',
      description: `Case 2: Next neighbor free. Merging blocks at offsets ${block.offset} and ${next.offset} (total ${merged.size} bytes)`,
      mergedIds: [block.id, next.id],
      resultId: merged.id,
    });
    newBlocks.splice(index, 2, merged);
  } else {
    // Case 1: no adjacent free blocks
    steps.push({
      type: 'coalesce_case1',
      description: `Case 1: No adjacent free blocks. No coalescing needed.`,
      mergedIds: [block.id],
      resultId: block.id,
    });
  }

  return { blocks: newBlocks, steps };
}

// Create initial heap state: padding + prologue + epilogue
export function createInitialHeap() {
  resetIdCounter();
  const padding = {
    id: generateId(),
    offset: 0,
    size: WSIZE,
    allocated: false,
    type: 'padding',
    allocId: null,
  };
  const prologue = {
    id: generateId(),
    offset: WSIZE,
    size: DSIZE,
    allocated: true,
    type: 'prologue',
    allocId: null,
  };
  const epilogue = {
    id: generateId(),
    offset: WSIZE + DSIZE,
    size: 0,
    allocated: true,
    type: 'epilogue',
    allocId: null,
  };
  return [padding, prologue, epilogue];
}

// Parse a .rep trace file into operations
export function parseTrace(text) {
  const lines = text.trim().split('\n');
  if (lines.length < 5) return [];
  // Lines 0: suggested heap size (ignored)
  // Line 1: num_ids
  // Line 2: num_ops
  // Line 3: weight (ignored)
  // Lines 4+: operations
  const ops = [];
  // Track mapping from trace IDs to our allocIds
  for (let i = 4; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const parts = line.split(/\s+/);
    const op = parts[0];
    if (op === 'a') {
      ops.push({ type: 'malloc', traceId: parseInt(parts[1]), size: parseInt(parts[2]) });
    } else if (op === 'f') {
      ops.push({ type: 'free', traceId: parseInt(parts[1]) });
    } else if (op === 'r') {
      ops.push({ type: 'realloc', traceId: parseInt(parts[1]), size: parseInt(parts[2]) });
    }
  }
  return ops;
}
