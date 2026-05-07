# Spreadsheet Engine with Formula Evaluation

Client-side React spreadsheet supporting formulas, dependencies, and circular detection.

Quick start

1. Install:

```bash
npm install
```

2. Run dev server:

```bash
npm run dev
```

Open the provided local URL. Click any cell to edit, or press Enter to start editing the selected cell.

Notes
- Formulas start with `=` and allow `+ - * /` and parentheses. Example: `=A1+B2*2`.
- Circular references show `#CIRCULAR`.
- Invalid formulas show `#ERROR`.
