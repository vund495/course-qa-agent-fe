/**
 * Deterministic query-language detection for localized UI copy.
 *
 * Mirrors the backend `app/services/language_service.detect_query_language`
 * so a consent card, a notice, and the answer it belongs to never disagree:
 * Vietnamese diacritics win immediately, otherwise Vietnamese and English
 * keyword counts are compared and ties fall back to English.
 */

const VI_DIACRITICS =
  'àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ' +
  'ÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ';

const VI_WORDS = new Set([
  'la', 'gi', 'sao', 'tai', 'nhu', 'the', 'nao', 'khong', 'co', 'duoc',
  'cho', 've', 'cua', 'va', 'trong', 'khi', 'de', 'di', 'ban', 'toi', 'minh',
  'giup', 'voi', 'hoc', 'bai', 'tai_lieu', 'chuong', 'phan', 'lop', 'thay',
  'em', 'anh', 'chi', 'con', 'cai', 'nay', 'do', 'kia', 'tai_sao', 'lam',
  'nen', 'phai', 'biet', 'chua', 'roi', 'rat', 'qua', 'hon', 'nhat', 'v',
  'dc', 'ko', 'k', 'vs', 'lieu', 'co_the', 'nhung', 'ma', 'chac', 'kiem_tra',
  'chay', 'he', 'thong', 'boi', 'mat', 'danh', 'sach', 'trang', 'chuong_trinh',
]);

const EN_WORDS = new Set([
  'what', 'why', 'how', 'when', 'where', 'which', 'who', 'whom', 'whose',
  'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had',
  'do', 'does', 'did', 'can', 'could', 'should', 'would', 'will', 'shall',
  'may', 'might', 'must', 'the', 'a', 'an', 'this', 'that', 'these', 'those',
  'in', 'on', 'at', 'to', 'for', 'from', 'with', 'by', 'about', 'against',
  'between', 'into', 'through', 'during', 'before', 'after', 'above', 'below',
  'and', 'or', 'but', 'if', 'because', 'as', 'until', 'while', 'of', 'than',
  'explain', 'difference', 'compare', 'summary', 'summarize', 'describe', 'show',
  'please', 'help', 'tell', 'give', 'write', 'code', 'example', 'faster',
  'pitfalls', 'practices', 'regarding', 'advantages', 'disadvantages', 'overview',
  'best', 'better', 'memory', 'compile', 'compiler', 'runtime', 'performance',
]);

export type QueryLanguage = 'vi' | 'en';

export function detectQueryLanguage(text: string | null | undefined): QueryLanguage {
  if (!text) return 'en';

  for (const character of text) {
    if (VI_DIACRITICS.includes(character)) return 'vi';
  }

  const words = text.toLowerCase().match(/[a-z]+/g) ?? [];
  if (words.length === 0) return 'en';

  let viCount = 0;
  let enCount = 0;
  for (const word of words) {
    if (VI_WORDS.has(word)) viCount += 1;
    if (EN_WORDS.has(word)) enCount += 1;
  }

  return viCount > enCount ? 'vi' : 'en';
}

export function isVietnameseQuestion(text: string | null | undefined): boolean {
  return detectQueryLanguage(text) === 'vi';
}
