"""
Grounding Verification Service for afkathon23.
Provides high-resilience Grounding verification:
1. Exact substring matching & whitespace normalization.
2. Fuzzy matching (difflib SequenceMatcher & Token Set Ratio) for handling OCR, bullet points, and PDF line-break distortions.
3. Quote offset calculation (start_char, end_char, line_number) for frontend bidirectional highlighting.
4. Confidence scoring (0~100) and hallucination stripping.
"""

import re
import unicodedata
from difflib import SequenceMatcher
from typing import Dict, Any, List, Optional, Tuple


class FuzzyGroundingVerifier:
    def __init__(self, exact_threshold: float = 0.95, fuzzy_threshold: float = 0.80):
        self.exact_threshold = exact_threshold
        self.fuzzy_threshold = fuzzy_threshold

    @staticmethod
    def normalize_text(text: str) -> str:
        """
        Normalizes unicode characters, replaces varied linebreaks/tabs with spaces,
        and strips excess punctuation for robust comparison.
        """
        if not text:
            return ""
        # Unicode normalization (NFKC)
        norm = unicodedata.normalize("NFKC", text)
        # Convert bullets, dashes and formatting quotes to standard forms
        norm = re.sub(r"[•·▪\-\*]", " ", norm)
        norm = re.sub(r"[\"\'`“”‘’]", " ", norm)
        # Collapse all whitespace sequences into a single space
        norm = re.sub(r"\s+", " ", norm).strip().lower()
        return norm

    def find_best_match_offset(self, quote: str, raw_text: str) -> Optional[Dict[str, Any]]:
        """
        Locates the verbatim or closest matched substring in raw_text,
        returning start_char, end_char, and 1-indexed line_number.
        """
        if not quote or not raw_text:
            return None

        # 1. First attempt: exact match in raw text
        exact_idx = raw_text.find(quote)
        if exact_idx != -1:
            end_idx = exact_idx + len(quote)
            line_no = raw_text[:exact_idx].count("\n") + 1
            return {
                "start_char": exact_idx,
                "end_char": end_idx,
                "line_number": line_no,
                "matched_text": raw_text[exact_idx:end_idx],
                "match_type": "exact",
                "similarity_score": 1.0
            }

        # 2. Second attempt: line-by-line / sentence sliding window
        lines = raw_text.splitlines(keepends=True)
        char_offsets = []
        current_offset = 0
        for line in lines:
            char_offsets.append(current_offset)
            current_offset += len(line)

        normalized_quote = self.normalize_text(quote)
        best_ratio = 0.0
        best_window = None

        # Sliding window across contiguous lines
        for i, line in enumerate(lines):
            for window_size in range(1, 4):  # Match across up to 3 lines
                if i + window_size > len(lines):
                    break
                candidate_text = "".join(lines[i : i + window_size])
                norm_candidate = self.normalize_text(candidate_text)
                
                # Check containment or similarity
                if normalized_quote in norm_candidate:
                    ratio = 0.98
                else:
                    ratio = SequenceMatcher(None, normalized_quote, norm_candidate).ratio()

                if ratio > best_ratio and ratio >= self.fuzzy_threshold:
                    best_ratio = ratio
                    start_char = char_offsets[i]
                    end_char = start_char + len(candidate_text.rstrip())
                    best_window = {
                        "start_char": start_char,
                        "end_char": end_char,
                        "line_number": i + 1,
                        "matched_text": raw_text[start_char:end_char].strip(),
                        "match_type": "fuzzy",
                        "similarity_score": round(ratio, 4)
                    }

        return best_window

    def verify_question(
        self,
        question: Dict[str, Any],
        resume_raw: str
    ) -> Dict[str, Any]:
        """
        Verifies a single question's source_quote against resume_raw.
        Computes quote_verified, confidence_level, and quote_offset.
        """
        q = dict(question)
        raw_quote = q.get("source_quote")

        if not raw_quote or not str(raw_quote).strip():
            q["quote_verified"] = False
            q["confidence_level"] = "None"
            q["grounding_score"] = 0.0
            q["quote_offset"] = None
            q["source_quote"] = None
            return q

        offset_info = self.find_best_match_offset(raw_quote, resume_raw)

        if offset_info and offset_info["similarity_score"] >= self.fuzzy_threshold:
            q["quote_verified"] = True
            q["grounding_score"] = offset_info["similarity_score"]
            q["quote_offset"] = {
                "start_char": offset_info["start_char"],
                "end_char": offset_info["end_char"],
                "line_number": offset_info["line_number"]
            }
            if offset_info["similarity_score"] >= self.exact_threshold:
                q["confidence_level"] = "High"
            else:
                q["confidence_level"] = "Medium"
        else:
            # Hallucination detected
            q["quote_verified"] = False
            q["confidence_level"] = "Low"
            q["grounding_score"] = offset_info["similarity_score"] if offset_info else 0.0
            q["quote_offset"] = None
            q["source_quote"] = None  # Auto-sanitize hallucinated quotes

        return q

    def verify_and_filter_questions(
        self,
        questions: List[Dict[str, Any]],
        resume_raw: str
    ) -> List[Dict[str, Any]]:
        """
        Batch processes and verifies all generated questions.
        """
        return [self.verify_question(q, resume_raw) for q in questions]


grounding_verifier = FuzzyGroundingVerifier()
