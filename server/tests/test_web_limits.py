from server.research.limits import RateLimiter


class Clock:
    def __init__(self):
        self.now = 0.0
        self.slept = []

    def __call__(self):
        return self.now

    def sleep(self, seconds):
        self.slept.append(seconds)
        self.now += seconds


def test_the_first_call_does_not_wait():
    c = Clock()
    assert RateLimiter(2, clock=c, sleep=c.sleep).wait() == 0


def test_a_quick_second_call_waits_for_the_rest_of_the_gap():
    c = Clock()
    r = RateLimiter(2, clock=c, sleep=c.sleep)
    r.wait()
    c.now = 0.5
    assert r.wait() == 1.5
    assert c.now == 2.0


def test_a_late_call_does_not_wait():
    c = Clock()
    r = RateLimiter(2, clock=c, sleep=c.sleep)
    r.wait()
    c.now = 5
    assert r.wait() == 0
    assert c.slept == []


def test_the_gap_counts_from_the_end_of_the_wait():
    c = Clock()
    r = RateLimiter(2, clock=c, sleep=c.sleep)
    r.wait()
    r.wait()            # waits until 2.0
    r.wait()            # waits until 4.0
    assert c.slept == [2, 2] and c.now == 4
