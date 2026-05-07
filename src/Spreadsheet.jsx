import React, { useEffect, useMemo, useRef, useState } from 'react'

const DEFAULT_ROWS = 10
const DEFAULT_COLS = 10
const MAX_ROWS = 500
const MAX_COLS = 100
const ERROR = '#ERROR'
const CIRCULAR = '#CIRCULAR'

function columnName(index) {
  let name = ''
  let value = index + 1

  while (value > 0) {
    const remainder = (value - 1) % 26
    name = String.fromCharCode(65 + remainder) + name
    value = Math.floor((value - 1) / 26)
  }

  return name
}

function columnIndex(name) {
  return name.split('').reduce((total, char) => total * 26 + char.charCodeAt(0) - 64, 0) - 1
}

function cellId(col, row) {
  return `${columnName(col)}${row + 1}`
}

function parseCellId(id) {
  const match = /^([A-Z]+)([1-9]\d*)$/.exec(id)
  if (!match) return null

  return {
    col: columnIndex(match[1]),
    row: Number(match[2]) - 1,
  }
}

function isCellInGrid(id, cols, rows) {
  const parsed = parseCellId(id)
  return Boolean(parsed && parsed.col >= 0 && parsed.col < cols && parsed.row >= 0 && parsed.row < rows)
}

function createCells(cols, rows, previous = {}) {
  const cells = {}

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const id = cellId(col, row)
      cells[id] = previous[id] ? { ...previous[id] } : { input: '', value: '', error: null }
    }
  }

  return cells
}

function tokenizeExpression(expression) {
  const tokens = []
  let index = 0

  while (index < expression.length) {
    const char = expression[index]

    if (/\s/.test(char)) {
      index += 1
      continue
    }

    if (/[+\-*/()]/.test(char)) {
      tokens.push({ type: char, value: char })
      index += 1
      continue
    }

    if (/\d|\./.test(char)) {
      const match = expression.slice(index).match(/^(?:\d+(?:\.\d*)?|\.\d+)/)
      if (!match) throw new Error('Malformed number')

      tokens.push({ type: 'number', value: Number(match[0]) })
      index += match[0].length
      continue
    }

    if (/[A-Za-z]/.test(char)) {
      const match = expression.slice(index).match(/^[A-Za-z]+[1-9]\d*/)
      if (!match) throw new Error('Invalid reference')

      tokens.push({ type: 'ref', value: match[0].toUpperCase() })
      index += match[0].length
      continue
    }

    throw new Error('Invalid token')
  }

  return tokens
}

function extractDependencies(input, cols, rows) {
  if (!input.startsWith('=')) return []

  try {
    return [
      ...new Set(
        tokenizeExpression(input.slice(1))
          .filter((token) => token.type === 'ref' && isCellInGrid(token.value, cols, rows))
          .map((token) => token.value),
      ),
    ]
  } catch {
    return []
  }
}

function evaluateFormula(input, cells, cols, rows) {
  const tokens = tokenizeExpression(input.slice(1))
  let position = 0

  function peek() {
    return tokens[position]
  }

  function consume(type) {
    if (peek()?.type !== type) throw new Error(`Expected ${type}`)
    position += 1
  }

  function readReference(id) {
    if (!isCellInGrid(id, cols, rows)) throw new Error('Unknown reference')

    const cell = cells[id]
    if (!cell || cell.error) throw new Error('Referenced error')
    if (cell.value === '') throw new Error('Blank reference')

    const value = Number(cell.value)
    if (!Number.isFinite(value)) throw new Error('Non-numeric reference')

    return value
  }

  function parsePrimary() {
    const token = peek()
    if (!token) throw new Error('Unexpected end')

    if (token.type === 'number') {
      position += 1
      return token.value
    }

    if (token.type === 'ref') {
      position += 1
      return readReference(token.value)
    }

    if (token.type === '(') {
      position += 1
      const value = parseExpression()
      consume(')')
      return value
    }

    if (token.type === '+') {
      position += 1
      return parsePrimary()
    }

    if (token.type === '-') {
      position += 1
      return -parsePrimary()
    }

    throw new Error('Unexpected token')
  }

  function parseTerm() {
    let value = parsePrimary()

    while (peek()?.type === '*' || peek()?.type === '/') {
      const operator = peek().type
      position += 1
      const right = parsePrimary()
      value = operator === '*' ? value * right : value / right
    }

    return value
  }

  function parseExpression() {
    let value = parseTerm()

    while (peek()?.type === '+' || peek()?.type === '-') {
      const operator = peek().type
      position += 1
      const right = parseTerm()
      value = operator === '+' ? value + right : value - right
    }

    return value
  }

  if (tokens.length === 0) throw new Error('Empty formula')

  const result = parseExpression()
  if (position !== tokens.length || !Number.isFinite(result)) throw new Error('Malformed formula')

  return Number.isInteger(result) ? String(result) : String(Number(result.toFixed(10)))
}

