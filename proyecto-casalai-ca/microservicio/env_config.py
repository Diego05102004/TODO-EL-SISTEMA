import os
from pathlib import Path

from dotenv import dotenv_values


def load_service_tokens(
    service_env: Path,
    fallback_env: Path,
    token_names: tuple[str, ...],
) -> None:
    service_values = dotenv_values(service_env)
    fallback_values = dotenv_values(fallback_env)

    for token_name in token_names:
        service_token = service_values.get(token_name)
        if service_token:
            os.environ[token_name] = service_token
        elif not os.environ.get(token_name):
            fallback_token = fallback_values.get(token_name)
            if fallback_token:
                os.environ[token_name] = fallback_token
