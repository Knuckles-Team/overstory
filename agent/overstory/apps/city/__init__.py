"""The City app (OVERSTORY-CITYHOST).

Browser: ``/apps/city`` renders the city over the Arbora engine.
Host: ``POST /api/apps/city/invoke`` — the gateway forwards the package's
allowlisted operations as the bound actor and returns the result.
The browser never sees anything else.

Exports from the gateway and operations modules.
"""

from .gateway import (
    LAYOUT_READ_OP,
    LAYOUT_WRITE_OP,
    CityGateway,
    CityTimeoutError,
    CityUnavailable,
    FleetRead,
    LayoutRead,
    normalize_fleet,
    normalize_layout_doc,
)
from .operations import (
    CityGateway as OperationsCityGateway,
)
from .operations import (
    CityUnavailable as OperationsCityUnavailable,
)
from .operations import (
    load_city_operations,
    strip_secret_keys,
)
from .router import build_city_router

__all__ = [
    'CityGateway',
    'CityTimeoutError',
    'CityUnavailable',
    'FleetRead',
    'LayoutRead',
    'OperationsCityGateway',
    'OperationsCityUnavailable',
    'build_city_router',
    'load_city_operations',
    'normalize_fleet',
    'normalize_layout_doc',
    'strip_secret_keys',
    'LAYOUT_READ_OP',
    'LAYOUT_WRITE_OP',
]
