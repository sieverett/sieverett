from __future__ import annotations

import os

from dotenv import load_dotenv

load_dotenv()


class Settings:
    """Application settings loaded from environment variables."""

    def __init__(self) -> None:
        self.deepgram_api_key: str = os.getenv("DEEPGRAM_API_KEY", "")
        self.anthropic_api_key: str = os.getenv("ANTHROPIC_API_KEY", "")
        self.deepgram_model: str = os.getenv("DEEPGRAM_MODEL", "nova-2")
        self.sample_rate: int = int(os.getenv("SAMPLE_RATE", "16000"))

    def validate(self) -> None:
        """Raise if required keys are missing."""
        missing: list[str] = []
        if not self.deepgram_api_key:
            missing.append("DEEPGRAM_API_KEY")
        if not self.anthropic_api_key:
            missing.append("ANTHROPIC_API_KEY")
        if missing:
            raise RuntimeError(
                f"Missing required environment variables: {', '.join(missing)}"
            )


settings = Settings()
