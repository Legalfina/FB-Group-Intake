// A stand-in for one Google Sheets tab, for the Apps Script: cells in rows, and a hard rule that a cell already
// filled in can never be written again. Any test that would overwrite the owner's data fails loudly.

export class FakeTab {
  readonly writes: string[] = [];
  boldRange: string | null = null;
  frozenRows = 0;

  constructor(readonly rows: string[][]) {}

  getLastRow(): number {
    return this.rows.length;
  }

  getLastColumn(): number {
    return Math.max(0, ...this.rows.map(row => row.length));
  }

  getRange(row: number, column: number, rowCount = 1, columnCount = 1): FakeRange {
    return new FakeRange(this, row, column, rowCount, columnCount);
  }

  appendRow(values: string[]): void {
    this.writes.push(`append row ${this.rows.length + 1}`);
    this.rows.push(values.map(String));
  }

  setFrozenRows(count: number): void {
    this.frozenRows = count;
  }

  cell(row: number, column: number): string {
    return this.rows[row - 1]?.[column - 1] ?? '';
  }
}

class FakeRange {
  constructor(
    private readonly tab: FakeTab,
    private readonly row: number,
    private readonly column: number,
    private readonly rowCount: number,
    private readonly columnCount: number
  ) {}

  getDisplayValues(): string[][] {
    const values: string[][] = [];
    for (let r = 0; r < this.rowCount; r++) {
      const line: string[] = [];
      for (let c = 0; c < this.columnCount; c++) {
        line.push(this.tab.cell(this.row + r, this.column + c));
      }
      values.push(line);
    }
    return values;
  }

  getValues(): string[][] {
    return this.getDisplayValues();
  }

  setValues(values: string[][]): void {
    values.forEach((line, r) =>
      line.forEach((value, c) => {
        const rowIndex = this.row + r - 1;
        const columnIndex = this.column + c - 1;
        const existing = this.tab.cell(rowIndex + 1, columnIndex + 1);
        if (existing !== '') {
          throw new Error(`Overwrote a filled cell at row ${rowIndex + 1}, column ${columnIndex + 1} ("${existing}")`);
        }
        while (this.tab.rows.length <= rowIndex) this.tab.rows.push([]);
        const target = this.tab.rows[rowIndex]!;
        while (target.length < columnIndex) target.push('');
        target[columnIndex] = String(value);
      })
    );
    this.tab.writes.push(`set row ${this.row} from column ${this.column}`);
  }

  setFontWeight(): FakeRange {
    this.tab.boldRange = `row ${this.row}, ${this.columnCount} columns`;
    return this;
  }
}
