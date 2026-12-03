import pytest
from django.core import mail
from django.test import override_settings

from enquiries import emails
from enquiries.models import EmailJob, Enquiry, Subscriber

pytestmark = pytest.mark.django_db


def make_enquiry(**kw):
    data = dict(full_name="Priya Shah", email="priya@example.co.uk", company="Shah Dental", services=["ai-automation", "voice-call-agent"],
                budget="5k-10k", timeline="1-3-months", message="We miss calls at lunchtime.\nCan you help?", ip_hash="x", privacy_ack=True)
    data.update(kw)
    return Enquiry.objects.create(**data)


@override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend", SITE_URL="https://avrixdigital.com")
def test_enquiry_emails_are_branded_and_readable():
    e = make_enquiry()
    for kind in ["team", "reply"]:
        emails.send_job(EmailJob.objects.create(enquiry=e, kind=kind).pk)
    team, reply = mail.outbox
    assert team.subject == "New enquiry: AI Automation, Voice Call Agent | Priya Shah (Shah Dental)"
    for m in (team, reply):
        html = m.alternatives[0][0]
        assert "https://avrixdigital.com/media/brand/email/avrix-logo-colour.png" in html
        assert "avrix-logo-reverse.png" in html and "16853300" in html
        assert "{%" not in html and "{{" not in html
        assert "We miss calls at lunchtime.<br>Can you help?" in html
    assert "Thanks, Priya." in reply.alternatives[0][0] and "£5k to £10k" in team.alternatives[0][0]
    assert "mailto:priya@example.co.uk" in team.alternatives[0][0]
    assert "What happens next" in reply.alternatives[0][0] and "1. We read your enquiry" in reply.body


@override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
def test_confirm_email_is_branded_and_escapes_name():
    s = Subscriber.objects.create(name="<b>Alex</b>", email="alex@example.co.uk", consent_text="ok")
    emails.send_job(EmailJob.objects.create(subscriber=s, kind="confirm").pk)
    (m,) = mail.outbox
    html = m.alternatives[0][0]
    assert "Confirm my subscription" in html and f"/api/newsletter/confirm/{s.confirm_token}/" in html
    assert "&lt;b&gt;Alex&lt;/b&gt;" in html and "<b>Alex</b>" not in html
    assert "Unsubscribe" in html and "Quick wins your team can put to work" in m.body


def test_pretty_labels():
    assert emails.pretty("ga4-consulting") == "GA4 Consulting"
    assert emails.pretty("managed-soc") == "Managed SOC"
    assert emails.pretty("10k-plus") == "£10k+"
    assert emails.pretty("") == ""
