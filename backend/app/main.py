"""Backend application entry point."""

from fastapi import FastAPI


def create_app() -> FastAPI:
    """Create the FastAPI application placeholder."""
    return FastAPI(title="Event Ticket Booking System")


app = create_app()
