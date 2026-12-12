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


class BookingNotFoundError(Exception):
    """Raised when a target booking does not exist."""


class BookingForbiddenError(Exception):
    """Raised when a user tries to access or cancel another user's booking."""


class BookingAlreadyCancelledError(Exception):
    """Raised when trying to cancel an already-cancelled booking."""


class EventAlreadyStartedError(Exception):
    """Raised when booking or cancelling an event whose start time has passed."""


class InsufficientSeatsError(Exception):
    """Raised when an event does not have enough available seats."""


class IdempotencyConflictError(Exception):
    """Raised when an idempotency key is reused with a different request payload."""
