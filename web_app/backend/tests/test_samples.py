"""Unit test to ensure sample JSONs are strictly compliant with schemas and grounded."""

import json
from pathlib import Path

from app.core.grounding import verify_quote_in_text
from app.schemas import AnalyzeResponse


def test_samples_are_valid_and_grounded():
    sample_dir = Path(__file__).resolve().parent.parent.parent / "frontend" / "public" / "samples"
    pm_file = sample_dir / "pm_sample.json"
    be_file = sample_dir / "backend_sample.json"
    fe_file = sample_dir / "frontend_sample.json"

    for file_path in (pm_file, be_file, fe_file):
        assert file_path.exists(), f"Sample file missing: {file_path}"
        with open(file_path, "r", encoding="utf-8") as f:
            data = json.load(f)

        # Validate against AnalyzeResponse schema
        response = AnalyzeResponse(**data)
        assert response.is_sample is True
        assert len(response.questions) == 5

        cover_letter = data.get("cover_letter", "")
        assert len(cover_letter) > 100

        # Verify every question card's source_quote is 100% in the cover_letter
        for card in response.questions:
            assert card.quote_verified is True
            assert len(card.source_quote) > 10
            is_verified, _ = verify_quote_in_text(cover_letter, card.source_quote)
            assert is_verified is True, f"Failed grounding in {file_path.name} for quote: {card.source_quote}"
