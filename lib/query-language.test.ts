import { describe, expect, it } from 'vitest';

import { detectQueryLanguage, isVietnameseQuestion } from './query-language';

describe('detectQueryLanguage', () => {
  it('detects Vietnamese questions with common accents outside the old partial set', () => {
    for (const question of [
      'Bạn có thể giải thích sự khác nhau giữa hai cách này?',
      'Định nghĩa của đa hình là gì?',
      'Tại sao phải dùng đệ quy?',
      'Có những loại cấu trúc dữ liệu nào?',
    ]) {
      expect(detectQueryLanguage(question)).toBe('vi');
    }
  });

  it('detects diacritic-free Vietnamese through keyword voting', () => {
    expect(detectQueryLanguage('giai thich de quy la gi')).toBe('vi');
    expect(detectQueryLanguage('tai lieu cua lop ve chuong trinh')).toBe('vi');
  });

  it('keeps English questions English', () => {
    for (const question of [
      'What is the difference between a stack and a queue?',
      'Can you explain recursion and give an example?',
      'How does the compiler optimize memory?',
    ]) {
      expect(detectQueryLanguage(question)).toBe('en');
    }
  });

  it('falls back to English for empty or symbol-only input', () => {
    expect(detectQueryLanguage('')).toBe('en');
    expect(detectQueryLanguage(null)).toBe('en');
    expect(detectQueryLanguage(undefined)).toBe('en');
    expect(detectQueryLanguage('??? 123')).toBe('en');
  });

  it('exposes the boolean helper used by the consent card', () => {
    expect(isVietnameseQuestion('Bạn giải thích giúp mình được không?')).toBe(true);
    expect(isVietnameseQuestion('Please explain the lesson')).toBe(false);
  });
});
