/** Reglas del caso del apagón: quién mintió y con qué pista se demuestra. */
export const WITNESSES = ['bruno', 'nora', 'teo'] as const;
export type Witness = (typeof WITNESSES)[number];

export const LIAR: Witness = 'bruno';
/** El reloj detenido a las 8:30 prueba que a las 8:35 no había luz para la lámpara. */
export const PROOF = 'reloj';

export type Verdict = 'correcto' | 'testigo_equivocado' | 'prueba_equivocada';

export function judge(witness: string, item: string): Verdict {
  if (witness !== LIAR) return 'testigo_equivocado';
  return item === PROOF ? 'correcto' : 'prueba_equivocada';
}

export const allWitnessesHeard = (flag: (f: string) => boolean) => WITNESSES.every((w) => flag(`hablo_${w}`));
