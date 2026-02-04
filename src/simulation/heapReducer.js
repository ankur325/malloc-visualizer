import {
  createInitialHeap,
  blockSizeForPayload,
  findFirstFit,
  splitBlock,
  coalesce,
  extendHeap,
  generateId,
  headerHex,
  parseTrace,
} from './heapEngine.js';
import { MIN_BLOCK_SIZE, DSIZE } from './constants.js';
import explanations from './explanations.js';

export const initialState = {
  blocks: createInitialHeap(),
  heapSize: 24, // padding(8) + prologue(16) + epilogue(0)
  nextAllocId: 1,
  log: [],
  explanation: explanations.init,
  highlightIds: [],
  animationQueue: [],
  animationMode: 'instant', // 'instant' | 'step'
  // Trace replay state
  traceOps: [],
  traceIndex: 0,
  traceIdMap: {}, // maps trace file IDs to our allocIds
};

function addLog(state, text, detail = '') {
  const entry = { id: Date.now() + Math.random(), text, detail };
  return [...state.log, entry];
}

function findBlockByAllocId(blocks, allocId) {
  return blocks.findIndex(b => b.allocId === allocId && b.allocated && b.type === 'regular');
}

function performMalloc(state, payloadSize) {
  const neededSize = blockSizeForPayload(payloadSize);
  let { blocks } = state;
  let explanation = explanations.malloc_start(payloadSize);
  let steps = [];
  let highlightIds = [];

  // Step mode: generate search steps
  if (state.animationMode === 'step') {
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (b.type !== 'regular') continue;
      if (!b.allocated && b.size >= neededSize) {
        steps.push({
          type: 'SEARCH_HIT',
          blockId: b.id,
          explanation: explanations.step_search_found(b.offset, b.size),
        });
        break;
      }
      steps.push({
        type: 'SEARCH_STEP',
        blockId: b.id,
        explanation: explanations.step_search(i, b.offset, b.size, !b.allocated),
      });
    }
  }

  // First-fit search
  let fitIndex = findFirstFit(blocks, neededSize);

  if (fitIndex === -1) {
    // No fit — extend heap
    explanation = explanations.malloc_no_fit(neededSize);
    const ext = extendHeap(blocks, neededSize);
    blocks = ext.blocks;

    if (state.animationMode === 'step') {
      steps.push({
        type: 'EXTEND',
        explanation: explanations.malloc_extended(ext.extended),
      });
    }

    // Try to coalesce the new free block with previous free block
    const newBlockIdx = ext.newBlockIndex;
    const coal = coalesce(blocks, newBlockIdx);
    blocks = coal.blocks;

    // Find the fit again after extension
    fitIndex = findFirstFit(blocks, neededSize);
    if (fitIndex === -1) {
      return {
        ...state,
        blocks,
        explanation: 'Error: Could not allocate even after extending heap.',
        log: addLog(state, `malloc(${payloadSize}) FAILED`),
      };
    }
    explanation = explanations.malloc_extended(ext.extended);
  } else {
    explanation = explanations.malloc_found(blocks[fitIndex].offset, blocks[fitIndex].size);
  }

  // Split or use entire block
  const allocId = state.nextAllocId;
  const target = blocks[fitIndex];
  const splitResult = splitBlock(target, neededSize);
  splitResult[0].allocId = allocId;

  const newBlocks = [...blocks];
  newBlocks.splice(fitIndex, 1, ...splitResult);

  highlightIds = [splitResult[0].id];

  let splitExplanation;
  if (splitResult.length === 2) {
    splitExplanation = explanations.malloc_split(neededSize, splitResult[1].size);
    if (state.animationMode === 'step') {
      steps.push({
        type: 'SPLIT',
        blockId: splitResult[0].id,
        explanation: splitExplanation,
      });
    }
  } else {
    splitExplanation = explanations.malloc_no_split(target.size);
  }

  const finalExplanation = state.animationMode === 'step'
    ? explanations.malloc_done(allocId, payloadSize)
    : `${explanation}\n\n${splitExplanation}\n\n${explanations.malloc_done(allocId, payloadSize)}`;

  const finalState = {
    ...state,
    blocks: newBlocks,
    heapSize: newBlocks[newBlocks.length - 1].offset,
    nextAllocId: allocId + 1,
    log: addLog(state, `malloc(${payloadSize})`, `→ Block #${allocId}, ${neededSize} bytes`),
    explanation: finalExplanation,
    highlightIds,
  };

  if (state.animationMode === 'step' && steps.length > 0) {
    // Return first step, queue the rest
    steps.push({
      type: 'COMPLETE',
      state: { ...finalState, animationQueue: [], highlightIds },
    });
    return {
      ...state,
      animationQueue: steps,
      explanation: steps[0].explanation,
      highlightIds: steps[0].blockId ? [steps[0].blockId] : [],
      log: addLog(state, `malloc(${payloadSize})`, `stepping...`),
    };
  }

  return finalState;
}

