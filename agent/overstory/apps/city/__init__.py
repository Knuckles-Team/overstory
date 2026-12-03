"""The City app host (OVERSTORY-CITYHOST): the gateway of the arbora-city package.

Browser: ``/apps/city`` mounts the arbora-city engine, whose source reaches
Arbora only through ``POST /api/apps/city/invoke``. Host: the invoke route
forwards the operations the package lists as the bound actor, and
``GET /api/apps/city/status`` reports whether the fleet read is reachable.
"""

from .gateway import CityGateway, CityUnavailable, FleetRead, normalize_fleet
from .router import build_city_router

__all__ = [
    'CityGateway',
    'CityUnavailable',
    'FleetRead',
    'build_city_router',
    'normalize_fleet',
]
