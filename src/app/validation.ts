import { readSheet } from 'read-excel-file/browser';

export type ExcelValue = string | number | boolean | Date | null;
export type ExcelRow = ExcelValue[];

export interface Inconsistency {
  matricula: number;
  nome: string;
  items: string[];
  reportLine: string;
}

export interface ValidationReport {
  folhaEmployeeCount: number;
  pontoEmployeeCount: number;
  inconsistencies: Inconsistency[];
}

const MAP_EVENTO = [
  ['HN', 2],
  ['DSR', 3],
  ['HE60', 194],
  ['HE100', 82],
  ['ADNoturno', 1252],
  ['ADNoturno60', 1479],
  ['HE Noturno60', 1431],
  ['HE Noturno100', 1430],
  ['He Intervalo', 1470],
  ['HeInterjornada', 1471],
  ['Falta', 1445],
  ['DsrFalta', 1447],
  ['Atrazo', 38],
] as const satisfies readonly (readonly [string, number])[];

const FIELD_TO_COLUMN = [
  ['HN', 3],
  ['DSR', 4],
  ['HE60', 5],
  ['HE100', 6],
  ['ADNoturno', 7],
  ['ADNoturno60', 8],
  ['HE Noturno60', 9],
  ['HE Noturno100', 10],
  ['He Intervalo', 11],
  ['HeInterjornada', 12],
  ['Falta', 13],
  ['DsrFalta', 14],
  ['Atrazo', 15],
] as const satisfies readonly (readonly [string, number])[];

type Cents = bigint;

interface FolhaRecord {
  nome: string;
  eventos: Map<number, Cents | null>;
  descricoes: Map<number, string>;
}

interface PontoRecord {
  matricula: number;
  nome: string;
  valores: Map<string, Cents | null>;
}

export async function readWorkbook(file: File): Promise<ExcelRow[]> {
  return readSheet(file);
}

export function compareWorkbooks(
  folhaRows: ExcelRow[],
  pontoRows: ExcelRow[],
): ValidationReport {
  const folha = readFolha(folhaRows);
  const ponto = readPonto(pontoRows);
  const pontosPorMatricula = new Map<number, PontoRecord>();
  const inconsistencias = new Map<number, { nome: string; items: string[] }>();

  for (const registro of ponto) {
    pontosPorMatricula.set(registro.matricula, registro);
  }

  for (const registro of ponto) {
    const dadosFolha = folha.get(registro.matricula);
    if (!dadosFolha) {
      continue;
    }

    const items: string[] = [];
    for (const [campo, codigo] of MAP_EVENTO) {
      const valorPonto = registro.valores.get(campo) ?? null;
      if (valorPonto === null || valorPonto === 0n) {
        continue;
      }

      const valorFolha = dadosFolha.eventos.get(codigo) ?? null;
      if (valorFolha === null) {
        items.push(
          `VALOR INCORRETO ${campo} Ponto=${formatCents(valorPonto)} Folha=INEXISTENTE`,
        );
      } else if (valorPonto !== valorFolha) {
        items.push(
          `VALOR INCORRETO ${campo} Ponto=${formatCents(valorPonto)} Folha=${formatCents(valorFolha)}`,
        );
      }
    }

    if (items.length > 0) {
      inconsistencias.set(registro.matricula, {
        nome: registro.nome,
        items,
      });
    }
  }

  for (const [matricula, dadosFolha] of folha) {
    const registroPonto = pontosPorMatricula.get(matricula);
    let inconsistenciasPessoa = inconsistencias.get(matricula);

    if (!inconsistenciasPessoa) {
      inconsistenciasPessoa = {
        nome: registroPonto?.nome ?? dadosFolha.nome,
        items: [],
      };
      inconsistencias.set(matricula, inconsistenciasPessoa);
    }

    for (const [campo, codigo] of MAP_EVENTO) {
      const valorFolha = dadosFolha.eventos.get(codigo) ?? null;
      if (valorFolha === null || valorFolha === 0n) {
        continue;
      }

      const valorPonto = registroPonto?.valores.get(campo) ?? null;
      if (valorPonto === null || valorPonto === 0n) {
        const descricao = dadosFolha.descricoes.get(codigo) || campo;
        inconsistenciasPessoa.items.push(
          `${descricao} Ponto=INEXISTENTE Folha=${formatCents(valorFolha)}`,
        );
      }
    }
  }

  const result = [...inconsistencias]
    .filter(([, entry]) => entry.items.length > 0)
    .map(([matricula, entry]) => ({
      matricula,
      nome: entry.nome,
      items: entry.items,
      reportLine: `Matricula:${matricula} Nome:${entry.nome} ${entry.items.join(' ')}`,
    }));

  return {
    folhaEmployeeCount: folha.size,
    pontoEmployeeCount: pontosPorMatricula.size,
    inconsistencies: result,
  };
}