function buildGraph(cells, cols, rows) {
  const deps = {}
  const dependents = {}

  Object.keys(cells).forEach((id) => {
    deps[id] = extractDependencies(cells[id].input || '', cols, rows)
    dependents[id] = []
  })

  Object.entries(deps).forEach(([id, dependencies]) => {
    dependencies.forEach((dependency) => {
      dependents[dependency]?.push(id)
    })
  })

  return { deps, dependents }
}

function collectAffected(startId, dependents) {
  const affected = new Set()
  const queue = [startId]

  while (queue.length > 0) {
    const id = queue.shift()
    if (affected.has(id)) continue

    affected.add(id)
    ;(dependents[id] || []).forEach((dependent) => queue.push(dependent))
  }

  return affected
}

function recalculateCells(cells, cols, rows, changedId = null) {
  const next = Object.fromEntries(Object.entries(cells).map(([id, cell]) => [id, { ...cell }]))
  const { deps, dependents } = buildGraph(next, cols, rows)
  const affected = changedId ? collectAffected(changedId, dependents) : new Set(Object.keys(next))
  const inDegree = {}
  const queue = []
  const evaluated = new Set()

  affected.forEach((id) => {
    inDegree[id] = deps[id].filter((dependency) => affected.has(dependency)).length
    if (inDegree[id] === 0) queue.push(id)
  })

  while (queue.length > 0) {
    const id = queue.shift()
    const input = next[id].input.trim()

    if (!input.startsWith('=')) {
      next[id].value = next[id].input
      next[id].error = null
    } else {
      try {
        next[id].value = evaluateFormula(input, next, cols, rows)
        next[id].error = null
      } catch {
        next[id].value = ERROR
        next[id].error = ERROR
      }
    }

    evaluated.add(id)
    ;(dependents[id] || []).forEach((dependent) => {
      if (!affected.has(dependent)) return
      inDegree[dependent] -= 1
      if (inDegree[dependent] === 0) queue.push(dependent)
    })
  }

  affected.forEach((id) => {
    if (!evaluated.has(id)) {
      next[id].value = CIRCULAR
      next[id].error = CIRCULAR
    }
  })

  return next
}

function clampDimension(value, min, max) {
  const number = Number(value)
  if (!Number.isFinite(number)) return min
  return Math.min(max, Math.max(min, Math.floor(number)))
}

