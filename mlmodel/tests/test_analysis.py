"""Run from mlmodel with python -m unittest discover -s tests -v."""

from email.message import EmailMessage
from io import BytesIO
from unittest import TestCase
from zipfile import ZipFile

import pymupdf
from fastapi import HTTPException, UploadFile
from pydantic import ValidationError

from app.main import models
from app.routers.doc_scan import predict_doc
from app.routers.email_scan import EmailRequest, predict_email, scan_email_file
from app.routers.link_scan import (
    BatchRequest,
    LinkRequest,
    predict_batch,
    predict_link_legitimacy,
)
from app.services.analysis import (
    MAX_EML,
    MAX_MAIL,
    assess,
    link_checks,
    parse_address,
    text_checks,
)
from app.utils.preprocess import domain_group


def upload(name, data):
    return UploadFile(filename=name, file=BytesIO(data))


class AnalysisTests(TestCase):
    def test_models_and_held_out_counts(self):
        reports = models()["models"]
        self.assertEqual({m["kind"] for m in reports}, {"email", "doc", "link"})
        for m in reports:
            self.assertEqual(m["test"] + m["train"], m["unique"])
            self.assertEqual(m["phishing"] + m["legitimate"], m["unique"])
            matrix = m["metrics"]
            self.assertEqual(
                sum(
                    matrix[k]
                    for k in ("true_positive", "false_negative", "false_positive", "true_negative")
                ),
                m["test"],
            )
            self.assertGreater(m["held_out_groups"], 0)
            self.assertLess(m["held_out_groups"], m["groups"])

    def test_batch_keeps_order_without_echoing_tokens(self):
        urls = [
            "example.org/private?t=secret",
            "not a url",
            "https://example.org",
            "user:secret@example.org",
        ]
        results = predict_batch(BatchRequest(urls=urls))
        self.assertEqual([r.index for r in results], list(range(len(urls))))
        self.assertEqual(results[0].result.hostname, "example.org")
        self.assertEqual(results[0].result.confidence, results[2].result.confidence)
        self.assertTrue(results[1].error and results[3].error)
        self.assertNotIn("secret", str(results))
        self.assertEqual(predict_link_legitimacy(LinkRequest(url=urls[0])), results[0].result)
        for invalid in ([], ["example.org"] * 26):
            with self.assertRaises(ValidationError):
                BatchRequest(urls=invalid)
        self.assertTrue(predict_batch(BatchRequest(urls=[""]))[0].error)

    def test_address_and_redirect(self):
        for raw in [
            "https://name@example.org",
            "ftp://example.org",
            "//example.org",
            "example.org:98765",
            "example.org\\path",
            "a b.example",
        ]:
            with self.assertRaises(ValueError):
                parse_address(raw)
        result = link_checks(*parse_address("example.org/path?next=https://other.example/"), 0.1)
        self.assertIn("Redirect", {f.category for f in result.findings})
        self.assertEqual(result.status, "suspicious")
        self.assertEqual(domain_group("mail.example.co.uk"), "example.co.uk")
        self.assertEqual(parse_address("https://bücher.example/")[1], "xn--bcher-kva.example")

    def test_model_and_priority_are_distinct(self):
        result = link_checks(*parse_address("example.org"), 0.9)
        self.assertEqual(result.model_prediction, "Phishing")
        self.assertEqual(result.risk_score, 63)
        self.assertEqual(result.status, "suspicious")
        self.assertEqual(assess("doc", 0.95, [], insufficient=True).status, "inconclusive")
        self.assertEqual(link_checks(*parse_address("demo.test"), 0.01).status, "inconclusive")

    def test_email_signals_and_limits(self):
        result = predict_email(
            EmailRequest(
                text_content="Please send your password immediately.", sender_domain="example.org"
            )
        )
        self.assertTrue(
            {"Sensitive information", "Pressure"}.issubset({f.category for f in result.findings})
        )
        self.assertIn(result.status, ("malicious", "suspicious"))
        safe_text = text_checks(
            "email", "Never share your password. This is a reminder from the support team."
        )
        self.assertNotIn("Sensitive information", {f.category for f in safe_text.findings})
        self.assertEqual(text_checks("email", "zxq").status, "inconclusive")
        with self.assertRaises(ValidationError):
            EmailRequest(sender_domain="example.org", text_content="z" * (MAX_MAIL + 1))
        with self.assertRaises(HTTPException):
            predict_email(EmailRequest(sender_domain="not valid", text_content="hello"))

    def test_distinct_link_limit(self):
        addresses = [f"https://item{i}.example.org/path?v=private" for i in range(11)]
        result = text_checks("doc", " ".join([addresses[0], *addresses]))
        self.assertEqual(len(result.links), 10)
        self.assertIn("first 10", " ".join(result.limitations))
        self.assertNotIn("private", result.model_dump_json())

    def test_eml_hidden_link_and_attachment_metadata(self):
        msg = EmailMessage()
        msg["From"] = "Team <member@example.org>"
        msg["Reply-To"] = "team@elsewhere.example"
        msg.set_content("Please review the meeting agenda.")
        msg.add_alternative(
            '<a href="https://different.example/path?key=private">https://example.org</a>',
            subtype="html",
        )
        msg.add_attachment(
            b"Private attachment contents",
            maintype="application",
            subtype="octet-stream",
            filename="sample.docm",
        )
        result = scan_email_file(upload("message.eml", msg.as_bytes()))
        self.assertEqual(result.attachment_count, 1)
        self.assertEqual(result.sender_domain, "example.org")
        self.assertTrue(
            {"Reply address", "Link mismatch", "Attachment"}.issubset(
                {f.category for f in result.findings}
            )
        )
        self.assertEqual(result.links[0].hostname, "different.example")
        self.assertNotIn("private", result.model_dump_json().lower())

    def test_unreadable_and_oversized_files(self):
        for name, data, code in [
            ("file.eml", b"hello", 400),
            ("file.eml", b" " * (MAX_EML + 1), 413),
            ("file.msg", b"hello", 400),
            ("file.txt", b"\x00" * 20, 400),
            ("file.pdf", b"no pdf", 400),
            ("file.docx", b"no zip", 400),
            ("file.zip", b"abc", 400),
        ]:
            scan = scan_email_file if name.endswith((".eml", ".msg")) else predict_doc
            with self.assertRaises(HTTPException) as error:
                scan(upload(name, data))
            self.assertEqual(error.exception.status_code, code)

    def test_docx_only_used_hyperlinks(self):
        data = BytesIO()
        with ZipFile(data, "w") as package:
            package.writestr(
                "word/document.xml",
                """<document xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><p><hyperlink r:id="a">Read the meeting notes</hyperlink></p></document>""",
            )
            package.writestr(
                "word/_rels/document.xml.rels",
                """<Relationships><Relationship Id="a" Target="https://example.org"/><Relationship Id="b" Target="https://unreferenced.example"/></Relationships>""",
            )
        result = predict_doc(upload("sample.docx", data.getvalue()))
        self.assertEqual(result.extracted_text, "Read the meeting notes")
        self.assertEqual([l.hostname for l in result.links], ["example.org"])

    def test_pdf_annotations_and_text_preview(self):
        with pymupdf.open() as pdf:
            page = pdf.new_page()
            page.insert_text((50, 50), "Meeting notes from yesterday")
            page.insert_link(
                {
                    "kind": pymupdf.LINK_URI,
                    "from": pymupdf.Rect(50, 35, 120, 60),
                    "uri": "https://example.org",
                }
            )
            result = predict_doc(upload("sample.pdf", pdf.tobytes()))
        self.assertIn("Meeting notes", result.extracted_text)
        self.assertEqual(result.links[0].hostname, "example.org")
        text = predict_doc(upload("sample.txt", b"Meeting notes " * 500))
        self.assertEqual(len(text.extracted_text), 5000)
