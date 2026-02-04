// Matches the mm.c implementation constants
export const WSIZE = 8;           // Word size (bytes) — header or footer
export const DSIZE = 16;          // Double word size (header + footer)
export const ALIGNMENT = 16;      // Payload alignment requirement
export const MIN_BLOCK_SIZE = 32; // Minimum block size (header + footer + min payload aligned)
export const CHUNKSIZE = 1 << 12; // Default heap extension size (4096)
