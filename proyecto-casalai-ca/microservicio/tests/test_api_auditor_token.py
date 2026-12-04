import inspect
import os
import sys
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from fastapi import HTTPException
from fastapi.routing import APIRoute

SERVICE_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(SERVICE_DIR))

previous_directory = Path.cwd()
os.chdir(SERVICE_DIR)
try:
    from controlador.api_recepcion import router, validar_token_auditor
    from env_config import load_service_tokens
finally:
    os.chdir(previous_directory)


class AuditorTokenValidationTest(unittest.TestCase):
    def test_service_env_tokens_override_inherited_values(self):
        service_token = "service-token-value-that-is-at-least-32-chars"
        fallback_token = "fallback-token-value-that-is-at-least-32-chars"

        with TemporaryDirectory() as directory:
            service_env = Path(directory) / "microservice.env"
            fallback_env = Path(directory) / "project.env"
            service_env.write_text(
                f"AUDITOR_RECEPCION_TOKEN={service_token}\n",
                encoding="utf-8",
            )
            fallback_env.write_text(
                f"AUDITOR_RECEPCION_TOKEN={fallback_token}\n",
                encoding="utf-8",
            )

            with patch.dict(os.environ, {"AUDITOR_RECEPCION_TOKEN": fallback_token}):
                load_service_tokens(
                    service_env,
                    fallback_env,
                    ("AUDITOR_RECEPCION_TOKEN",),
                )
                self.assertEqual(os.environ["AUDITOR_RECEPCION_TOKEN"], service_token)

    def test_project_env_is_fallback_when_service_token_is_absent(self):
        fallback_token = "fallback-token-value-that-is-at-least-32-chars"

        with TemporaryDirectory() as directory:
            service_env = Path(directory) / "microservice.env"
            fallback_env = Path(directory) / "project.env"
            service_env.write_text("", encoding="utf-8")
            fallback_env.write_text(
                f"AUDITOR_RECEPCION_TOKEN={fallback_token}\n",
                encoding="utf-8",
            )

            with patch.dict(os.environ, {"AUDITOR_RECEPCION_TOKEN": ""}):
                load_service_tokens(
                    service_env,
                    fallback_env,
                    ("AUDITOR_RECEPCION_TOKEN",),
                )
                self.assertEqual(os.environ["AUDITOR_RECEPCION_TOKEN"], fallback_token)

    def test_document_processing_routes_run_as_sync_handlers(self):
        processing_paths = {
            "/api/v1/auditar",
            "/fase1/extraer",
            "/fase1/comparar-directo",
        }
        routes = {
            route.path: route
            for route in router.routes
            if isinstance(route, APIRoute) and route.path in processing_paths
        }

        self.assertEqual(set(routes), processing_paths)
        for route in routes.values():
            self.assertFalse(inspect.iscoroutinefunction(route.endpoint))

    def test_external_management_routes_require_auditor_token(self):
        protected_paths = {
            "/feedback",
            "/modelo/recargar",
            "/fase1/estadisticas",
        }
        routes = {
            route.path: route
            for route in router.routes
            if isinstance(route, APIRoute) and route.path in protected_paths
        }

        self.assertEqual(set(routes), protected_paths)
        for route in routes.values():
            dependency_calls = {
                dependency.call for dependency in route.dependant.dependencies
            }
            self.assertIn(validar_token_auditor, dependency_calls)

    def test_accepts_matching_configured_token(self):
        token = "shared-auditor-token-with-at-least-32-chars"
        with patch.dict(os.environ, {"AUDITOR_RECEPCION_TOKEN": token}):
            self.assertIsNone(validar_token_auditor(token))

    def test_rejects_mismatched_token(self):
        token = "shared-auditor-token-with-at-least-32-chars"
        with patch.dict(os.environ, {"AUDITOR_RECEPCION_TOKEN": token}):
            with self.assertRaises(HTTPException) as error:
                validar_token_auditor("another-invalid-token")

        self.assertEqual(error.exception.status_code, 403)

    def test_reports_invalid_server_configuration(self):
        with patch.dict(os.environ, {"AUDITOR_RECEPCION_TOKEN": "too-short"}):
            with self.assertRaises(HTTPException) as error:
                validar_token_auditor("too-short")

        self.assertEqual(error.exception.status_code, 503)


if __name__ == "__main__":
    unittest.main()