function readFolha(rows: ExcelRow[]): Map<number, FolhaRecord> {
  const folha = new Map<number, FolhaRecord>();

  rows.forEach((row, rowNumber) => {
    if (rowNumber < 2 || row[0] == null) {
      return;
    }

    const matricula = toInteger(row[0]);
    const codigo = toInteger(row[5]);
    if (matricula === null || codigo === null || codigo <= 0) {
      return;
    }

    let registro = folha.get(matricula);
    if (!registro) {
      registro = {
        nome: toText(row[1]),
        eventos: new Map<number, Cents | null>(),
        descricoes: new Map<number, string>(),
      };
      folha.set(matricula, registro);
    }

    registro.eventos.set(codigo, toCents(row[7]));
    registro.descricoes.set(codigo, toText(row[6]));
  });

  return folha;
}

function readPonto(rows: ExcelRow[]): PontoRecord[] {
  const registros: PontoRecord[] = [];

  rows.forEach((row, rowNumber) => {
    if (rowNumber < 6 || row[1] == null) {
      return;
    }

    const matricula = toInteger(row[1]);
    if (matricula === null) {
      return;
    }

    const valores = new Map<string, Cents | null>();
    for (const [campo, columnIndex] of FIELD_TO_COLUMN) {
      valores.set(campo, toCents(row[columnIndex]));
    }

    registros.push({
      matricula,
      nome: toText(row[2]),
      valores,
    });
  });

  return registros;
}

function toInteger(value: ExcelValue | undefined): number | null {
  if (value == null || typeof value === 'boolean' || value instanceof Date) {
    return null;
  }

  const number = typeof value === 'number' ? value : Number(value.trim());
  return Number.isFinite(number) ? Math.trunc(number) : null;
}

function toText(value: ExcelValue | undefined): string {
  return value == null ? '' : String(value);
}

function toCents(value: ExcelValue | undefined): Cents | null {
  if (value == null || typeof value === 'boolean') {
    return null;
  }

  let text =
    value instanceof Date
      ? excelDateToTimeText(value)
      : (typeof value === 'number' ? value.toString() : value).trim();
  if (!text || ['nan', 'null', '-'].includes(text.toLowerCase())) {
    return null;
  }

  text = text.replace(/\s/g, '');
  if (text.includes(':')) {
    const parts = text.split(':');
    if (parts.length === 2 || parts.length === 3) {
      text = `${parts[0]}.${parts[1]}`;
    }
  }

  const decimalPoints = [...text.matchAll(/\./g)].length;
  if (decimalPoints > 1) {
    const lastDecimalPoint = text.lastIndexOf('.');
    text =
      text.slice(0, lastDecimalPoint).replace(/\./g, '') +
      text.slice(lastDecimalPoint);
  }

  let cents = parseDecimalCents(text);
  if (cents === null) {
    cents = parseDecimalCents(text.replace(',', '.'));
  }
  return cents;
}

function excelDateToTimeText(value: Date): string {
  const excelEpoch = Date.UTC(1899, 11, 30);
  const totalMinutes = Math.round((value.getTime() - excelEpoch) / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours}:${minutes.toString().padStart(2, '0')}`;
}

function parseDecimalCents(text: string): Cents | null {
  const match = /^([+-]?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(text);
  if (!match || (!match[2] && !match[3])) {
    return null;
  }

  const exponent = Number(match[4] ?? 0);
  if (!Number.isSafeInteger(exponent)) {
    return null;
  }

  const fraction = match[3] ?? '';
  const digits = `${match[2] || '0'}${fraction}`.replace(/^0+(?=\d)/, '');
  let coefficient: bigint;
  try {
    coefficient = BigInt(digits || '0');
  } catch {
    return null;
  }

  const scale = fraction.length - exponent - 2;
  if (Math.abs(scale) > 1_000) {
    return null;
  }

  let cents: bigint;
  if (scale <= 0) {
    cents = coefficient * 10n ** BigInt(-scale);
  } else {
    const divisor = 10n ** BigInt(scale);
    const quotient = coefficient / divisor;
    const remainder = coefficient % divisor;
    cents = quotient + (remainder * 2n >= divisor ? 1n : 0n);
  }

  return match[1] === '-' ? -cents : cents;
}

function formatCents(value: Cents): string {
  const negative = value < 0n;
  const absolute = negative ? -value : value;
  const whole = absolute / 100n;
  const fraction = (absolute % 100n).toString().padStart(2, '0').replace(/0+$/, '');
  return `${negative ? '-' : ''}${whole.toString()}${fraction ? `.${fraction}` : ''}`;
}