function performFree(state, allocId) {
  const { blocks } = state;
  const idx = findBlockByAllocId(blocks, allocId);
  if (idx === -1) {
    return {
      ...state,
      explanation: `Error: Block #${allocId} not found or already free.`,
      log: addLog(state, `free(#${allocId}) FAILED`),
    };
  }

  let steps = [];
  let newBlocks = [...blocks];
  newBlocks[idx] = { ...newBlocks[idx], allocated: false, allocId: null };

  let explanation = explanations.free_start(allocId);

  if (state.animationMode === 'step') {
    steps.push({
      type: 'FREE_MARK',
      blockId: newBlocks[idx].id,
      explanation: explanation,
    });
  }

  // Coalesce
  const coal = coalesce(newBlocks, idx);
  newBlocks = coal.blocks;

  let coalesceExplanation = explanations.free_coalesce;
  if (coal.steps.length > 0) {
    const step = coal.steps[0];
    if (step.type === 'coalesce_case1') coalesceExplanation += '\n\n' + explanations.coalesce_case1;
    else if (step.type === 'coalesce_case2') {
      const merged = newBlocks.find(b => b.id === step.resultId);
      coalesceExplanation += '\n\n' + explanations.coalesce_case2(merged ? merged.size : '?');
    } else if (step.type === 'coalesce_case3') {
      const merged = newBlocks.find(b => b.id === step.resultId);
      coalesceExplanation += '\n\n' + explanations.coalesce_case3(merged ? merged.size : '?');
    } else if (step.type === 'coalesce_case4') {
      const merged = newBlocks.find(b => b.id === step.resultId);
      coalesceExplanation += '\n\n' + explanations.coalesce_case4(merged ? merged.size : '?');
    }

    if (state.animationMode === 'step') {
      steps.push({
        type: 'COALESCE',
        blockId: step.resultId,
        explanation: coalesceExplanation,
      });
    }
  }

  const highlightIds = coal.steps.length > 0 ? [coal.steps[0].resultId] : [newBlocks[idx]?.id];

  const finalExplanation = state.animationMode === 'step'
    ? explanations.free_done(allocId)
    : `${explanation}\n\n${coalesceExplanation}\n\n${explanations.free_done(allocId)}`;

  const finalState = {
    ...state,
    blocks: newBlocks,
    log: addLog(state, `free(#${allocId})`, coal.steps[0]?.description || ''),
    explanation: finalExplanation,
    highlightIds,
  };

  if (state.animationMode === 'step' && steps.length > 0) {
    steps.push({
      type: 'COMPLETE',
      state: { ...finalState, animationQueue: [], highlightIds },
    });
    return {
      ...state,
      animationQueue: steps,
      explanation: steps[0].explanation,
      highlightIds: steps[0].blockId ? [steps[0].blockId] : [],
      log: addLog(state, `free(#${allocId})`, 'stepping...'),
    };
  }

  return finalState;
}

