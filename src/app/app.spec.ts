import { TestBed } from '@angular/core/testing';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
    }).compileComponents();
  });

  it('should render the file import controls and disable validation initially', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('#page-title')?.textContent).toContain(
      'Ponto e folha',
    );
    expect(compiled.querySelectorAll('input[type="file"]')).toHaveLength(2);
    expect(
      compiled.querySelector<HTMLButtonElement>('.validate-button')?.disabled,
    ).toBe(true);
  });

  it('should clear selected files and the validation report', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const inputs = compiled.querySelectorAll<HTMLInputElement>(
      'input[type="file"]',
    );
    for (const [index, input] of inputs.entries()) {
      const file = new File(
        ['spreadsheet'],
        index === 0 ? 'folha.xlsx' : 'ponto.xlsx',
        {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        },
      );
      Object.defineProperty(input, 'files', {
        configurable: true,
        value: [file],
      });
      input.dispatchEvent(new Event('change'));
    }
    fixture.detectChanges();

    expect(compiled.textContent).toContain('folha.xlsx');
    expect(compiled.textContent).toContain('ponto.xlsx');

    compiled.querySelector<HTMLButtonElement>('.clear-button')?.click();
    fixture.detectChanges();

    expect(compiled.textContent).not.toContain('folha.xlsx');
    expect(compiled.textContent).not.toContain('ponto.xlsx');
    expect(compiled.querySelector('.results')).toBeNull();
    expect(
      compiled.querySelector<HTMLButtonElement>('.validate-button')?.disabled,
    ).toBe(true);
  });
});
