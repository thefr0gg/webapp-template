# Routes
from .auth_route import auth_router
from .home_route import health_router, home_router
from .user_route import user_router

routes = [
    home_router,
    health_router,
    auth_router,
    user_router,
]
