/** Id della sezione di un turno: il pulsante «Vai al turno in corso» la cerca nella pagina. */
export function roundSectionId(round: number): string {
  return `turno-${round}`;
}
