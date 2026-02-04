const explanations = {
  init: `**Heap Initialized**
The heap starts with three special regions:
• **Padding** (${8} bytes): Aligns the start of the heap.
• **Prologue block** (header + footer, ${16} bytes): A permanently allocated sentinel block that simplifies coalescing — we never try to merge past it.
• **Epilogue** (header only, 0-size): Marks the end of the heap. When we extend the heap with sbrk, the new free block is placed just before the epilogue.`,

  malloc_start: (size) =>
    `**malloc(${size})**
Request to allocate ${size} bytes of payload.
After adding header (${8}B) + footer (${8}B) and aligning to ${16}-byte boundary, we need a block of the computed size.

**Pointer arithmetic:**
• Block size = align(header + payload + footer) = align(${8} + ${size} + ${8}) = align(${8 + size + 8})
• Minimum block size is ${32} bytes (ensures room for header + footer + ${16}B alignment).
• \`HDRP(bp) = (char *)bp - WSIZE\` — the header lives ${8} bytes before the payload pointer.
• \`FTRP(bp) = (char *)bp + GET_SIZE(HDRP(bp)) - DSIZE\` — the footer is at the end of the block.

Step 1: Search the free list using **first-fit** — scan blocks from the start and pick the first free block that's large enough.`,

  malloc_found: (offset, blockSize) =>
    `**Free block found** at offset ${offset} (size ${blockSize} bytes).
Step 2: If the free block is larger than needed, **split** it — carve out what we need and leave the rest as a smaller free block.
This prevents wasting large free blocks on small allocations.`,

  malloc_split: (allocSize, remainderSize) =>
    `**Block split**: Allocated ${allocSize} bytes, created free remainder of ${remainderSize} bytes.
The header stores the block size OR'd with the allocated bit (1).
Both header and footer store the same value so we can traverse blocks in both directions.`,

  malloc_no_split: (blockSize) =>
    `**No split needed**: The free block (${blockSize} bytes) is used entirely.
Splitting would create a remainder smaller than the minimum block size (${32} bytes), so we use the whole block to avoid creating an unusably small fragment.`,

  malloc_no_fit: (size) =>
    `**No free block found** large enough for ${size} bytes.
Step 2: Call **sbrk** to extend the heap by at least ${4096} bytes (or more if the request is larger).
This creates a new free block at the end of the heap, just before the epilogue.`,

  malloc_extended: (extendedSize) =>
    `**Heap extended** by ${extendedSize} bytes via sbrk.
The new free block is placed before the epilogue, which moves to the new end of the heap.
Now we can allocate from this new free block.`,

  malloc_done: (allocId, size) =>
    `**malloc complete**: Block #${allocId} allocated with ${size} bytes payload.
The pointer returned to the user points to the start of the payload (after the header).

**Pointer arithmetic:**
• The returned pointer \`bp\` = block_address + WSIZE (skip past the ${8}-byte header).
• To read the size later: \`GET_SIZE(HDRP(bp))\` extracts the size bits from the header word.
• To check allocation: \`GET_ALLOC(HDRP(bp))\` checks the lowest bit (1 = allocated).
• The next block starts at \`NEXT_BLKP(bp) = (char *)bp + GET_SIZE(HDRP(bp))\`.`,

  free_start: (allocId) =>
    `**free(Block #${allocId})**
Step 1: Mark the block as free by clearing the allocated bit in both header and footer.
The block size stays the same — the space is now available for future allocations.`,

  free_coalesce: `**Step 2: Coalescing**
Check the previous and next neighbors. If either (or both) are free, merge them into one larger free block.
This combats **external fragmentation** — many small free blocks that can't satisfy a large request.
There are 4 cases based on which neighbors are free.`,

  coalesce_case1: `**Coalesce Case 1**: Neither neighbor is free.
No merging needed. The freed block stands alone.`,

  coalesce_case2: (totalSize) =>
    `**Coalesce Case 2**: Next block is free.
Merged with the next block to create a ${totalSize}-byte free block.
The current block's header is updated, and the next block's footer becomes the combined footer.`,

  coalesce_case3: (totalSize) =>
    `**Coalesce Case 3**: Previous block is free.
Merged with the previous block to create a ${totalSize}-byte free block.
The previous block's header is updated, and the current block's footer becomes the combined footer.`,

  coalesce_case4: (totalSize) =>
    `**Coalesce Case 4**: Both neighbors are free.
All three blocks merged into a ${totalSize}-byte free block.
This is the most beneficial case — recovers the maximum contiguous free space.`,

  free_done: (allocId) =>
    `**free complete**: Block #${allocId} is now free and available for reuse.`,

  realloc_start: (allocId, newSize) =>
    `**realloc(Block #${allocId}, ${newSize})**
Resize the allocated block. There are several strategies:
• If the new size is smaller, **shrink in place** (split off the excess).
• If the new size is larger, allocate a new block, copy the data, and free the old one.

**Pointer arithmetic:**
• Current block size: \`GET_SIZE(HDRP(oldptr))\` reads the header at \`(char *)oldptr - WSIZE\`.
• Current payload capacity = block_size - DSIZE (subtract header + footer = ${16}B).
• If moving: \`memcpy(newptr, oldptr, copySize)\` copies the lesser of old and new payload sizes.
• The old pointer is passed to \`mm_free(oldptr)\`, which uses \`HDRP(oldptr)\` to find and clear the alloc bit.`,

  realloc_shrink: (oldSize, newSize) =>
    `**Shrink in place**: Block was ${oldSize} bytes, now ${newSize} bytes.
The excess is split off as a new free block (which may coalesce with the next neighbor).`,

  realloc_move: (oldAllocId, newAllocId) =>
    `**Move and copy**: Allocated a new block #${newAllocId}, copied data from block #${oldAllocId}, then freed the old block.
This is the general case when the block can't grow in place.

**Pointer arithmetic for the copy:**
• \`copySize = GET_SIZE(HDRP(oldptr)) - DSIZE\` — old payload bytes to preserve.
• \`memcpy(newptr, oldptr, copySize)\` — both pointers point past their respective headers.
• After copying, \`mm_free(oldptr)\` marks the old block free and coalesces neighbors.`,

  realloc_same: `**No change needed**: The block already has enough space for the requested size.`,

  realloc_done: (allocId, size) =>
    `**realloc complete**: Block #${allocId} now holds ${size} bytes.`,

  step_search: (index, offset, size, free) =>
    `**Searching**: Examining block at offset ${offset} (${size} bytes, ${free ? 'FREE' : 'ALLOCATED'})${free ? '' : ' — skip, allocated'}`,

  step_search_found: (offset, size) =>
    `**Found fit!** Block at offset ${offset} (${size} bytes) is large enough. Proceeding to place the allocation here.`,

  trace_loaded: (numOps) =>
    `**Trace file loaded** with ${numOps} operations.
Use the replay controls to step through each operation and watch the heap evolve.`,
};

export default explanations;
