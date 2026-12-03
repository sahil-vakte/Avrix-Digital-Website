import logging
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.db import close_old_connections, transaction
from django.template.loader import render_to_string
from django.utils import timezone
from urllib.parse import quote
from .models import EmailJob, Enquiry, EnquiryActivity

logger = logging.getLogger(__name__)

ACRONYMS = {"ai": "AI", "aws": "AWS", "ga4": "GA4", "soc": "SOC", "hr": "HR", "wims": "WIMS", "365": "365", "seo": "SEO", "ppc": "PPC", "it": "IT", "api": "API"}
NEWSLETTER_POINTS = ["Threats worth knowing about, in plain English", "UK and EU rule changes that affect your business", "Quick wins your team can put to work"]
NEXT_STEPS = [
    ("We read your enquiry", "A specialist reviews what you have told us. No bots, no call centre."),
    ("We reply within one working day", "With initial thoughts, any questions and a clear next step."),
    ("A free 30-minute call", "If it helps, we talk it through and agree what a fixed-price proposal should cover."),
]


def pretty(slug):
    """Turn a stored value like 'ai-automation' or '1k-3k' into a readable label."""
    if not slug:
        return ""
    special = {"under-1k": "Under £1k", "1k-3k": "£1k to £3k", "3k-5k": "£3k to £5k", "5k-10k": "£5k to £10k", "10k-plus": "£10k+",
               "asap": "As soon as possible", "1-3-months": "1 to 3 months", "3-6-months": "3 to 6 months", "not-sure": "Not sure yet"}
    if slug in special:
        return special[slug]
    words = str(slug).replace("_", "-").split("-")
    return " ".join(ACRONYMS.get(w.lower(), w.capitalize()) for w in words if w)


def enquiry_context(e):
    services = ", ".join(pretty(s) for s in (e.services or []))
    contact = [("Email", e.email), ("Phone", e.phone), ("Company", e.company), ("Website", e.website), ("Preferred contact", pretty(e.preferred_contact))]
    project = [("Services", services), ("Budget", pretty(e.budget)), ("Timeline", pretty(e.timeline)), ("Marketing opt-in", "Yes" if e.marketing_opt_in else "No")]
    source = [("Submitted", timezone.localtime(e.created_at).strftime("%d %b %Y, %H:%M") if e.created_at else ""), ("Page", e.source_page), ("Landing page", e.landing_page),
              ("Referrer", e.referrer), ("Campaign", " / ".join(v for v in [e.utm_source, e.utm_medium, e.utm_campaign] if v)),
              ("Ad click", "Google" if e.gclid else "Meta" if e.fbclid else "Microsoft" if e.msclkid else ""), ("Test submission", "Yes" if e.is_test else "")]
    groups = [(name, [(k, v) for k, v in rows if v]) for name, rows in [("Contact", contact), ("Project", project), ("Source", source)]]
    return {
        "first_name": (e.full_name or "").split()[0] if e.full_name else "there",
        "services_label": services,
        "budget_label": pretty(e.budget),
        "timeline_label": pretty(e.timeline),
        "detail_groups": [g for g in groups if g[1]],
        "reply_url": f"mailto:{e.email}?subject={quote('Re: your enquiry to AVRIX Digital')}",
        "steps": NEXT_STEPS,
    }
pool = ThreadPoolExecutor(max_workers=2, thread_name_prefix="avrix-email")


def send_job(job_id):
    with transaction.atomic():
        job = EmailJob.objects.select_for_update().get(pk=job_id)
        if job.sent_at or (job.claimed_at and job.claimed_at > timezone.now() - timedelta(minutes=10)):
            return
        job.claimed_at = timezone.now()
        job.attempts += 1
        job.save(update_fields=["claimed_at", "attempts"])
    try:
        context = {"site_url": settings.SITE_URL, "booking_url": settings.BOOKING_URL, "brand": "AVRIX Digital"}
        if job.enquiry_id:
            enquiry = job.enquiry
            context.update(
                {
                    "enquiry": enquiry,
                    "details": [(f.verbose_name, getattr(enquiry, f.name)) for f in Enquiry._meta.fields if f.name not in ["ip_hash", "internal_notes"]],
                    "admin_url": f"{settings.API_URL}/{settings.ADMIN_URL}enquiries/enquiry/{enquiry.id}/change/",
                    **enquiry_context(enquiry),
                }
            )
            if job.kind == "team":
                subject = f"New enquiry: {context['services_label'] or 'General'} | {enquiry.full_name}" + (f" ({enquiry.company})" if enquiry.company else "")
                recipients, reply_to = settings.ENQUIRY_NOTIFY_TO, [enquiry.email]
            else:
                subject = "Thanks for getting in touch with AVRIX Digital"
                recipients, reply_to = [enquiry.email], settings.ENQUIRY_NOTIFY_TO
        else:
            subscriber = job.subscriber
            subject = "Confirm your AVRIX Digital newsletter subscription"
            recipients, reply_to = [subscriber.email], settings.ENQUIRY_NOTIFY_TO
            context.update(
                {
                    "confirm_url": f"{settings.API_URL}/api/newsletter/confirm/{subscriber.confirm_token}/",
                    "unsubscribe_url": f"{settings.API_URL}/api/newsletter/unsubscribe/{subscriber.unsubscribe_token}/",
                    "subscriber": subscriber,
                    "points": NEWSLETTER_POINTS,
                }
            )
        message = EmailMultiAlternatives(
            subject.replace("\n", " ").replace("\r", " "),
            render_to_string(f"emails/{job.kind}.txt", context),
            settings.DEFAULT_FROM_EMAIL,
            recipients,
            reply_to=reply_to,
        )
        message.attach_alternative(render_to_string(f"emails/{job.kind}.html", context), "text/html")
        message.send(fail_silently=False)
        job.sent_at = timezone.now()
        job.last_error = ""
        if job.enquiry_id:
            EnquiryActivity.objects.create(enquiry_id=job.enquiry_id, kind="email_sent", detail=job.kind)
            Enquiry.objects.filter(pk=job.enquiry_id).update(
                email_failed=EmailJob.objects.filter(enquiry_id=job.enquiry_id).exclude(pk=job.pk).exclude(last_error="").exists()
            )
    except Exception as exc:
        # Store the error class only; SMTP messages can contain personal data.
        job.last_error = type(exc).__name__
        logger.error("Email job %s failed: %s", job_id, type(exc).__name__)
        if job.enquiry_id:
            Enquiry.objects.filter(pk=job.enquiry_id).update(email_failed=True)
            EnquiryActivity.objects.create(enquiry_id=job.enquiry_id, kind="email_failed", detail=job.kind + ": " + type(exc).__name__)
    finally:
        job.claimed_at = None
        job.save(update_fields=["sent_at", "last_error", "claimed_at"])


def _worker(ids):
    close_old_connections()
    try:
        for job_id in ids:
            send_job(job_id)
    finally:
        close_old_connections()


def dispatch(ids):
    if settings.EMAIL_ASYNC:
        pool.submit(_worker, ids)
    else:
        for job_id in ids:
            send_job(job_id)