export default function Spreadsheet() {
  const [cols, setCols] = useState(DEFAULT_COLS)
  const [rows, setRows] = useState(DEFAULT_ROWS)
  const [cells, setCells] = useState(() => recalculateCells(createCells(DEFAULT_COLS, DEFAULT_ROWS), DEFAULT_COLS, DEFAULT_ROWS))
  const [selected, setSelected] = useState('A1')
  const [editing, setEditing] = useState('A1')
  const [draft, setDraft] = useState('')
  const gridRef = useRef(null)

  const columnHeaders = useMemo(() => Array.from({ length: cols }, (_, index) => columnName(index)), [cols])

  function commitCell(id = editing, value = draft) {
    if (!id || !cells[id]) return

    setCells((current) => {
      const next = {
        ...current,
        [id]: {
          ...current[id],
          input: value,
        },
      }

      return recalculateCells(next, cols, rows, id)
    })
  }

  function openCell(id) {
    if (editing && editing !== id) commitCell(editing, draft)

    setSelected(id)
    setEditing(id)
    setDraft(cells[id]?.input || '')
  }

  function handleFormulaChange(value) {
    setDraft(value)
    if (!editing) setEditing(selected)
  }

  function handleRowsChange(value) {
    const nextRows = clampDimension(value, 1, MAX_ROWS)
    setRows(nextRows)

    setCells((current) => recalculateCells(createCells(cols, nextRows, current), cols, nextRows))
    if (!isCellInGrid(selected, cols, nextRows)) {
      setSelected('A1')
      setEditing('A1')
      setDraft(cells.A1?.input || '')
    }
  }

  function handleColsChange(value) {
    const nextCols = clampDimension(value, 1, MAX_COLS)
    setCols(nextCols)

    setCells((current) => recalculateCells(createCells(nextCols, rows, current), nextCols, rows))
    if (!isCellInGrid(selected, nextCols, rows)) {
      setSelected('A1')
      setEditing('A1')
      setDraft(cells.A1?.input || '')
    }
  }

  useEffect(() => {
    const selectedCell = gridRef.current?.querySelector(`[data-cell="${selected}"]`)
    selectedCell?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [selected])

  useEffect(() => {
    const activeInput = gridRef.current?.querySelector('[data-active-editor="true"]')
    activeInput?.focus()
    activeInput?.select()
  }, [editing])

  return (
    <section className="spreadsheet" aria-label="Spreadsheet engine">
      <div className="toolbar">
        <div className="dimension-control">
          <label htmlFor="column-count">Columns</label>
          <input
            id="column-count"
            type="number"
            min="1"
            max={MAX_COLS}
            value={cols}
            onChange={(event) => handleColsChange(event.target.value)}
          />
        </div>
        <div className="dimension-control">
          <label htmlFor="row-count">Rows</label>
          <input
            id="row-count"
            type="number"
            min="1"
            max={MAX_ROWS}
            value={rows}
            onChange={(event) => handleRowsChange(event.target.value)}
          />
        </div>
      </div>

      <div className="formula-bar">
        <div className="active-cell" aria-label="Selected cell">
          {selected}
        </div>
        <input
          className="formula-input"
          value={editing === selected ? draft : cells[selected]?.input || ''}
          onChange={(event) => handleFormulaChange(event.target.value)}
          onFocus={() => {
            setEditing(selected)
            setDraft(cells[selected]?.input || '')
          }}
          onBlur={() => commitCell(selected, draft)}
          aria-label="Formula bar"
          spellCheck="false"
        />
      </div>

      <div className="grid-shell" ref={gridRef}>
        <div className="sheet-grid" style={{ gridTemplateColumns: `48px repeat(${cols}, 112px)` }}>
          <div className="corner-cell" />
          {columnHeaders.map((name) => (
            <div className="header-cell column-header" key={name}>
              {name}
            </div>
          ))}

          {Array.from({ length: rows }, (_, row) => (
            <React.Fragment key={row}>
              <div className="header-cell row-header">{row + 1}</div>
              {Array.from({ length: cols }, (_, col) => {
                const id = cellId(col, row)
                const cell = cells[id]
                const isSelected = selected === id
                const isEditing = editing === id

                return (
                  <div
                    key={id}
                    data-cell={id}
                    role="gridcell"
                    tabIndex={0}
                    className={`sheet-cell${isSelected ? ' is-selected' : ''}${cell?.error ? ' has-error' : ''}`}
                    onMouseDown={(event) => {
                      event.preventDefault()
                      openCell(id)
                    }}
                  >
                    {isEditing ? (
                      <input
                        data-active-editor="true"
                        className="cell-editor"
                        value={draft}
                        onChange={(event) => setDraft(event.target.value)}
                        onBlur={() => commitCell(id, draft)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') {
                            commitCell(id, draft)
                            setEditing(null)
                          }
                        }}
                        spellCheck="false"
                      />
                    ) : (
                      <span className="cell-value">{cell?.value || ''}</span>
                    )}
                  </div>
                )
              })}
            </React.Fragment>
          ))}
        </div>
      </div>
    </section>
  )
}
