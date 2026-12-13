import { describe, expect, it } from 'vitest';
import { answersSomething, BOARD_CARDS, BOARD_QUESTIONS, boardComplete, canRecord, fits } from '../src/systems/board';

describe('tablero de detective', () => {
  it('cada pregunta tiene una tarjeta que la responde', () => {
    for (const q of BOARD_QUESTIONS) expect(BOARD_CARDS).toContain(q.answer);
    expect(new Set(BOARD_QUESTIONS.map((q) => q.answer)).size).toBe(BOARD_QUESTIONS.length);
  });
  it('hay tarjetas de sobra para pensar', () => {
    expect(BOARD_CARDS.length).toBeGreaterThan(BOARD_QUESTIONS.length);
  });
  it('valida tarjetas y teoría completa', () => {
    expect(fits('cuando', 'reloj')).toBe(true);
    expect(fits('cuando', 'hilo')).toBe(false);
    const all = Object.fromEntries(BOARD_QUESTIONS.map((q) => [q.id, q.answer]));
    expect(boardComplete(all)).toBe(true);
    expect(boardComplete({ ...all, mintio: 'nota' })).toBe(false);
    expect(answersSomething('postit', {})).toBe(false);
    expect(answersSomething('reloj', {})).toBe(true);
    expect(answersSomething('reloj', { cuando: 'reloj' })).toBe(false);
  });
  it('solo graba con HTTPS y MediaRecorder', () => {
    expect(canRecord({ isSecureContext: true, hasMediaDevices: true, hasMediaRecorder: true })).toBe(true);
    expect(canRecord({ isSecureContext: false, hasMediaDevices: true, hasMediaRecorder: true })).toBe(false);
    expect(canRecord({ isSecureContext: true, hasMediaDevices: false, hasMediaRecorder: true })).toBe(false);
  });
});
