from rest_framework.views import exception_handler


def api_exception_handler(exc, context):
    """Wrap DRF's default handler so every error has the same shape:
        {"detail": "<short message>", "errors": {...field errors...}}
    This lets the React app show friendly messages in one place."""
    response = exception_handler(exc, context)
    if response is None:
        return None

    data = response.data
    if isinstance(data, dict) and set(data.keys()) <= {"detail"}:
        response.data = {"detail": str(data["detail"]), "errors": {}}
    elif isinstance(data, dict):
        response.data = {"detail": "Please correct the highlighted fields.", "errors": data}
    elif isinstance(data, list):
        response.data = {"detail": " ".join(str(x) for x in data), "errors": {}}
    return response
