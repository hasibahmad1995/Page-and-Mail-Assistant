import pytest

from agent.labels import AllRunsFailed, Labels, PageLabel, label_sources

RUN = {"pages": {"https://advice.example/tips": {"title": "Tips", "text": "By Dr Ann Smith, career adviser."}}}


def good_reply():
    label = PageLabel(id=1, kind="forum or Q&A site", who="", expertise="", purpose="to help the reader",
                      why="a forum")
    return {"parsed": Labels(labels=[label]), "raw": "raw reply"}


class FakeModel:
    """Answers the batch of labelling runs with the replies given, in order. An exception is a failed run."""

    def __init__(self, replies):
        self.replies = replies

    def with_structured_output(self, schema, include_raw):
        return self

    def batch(self, prompts, return_exceptions=False):
        assert return_exceptions, "one failed run must not stop the others"
        return self.replies[: len(prompts)]


def test_a_failed_run_is_left_out_and_the_others_are_kept():
    model = FakeModel([good_reply(), RuntimeError("length limit was reached"), good_reply()])
    labels, raws, failed = label_sources(RUN, model=model)
    assert labels[1]["runs"] == ["forum or Q&A site", "forum or Q&A site"]      # the 2 runs that worked
    assert len(raws) == 2
    assert len(failed) == 1 and "length limit" in failed[0]


def test_a_reply_that_cannot_be_read_counts_as_failed():
    model = FakeModel([good_reply(), {"parsed": None, "raw": "cut off"}, good_reply()])
    _, raws, failed = label_sources(RUN, model=model)
    assert len(raws) == 2 and failed == ["the reply could not be read"]


def test_when_every_run_fails_the_step_stops_with_a_clear_message():
    model = FakeModel([RuntimeError("length limit was reached")] * 3)
    with pytest.raises(AllRunsFailed, match="all 3 labelling runs failed"):
        label_sources(RUN, model=model)


def test_the_label_model_has_an_output_limit(monkeypatch):
    seen = []

    def fake_default_model(max_out):
        seen.append(max_out)
        return FakeModel([good_reply()] * 3)
    monkeypatch.setattr("agent.labels.default_model", fake_default_model)
    label_sources(RUN)
    assert seen == [16_000]
