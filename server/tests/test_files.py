"""Reading files, and Ollama's context window (was part of tests/unit/unit3.js)."""
import httpx
import pytest

from server.files import FileError, docx_text, read_file_text
from server.models import Settings
from server.ollama import detect_context

from .conftest import FILES


def test_docx_text():
    assert docx_text((FILES / "Cover_letter_Siemens.docx").read_bytes()) == (
        "Dear Mr Schmidt,\n\nI am applying for the Data Engineer role (Ref. SIE-4471) at Siemens. At TU Berlin I built a Kafka pipeline that cut "
        "report time from 6 hours to 40 minutes & wrote tests for it.\nSkills:\tSQL, Python <3.12>\nGrüße – Hasib\nCell text")


def test_not_a_zip():
    with pytest.raises(FileError) as e:
        docx_text(bytes([1, 2, 3, 4]))
    assert e.value.code == "file_broken"


def test_unknown_type():
    with pytest.raises(FileError) as e:
        read_file_text("photo.png", "image/png", b"x" * 100)
    assert e.value.code == "file_type"


def test_too_little_text():
    with pytest.raises(FileError) as e:
        read_file_text("note.txt", "text/plain", b"  short  ")
    assert e.value.code == "file_empty"


def test_pdf_has_text():
    assert len(read_file_text("CV_two_column.pdf", "application/pdf", (FILES / "CV_two_column.pdf").read_bytes())) > 200


@pytest.mark.needs_ollama
async def test_ollama_context_detected():
    # passes only while phi3 is loaded in Ollama, like the old check
    try:
        httpx.get("http://localhost:11434/api/ps", timeout=2)
    except httpx.HTTPError:
        pytest.skip("Ollama is not running")
    got = await detect_context(Settings(base_url="http://localhost:11434/v1", model="phi3:latest"))
    assert got and got["size"] > 0, "phi3 not loaded"
