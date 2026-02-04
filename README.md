# Malloc Lab Heap Visualizer

An interactive, educational tool for visualizing how dynamic memory allocation works. Built to help students understand the core mechanics of `malloc`, `free`, and `realloc` as taught in Carnegie Mellon's Computer Systems course (malloc lab).

## Features

- **Interactive memory operations** — run `malloc(size)`, `free(block)`, and `realloc(block, size)` and watch the heap update in real time
- **Step-by-step mode** — break down each operation into individual steps (search, split, coalesce, extend) to see exactly what happens under the hood
- **Visual heap layout** — color-coded blocks show allocated (green), free (orange), and structural blocks (prologue/epilogue) with header/footer details
- **Educational explanations** — each operation displays a detailed explanation of the algorithm being executed
- **Trace file support** — load `.rep` trace files to replay standard malloc lab benchmark workloads
- **Operation log** — sidebar history of all operations performed during the session

## Tech Stack

React, Vite, plain CSS (dark theme)

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v18 or later recommended)

### Install and Run

```bash
# Install dependencies
npm install

# Start the development server
npm run dev
```

The app will be available at the URL printed in the terminal (typically `http://localhost:5174`).

### Production Build

```bash
# Build for production
npm run build

# Preview the production build locally
npm run preview
```
