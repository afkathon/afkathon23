import { QuestionCardData } from "../types";

// Mirrors backend app/core/grounding.py _PUNCTUATION_RE
const PUNCTUATION_CHAR_RE = /[\s.,?!'"`“”‘’()[\]{}<>:;~·\-_/\\|%#@&*+=^\n\r\t]/;

export interface HighlightMatch {
  questionId: string;
  questionIndex: number; // 0-based
  start: number;
  end: number;
}

export interface TextSegment {
  text: string;
  match?: HighlightMatch;
}

/**
 * Finds the exact [start, end) character range of `quote` inside `sourceText`,
 * using the same punctuation/whitespace normalization rules as backend grounding.py.
 */
export function findQuoteRangeInText(
  sourceText: string,
  quote: string,
  minCharLen = 4
): { start: number; end: number } | null {
  const cleanSource = sourceText || "";
  const cleanQuote = (quote || "").trim();
  if (!cleanSource || !cleanQuote) return null;

  // 1. Fast-path exact match
  const exactIdx = cleanSource.indexOf(cleanQuote);
  if (exactIdx !== -1) {
    return { start: exactIdx, end: exactIdx + cleanQuote.length };
  }

  // 2. Normalized substring match with index back-mapping
  const normSourceChars: string[] = [];
  const origIndices: number[] = [];
  for (let i = 0; i < cleanSource.length; i += 1) {
    const ch = cleanSource[i];
    if (!PUNCTUATION_CHAR_RE.test(ch)) {
      normSourceChars.push(ch.toLowerCase());
      origIndices.push(i);
    }
  }

  const normQuoteChars: string[] = [];
  for (let i = 0; i < cleanQuote.length; i += 1) {
    const ch = cleanQuote[i];
    if (!PUNCTUATION_CHAR_RE.test(ch)) {
      normQuoteChars.push(ch.toLowerCase());
    }
  }

  if (normQuoteChars.length < minCharLen) return null;

  const normSource = normSourceChars.join("");
  const normQuote = normQuoteChars.join("");
  const matchPos = normSource.indexOf(normQuote);
  if (matchPos === -1) return null;

  const start = origIndices[matchPos];
  const end = origIndices[matchPos + normQuote.length - 1] + 1;
  return { start, end };
}

/**
 * Computes all matched highlight ranges for questions against a source text.
 */
export function computeHighlightMatches(
  sourceText: string,
  questions: QuestionCardData[],
  field: "source_quote" | "jd_requirement"
): HighlightMatch[] {
  const matches: HighlightMatch[] = [];
  questions.forEach((card, index) => {
    const target = field === "source_quote" ? card.source_quote : card.jd_requirement;
    if (!target || !target.trim()) return;
    const range = findQuoteRangeInText(sourceText, target, field === "source_quote" ? 6 : 4);
    if (range) {
      matches.push({
        questionId: card.id,
        questionIndex: index,
        start: range.start,
        end: range.end,
      });
    }
  });
  return matches;
}

/**
 * Splits `sourceText` into plain and highlighted segments, resolving any overlapping ranges
 * by prioritizing `activeQuestionId` first, then earliest start offset.
 */
export function buildHighlightedSegments(
  sourceText: string,
  matches: HighlightMatch[],
  activeQuestionId: string | null
): TextSegment[] {
  if (!sourceText) return [];
  if (matches.length === 0) return [{ text: sourceText }];

  // Sort so active question gets first pick on overlaps, then earliest start
  const prioritized = [...matches].sort((a, b) => {
    const aActive = a.questionId === activeQuestionId ? 0 : 1;
    const bActive = b.questionId === activeQuestionId ? 0 : 1;
    if (aActive !== bActive) return aActive - bActive;
    if (a.start !== b.start) return a.start - b.start;
    return b.end - a.end;
  });

  const accepted: HighlightMatch[] = [];
  for (const m of prioritized) {
    const overlaps = accepted.some((acc) => m.start < acc.end && m.end > acc.start);
    if (!overlaps) {
      accepted.push(m);
    }
  }

  accepted.sort((a, b) => a.start - b.start);

  const segments: TextSegment[] = [];
  let cursor = 0;
  for (const m of accepted) {
    if (m.start > cursor) {
      segments.push({ text: sourceText.slice(cursor, m.start) });
    }
    segments.push({
      text: sourceText.slice(m.start, m.end),
      match: m,
    });
    cursor = m.end;
  }
  if (cursor < sourceText.length) {
    segments.push({ text: sourceText.slice(cursor) });
  }

  return segments;
}
