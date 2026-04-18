from .models import AuditLog


TRACKED_METHODS = {"POST", "PUT", "PATCH", "DELETE"}


class AuditMiddleware:
    """Auto-logs mutating API requests to the audit trail."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)

        if (
            request.method in TRACKED_METHODS
            and request.path.startswith("/api/")
            and hasattr(request, "user")
            and request.user.is_authenticated
        ):
            action_map = {
                "POST": AuditLog.Action.CREATE,
                "PUT": AuditLog.Action.UPDATE,
                "PATCH": AuditLog.Action.UPDATE,
                "DELETE": AuditLog.Action.DELETE,
            }
            resource = request.path.strip("/").split("/")[-2] if "/" in request.path else request.path
            AuditLog.objects.create(
                user=request.user,
                action=action_map[request.method],
                resource=resource,
                ip_address=self._get_ip(request),
                detail=f"{request.method} {request.path} → {response.status_code}",
            )

        return response

    def _get_ip(self, request):
        x_forwarded = request.META.get("HTTP_X_FORWARDED_FOR")
        return x_forwarded.split(",")[0] if x_forwarded else request.META.get("REMOTE_ADDR")
