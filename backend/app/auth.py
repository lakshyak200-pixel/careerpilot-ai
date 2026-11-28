"""Supabase JWT authentication and server-side administrator authorization."""

from typing import Any, Dict, Optional
import httpx
from fastapi import Depends, HTTPException, Request, Security, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from pydantic import BaseModel, Field

from app.config import settings


class AuthenticatedUser(BaseModel):
    id: str
    email: Optional[str] = ""
    token: str
    metadata: Dict[str, Any] = Field(default_factory=dict)

    @property
    def jwt_token(self) -> str:
        return self.token


class AdminUser(AuthenticatedUser):
    admin_role: str = "admin"


security = HTTPBearer(auto_error=False)
FAST_CONNECT_TIMEOUT = httpx.Timeout(4.0, connect=2.0)


def _extract_bearer_token(request: Request, credentials: Optional[HTTPAuthorizationCredentials]) -> Optional[str]:
    if credentials and credentials.credentials:
        return credentials.credentials.strip()
    auth_header = request.headers.get("Authorization", "")
    if auth_header.lower().startswith("bearer "):
        return auth_header.split(" ", 1)[1].strip()
    return None


async def get_current_user(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials] = Security(security),
) -> AuthenticatedUser:
    """Validate a real Supabase JWT (no demo or header-only bypasses)."""
    token = _extract_bearer_token(request, credentials)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authorization header missing. Please sign in to access this resource.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Reject legacy demo/mock tokens explicitly
    if token.startswith("demo-") or token.startswith("mock.") or token == "demo-token":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Demo tokens are no longer supported. Please sign in with a valid account.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Method 1: Verify cryptographic JWT signature if SUPABASE_JWT_SECRET is configured
    if settings.SUPABASE_JWT_SECRET:
        try:
            payload = jwt.decode(
                token,
                settings.SUPABASE_JWT_SECRET,
                algorithms=["HS256"],
                options={"verify_aud": False},
            )
            user_id = payload.get("sub")
            if user_id:
                return AuthenticatedUser(
                    id=user_id,
                    email=payload.get("email", ""),
                    token=token,
                    metadata=payload.get("user_metadata", {}),
                )
        except JWTError as exc:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired session token.",
                headers={"WWW-Authenticate": "Bearer"},
            ) from exc

    # Method 2: Live verification against Supabase Auth API
    is_placeholder = (
        "placeholder" in settings.SUPABASE_URL
        or "your-project" in settings.SUPABASE_URL
        or not settings.SUPABASE_URL.startswith("http")
    )
    if not is_placeholder:
        try:
            async with httpx.AsyncClient(timeout=FAST_CONNECT_TIMEOUT) as client:
                response = await client.get(
                    f"{settings.SUPABASE_URL.rstrip('/')}/auth/v1/user",
                    headers={
                        "Authorization": f"Bearer {token}",
                        "apikey": settings.SUPABASE_ANON_KEY,
                    },
                )
            if response.status_code == 200:
                user_data = response.json()
                return AuthenticatedUser(
                    id=user_data["id"],
                    email=user_data.get("email", ""),
                    token=token,
                    metadata=user_data.get("user_metadata", {}),
                )
            if response.status_code in (401, 403):
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Your session has expired or is invalid. Please sign in again.",
                    headers={"WWW-Authenticate": "Bearer"},
                )
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Authentication service is temporarily unreachable.",
            ) from exc

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials.",
        headers={"WWW-Authenticate": "Bearer"},
    )


async def require_admin(user: AuthenticatedUser = Depends(get_current_user)) -> AdminUser:
    """Verify server-side that the authenticated user is an active administrator in public.admin_users."""
    base_url = settings.SUPABASE_URL.rstrip("/")
    # Use the user's verified Supabase JWT + anon key (permitted by self-read RLS policy on admin_users),
    # so admin role verification does not depend on service_role key format.
    headers = {
        "Authorization": f"Bearer {user.token}",
        "apikey": settings.SUPABASE_ANON_KEY,
    }

    try:
        async with httpx.AsyncClient(timeout=FAST_CONNECT_TIMEOUT) as client:
            resp = await client.get(
                f"{base_url}/rest/v1/admin_users",
                params={
                    "user_id": f"eq.{user.id}",
                    "is_active": "eq.true",
                    "select": "user_id,role,is_active",
                },
                headers=headers,
            )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Unable to verify administrator privileges.",
        ) from exc

    if resp.status_code != 200:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator access denied.",
        )

    rows = resp.json()
    if not isinstance(rows, list) or len(rows) == 0:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. Administrator privileges are required.",
        )

    role = str(rows[0].get("role") or "admin")
    return AdminUser(**user.model_dump(), admin_role=role)
