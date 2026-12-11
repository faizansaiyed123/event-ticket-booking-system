"""Application configuration.

The Settings contract is introduced here before its behavior is implemented.
"""


class Settings:
    """Database settings placeholder for the RED test phase."""

    def __init__(self, **values: object) -> None:
        pass


def get_settings() -> Settings:
    """Return cached application settings."""
    raise NotImplementedError("Settings loading has not been implemented yet.")
