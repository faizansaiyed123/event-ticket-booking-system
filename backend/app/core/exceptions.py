"""Custom application and business-domain exceptions."""


class EmailAlreadyExistsError(Exception):
    """Raised when registering with an email that is already in use."""


class InvalidCredentialsError(Exception):
    """Raised on any invalid login attempt without leaking account state."""


class DuplicateEventCodeError(Exception):
    """Raised when creating or updating an event with a duplicate event code."""


class EventNotFoundError(Exception):
    """Raised when a target event does not exist or has been deleted."""


class SeatCapacityConflictError(Exception):
    """Raised when an event seat capacity update conflicts with existing bookings."""