function performRealloc(state, allocId, newPayloadSize) {
  const { blocks } = state;
  const idx = findBlockByAllocId(blocks, allocId);
  if (idx === -1) {
    return {
      ...state,
      explanation: `Error: Block #${allocId} not found.`,
      log: addLog(state, `realloc(#${allocId}, ${newPayloadSize}) FAILED`),
    };
  }

  const block = blocks[idx];
  const neededSize = blockSizeForPayload(newPayloadSize);
  const currentPayload = block.size - DSIZE;

  let explanation = explanations.realloc_start(allocId, newPayloadSize);

  // Case 1: already big enough
  if (block.size >= neededSize) {
    // Try to shrink if there's enough leftover
    if (block.size - neededSize >= MIN_BLOCK_SIZE) {
      const splitResult = splitBlock({ ...block }, neededSize);
      splitResult[0].allocId = allocId;
      const newBlocks = [...blocks];
      newBlocks.splice(idx, 1, ...splitResult);

      // Coalesce the remainder
      if (splitResult.length === 2) {
        const coal = coalesce(newBlocks, idx + 1);
        const finalBlocks = coal.blocks;
        explanation = `${explanation}\n\n${explanations.realloc_shrink(block.size, neededSize)}`;
        return {
          ...state,
          blocks: finalBlocks,
          log: addLog(state, `realloc(#${allocId}, ${newPayloadSize})`, `shrunk in place`),
          explanation: `${explanation}\n\n${explanations.realloc_done(allocId, newPayloadSize)}`,
          highlightIds: [splitResult[0].id],
        };
      }
    }
    // Already fits, no change needed
    return {
      ...state,
      explanation: `${explanation}\n\n${explanations.realloc_same}\n\n${explanations.realloc_done(allocId, newPayloadSize)}`,
      log: addLog(state, `realloc(#${allocId}, ${newPayloadSize})`, 'no change needed'),
      highlightIds: [block.id],
    };
  }

  // Case 2: need more space — malloc new, copy, free old
  const mallocState = performMalloc(
    { ...state, animationMode: 'instant' }, // force instant for sub-operation
    newPayloadSize
  );

  // Find the newly allocated block
  const newAllocId = mallocState.nextAllocId - 1;

  // Free the old block
  const freeState = performFree(mallocState, allocId);

  explanation = `${explanation}\n\n${explanations.realloc_move(allocId, newAllocId)}\n\n${explanations.realloc_done(newAllocId, newPayloadSize)}`;

  return {
    ...freeState,
    log: addLog(state, `realloc(#${allocId}, ${newPayloadSize})`, `→ moved to Block #${newAllocId}`),
    explanation,
    highlightIds: freeState.blocks
      .filter(b => b.allocId === newAllocId)
      .map(b => b.id),
  };
}

export function heapReducer(state, action) {
  switch (action.type) {
    case 'INIT':
      return {
        ...initialState,
        blocks: createInitialHeap(),
        animationMode: state.animationMode,
      };

    case 'MALLOC':
      return performMalloc(state, action.size);

    case 'FREE':
      return performFree(state, action.allocId);

    case 'REALLOC':
      return performRealloc(state, action.allocId, action.size);

    case 'STEP_FORWARD': {
      const queue = state.animationQueue;
      if (queue.length === 0) return state;

      const [current, ...rest] = queue;

      if (current.type === 'COMPLETE') {
        return { ...current.state, animationMode: state.animationMode };
      }

      const next = rest[0];
      return {
        ...state,
        animationQueue: rest,
        explanation: current.explanation,
        highlightIds: current.blockId ? [current.blockId] : [],
      };
    }

    case 'SKIP_ANIMATION': {
      // Jump to the end of the animation queue
      const queue = state.animationQueue;
      const complete = queue.find(s => s.type === 'COMPLETE');
      if (complete) {
        return { ...complete.state, animationMode: state.animationMode };
      }
      return { ...state, animationQueue: [] };
    }

    case 'SET_MODE':
      return { ...state, animationMode: action.mode };

    case 'LOAD_TRACE': {
      const ops = parseTrace(action.text);
      return {
        ...initialState,
        blocks: createInitialHeap(),
        traceOps: ops,
        traceIndex: 0,
        traceIdMap: {},
        explanation: explanations.trace_loaded(ops.length),
        log: addLog(state, `Loaded trace: ${ops.length} operations`),
        animationMode: state.animationMode,
      };
    }

    case 'TRACE_STEP': {
      const { traceOps, traceIndex, traceIdMap } = state;
      if (traceIndex >= traceOps.length) return state;

      const op = traceOps[traceIndex];
      let newState = state;
      let newMap = { ...traceIdMap };

      if (op.type === 'malloc') {
        newState = performMalloc(state, op.size);
        const newAllocId = newState.nextAllocId - 1;
        newMap[op.traceId] = newAllocId;
      } else if (op.type === 'free') {
        const allocId = traceIdMap[op.traceId];
        if (allocId !== undefined) {
          newState = performFree(state, allocId);
        }
      } else if (op.type === 'realloc') {
        const allocId = traceIdMap[op.traceId];
        if (allocId !== undefined) {
          newState = performRealloc(state, allocId, op.size);
          const newAllocId = newState.nextAllocId - 1;
          newMap[op.traceId] = newAllocId;
        } else {
          // realloc with NULL pointer acts like malloc
          newState = performMalloc(state, op.size);
          const newAllocId = newState.nextAllocId - 1;
          newMap[op.traceId] = newAllocId;
        }
      }

      return {
        ...newState,
        traceOps,
        traceIndex: traceIndex + 1,
        traceIdMap: newMap,
      };
    }

    case 'CLEAR_HIGHLIGHT':
      return { ...state, highlightIds: [] };

    default:
      return state;
  }
}
