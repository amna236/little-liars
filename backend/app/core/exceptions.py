"""Domain errors. The API layer maps each one to an HTTP status."""


class LittleLiarsError(Exception):
    status_code = 500
    code = "internal_error"


class NotFoundError(LittleLiarsError):
    status_code = 404
    code = "not_found"


class InvalidActionError(LittleLiarsError):
    """The request is well formed but not possible in this case."""
    status_code = 422
    code = "invalid_action"


class ConflictError(LittleLiarsError):
    status_code = 409
    code = "conflict"


class ReasoningTimeout(LittleLiarsError):
    status_code = 503
    code = "reasoning_timeout"


class CaseGenerationError(LittleLiarsError):
    status_code = 503
    code = "case_generation_failed"


class VoiceUnavailable(LittleLiarsError):
    status_code = 503
    code = "voice_unavailable"
