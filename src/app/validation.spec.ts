import { describe, expect, it } from 'vitest';
import { compareWorkbooks, type ExcelRow, type ExcelValue } from './validation';

function row(cells: Record<number, ExcelValue>): ExcelRow {
  const values: ExcelRow = Array.from({ length: 16 }, () => null);
  for (const [column, value] of Object.entries(cells)) {
    values[Number(column)] = value;
  }
  return values;
}

function createFolhaRows(): ExcelRow[] {
  return [
    row({}),
    row({}),
    row({
      0: 8,
      1: 'VALDELI IZIDORO DE ASSIS',
      5: 194,
      6: 'Horas Extras 60%',
      7: 40.06,
    }),
    row({
      0: 8,
      1: 'VALDELI IZIDORO DE ASSIS',
      5: 82,
      6: 'Horas Extras 100%',
      7: 8.05,
    }),
    row({
      0: 39,
      1: 'ADRIANA FEROLLA',
      5: 194,
      6: 'Horas Extras 60%',
      7: 40.06,
    }),
    row({
      0: 39,
      1: 'ADRIANA FEROLLA',
      5: 82,
      6: 'Horas Extras 100%',
      7: 28.05,
    }),
  ];
}

function createPontoRows(he60: ExcelValue = '040:06'): ExcelRow[] {
  return [
    row({}),
    row({}),
    row({}),
    row({}),
    row({}),
    row({}),
    row({
      1: 8,
      2: 'VALDELI IZIDORO DE ASSIS',
      5: he60,
      6: '008:05',
    }),
  ];
}

describe('compareWorkbooks', () => {
  it('reports only the missing point events for employees and files provided', () => {
    const result = compareWorkbooks(createFolhaRows(), createPontoRows());

    expect(result.folhaEmployeeCount).toBe(2);
    expect(result.pontoEmployeeCount).toBe(1);
    expect(result.inconsistencies).toHaveLength(1);
    expect(result.inconsistencies[0].reportLine).toBe(
      'Matricula:39 Nome:ADRIANA FEROLLA Horas Extras 60% Ponto=INEXISTENTE Folha=40.06 Horas Extras 100% Ponto=INEXISTENTE Folha=28.05',
    );
  });

  it('compares time strings and rounds decimal values to two places', () => {
    const folhaRows = createFolhaRows();
    folhaRows[2][7] = 40.06;
    const result = compareWorkbooks(folhaRows, createPontoRows('040:07'));

    expect(result.inconsistencies[0].items).toContain(
      'VALOR INCORRETO HE60 Ponto=40.07 Folha=40.06',
    );
    expect(result.inconsistencies[0].items).not.toContain(
      'VALOR INCORRETO HE100 Ponto=8.05 Folha=8.05',
    );
  });

  it('converts Excel-formatted time cells to the existing HH:mm comparison format', () => {
    const folhaRows = createFolhaRows();
    const pontoRows = createPontoRows(
      new Date(Date.UTC(1899, 11, 30) + (40 * 60 + 6) * 60_000),
    );

    const result = compareWorkbooks(folhaRows, pontoRows);

    expect(result.inconsistencies).toHaveLength(1);
    expect(result.inconsistencies[0].matricula).toBe(39);
    expect(result.inconsistencies[0].items).not.toContain(
      'VALOR INCORRETO HE60 Ponto=40.06 Folha=40.06',
    );
  });

  it('rounds floating-point Excel values to two decimal places before comparing', () => {
    const folhaRows = createFolhaRows();
    folhaRows.push(
      row({
        0: 8,
        1: 'VALDELI IZIDORO DE ASSIS',
        5: 1479,
        6: 'Adicional noturno 60%',
        7: 8.03,
      }),
    );
    const pontoRows = createPontoRows();
    pontoRows[6][8] = 8.029999999999998;

    const result = compareWorkbooks(folhaRows, pontoRows);

    expect(result.inconsistencies).toHaveLength(1);
    expect(result.inconsistencies[0].matricula).toBe(39);
  });

  it('does not report zero-valued point fields or unmatched point-only employees', () => {
    const folhaRows = createFolhaRows();
    folhaRows.push(
      row({
        0: 8,
        1: 'VALDELI IZIDORO DE ASSIS',
        5: 2,
        6: 'Hora normal',
        7: 0,
      }),
    );
    const pontoRows = createPontoRows();
    pontoRows[6][3] = '0';
    pontoRows.push(
      row({
        1: 999,
        2: 'FUNCIONÁRIO FORA DA FOLHA',
        5: '050:00',
      }),
    );

    const result = compareWorkbooks(folhaRows, pontoRows);

    expect(result.pontoEmployeeCount).toBe(2);
    expect(result.inconsistencies).toHaveLength(1);
    expect(result.inconsistencies[0].matricula).toBe(39);
  });
});
