from django.db.models.signals import post_save
from django.dispatch import receiver
from django.conf import settings
from django.utils.html import strip_tags
from django.utils.text import slugify

from .models import UserProfile, OrganisationProfile, Message, Notification, Post


@receiver(post_save, sender=settings.AUTH_USER_MODEL)
def create_or_update_profile(sender, instance, created, **kwargs):
    if instance.role == 'user':
        UserProfile.objects.get_or_create(user=instance)
    elif instance.role == 'organisation':
        OrganisationProfile.objects.get_or_create(user=instance)
        _ensure_organization(instance)


def _ensure_organization(user):
    from opportunities.models import Organization
    if Organization.objects.filter(owner=user).exists():
        return
    name = (
        getattr(user, 'organisation_profile', None) and
        user.organisation_profile.org_name
    ) or f'{user.first_name} {user.last_name}'.strip() or user.username

    base_slug = slugify(name) or f'org-{user.pk}'
    slug = base_slug
    n = 1
    while Organization.objects.filter(slug=slug).exists():
        slug = f'{base_slug}-{n}'
        n += 1

    Organization.objects.create(
        owner=user,
        name=name,
        slug=slug,
        country='',
        status='approved',
    )


def _notif(recipient, notif_type, title, body='', link=''):
    Notification.objects.create(
        recipient=recipient,
        notif_type=notif_type,
        title=title,
        body=body,
        link=link,
    )


@receiver(post_save, sender=Message)
def notify_new_message(sender, instance, created, **kwargs):
    if created:
        sender_name = instance.sender.first_name or instance.sender.username
        _notif(
            instance.receiver,
            Notification.TYPE_MESSAGE,
            f"New message from {sender_name}",
            instance.body[:100],
            f"/messages/{instance.sender_id}",
        )


@receiver(post_save, sender=Post)
def notify_new_feed_post(sender, instance, created, **kwargs):
    if not created:
        return
    from accounts.models import CustomUser
    author_name = instance.author.first_name or instance.author.username

    recipients = list(CustomUser.objects.exclude(pk=instance.author_id).filter(is_active=True))
    link = f'/feed/{instance.id}'

    if not recipients:
        return

    Notification.objects.bulk_create([
        Notification(
            recipient=u,
            notif_type=Notification.TYPE_FEED_POST,
            title=f"{author_name} posted: {instance.title[:60]}",
            body=strip_tags(instance.body)[:100],
            link=link,
        )
        for u in recipients
    ])
