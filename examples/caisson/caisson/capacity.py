"""Tie an evaluation permit to actual thread completion, not the caller."""

import asyncio
from collections.abc import Callable
from typing import TypeVar

T = TypeVar("T")


class FixtureCapacity:
    """For finite built-in fixtures; not a process timeout or a queue."""

    def __init__(self, limit: int):
        if limit < 1:
            raise ValueError("limit must be positive")
        self._gate = asyncio.Semaphore(limit)
        self._running: set[asyncio.Task] = set()

    async def run(self, operation: Callable[[], T]) -> T:
        await self._gate.acquire()
        try:
            worker = asyncio.create_task(asyncio.to_thread(operation))
        except BaseException:
            self._gate.release()
            raise
        self._running.add(worker)
        worker.add_done_callback(self._finished)
        # Cancelling the caller must not cancel the task that owns the permit.
        return await asyncio.shield(worker)

    def _finished(self, worker: asyncio.Task) -> None:
        self._running.discard(worker)
        self._gate.release()
        if not worker.cancelled():
            # Observe errors if the requesting coroutine was cancelled.
            worker.exception()
