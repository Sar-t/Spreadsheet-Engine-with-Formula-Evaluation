# Spreadsheet Engine

A lightweight spreadsheet application built with React that supports formulas, dependency tracking, automatic recalculation, and circular dependency detection.

## Repository

GitHub: https://github.com/Sar-t/Spreadsheet-Engine-with-Formula-Evaluation

## Features

- Dynamic rows and columns.
- Spreadsheet-style cell references such as `A1`, `B2`, and `AA10`.
- Formula support with arithmetic expressions like `=A1+B1` and `=(A1*2)+B2`.
- Arithmetic operations: `+`, `-`, `*`, and `/`.
- Automatic dependency tracking and recalculation.
- Circular reference detection with `#CIRCULAR`.
- Error handling with `#ERROR`.

## Installation

```bash
npm install
```

## Run The Project

```bash
npm run dev
```

or

```bash
npm start
```

Open the local URL printed by Vite, usually `http://localhost:5173`.

## Example

| Cell | Value |
| --- | --- |
| A1 | 10 |
| A2 | 20 |
| A3 | `=A1+A2` |

Result: `30`

## Technologies Used

- React
- JavaScript (ES6+)
- CSS Grid

## Getting Started

1. Install the dependencies with `npm install`.
2. Start the app with `npm run dev` or `npm start`.
3. Open the browser URL shown in the terminal.
4. Click a cell to edit it, then press Enter or click away to commit the value.

## Formula Syntax

- Formulas must start with `=`.
- Cell references are case-insensitive and use spreadsheet addresses like `A1`.
- Supported operators are `+`, `-`, `*`, and `/`.
- Parentheses are supported for grouping.
- Blank cells and non-numeric values in formulas produce `#ERROR`.
- Circular references produce `#CIRCULAR`.

Examples:

```text
=1+2
=A1+B1
=A1*2
=(A1+B1)/3
=-A1
=AA10+5
```

## Future Improvements

- Formula functions such as `SUM`, `AVG`, and `COUNT`.
- CSV import/export.
- Undo and redo.
- Keyboard shortcuts.
- Persistent storage.

## Project Structure

```text
index.html
package.json
src/
  App.jsx
  Spreadsheet.jsx
  index.css
  main.jsx
```

## Notes

- The app is fully client-side and does not use a backend.
- Spreadsheet data lives in React state and resets on refresh.
- The grid supports up to 500 rows and 100 columns.
