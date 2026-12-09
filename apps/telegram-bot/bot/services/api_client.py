from __future__ import annotations

from typing import Any

import httpx


class ApiClient:
    def __init__(self, base_url: str) -> None:
        self.base_url = base_url.rstrip("/")

    async def health(self) -> dict[str, Any]:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(f"{self.base_url}/health")
            response.raise_for_status()
            return response.json()

    async def create_post(self, payload: dict[str, Any]) -> dict[str, Any]:
        """Placeholder for listing submission from Telegram."""
        async with httpx.AsyncClient(timeout=15.0) as client:
            response = await client.post(f"{self.base_url}/api/posts", json=payload)
            response.raise_for_status()
            return response.json()
