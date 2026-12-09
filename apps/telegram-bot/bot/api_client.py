from __future__ import annotations

import logging
from typing import Any

import httpx

logger = logging.getLogger(__name__)

API_PREFIX = "/api/v1/bot"


class ApiError(Exception):
    def __init__(self, code: str, message: str, status: int) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status = status


class ApiClient:
    def __init__(self, base_url: str, service_token: str) -> None:
        self._base_url = base_url.rstrip("/")
        self._headers = {"X-Service-Token": service_token}
        self._client = httpx.AsyncClient(
            base_url=self._base_url,
            headers=self._headers,
            timeout=10.0,
        )

    async def aclose(self) -> None:
        await self._client.aclose()

    async def _request(
        self,
        method: str,
        path: str,
        *,
        json: dict[str, Any] | None = None,
        params: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        last_error: Exception | None = None
        attempts = 3
        for attempt in range(attempts):
            try:
                response = await self._client.request(
                    method,
                    path,
                    json=json,
                    params=params,
                )
            except (httpx.TimeoutException, httpx.NetworkError) as exc:
                last_error = exc
                if attempt < attempts - 1:
                    logger.warning(
                        "API %s %s attempt %s failed: %s",
                        method,
                        path,
                        attempt + 1,
                        exc.__class__.__name__,
                    )
                    continue
                raise ApiError("NETWORK_ERROR", "Service temporarily unavailable", 503) from exc

            if response.status_code >= 500 and attempt < attempts - 1:
                logger.warning(
                    "API %s %s returned %s, retrying",
                    method,
                    path,
                    response.status_code,
                )
                continue

            if response.status_code >= 400:
                payload = _safe_json(response)
                err = payload.get("error") if isinstance(payload, dict) else None
                if isinstance(err, dict):
                    raise ApiError(
                        str(err.get("code", "API_ERROR")),
                        str(err.get("message", "Request failed")),
                        response.status_code,
                    )
                raise ApiError(
                    "API_ERROR",
                    f"Request failed with status {response.status_code}",
                    response.status_code,
                )

            data = _safe_json(response)
            if isinstance(data, dict) and "data" in data:
                inner = data["data"]
                if isinstance(inner, dict):
                    return inner
                if isinstance(inner, list):
                    return {"data": inner}
                return {"data": inner}
            return data if isinstance(data, dict) else {"data": data}

        if last_error:
            raise ApiError("NETWORK_ERROR", "Service temporarily unavailable", 503) from last_error
        raise ApiError("API_ERROR", "Request failed", 500)

    async def upsert_user(
        self,
        *,
        telegram_id: int,
        username: str | None = None,
        first_name: str | None = None,
        last_name: str | None = None,
    ) -> dict[str, Any]:
        payload: dict[str, Any] = {"telegramId": telegram_id}
        if username is not None:
            payload["username"] = username
        if first_name is not None:
            payload["firstName"] = first_name
        if last_name is not None:
            payload["lastName"] = last_name
        return await self._request("POST", f"{API_PREFIX}/users/upsert", json=payload)

    async def register_user(
        self,
        telegram_id: int,
        *,
        phone: str,
        language: str,
    ) -> dict[str, Any]:
        payload = {"phone": phone, "language": language}
        return await self._request(
            "POST",
            f"{API_PREFIX}/users/{telegram_id}/register",
            json=payload,
        )

    async def get_user(self, telegram_id: int) -> dict[str, Any]:
        return await self._request("GET", f"{API_PREFIX}/users/{telegram_id}")

    async def patch_user(
        self,
        telegram_id: int,
        *,
        language: str | None = None,
        phone: str | None = None,
        last_seen_at: str | None = None,
    ) -> dict[str, Any]:
        payload: dict[str, Any] = {}
        if language is not None:
            payload["language"] = language
        if phone is not None:
            payload["phone"] = phone
        if last_seen_at is not None:
            payload["lastSeenAt"] = last_seen_at
        return await self._request(
            "PATCH",
            f"{API_PREFIX}/users/{telegram_id}",
            json=payload,
        )

    async def create_listing(
        self,
        *,
        telegram_id: int,
        draft: dict[str, Any],
    ) -> dict[str, Any]:
        payload = {"telegramId": telegram_id, "draft": draft}
        return await self._request("POST", f"{API_PREFIX}/listings", json=payload)

    async def get_listing(self, listing_id: str) -> dict[str, Any]:
        return await self._request("GET", f"{API_PREFIX}/listings/{listing_id}")

    async def get_user_listings(
        self,
        telegram_id: int,
        *,
        limit: int = 10,
        cursor: str | None = None,
    ) -> dict[str, Any]:
        params: dict[str, Any] = {"limit": limit}
        if cursor:
            params["cursor"] = cursor
        return await self._request(
            "GET",
            f"{API_PREFIX}/users/{telegram_id}/listings",
            params=params,
        )

    async def claim_publish(
        self,
        listing_id: str,
        *,
        admin_telegram_id: int,
    ) -> dict[str, Any]:
        payload = {"adminTelegramId": str(admin_telegram_id)}
        return await self._request(
            "POST",
            f"{API_PREFIX}/listings/{listing_id}/claim-publish",
            json=payload,
        )

    async def mark_published(
        self,
        listing_id: str,
        *,
        channel_message_ids: list[int],
        admin_telegram_id: int,
    ) -> dict[str, Any]:
        payload = {
            "channelMessageIds": channel_message_ids,
            "adminTelegramId": str(admin_telegram_id),
        }
        return await self._request(
            "POST",
            f"{API_PREFIX}/listings/{listing_id}/published",
            json=payload,
        )

    async def publish_failed(self, listing_id: str) -> dict[str, Any]:
        return await self._request(
            "POST",
            f"{API_PREFIX}/listings/{listing_id}/publish-failed",
            json={},
        )

    async def reject_listing(
        self,
        listing_id: str,
        *,
        reason: str,
        admin_telegram_id: int,
    ) -> dict[str, Any]:
        payload = {"reason": reason, "adminTelegramId": str(admin_telegram_id)}
        return await self._request(
            "POST",
            f"{API_PREFIX}/listings/{listing_id}/reject",
            json=payload,
        )

    async def withdraw_listing(
        self,
        listing_id: str,
        *,
        telegram_id: int,
    ) -> dict[str, Any]:
        payload = {"telegramId": telegram_id}
        return await self._request(
            "POST",
            f"{API_PREFIX}/listings/{listing_id}/withdraw",
            json=payload,
        )


def _safe_json(response: httpx.Response) -> Any:
    try:
        return response.json()
    except ValueError:
        return {}