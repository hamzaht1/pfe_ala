import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

/**
 * Tests des règles de scoring quiz, sans dépendance Mongo.
 * On extrait la logique pure depuis quiz.controller.js et on la replique ici
 * pour la tester en isolation (smoke test).
 */

function isAnswerCorrect(question, payload) {
  if (question.type === 'mcq') {
    return payload.selectedOptionId === question.correctOptionId;
  }
  if (question.type === 'true_false') {
    return payload.selectedAnswer === question.correctAnswer;
  }
  return false;
}

function computeFinalScore(correctAnswers, totalQuestions) {
  if (totalQuestions === 0) return 0;
  return Math.round((correctAnswers / totalQuestions) * 100);
}

describe('isAnswerCorrect', () => {
  it('mcq correct option matches', () => {
    const q = { type: 'mcq', correctOptionId: 'b' };
    assert.equal(isAnswerCorrect(q, { selectedOptionId: 'b' }), true);
  });

  it('mcq wrong option', () => {
    const q = { type: 'mcq', correctOptionId: 'b' };
    assert.equal(isAnswerCorrect(q, { selectedOptionId: 'a' }), false);
  });

  it('true_false true matches true', () => {
    const q = { type: 'true_false', correctAnswer: true };
    assert.equal(isAnswerCorrect(q, { selectedAnswer: true }), true);
  });

  it('true_false true mismatch false', () => {
    const q = { type: 'true_false', correctAnswer: true };
    assert.equal(isAnswerCorrect(q, { selectedAnswer: false }), false);
  });

  it('unknown type returns false', () => {
    const q = { type: 'essay', correctAnswer: true };
    assert.equal(isAnswerCorrect(q, { selectedAnswer: true }), false);
  });
});

describe('computeFinalScore', () => {
  it('all correct → 100', () => {
    assert.equal(computeFinalScore(10, 10), 100);
  });

  it('half correct → 50', () => {
    assert.equal(computeFinalScore(5, 10), 50);
  });

  it('rounded to nearest int', () => {
    // 2/3 = 66.66… → 67
    assert.equal(computeFinalScore(2, 3), 67);
  });

  it('zero questions → 0 (no division by zero)', () => {
    assert.equal(computeFinalScore(0, 0), 0);
  });
});
