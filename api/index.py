import os
import sys

# Add backend directory to sys.path
backend_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "web_app", "backend"))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from app.main import app  # noqa: E402

# Ensure both /api/... and /... routes work seamlessly regardless of Vercel path rewriting
for route in list(app.routes):
    if hasattr(route, "path") and route.path.startswith("/api/"):
        stripped = route.path[4:]  # e.g. /analyze
        if not any(hasattr(r, "path") and r.path == stripped for r in app.routes):
            app.add_api_route(
                stripped,
                route.endpoint,
                methods=route.methods,
                response_model=getattr(route, "response_model", None),
                include_in_schema=False,
            )
