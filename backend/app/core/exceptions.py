"""Custom application and business-domain exceptions."""


class EmailAlreadyExistsError(Exception):
    """Raised when registering with an email that is already in use."""


class InvalidCredentialsError(Exception):
    """Raised on any invalid login attempt without leaking account state."""
