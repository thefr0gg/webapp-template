Getting started
===============

Docker Compose
--------------

.. code-block:: bash

   cp .env.example .env
   docker compose up --build

Backend: http://localhost:8000 (Swagger UI at ``/docs``), frontend:
http://localhost:3000.

Local development with devp
---------------------------

Install `devp <https://github.com/thefr0gg/devp>`_, then install the project
dependencies and start everything from the repository root:

.. code-block:: bash

   poetry install
   (cd frontend && npm install)
   devp

``devp.toml`` defines the ``backend`` and ``frontend`` processes (started
automatically) plus ``build-docs`` and ``serve-docs`` (started on demand).

Building these docs
-------------------

.. code-block:: bash

   poetry run python scripts/build_backend_docs.py build
   poetry run python scripts/build_backend_docs.py serve --port 9000

Authentication
--------------

The API uses JWT bearer tokens (no cookies):

* ``POST /api/v1/auth/login`` returns ``access_token``, ``refresh_token`` and the user.
* Send ``Authorization: Bearer <access_token>`` on protected requests.
* ``POST /api/v1/auth/refresh`` with ``{"refresh_token": ...}`` returns a new pair;
  the old refresh token is revoked (rotation).
* ``POST /api/v1/auth/logout`` with ``{"refresh_token": ...}`` revokes it.

The frontend keeps both tokens in ``localStorage`` and refreshes automatically
when the access token expires.
