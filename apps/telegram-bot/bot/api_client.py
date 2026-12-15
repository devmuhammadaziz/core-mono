from __future__ import annotations

import asyncio
import logging
import time
from typing import Any

import httpx

from bot.services.metrics import metrics

logger = logging.getLogger(__name__)

API_PREFIX = "/api/v1/bot"


class ApiError(Exception):
    def __init__(self, code: str, message: str, status: int) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status = status


class ApiClient:
    def __init__(
        self,
        base_url: str,
        service_token: str,
        *,
        internal_api_key: str | None = None,
    ) -> None:
        self._base_url = base_url.rstrip("/")
        self._headers = {"X-Service-Token": service_token}
        self._internal_api_key = (internal_api_key or "").strip() or None
        self._skip_bot_blocked = False
        self._skip_moderation_message = False
        self._client = httpx.AsyncClient(
            base_url=self._base_url,
            headers=self._headers,
            timeout=30.0,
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
        form: dict[str, Any] | None = None,
        files: dict[str, Any] | None = None,
        envelope: bool = False,
    ) -> dict[str, Any]:
        last_error: Exception | None = None
        attempts = 3
        for attempt in range(attempts):
            started = time.perf_counter()
            try:
                response = await self._client.request(
                    method,
                    path,
                    json=json,
                    params=params,
                    data=form,
                    files=files,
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

            metrics.record_api_latency((time.perf_counter() - started) * 1000)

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
            if envelope and isinstance(data, dict):
                return data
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

    async def heartbeat(self, payload: dict[str, Any]) -> dict[str, Any]:
        return await self._request("POST", f"{API_PREFIX}/heartbeat", json=payload)

    async def post_bot_events(self, events: list[dict[str, Any]]) -> dict[str, Any]:
        return await self._request("POST", f"{API_PREFIX}/events", json={"events": events})

    async def get_runtime_settings(self) -> dict[str, Any]:
        return await self._request("GET", f"{API_PREFIX}/runtime-settings")

    async def claim_jobs(self, worker_id: str, *, max_jobs: int = 1) -> list[dict[str, Any]]:
        result = await self._request(
            "POST",
            f"{API_PREFIX}/jobs/claim",
            json={"workerId": worker_id, "max": max_jobs},
        )
        data = result.get("data")
        if isinstance(data, list):
            return [item for item in data if isinstance(item, dict)]
        return []

    async def complete_job(self, job_id: str, worker_id: str) -> dict[str, Any]:
        return await self._request(
            "POST",
            f"{API_PREFIX}/jobs/{job_id}/complete",
            json={"workerId": worker_id},
        )

    async def fail_job(
        self,
        job_id: str,
        worker_id: str,
        error: str,
        *,
        retry: bool,
    ) -> dict[str, Any]:
        text = error.replace("\n", " ").replace("\r", " ").strip()[:500] or "job failed"
        return await self._request(
            "POST",
            f"{API_PREFIX}/jobs/{job_id}/fail",
            json={"workerId": worker_id, "error": text, "retry": retry},
        )

    async def upload_listing_photo(
        self,
        listing_id: str,
        index: int,
        content: bytes,
    ) -> dict[str, Any]:
        return await self._request(
            "POST",
            f"{API_PREFIX}/listings/{listing_id}/photos",
            form={"index": str(index)},
            files={"file": ("photo.jpg", content, "image/jpeg")},
        )

    async def upload_internal_media(
        self,
        content: bytes,
        *,
        listing_id: str | None = None,
        index: int | None = None,
        telegram_user_id: int | None = None,
        owner_user_id: str | None = None,
    ) -> dict[str, Any]:
        if not self._internal_api_key:
            # Fallback to legacy bot photos route when INTERNAL_API_KEY is unset.
            if listing_id is None or index is None:
                raise ApiError("CONFIG", "INTERNAL_API_KEY is not configured", 503)
            return await self.upload_listing_photo(listing_id, index, content)

        form: dict[str, Any] = {}
        if listing_id:
            form["listingId"] = listing_id
        if index is not None:
            form["index"] = str(index)
        if telegram_user_id is not None:
            form["telegramUserId"] = str(telegram_user_id)
        if owner_user_id:
            form["ownerUserId"] = owner_user_id

        last_error: Exception | None = None
        for attempt in range(3):
            try:
                response = await self._client.post(
                    "/api/v1/internal/media/upload",
                    data=form or None,
                    files={"file": ("photo.jpg", content, "image/jpeg")},
                    headers={**self._headers, "X-Internal-Key": self._internal_api_key},
                )
            except (httpx.TimeoutException, httpx.NetworkError) as exc:
                last_error = exc
                await asyncio.sleep(0.4 * (attempt + 1))
                continue
            if response.status_code >= 500 and attempt < 2:
                await asyncio.sleep(0.4 * (attempt + 1))
                continue
            if response.status_code >= 400:
                payload = {}
                try:
                    payload = response.json()
                except Exception:
                    payload = {}
                err = payload.get("error") if isinstance(payload, dict) else None
                code = err.get("code") if isinstance(err, dict) else "UPLOAD_FAILED"
                message = err.get("message") if isinstance(err, dict) else "Upload failed"
                raise ApiError(str(code), str(message), response.status_code)
            body = response.json()
            if isinstance(body, dict) and "data" in body and isinstance(body["data"], dict):
                return body["data"]
            if isinstance(body, dict):
                return body
            raise ApiError("INVALID_RESPONSE", "Invalid media upload response", 500)
        raise ApiError("NETWORK_ERROR", "Service temporarily unavailable", 503) from last_error

    async def bind_photo_file_ids(
        self,
        listing_id: str,
        file_ids: list[str],
    ) -> dict[str, Any]:
        return await self._request(
            "POST",
            f"{API_PREFIX}/listings/{listing_id}/photo-file-ids",
            json={"fileIds": file_ids},
        )

    async def get_broadcast(self, broadcast_id: str) -> dict[str, Any]:
        return await self._request("GET", f"{API_PREFIX}/broadcasts/{broadcast_id}")

    async def get_broadcast_recipients(
        self,
        broadcast_id: str,
        *,
        cursor: str | None = None,
        limit: int = 50,
    ) -> dict[str, Any]:
        params: dict[str, Any] = {"limit": limit}
        if cursor:
            params["cursor"] = cursor
        return await self._request(
            "GET",
            f"{API_PREFIX}/broadcasts/{broadcast_id}/recipients",
            params=params,
            envelope=True,
        )

    async def post_broadcast_progress(
        self,
        broadcast_id: str,
        *,
        sent_delta: int,
        failed_delta: int,
        done: bool = False,
    ) -> dict[str, Any]:
        body: dict[str, Any] = {
            "sentDelta": sent_delta,
            "failedDelta": failed_delta,
        }
        if done:
            body["done"] = True
        return await self._request(
            "POST",
            f"{API_PREFIX}/broadcasts/{broadcast_id}/progress",
            json=body,
        )

    async def set_moderation_message(
        self,
        listing_id: str,
        *,
        chat_id: int,
        message_id: int,
    ) -> bool:
        """Store the admin-group message pointer when api-main accepts it."""
        if self._skip_moderation_message:
            return False
        try:
            await self._request(
                "POST",
                f"{API_PREFIX}/listings/{listing_id}/moderation-message",
                json={"chatId": chat_id, "messageId": message_id},
            )
        except ApiError as exc:
            if exc.status in {404, 405, 422}:
                self._skip_moderation_message = True
                logger.info("Listing moderationMessage is not stored by the API")
                return False
            logger.warning("moderationMessage save failed: %s", exc.code)
            return False
        return True

    async def create_support(
        self,
        *,
        telegram_id: int,
        message: str,
        reason: str = "bot_help",
        telegram_chat_id: int | None = None,
        telegram_username: str | None = None,
        user_id: str | None = None,
        phone: str | None = None,
        name: str | None = None,
    ) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "telegramId": telegram_id,
            "reason": reason,
            "message": message,
        }
        if telegram_chat_id is not None:
            payload["telegramChatId"] = telegram_chat_id
        if telegram_username:
            payload["telegramUsername"] = telegram_username
        if user_id:
            payload["userId"] = user_id
        if phone:
            payload["phone"] = phone
        if name:
            payload["name"] = name
        return await self._request("POST", f"{API_PREFIX}/support", json=payload, envelope=True)

    async def mark_bot_blocked(self, telegram_id: int) -> bool:
        """Tell api-main this user blocked the bot, when that route exists."""
        if self._skip_bot_blocked:
            return False
        try:
            await self._request(
                "POST",
                f"{API_PREFIX}/users/{telegram_id}/bot-blocked",
                json={},
            )
        except ApiError as exc:
            if exc.status in {404, 405, 422}:
                self._skip_bot_blocked = True
                logger.info("botBlocked is not supported by the API")
                return False
            logger.warning("botBlocked mark failed: %s", exc.code)
            return False
        return True

    async def complete_web_auth(
        self,
        *,
        token: str,
        telegram_id: int,
        phone: str,
        username: str | None = None,
        first_name: str | None = None,
        last_name: str | None = None,
    ) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "token": token,
            "telegramId": telegram_id,
            "phone": phone,
        }
        if username:
            payload["username"] = username
        if first_name:
            payload["firstName"] = first_name
        if last_name:
            payload["lastName"] = last_name
        return await self._request(
            "POST",
            "/api/v1/auth/telegram/complete",
            json=payload,
            envelope=True,
        )


def _safe_json(response: httpx.Response) -> Any:
    try:
        return response.json()
    except ValueError:
        return {}