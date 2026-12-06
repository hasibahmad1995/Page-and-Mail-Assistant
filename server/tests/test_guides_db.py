from datetime import date

from server.research import guides

ADVICE = [{"section": "content", "text": "Say which interview and when.", "sources": ["https://a.example/x"]}]
SOURCES = [{"url": "https://a.example/x", "title": "Thank-you emails"}]


def test_a_new_database_is_empty():
    db = guides.connect(":memory:")
    assert db.execute("SELECT COUNT(*) FROM guides").fetchone()[0] == 0
    assert guides.kinds(db) == []
    assert guides.natural(db) is None


def test_a_saved_guide_comes_back_the_same():
    db = guides.connect(":memory:")
    gid = guides.save(db, guides.EMAIL, "a thank-you email after a job interview", ADVICE, SOURCES, date(2026, 12, 2))
    g = guides.get(db, gid)
    assert g["kind"] == "a thank-you email after a job interview"
    assert g["advice"] == ADVICE and g["sources"] == SOURCES and g["made"] == "2026-12-02"


def test_the_kind_list_has_only_email_kinds():
    db = guides.connect(":memory:")
    a = guides.save(db, guides.EMAIL, "applying for a job", ADVICE, SOURCES)
    guides.save(db, guides.NATURAL, "natural writing", ADVICE, SOURCES)
    assert guides.kinds(db) == [{"id": a, "kind": "applying for a job"}]
    assert guides.natural(db)["kind"] == "natural writing"


def test_new_research_replaces_the_old_guide_and_keeps_its_id():
    db = guides.connect(":memory:")
    gid = guides.save(db, guides.EMAIL, "applying for a job", ADVICE, SOURCES, date(2026, 1, 1))
    new = [{"section": "tone", "text": "Keep it short.", "sources": []}]
    assert guides.save(db, guides.EMAIL, "applying for a job", new, [], date(2026, 12, 2), replace=gid) == gid
    assert guides.get(db, gid)["advice"] == new
    assert len(guides.kinds(db)) == 1


def test_a_guide_is_old_after_90_days():
    g = {"made": "2026-09-01"}
    assert not guides.is_old(g, today=date(2026, 11, 30))     # 90 days
    assert guides.is_old(g, today=date(2026, 12, 1))          # 91 days


def test_the_file_is_made_the_first_time(tmp_path):
    path = tmp_path / "data" / "guides.db"
    guides.connect(path).close()
    assert path.exists()
