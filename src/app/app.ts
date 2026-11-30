import { CommonModule } from '@angular/common';
import { Component, computed, ElementRef, signal, ViewChild } from '@angular/core';
import {
  compareWorkbooks,
  readWorkbook,
  type ValidationReport,
} from './validation';

@Component({
  imports: [CommonModule],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  @ViewChild('resultsSection')
  private resultsSection?: ElementRef<HTMLElement>;

  protected readonly folhaFile = signal<File | null>(null);
  protected readonly pontoFile = signal<File | null>(null);
  protected readonly report = signal<ValidationReport | null>(null);
  protected readonly errorMessage = signal('');
  protected readonly isValidating = signal(false);
  protected readonly copied = signal(false);
  protected readonly canValidate = computed(
    () => !!this.folhaFile() && !!this.pontoFile() && !this.isValidating(),
  );
  protected readonly issueCount = computed(
    () =>
      this.report()?.inconsistencies.reduce(
        (total, item) => total + item.items.length,
        0,
      ) ?? 0,
  );
  protected readonly reportText = computed(
    () =>
      this.report()
        ?.inconsistencies.map((item) => item.reportLine)
        .join('\n') ?? '',
  );

  protected onFileSelected(
    event: Event,
    fileType: 'folha' | 'ponto',
  ): void {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) {
      return;
    }

    this.setFile(fileType, input.files?.[0] ?? null);
    input.value = '';
  }

  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
  }

  protected onDrop(event: DragEvent, fileType: 'folha' | 'ponto'): void {
    event.preventDefault();
    this.setFile(fileType, event.dataTransfer?.files[0] ?? null);
  }

  protected async validate(): Promise<void> {
    const folha = this.folhaFile();
    const ponto = this.pontoFile();
    if (!folha || !ponto || this.isValidating()) {
      return;
    }

    this.errorMessage.set('');
    this.report.set(null);
    this.copied.set(false);
    this.isValidating.set(true);

    try {
      const [folhaRows, pontoRows] = await Promise.all([
        readWorkbook(folha),
        readWorkbook(ponto),
      ]);
      const result = compareWorkbooks(folhaRows, pontoRows);
      if (result.folhaEmployeeCount === 0 || result.pontoEmployeeCount === 0) {
        throw new Error(
          'Não foram encontradas matrículas em um dos arquivos. Confira o formato e o conteúdo das primeiras planilhas.',
        );
      }
      this.report.set(result);
      requestAnimationFrame(() => {
        this.resultsSection?.nativeElement.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      });
    } catch (error: unknown) {
      this.errorMessage.set(
        error instanceof Error
          ? `Não foi possível ler os arquivos selecionados. ${error.message}`
          : 'Não foi possível ler os arquivos selecionados. Verifique se são planilhas .xlsx válidas.',
      );
    } finally {
      this.isValidating.set(false);
    }
  }

  protected clear(): void {
    if (this.isValidating()) {
      return;
    }

    this.folhaFile.set(null);
    this.pontoFile.set(null);
    this.report.set(null);
    this.errorMessage.set('');
    this.copied.set(false);
  }

  protected async copyReport(): Promise<void> {
    const report = this.report();
    if (!report || report.inconsistencies.length === 0) {
      return;
    }

    const text = report.inconsistencies
      .map((item) => item.reportLine)
      .join('\n');

    try {
      await navigator.clipboard.writeText(text);
      this.copied.set(true);
      this.errorMessage.set('');
    } catch {
      this.errorMessage.set(
        'Não foi possível copiar o relatório. Verifique a permissão de área de transferência do navegador.',
      );
    }
  }

  protected formatFileSize(file: File): string {
    if (file.size < 1024) {
      return `${file.size} B`;
    }
    if (file.size < 1024 * 1024) {
      return `${(file.size / 1024).toFixed(1)} KB`;
    }
    return `${(file.size / (1024 * 1024)).toFixed(1)} MB`;
  }

  private setFile(fileType: 'folha' | 'ponto', file: File | null): void {
    this.errorMessage.set('');
    this.report.set(null);
    this.copied.set(false);

    if (!file) {
      return;
    }

    if (!file.name.toLowerCase().endsWith('.xlsx')) {
      this.clearFile(fileType);
      this.errorMessage.set(
        `O arquivo "${file.name}" não é .xlsx. Selecione uma planilha do Excel no formato .xlsx.`,
      );
      return;
    }

    if (file.size === 0) {
      this.clearFile(fileType);
      this.errorMessage.set(`O arquivo "${file.name}" está vazio.`);
      return;
    }

    if (fileType === 'folha') {
      this.folhaFile.set(file);
    } else {
      this.pontoFile.set(file);
    }
  }

  private clearFile(fileType: 'folha' | 'ponto'): void {
    if (fileType === 'folha') {
      this.folhaFile.set(null);
    } else {
      this.pontoFile.set(null);
    }
  }
}
