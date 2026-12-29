#!/usr/bin/env python3
"""Build or serve the Sphinx docs in ``docs/``."""

import importlib.util
import logging
import subprocess
import sys
from pathlib import Path

import typer
from rich.console import Console
from rich.logging import RichHandler

console = Console()
cli = typer.Typer()

logging.basicConfig(
    level=logging.INFO,
    format="%(message)s",
    datefmt="[%X]",
    handlers=[RichHandler(show_time=False)],
)
log = logging.getLogger("rich")

DOCS_PATH = Path(__file__).resolve().parent.parent / "docs"
REQUIRED = ("sphinx", "sphinx_rtd_theme", "sphinx_autobuild")
PACKAGES = ("sphinx", "sphinx-rtd-theme", "sphinx-autobuild")


def ensure_dependencies() -> None:
    """Install the docs toolchain if it is missing (for use outside `poetry install`)."""
    if all(importlib.util.find_spec(name) for name in REQUIRED):
        return
    log.warning("Docs dependencies are missing. Installing...")
    result = subprocess.run(
        [sys.executable, "-m", "pip", "install", *PACKAGES],
        capture_output=True,
        text=True,
        check=False,
    )
    if result.returncode != 0:
        log.error("Installing the docs dependencies failed:\n%s", result.stderr)
        raise typer.Exit(1)


@cli.command()
def build() -> None:
    """Build the docs into docs/_build/html."""
    ensure_dependencies()
    with console.status("Building docs..."):
        result = subprocess.run(
            [sys.executable, "-m", "sphinx", "-b", "html", ".", "_build/html"],
            cwd=DOCS_PATH,
            capture_output=True,
            text=True,
            check=False,
        )
    if result.returncode != 0:
        log.error("Docs build failed:\n%s", result.stderr or result.stdout)
        raise typer.Exit(result.returncode)
    log.info("Docs built in: '%s'", DOCS_PATH / "_build" / "html")


@cli.command()
def serve(
    host: str = typer.Option(
        "127.0.0.1", "--host", help="Interface to bind (use 0.0.0.0 to expose)"
    ),
    port: int = typer.Option(9000, "--port", help="The port"),
) -> None:
    """Serve the docs with live reload."""
    ensure_dependencies()
    command = [
        sys.executable,
        "-m",
        "sphinx_autobuild",
        ".",
        "_build",
        "--host",
        host,
        "--port",
        str(port),
    ]
    try:
        subprocess.run(command, cwd=DOCS_PATH, check=False)
    except KeyboardInterrupt:
        raise typer.Exit(0) from None


if __name__ == "__main__":
    cli()
