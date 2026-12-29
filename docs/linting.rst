Linting and formatting
======================

Both halves of the project have one command that checks everything and one that
fixes what can be fixed automatically.

.. list-table::
   :header-rows: 1
   :widths: 18 41 41

   * -
     - Check
     - Fix
   * - Backend (Ruff)
     - ``poetry run ruff check . && poetry run ruff format --check .``
     - ``poetry run ruff check . --fix && poetry run ruff format .``
   * - Frontend (ESLint + Prettier)
     - ``cd frontend && npm run lint``
     - ``cd frontend && npm run lint:fix``

devp
----

``devp.toml`` has an on-demand entry for each of these (they don't autostart;
select one and press ``s``): ``lint-backend``, ``lint-frontend``,
``fix-backend`` and ``fix-frontend``.

Backend
-------

`Ruff <https://docs.astral.sh/ruff/>`_ is both linter and formatter, configured
in ``pyproject.toml``. Enabled rule sets:

``E W F``
   pycodestyle and pyflakes: syntax-level mistakes, unused names.
``I``
   Import sorting.
``B``
   flake8-bugbear: likely bugs (for example exceptions re-raised without
   ``from``).
``UP``
   Use modern Python syntax (``X | None``, built-in generics).
``S``
   flake8-bandit: security smells (``shell=True``, hard-coded secrets, ...).
``SIM C4 RUF``
   Simplifications and comprehension/ruff-specific checks.

Deliberate exceptions, all documented next to the setting:

* ``B008``: FastAPI declares dependencies as ``Depends(...)`` argument defaults.
* ``E501``: line length is owned by ``ruff format``; long log f-strings are fine.
* ``S101``/``S105``/``S106`` in ``backend/tests``: asserts and throwaway
  passwords are expected there.
* ``S105`` in ``settings.py`` and ``route_models/auth.py``: development defaults
  overridden by environment variables, and ``token_type="bearer"``.

Frontend
--------

ESLint 9 (flat config in ``frontend/eslint.config.js``) with
``typescript-eslint``, ``react``, ``react-hooks`` and ``jsx-a11y``; Prettier
owns formatting (``.prettierrc.json``). On top of the standard rules, the
config turns the :doc:`design-language` into checks: palette, contrast, inline
styles, raw buttons (allowed only in ``common.tsx`` and ``components/ui/``), icon
libraries.

When a design rule blocks something legitimate, change the design language
page and the rule together rather than adding an ``eslint-disable``.
