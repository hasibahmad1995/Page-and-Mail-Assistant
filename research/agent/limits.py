"""A rate limiter: keeps at least `gap` seconds between two calls.

SearXNG asks Google, Bing and others for us. Too many quick searches get our address blocked, so we wait.
The clock and the sleep function can be replaced in tests, so tests do not really wait.
"""
import time


class RateLimiter:
    def __init__(self, gap: float, clock=time.monotonic, sleep=time.sleep):
        self.gap = gap
        self.clock = clock
        self.sleep = sleep
        self.last = None            # when the last call was let through

    def wait(self) -> float:
        """Sleep until `gap` seconds have passed since the last call. Returns the seconds slept."""
        now = self.clock()
        slept = 0.0
        if self.last is not None:
            left = self.last + self.gap - now
            if left > 0:
                self.sleep(left)
                slept = left
                now += left
        self.last = now
        return slept
