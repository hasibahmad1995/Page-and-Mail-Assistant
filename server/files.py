"""Reading the user's files (CVs, earlier cover letters, instructions): PDF, Word and text. Only the text is kept."""
import io

from docx import Document
from docx.oxml.ns import qn
from docx.text.paragraph import Paragraph
from pypdf import PdfReader

from .jscompat import js_re, js_trim


class FileError(Exception):
    def __init__(self, code):
        super().__init__(code)
        self.code = code


def pdf_text(data):
    try:
        reader = PdfReader(io.BytesIO(data))
        if reader.is_encrypted and not reader.decrypt(""):
            raise FileError("file_password")
        return "\n\n".join(page.extract_text() or "" for page in reader.pages)
    except FileError:
        raise
    except Exception:   # pypdf raises many kinds of errors for damaged files
        raise FileError("file_broken")


_MANY_BLANK = js_re(r"\n{3,}", "g")


def docx_text(data):
    """Every paragraph of the document, tables included; an empty paragraph is a blank line."""
    try:
        doc = Document(io.BytesIO(data))
    except Exception:
        raise FileError("file_broken")
    paras = [Paragraph(p, doc).text for p in doc.element.body.iter(qn("w:p"))]
    return _MANY_BLANK.sub("\n\n", "\n".join(paras))


_TEXT_NAME = js_re(r"\.(txt|md|text)$")


def read_file_text(name, content_type, data):
    lower = name.lower()
    if lower.endswith(".pdf") or content_type == "application/pdf":
        text = pdf_text(data)
    elif lower.endswith(".docx"):
        text = docx_text(data)
    elif _TEXT_NAME.search(lower) or (content_type or "").startswith("text/"):
        text = data.decode("utf-8", errors="replace")
    else:
        raise FileError("file_type")
    text = js_trim(js_re(r"[ \t]+\n", "g").sub("\n", text.replace("\r\n", "\n").replace("\r", "\n")))
    if len(js_re(r"\s", "g").sub("", text)) < 20:
        raise FileError("file_empty")
    return text


def file_error(code, name):
    if code == "file_type":
        return name + ": only PDF, Word (.docx) and text (.txt) files can be read. Save it as one of these first."
    if code == "file_password":
        return name + " is password-protected. Save a copy without a password and add that."
    if code == "file_empty":
        return "No text found in " + name + ". It may be a scanned image; add a Word or text version instead."
    return name + " couldn't be read. Try saving it again as PDF or .docx."
