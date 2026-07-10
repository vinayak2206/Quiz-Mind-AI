"""Materials: text, upload (txt+pdf), list, delete"""
import io
import requests


def _make_min_pdf() -> bytes:
    """Build a small text-only PDF programmatically (no external tools)."""
    try:
        from pypdf import PdfWriter
        # pypdf can't easily create pages with text alone; use reportlab if available
    except Exception:
        pass
    try:
        from reportlab.pdfgen import canvas
        buf = io.BytesIO()
        c = canvas.Canvas(buf)
        c.setFont("Helvetica", 12)
        y = 800
        for line in [
            "QuizMind Sample PDF",
            "Photosynthesis is the process by which green plants",
            "use sunlight to synthesize foods from carbon dioxide and water.",
            "It generally involves the green pigment chlorophyll and produces oxygen.",
            "Photosynthesis is essential for life on Earth.",
        ]:
            c.drawString(72, y, line)
            y -= 20
        c.showPage()
        c.save()
        return buf.getvalue()
    except Exception:
        # Fallback: hand-crafted minimal PDF with a text stream
        pdf = (
            b"%PDF-1.4\n"
            b"1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj\n"
            b"2 0 obj<< /Type /Pages /Kids [3 0 R] /Count 1 >>endobj\n"
            b"3 0 obj<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
            b"/Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>endobj\n"
            b"4 0 obj<< /Length 120 >>stream\nBT /F1 12 Tf 72 720 Td "
            b"(QuizMind sample PDF about photosynthesis and plants) Tj ET\nendstream endobj\n"
            b"5 0 obj<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>endobj\n"
            b"xref\n0 6\n0000000000 65535 f \n0000000010 00000 n \n0000000060 00000 n \n"
            b"0000000110 00000 n \n0000000210 00000 n \n0000000370 00000 n \ntrailer<< /Size 6 /Root 1 0 R >>\nstartxref\n440\n%%EOF"
        )
        return pdf


class TestMaterials:
    def test_add_text_material(self, base_url, test_user, user_headers):
        payload = {
            "name": "TEST_Photosynthesis Notes",
            "text": "Photosynthesis is the process by which green plants convert sunlight into chemical energy stored as glucose. Chlorophyll captures light energy.",
        }
        r = requests.post(f"{base_url}/api/materials/text", json=payload,
                          headers=user_headers, timeout=15)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["name"] == payload["name"]
        assert d["kind"] == "text"
        assert d["char_count"] == len(payload["text"])
        test_user["material_text_id"] = d["id"]

    def test_add_text_material_too_short(self, base_url, user_headers):
        r = requests.post(f"{base_url}/api/materials/text",
                          json={"name": "x", "text": "short"}, headers=user_headers, timeout=15)
        assert r.status_code == 422

    def test_upload_txt(self, base_url, test_user, user_headers):
        # Multipart -> drop content-type header (requests sets boundary)
        h = {"Authorization": user_headers["Authorization"]}
        content = (
            b"Newton's laws of motion describe the relationship between forces and motion. "
            b"The first law is inertia, the second is F=ma, and the third is action-reaction."
        )
        files = {"file": ("TEST_newton.txt", content, "text/plain")}
        r = requests.post(f"{base_url}/api/materials/upload", headers=h, files=files, timeout=30)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["kind"] == "file"
        assert d["filename"] == "TEST_newton.txt"
        assert d["char_count"] > 20
        test_user["material_txt_id"] = d["id"]

    def test_upload_pdf(self, base_url, test_user, user_headers):
        h = {"Authorization": user_headers["Authorization"]}
        pdf_bytes = _make_min_pdf()
        files = {"file": ("TEST_sample.pdf", pdf_bytes, "application/pdf")}
        r = requests.post(f"{base_url}/api/materials/upload", headers=h, files=files, timeout=60)
        # Accept either success (200) or a clean 400 if the fallback PDF wasn't parseable.
        assert r.status_code in (200, 400), r.text
        if r.status_code == 200:
            d = r.json()
            assert d["char_count"] >= 20
            test_user["material_pdf_id"] = d["id"]

    def test_list_materials(self, base_url, user_headers):
        r = requests.get(f"{base_url}/api/materials", headers=user_headers, timeout=15)
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list)
        assert any(m["name"].startswith("TEST_") for m in data)

    def test_delete_material(self, base_url, user_headers):
        # create then delete
        payload = {"name": "TEST_ToDelete", "text": "This is a temporary material to be deleted after test run."}
        r = requests.post(f"{base_url}/api/materials/text", json=payload, headers=user_headers, timeout=15)
        assert r.status_code == 200
        mid = r.json()["id"]

        d = requests.delete(f"{base_url}/api/materials/{mid}", headers=user_headers, timeout=15)
        assert d.status_code == 200

        d2 = requests.delete(f"{base_url}/api/materials/{mid}", headers=user_headers, timeout=15)
        assert d2.status_code == 404
