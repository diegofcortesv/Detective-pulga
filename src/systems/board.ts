/**
 * Tablero de detective: cada pregunta de la teoría se responde con una tarjeta de pista. Una tarjeta bien
 * puesta se une con hilo rojo a la foto de Puntadas. Hay tarjetas que no responden ninguna pregunta.
 */
export interface BoardQuestion {
  id: string;
  answer: string;
}

export const BOARD_QUESTIONS: BoardQuestion[] = [
  { id: 'cuando', answer: 'reloj' },
  { id: 'vitrina', answer: 'hilo' },
  { id: 'mintio', answer: 'bruno' },
  { id: 'escondite', answer: 'boton' },
];

/** Tarjetas del tablero: las pistas del inventario y el testigo que mintió. */
export const BOARD_CARDS = ['reloj', 'hilo', 'postit', 'bruno', 'nota', 'boton'];

export const fits = (questionId: string, card: string) => BOARD_QUESTIONS.some((q) => q.id === questionId && q.answer === card);

export const boardComplete = (placed: Record<string, string>) => BOARD_QUESTIONS.every((q) => placed[q.id] === q.answer);

/** ¿Hay alguna pregunta abierta que esta tarjeta responda? Sirve para el mensaje de Lumi al soltarla. */
export const answersSomething = (card: string, placed: Record<string, string>) => BOARD_QUESTIONS.some((q) => q.answer === card && placed[q.id] !== card);

/** Grabar solo funciona con HTTPS (o localhost) y un navegador con MediaRecorder. */
export function canRecord(env: { isSecureContext?: boolean; hasMediaDevices?: boolean; hasMediaRecorder?: boolean }) {
  return !!(env.isSecureContext && env.hasMediaDevices && env.hasMediaRecorder);
}
