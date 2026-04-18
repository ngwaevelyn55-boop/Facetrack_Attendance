from django.apps import AppConfig


class AttendanceConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "attendance"

    def ready(self):
        import os
        # Only start scheduler in the main process (not in migrations/management commands)
        if os.environ.get("RUN_MAIN") == "true" or not os.environ.get("DJANGO_SETTINGS_MODULE"):
            try:
                from .scheduler import start_scheduler
                start_scheduler()
            except Exception:
                pass
