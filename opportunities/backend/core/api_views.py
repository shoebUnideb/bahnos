from django.db.models import Q, Count, Sum
from django.db.models.functions import TruncDate, TruncWeek
from django.shortcuts import get_object_or_404
from django.utils.crypto import get_random_string
from django.utils.text import slugify
from datetime import datetime, timedelta
from rest_framework.decorators import api_view, permission_classes, parser_classes
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.response import Response
from rest_framework import status

from accounts.models import CustomUser
from .models import (
    UserProfile, OrganisationProfile, Message, MessageReaction, MessageStar,
    Notification, ContactRequest, Block, Post, PostReaction, PostComment,
    PostBookmark, PostFlag, ProfileView, AuditLog, PlatformSettings,
    PostOpportunityField, PostOpportunityApplication, PostOpportunityAnswer,
)
from .serializers import (
    UserProfileSerializer,
    OrganisationProfileSerializer,
    MessageSerializer,
    AuditLogSerializer,
    PlatformSettingsSerializer,
)

# Map legacy role names (shared auth DB) → opportunities portal role names
_ROLE_ALIAS = {'superadmin': 'admin', 'mentor': 'organisation', 'student': 'user'}

def _role(user):
    """Return the normalised role for permission checks."""
    return _ROLE_ALIAS.get(user.role, user.role)


# ── Current user ───────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def me(request):
    """GET /api/me/ — returns current user including profile_picture."""
    from accounts.serializers import UserSerializer
    data = UserSerializer(request.user, context={'request': request}).data
    data['role'] = _role(request.user)
    return Response(data)


# ── Admin helpers ──────────────────────────────

def _log(actor, action, target_type, target_id=None, detail=None):
    AuditLog.objects.create(
        actor=actor, action=action,
        target_type=target_type, target_id=target_id,
        detail=detail or {},
    )


@api_view(['GET'])
@permission_classes([])
def health_check(request):
    from django.utils import timezone as tz
    return Response({'status': 'ok', 'service': 'public', 'ts': tz.now().isoformat()})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def admin_system_status(request):
    if _role(request.user) != 'admin':
        return Response({'detail': 'Forbidden.'}, status=403)

    import urllib.request
    from django.utils import timezone as tz
    from django.conf import settings as _settings

    services = []

    # Public API (self)
    services.append({'key': 'public_api', 'label': 'Public API', 'status': 'ok'})

    # Auth service
    try:
        with urllib.request.urlopen('http://127.0.0.1:8001/health/', timeout=2) as resp:
            auth_ok = resp.status == 200
    except Exception:
        auth_ok = False
    services.append({'key': 'auth_api', 'label': 'Auth API', 'status': 'ok' if auth_ok else 'down'})

    # Redis
    try:
        import redis as _redis
        hosts = _settings.CHANNEL_LAYERS['default']['CONFIG']['hosts']
        r = _redis.Redis.from_url(hosts[0]) if isinstance(hosts[0], str) else _redis.Redis(host=hosts[0][0], port=hosts[0][1])
        r.ping()
        redis_ok = True
    except Exception:
        redis_ok = False
    services.append({'key': 'redis', 'label': 'Redis', 'status': 'ok' if redis_ok else 'down'})

    # Database
    try:
        from django.db import connections
        connections['default'].ensure_connection()
        db_ok = True
    except Exception:
        db_ok = False
    services.append({'key': 'database', 'label': 'Database', 'status': 'ok' if db_ok else 'down'})

    return Response({'services': services, 'checked_at': tz.now().isoformat()})


def _ensure_shadow_user(user):
    """
    Copy the user into gile_opportunities's shadow accounts_customuser table so that
    FK constraints from core_* tables (OrganisationProfile, UserProfile, etc.) can
    resolve locally. The shadow table is write-only — runtime reads always go to
    auth_db via AuthRouter. Safe to call on every profile GET/PATCH.
    """
    CustomUser.objects.using('default').get_or_create(
        pk=user.pk,
        defaults={
            'username':           user.username,
            'email':              user.email,
            'first_name':         user.first_name or '',
            'last_name':          user.last_name or '',
            'password':           user.password,
            'is_active':          user.is_active,
            'is_staff':           user.is_staff,
            'is_superuser':       user.is_superuser,
            'date_joined':        user.date_joined,
            'role':               user.role,
            'is_approved':        user.is_approved,
            'is_deleted':         user.is_deleted,
            'deleted_at':         user.deleted_at,
            'message_permission': user.message_permission,
            'theme_color':        user.theme_color,
            'font_style':         user.font_style,
            'has_internal_access': user.has_internal_access,
        },
    )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def admin_audit_log(request):
    if _role(request.user) != 'admin':
        return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
    qs = AuditLog.objects.select_related('actor').all()[:200]
    return Response(AuditLogSerializer(qs, many=True).data)


@api_view(['GET', 'PATCH'])
@permission_classes([IsAuthenticated])
def admin_platform_settings(request):
    if _role(request.user) != 'admin':
        return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
    obj, _ = PlatformSettings.objects.get_or_create(pk=1)
    if request.method == 'PATCH':
        allowed = ['require_mentor_approval', 'allow_user_registration',
                   'maintenance_mode', 'maintenance_message']
        for field in allowed:
            if field in request.data:
                setattr(obj, field, request.data[field])
        obj.save(update_fields=[f for f in allowed if f in request.data] + ['updated_at'])
        _log(request.user, 'update_platform_settings', 'platform', 1,
             {k: request.data[k] for k in allowed if k in request.data})
    return Response(PlatformSettingsSerializer(obj).data)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def admin_stats(request):
    if _role(request.user) != 'admin':
        return Response({'detail': 'Forbidden.'}, status=403)

    from django.utils import timezone
    now         = timezone.now()
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    week_start  = now - timedelta(days=7)

    # ── Content stats ────────────────────────────────────────────────────────
    total_posts = Post.objects.count()

    # ── Engagement metrics ───────────────────────────────────────────────────
    active_users_7d = CustomUser.objects.filter(
        last_login__gte=week_start, is_deleted=False
    ).count()

    # ── Recent signups ───────────────────────────────────────────────────────
    recent_users = CustomUser.objects.filter(is_deleted=False).order_by('-date_joined')[:10]
    recent_signups = []
    for u in recent_users:
        pic = None
        try:
            pic = u.profile_picture.url if u.profile_picture else None
        except Exception:
            pass
        recent_signups.append({
            'id':              u.id,
            'username':        u.username,
            'first_name':      u.first_name or '',
            'last_name':       u.last_name or '',
            'email':           u.email,
            'role':            u.role,
            'is_approved':     u.is_approved,
            'is_active':       u.is_active,
            'date_joined':     u.date_joined.isoformat(),
            'profile_picture': pic,
        })

    # ── User growth — daily signups for the last 30 days ────────────────────
    thirty_days_ago = now - timedelta(days=30)
    raw_growth = (
        CustomUser.objects
        .filter(date_joined__gte=thirty_days_ago, is_deleted=False)
        .annotate(day=TruncDate('date_joined'))
        .values('day')
        .annotate(count=Count('id'))
        .order_by('day')
    )
    day_map = {row['day']: row['count'] for row in raw_growth}
    user_growth = [
        {'date': (now - timedelta(days=29 - i)).strftime('%b %d'), 'count': day_map.get((now - timedelta(days=29 - i)).date(), 0)}
        for i in range(30)
    ]

    # ── Recent admin activity (last 10 audit log entries) ───────────────────
    recent_activity_qs = AuditLog.objects.select_related('actor').order_by('-created_at')[:10]
    recent_activity = []
    for a in recent_activity_qs:
        actor_name = 'System'
        if a.actor:
            actor_name = a.actor.get_full_name() or a.actor.username
        recent_activity.append({
            'id':          a.id,
            'action':      a.action,
            'target_type': a.target_type,
            'target_id':   a.target_id,
            'detail':      a.detail,
            'actor_name':  actor_name,
            'created_at':  a.created_at.isoformat(),
        })

    # ── Flagged posts (posts with ≥1 flag, most-flagged first) ──────────────
    flagged_qs = (
        Post.objects
        .filter(flags__isnull=False)
        .annotate(flag_count=Count('flags', distinct=True))
        .order_by('-flag_count', '-created_at')[:10]
    )
    flagged_posts = []
    for p in flagged_qs:
        author_name = p.author.get_full_name() or p.author.username
        flagged_posts.append({
            'id':          p.id,
            'content':     p.content[:120] + ('…' if len(p.content) > 120 else ''),
            'author_name': author_name,
            'flag_count':  p.flag_count,
            'created_at':  p.created_at.isoformat(),
        })

    return Response({
        'content': {
            'posts': total_posts,
        },
        'engagement': {
            'active_users_7d': active_users_7d,
        },
        'recent_signups':  recent_signups,
        'user_growth':     user_growth,
        'recent_activity': recent_activity,
        'flagged_posts':   flagged_posts,
    })


@api_view(['GET', 'PATCH'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def admin_user_profile(request, user_id):
    """Superadmin: GET or PATCH any user's profile fields."""
    if _role(request.user) != 'admin':
        return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
    target = get_object_or_404(CustomUser, pk=user_id)
    _ensure_shadow_user(target)
    if _role(target) == 'user':
        profile, _ = UserProfile.objects.get_or_create(user=target)
        if request.method == 'PATCH':
            serializer = UserProfileSerializer(profile, data=request.data, partial=True, context={'request': request})
            serializer.is_valid(raise_exception=True)
            serializer.save()
            _log(request.user, 'edit_profile', 'user', target.pk, {'username': target.username, 'fields': list(request.data.keys())})
            return Response(serializer.data)
        return Response(UserProfileSerializer(profile, context={'request': request}).data)
    elif _role(target) == 'organisation':
        profile, _ = OrganisationProfile.objects.get_or_create(user=target)
        if request.method == 'PATCH':
            serializer = OrganisationProfileSerializer(profile, data=request.data, partial=True, context={'request': request})
            serializer.is_valid(raise_exception=True)
            serializer.save()
            _log(request.user, 'edit_profile', 'user', target.pk, {'username': target.username, 'fields': list(request.data.keys())})
            return Response(serializer.data)
        return Response(OrganisationProfileSerializer(profile, context={'request': request}).data)
    return Response({'detail': 'Admin accounts have no profile.'}, status=400)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def admin_user_conversations(request, user_id):
    """Superadmin: list all conversation partners for a given user."""
    if _role(request.user) != 'admin':
        return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
    from accounts.serializers import UserSerializer as _UserSerializer
    target = get_object_or_404(CustomUser, pk=user_id)
    sent_to       = Message.objects.filter(sender=target).values_list('receiver_id', flat=True).distinct()
    received_from = Message.objects.filter(receiver=target).values_list('sender_id', flat=True).distinct()
    other_ids = set(sent_to) | set(received_from)
    result = []
    for uid in other_ids:
        other = CustomUser.objects.filter(pk=uid).first()
        if not other:
            continue
        last_msg = (
            Message.objects.filter(sender=target, receiver=other) |
            Message.objects.filter(sender=other, receiver=target)
        ).order_by('-timestamp').first()
        unread = Message.objects.filter(sender=other, receiver=target, is_read=False).count()
        result.append({
            'user': _UserSerializer(other).data,
            'last_message': MessageSerializer(last_msg).data if last_msg else None,
            'unread': unread,
        })
    result.sort(key=lambda x: x['last_message']['timestamp'] if x['last_message'] else '', reverse=True)
    return Response(result)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def admin_message_thread_view(request, user1_id, user2_id):
    """Superadmin: view thread between any two users."""
    if _role(request.user) != 'admin':
        return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
    user1 = get_object_or_404(CustomUser, pk=user1_id)
    user2 = get_object_or_404(CustomUser, pk=user2_id)
    msgs = Message.objects.filter(
        Q(sender=user1, receiver=user2) | Q(sender=user2, receiver=user1)
    ).select_related('sender', 'receiver', 'reply_to', 'reply_to__sender').prefetch_related('reactions', 'stars').order_by('timestamp')
    return Response(MessageSerializer(msgs, many=True, context={'request': request}).data)


# ── Profiles ───────────────────────────────────

@api_view(['GET', 'PATCH'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def user_profile_me(request):
    profile, _ = UserProfile.objects.get_or_create(user=request.user)
    if request.method == 'GET':
        return Response(UserProfileSerializer(profile, context={'request': request}).data)
    serializer = UserProfileSerializer(profile, data=request.data, partial=True, context={'request': request})
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data)


@api_view(['GET', 'PATCH'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def org_profile_me(request):
    profile, _ = OrganisationProfile.objects.get_or_create(user=request.user)
    if request.method == 'GET':
        return Response(OrganisationProfileSerializer(profile, context={'request': request}).data)
    serializer = OrganisationProfileSerializer(profile, data=request.data, partial=True, context={'request': request})
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def public_profile(request, user_id):
    """View any user's full profile."""
    viewer = request.user
    target_user = get_object_or_404(CustomUser, pk=user_id)

    if target_user == viewer:
        # Viewing your own profile — redirect to the profile_me endpoint logic
        if _role(viewer) == 'user':
            sp = UserProfile.objects.filter(user=viewer).first()
            return Response(UserProfileSerializer(sp, context={'request': request}).data) if sp else Response({'detail': 'Profile not found.'}, status=404)
        if _role(viewer) == 'organisation':
            mp = OrganisationProfile.objects.filter(user=viewer).first()
            return Response(OrganisationProfileSerializer(mp, context={'request': request}).data) if mp else Response({'detail': 'Profile not found.'}, status=404)

    # Return the appropriate serializer
    if _role(user) == 'user':
        sp = UserProfile.objects.filter(user=target_user).first()
        if not sp:
            return Response({'detail': 'User profile not found.'}, status=404)
        return Response(UserProfileSerializer(sp, context={'request': request}).data)
    elif _role(user) == 'organisation':
        mp = OrganisationProfile.objects.filter(user=target_user).first()
        if not mp:
            return Response({'detail': 'Organisation profile not found.'}, status=404)
        return Response(OrganisationProfileSerializer(mp, context={'request': request}).data)
    else:
        return Response({'detail': 'No profile available for this user.'}, status=404)


# ── Marketplace ────────────────────────────────

def _split_tags(value):
    """Split a comma-separated string into a clean list of non-empty strings."""
    if not value:
        return []
    return [t.strip() for t in value.split(',') if t.strip()]


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def marketplace_users(request):
    """Return all approved organisations and users for the marketplace (excludes current user)."""
    user = request.user

    # Pre-fetch contact requests involving the current user
    crs = ContactRequest.objects.filter(
        Q(sender=user) | Q(receiver=user)
    ).values('id', 'sender_id', 'receiver_id', 'status')
    cr_map = {}
    for cr in crs:
        other_id = cr['receiver_id'] if cr['sender_id'] == user.id else cr['sender_id']
        cr_map[other_id] = cr

    # Pre-fetch blocks
    i_blocked_ids = set(Block.objects.filter(blocker=user).values_list('blocked_id', flat=True))

    def messaging_status(target_user):
        if target_user.id in i_blocked_ids:
            return 'blocked'
        return 'open'

    result = []

    for p in (OrganisationProfile.objects
              .select_related('user')
              .filter(user__role='organisation', user__is_approved=True)):
        u = p.user
        pic = p.profile_picture.url if p.profile_picture else None
        expertise_tags = _split_tags(p.expertise or '')
        filled = sum(bool(f) for f in [p.bio, p.expertise, p.phone, p.linkedin_url, pic])
        result.append({
            'id': u.id,
            'username': u.username,
            'first_name': u.first_name,
            'last_name': u.last_name,
            'role': 'organisation',
            'date_joined': u.date_joined.isoformat(),
            'bio': p.bio or '',
            'headline': p.expertise or '',
            'expertise': p.expertise or '',
            'phone': p.phone or '',
            'linkedin_url': p.linkedin_url or '',
            'profile_picture': pic,
            'tags': expertise_tags,
            'skills': [],
            'university': '',
            'field_of_study': '',
            'career_stage': '',
            'profile_completeness': round(filled / 5 * 100),
            'messaging_status': messaging_status(u),
            'domain': p.domain or '',
            'preferred_user_level': p.preferred_user_level or '',
            'timezone': p.timezone or '',
        })

    for p in (UserProfile.objects
              .select_related('user')
              .filter(user__role='user')):
        u = p.user
        pic = p.profile_picture.url if p.profile_picture else None
        skills = _split_tags(p.skills or '')
        fos_tags = _split_tags(p.field_of_study or '')
        filled = sum(bool(f) for f in [
            p.bio, p.headline, p.field_of_study, p.university, p.mentorship_goals, pic,
        ])
        result.append({
            'id': u.id,
            'username': u.username,
            'first_name': u.first_name,
            'last_name': u.last_name,
            'role': 'user',
            'date_joined': u.date_joined.isoformat(),
            'bio': p.bio or '',
            'headline': p.headline or '',
            'expertise': '',
            'phone': p.phone or '',
            'linkedin_url': p.linkedin_url or '',
            'university': p.university or '',
            'field_of_study': p.field_of_study or '',
            'career_stage': p.career_stage or '',
            'profile_picture': pic,
            'tags': fos_tags,
            'skills': skills,
            'profile_completeness': round(filled / 6 * 100),
            'messaging_status': messaging_status(u),
        })

    return Response(result)


# ── Messages ───────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def message_thread(request):
    """
    Returns conversation thread between current user and another user.
    Accepts ?user_id= for any pair, or ?organisation_id= (legacy admin usage).
    Organisation with no param defaults to admin thread.
    """
    user = request.user
    user_id = request.query_params.get('user_id')

    if user_id:
        other = get_object_or_404(CustomUser, pk=user_id)
    elif _role(user) == 'organisation':
        other = CustomUser.objects.filter(role='admin').first()
    elif _role(user) == 'admin':
        organisation_id = request.query_params.get('organisation_id')
        if not organisation_id:
            return Response({'detail': 'user_id or organisation_id query param required.'}, status=status.HTTP_400_BAD_REQUEST)
        other = get_object_or_404(CustomUser, pk=organisation_id)
    else:
        return Response({'detail': 'user_id query param required.'}, status=status.HTTP_400_BAD_REQUEST)

    if not other:
        return Response([], status=status.HTTP_200_OK)

    msgs = (
        Message.objects.filter(sender=user, receiver=other) |
        Message.objects.filter(sender=other, receiver=user)
    ).select_related('sender', 'receiver', 'reply_to', 'reply_to__sender').prefetch_related('reactions', 'stars').order_by('timestamp')
    msgs.filter(receiver=user, is_read=False).update(is_read=True)
    return Response(MessageSerializer(msgs, many=True, context={'request': request}).data)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def message_inbox(request):
    """Admin: returns list of organisations with message threads."""
    if _role(request.user) != 'admin':
        return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
    organisations = CustomUser.objects.filter(role='organisation')
    inbox = []
    for organisation in organisations:
        has_thread = (
            Message.objects.filter(sender=organisation, receiver=request.user).exists() or
            Message.objects.filter(sender=request.user, receiver=organisation).exists()
        )
        if has_thread:
            unread = Message.objects.filter(sender=organisation, receiver=request.user, is_read=False).count()
            from accounts.serializers import UserSerializer
            inbox.append({
                'organisation': UserSerializer(organisation).data,
                'unread': unread,
            })
    return Response(inbox)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def message_conversations(request):
    """Return all conversations (users talked with) for the current user, sorted by latest message."""
    from accounts.serializers import UserSerializer
    user = request.user
    sent_to = Message.objects.filter(sender=user).values_list('receiver_id', flat=True).distinct()
    received_from = Message.objects.filter(receiver=user).values_list('sender_id', flat=True).distinct()
    other_ids = set(sent_to) | set(received_from)

    result = []
    for uid in other_ids:
        other = CustomUser.objects.filter(pk=uid).first()
        if not other:
            continue
        last_msg = (
            Message.objects.filter(sender=user, receiver=other) |
            Message.objects.filter(sender=other, receiver=user)
        ).order_by('-timestamp').first()
        unread = Message.objects.filter(sender=other, receiver=user, is_read=False).count()
        result.append({
            'user': UserSerializer(other).data,
            'last_message': MessageSerializer(last_msg).data if last_msg else None,
            'unread': unread,
        })

    result.sort(key=lambda x: x['last_message']['timestamp'] if x['last_message'] else '', reverse=True)
    return Response(result)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def message_send(request):
    """
    Body: { "body": "...", "receiver_id": <int> }
    Any authenticated user can message any other user.
    Organisations omitting receiver_id default to admin.
    """
    user = request.user
    receiver_id = request.data.get('receiver_id')
    body = request.data.get('body', '').strip()
    attachment = request.FILES.get('attachment')
    if not body and not attachment:
        return Response({'detail': 'body or attachment is required.'}, status=status.HTTP_400_BAD_REQUEST)

    if not receiver_id:
        if _role(user) == 'organisation':
            receiver = CustomUser.objects.filter(role='admin').first()
            if not receiver:
                return Response({'detail': 'No administrator found.'}, status=status.HTTP_400_BAD_REQUEST)
        else:
            return Response({'detail': 'receiver_id is required.'}, status=status.HTTP_400_BAD_REQUEST)
    else:
        receiver = get_object_or_404(CustomUser, pk=receiver_id)

    reply_to_id = request.data.get('reply_to_id')
    reply_to = Message.objects.filter(pk=reply_to_id).first() if reply_to_id else None

    if receiver.pk == user.pk:
        return Response({'detail': "You can't message yourself."}, status=status.HTTP_400_BAD_REQUEST)

    # Check blocks (either direction)
    if Block.objects.filter(
        Q(blocker=user, blocked=receiver) | Q(blocker=receiver, blocked=user)
    ).exists():
        return Response({'detail': 'Messaging not available.'}, status=status.HTTP_403_FORBIDDEN)

    msg = Message.objects.create(sender=user, receiver=receiver, body=body, attachment=attachment, reply_to=reply_to)
    return Response(MessageSerializer(msg, context={'request': request}).data, status=status.HTTP_201_CREATED)


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def message_clear_thread(request, user_id):
    """Delete all messages between current user and user_id."""
    other = get_object_or_404(CustomUser, pk=user_id)
    Message.objects.filter(
        Q(sender=request.user, receiver=other) | Q(sender=other, receiver=request.user)
    ).delete()
    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(['PATCH', 'DELETE'])
@permission_classes([IsAuthenticated])
def message_detail(request, mid):
    """Edit (PATCH) or soft-delete (DELETE) a single message."""
    from django.utils import timezone
    msg = get_object_or_404(Message, pk=mid)
    user = request.user

    if request.method == 'PATCH':
        if msg.sender_id != user.id:
            return Response({'detail': 'Only the sender can edit this message.'}, status=status.HTTP_403_FORBIDDEN)
        if msg.deleted_at:
            return Response({'detail': 'Cannot edit a deleted message.'}, status=status.HTTP_400_BAD_REQUEST)
        body = request.data.get('body', '').strip()
        if not body:
            return Response({'detail': 'body is required.'}, status=status.HTTP_400_BAD_REQUEST)
        msg.body = body
        msg.is_edited = True
        msg.edited_at = timezone.now()
        msg.save(update_fields=['body', 'is_edited', 'edited_at'])
        return Response(MessageSerializer(msg, context={'request': request}).data)

    # DELETE — soft delete
    if msg.sender_id != user.id and user.role != 'admin':
        return Response({'detail': 'Only the sender can unsend this message.'}, status=status.HTTP_403_FORBIDDEN)
    msg.deleted_at = timezone.now()
    msg.deleted_by = user
    msg.save(update_fields=['deleted_at', 'deleted_by'])
    return Response(MessageSerializer(msg, context={'request': request}).data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def message_react(request, mid):
    """Toggle an emoji reaction on a message."""
    msg = get_object_or_404(Message, pk=mid)
    user = request.user
    if msg.deleted_at:
        return Response({'detail': 'Cannot react to a deleted message.'}, status=status.HTTP_400_BAD_REQUEST)
    emoji = request.data.get('emoji', '').strip()
    if not emoji:
        return Response({'detail': 'emoji is required.'}, status=status.HTTP_400_BAD_REQUEST)
    reaction, created = MessageReaction.objects.get_or_create(message=msg, user=user, emoji=emoji)
    if not created:
        reaction.delete()
    msg.refresh_from_db()
    return Response(MessageSerializer(msg, context={'request': request}).data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def message_star(request, mid):
    """Toggle a star on a message."""
    msg = get_object_or_404(Message, pk=mid)
    user = request.user
    star, created = MessageStar.objects.get_or_create(message=msg, user=user)
    if not created:
        star.delete()
    msg.refresh_from_db()
    return Response({'starred': created})


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def message_forward(request, mid):
    """Forward a message to another user (creates a new message with same body/attachment)."""
    from django.utils import timezone as tz
    msg = get_object_or_404(Message, pk=mid)
    if msg.deleted_at:
        return Response({'detail': 'Cannot forward a deleted message.'}, status=status.HTTP_400_BAD_REQUEST)
    user = request.user
    target_user_id = request.data.get('target_user_id')
    if not target_user_id:
        return Response({'detail': 'target_user_id is required.'}, status=status.HTTP_400_BAD_REQUEST)
    receiver = get_object_or_404(CustomUser, pk=target_user_id)
    if receiver.pk == user.pk:
        return Response({'detail': "You can't forward to yourself."}, status=status.HTTP_400_BAD_REQUEST)
    if Block.objects.filter(
        Q(blocker=user, blocked=receiver) | Q(blocker=receiver, blocked=user)
    ).exists():
        return Response({'detail': 'Messaging not available.'}, status=status.HTTP_403_FORBIDDEN)
    new_msg = Message.objects.create(
        sender=user, receiver=receiver,
        body=msg.body, attachment=msg.attachment or None,
    )
    return Response(MessageSerializer(new_msg, context={'request': request}).data, status=status.HTTP_201_CREATED)


# ── Notifications ──────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def notifications_list(request):
    page  = max(1, int(request.GET.get('page', 1)))
    limit = min(int(request.GET.get('limit', 20)), 50)
    offset = (page - 1) * limit

    qs = Notification.objects.filter(recipient=request.user).order_by('-created_at')
    total        = qs.count()
    unread_count = qs.filter(is_read=False).count()
    items        = qs[offset:offset + limit]

    data = [
        {
            'id': n.id,
            'type': n.notif_type,
            'title': n.title,
            'body': n.body,
            'link': n.link,
            'is_read': n.is_read,
            'created_at': n.created_at,
        }
        for n in items
    ]
    return Response({
        'results': data,
        'unread': unread_count,
        'total': total,
        'page': page,
        'has_more': (offset + limit) < total,
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def notifications_mark_read(request):
    ids = request.data.get('ids', [])
    if ids:
        Notification.objects.filter(recipient=request.user, id__in=ids).update(is_read=True)
    else:
        Notification.objects.filter(recipient=request.user, is_read=False).update(is_read=True)
    return Response({'ok': True})


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def notification_delete(request, pk):
    deleted, _ = Notification.objects.filter(recipient=request.user, id=pk).delete()
    if not deleted:
        return Response(status=status.HTTP_404_NOT_FOUND)
    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def notifications_clear(request):
    """Delete all read notifications for the current user."""
    Notification.objects.filter(recipient=request.user, is_read=True).delete()
    return Response({'ok': True})


# ── Contact Requests ────────────────────────────

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def contact_requests(request):
    """
    GET: list pending incoming + all outgoing contact requests.
    POST: send a contact request. Body: { receiver_id }
    """
    from accounts.serializers import UserSerializer
    user = request.user

    if request.method == 'GET':
        incoming = ContactRequest.objects.filter(receiver=user, status='pending').select_related('sender')
        outgoing = ContactRequest.objects.filter(sender=user).select_related('receiver')
        return Response({
            'incoming': [
                {'id': cr.id, 'user': UserSerializer(cr.sender).data, 'status': cr.status, 'created_at': cr.created_at}
                for cr in incoming
            ],
            'outgoing': [
                {'id': cr.id, 'user': UserSerializer(cr.receiver).data, 'status': cr.status, 'created_at': cr.created_at}
                for cr in outgoing
            ],
        })

    # POST — send a request
    receiver_id = request.data.get('receiver_id')
    if not receiver_id:
        return Response({'detail': 'receiver_id is required.'}, status=status.HTTP_400_BAD_REQUEST)
    receiver = get_object_or_404(CustomUser, pk=receiver_id)
    if receiver.pk == user.pk:
        return Response({'detail': "You can't send a request to yourself."}, status=status.HTTP_400_BAD_REQUEST)
    if receiver.message_permission == CustomUser.MSG_OPEN:
        return Response({'detail': 'User accepts messages from anyone; no request needed.'}, status=status.HTTP_400_BAD_REQUEST)

    # Check if receiver already sent a request to us (mutual resolution)
    reverse_cr = ContactRequest.objects.filter(sender=receiver, receiver=user, status='pending').first()
    if reverse_cr:
        reverse_cr.status = 'accepted'
        reverse_cr.save()
        return Response({'id': reverse_cr.id, 'status': 'accepted', 'detail': 'Mutual — request accepted.'}, status=status.HTTP_200_OK)

    cr, created = ContactRequest.objects.get_or_create(
        sender=user,
        receiver=receiver,
        defaults={'status': 'pending'},
    )
    if not created:
        return Response({'id': cr.id, 'status': cr.status, 'detail': f'Request already {cr.status}.'}, status=status.HTTP_400_BAD_REQUEST)
    return Response({'id': cr.id, 'status': cr.status}, status=status.HTTP_201_CREATED)


@api_view(['POST', 'DELETE'])
@permission_classes([IsAuthenticated])
def contact_request_detail(request, pk):
    """
    POST: receiver responds. Body: { action: 'accept' | 'decline' }
    DELETE: sender cancels a pending request.
    """
    cr = get_object_or_404(ContactRequest, pk=pk)

    if request.method == 'DELETE':
        if cr.sender != request.user and cr.receiver != request.user:
            return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
        cr.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    if cr.receiver != request.user:
        return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
    action = request.data.get('action')
    if action == 'accept':
        cr.status = 'accepted'
    elif action == 'decline':
        cr.status = 'declined'
    else:
        return Response({'detail': 'action must be "accept" or "decline".'}, status=status.HTTP_400_BAD_REQUEST)
    cr.save()
    return Response({'id': cr.id, 'status': cr.status})


# ── Blocks ──────────────────────────────────────

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def blocks(request):
    """
    GET: { blocked_ids: [...], blocked_me_ids: [...] }
    POST: { blocked_id } — block a user; cancels any ContactRequest between them.
    """
    from accounts.serializers import UserSerializer
    user = request.user

    if request.method == 'GET':
        blocked_ids = list(Block.objects.filter(blocker=user).values_list('blocked_id', flat=True))
        blocked_me_ids = list(Block.objects.filter(blocked=user).values_list('blocker_id', flat=True))
        return Response({'blocked_ids': blocked_ids, 'blocked_me_ids': blocked_me_ids})

    # POST — block a user
    blocked_id = request.data.get('blocked_id')
    if not blocked_id:
        return Response({'detail': 'blocked_id is required.'}, status=status.HTTP_400_BAD_REQUEST)
    receiver = get_object_or_404(CustomUser, pk=blocked_id)
    if receiver.pk == user.pk:
        return Response({'detail': "You can't block yourself."}, status=status.HTTP_400_BAD_REQUEST)

    block, created = Block.objects.get_or_create(blocker=user, blocked=receiver)

    # Cancel any ContactRequest in either direction
    ContactRequest.objects.filter(
        Q(sender=user, receiver=receiver) | Q(sender=receiver, receiver=user)
    ).delete()

    return Response({'id': block.id, 'blocked_id': receiver.id}, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def block_detail(request, pk):
    """Unblock a user. pk = the blocked user's user ID."""
    block = get_object_or_404(Block, blocker=request.user, blocked_id=pk)
    block.delete()
    return Response(status=status.HTTP_204_NO_CONTENT)


# ── Feed ───────────────────────────────────────

def _serialize_post(post, user):
    from accounts.serializers import UserSerializer
    reaction_counts = {emoji: 0 for emoji, _ in PostReaction.EMOJI_CHOICES}
    for r in post.reactions.all():
        reaction_counts[r.emoji] = reaction_counts.get(r.emoji, 0) + 1
    my_reaction_obj = next((r for r in post.reactions.all() if r.user_id == user.id), None)
    author_data = UserSerializer(post.author).data
    # Attach profile_picture from the role-specific profile
    pic = None
    if _role(post.author) == 'organisation':
        mp = OrganisationProfile.objects.filter(user=post.author).first()
        if mp and mp.profile_picture:
            pic = mp.profile_picture.url
    else:
        sp = UserProfile.objects.filter(user=post.author).first()
        if sp and sp.profile_picture:
            pic = sp.profile_picture.url
    author_data['profile_picture'] = pic
    # Attach org info if author owns an approved organisation
    from opportunities.models import Organization
    org = Organization.objects.filter(owner_id=post.author_id, status='approved').first()
    if org:
        from opportunities.models import OrgFollow
        is_following = OrgFollow.objects.filter(user_id=user.id, organization_id=org.id).exists()
        author_data['org'] = {
            'id': org.id, 'name': org.name, 'slug': org.slug,
            'logo': org.logo_url, 'is_following': is_following,
        }
    else:
        author_data['org'] = None
    # Opportunity-specific fields
    from core.models import PostOpportunityField, PostOpportunityApplication
    opp_fields = []
    opp_application_count = 0
    my_opp_status = None
    if post.post_type == 'opportunity':
        opp_fields = [
            {'id': f.id, 'label': f.label, 'field_type': f.field_type,
             'options': f.options, 'required': f.required, 'order': f.order}
            for f in PostOpportunityField.objects.filter(post=post)
        ]
        opp_application_count = PostOpportunityApplication.objects.filter(post=post).count()
        my_app = PostOpportunityApplication.objects.filter(post=post, applicant_id=user.id).first()
        my_opp_status = my_app.status if my_app else None
    return {
        'id':                    post.id,
        'author':                author_data,
        'post_type':             post.post_type,
        'title':                 post.title,
        'body':                  post.body,
        'image':                 post.image.url if post.image else None,
        'link_url':              post.link_url,
        'link_title':            post.link_title,
        'event_date':            post.event_date.isoformat() if post.event_date else None,
        'event_location':        post.event_location,
        'opp_deadline':          post.opp_deadline.isoformat() if post.opp_deadline else None,
        'opp_fields':            opp_fields,
        'opp_application_count': opp_application_count,
        'my_opp_status':         my_opp_status,
        'tags':                  post.tags,
        'tags_list':             [t.strip() for t in post.tags.split(',') if t.strip()],
        'allow_comments':        post.allow_comments,
        'allow_reactions':       post.allow_reactions,
        'is_pinned':             post.is_pinned,
        'is_hidden':             post.is_hidden,
        'created_at':            post.created_at.isoformat(),
        'updated_at':            post.updated_at.isoformat(),
        'reaction_counts':       reaction_counts,
        'my_reaction':           my_reaction_obj.emoji if my_reaction_obj else None,
        'comment_count':         post.comments.count(),
        'is_bookmarked':         PostBookmark.objects.filter(user=user, post=post).exists(),
        'is_flagged':            PostFlag.objects.filter(post=post, flagged_by=user).exists(),
        'flag_count':            post.flags.count() if _role(user) == 'admin' else 0,
    }


def _serialize_comment(comment):
    from accounts.serializers import UserSerializer
    author_data = UserSerializer(comment.author).data
    pic = None
    if _role(comment.author) == 'organisation':
        mp = OrganisationProfile.objects.filter(user=comment.author).first()
        if mp and mp.profile_picture:
            pic = mp.profile_picture.url
    else:
        sp = UserProfile.objects.filter(user=comment.author).first()
        if sp and sp.profile_picture:
            pic = sp.profile_picture.url
    author_data['profile_picture'] = pic
    return {
        'id':         comment.id,
        'author':     author_data,
        'body':       comment.body,
        'created_at': comment.created_at.isoformat(),
    }


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def feed_list(request):
    user = request.user

    if request.method == 'GET':
        qs = Post.objects.prefetch_related('reactions', 'comments')
        if user.role != 'admin':
            qs = qs.filter(is_hidden=False)
        tag = request.query_params.get('tag', '').strip()
        if tag:
            qs = qs.filter(tags__icontains=tag)
        org_slug = request.query_params.get('org', '').strip()
        if org_slug:
            from opportunities.models import Organization
            try:
                owner_id = Organization.objects.values_list('owner_id', flat=True).get(slug=org_slug)
                qs = qs.filter(author_id=owner_id)
            except Organization.DoesNotExist:
                return Response([])
        followed = request.query_params.get('followed', '').strip()
        if followed == 'true':
            from opportunities.models import OrgFollow, Organization
            followed_org_ids = OrgFollow.objects.filter(user_id=user.id).values_list('organization_id', flat=True)
            owner_ids = Organization.objects.filter(id__in=followed_org_ids).values_list('owner_id', flat=True)
            qs = qs.filter(author_id__in=list(owner_ids))
        posts = list(qs)
        # Bulk-fetch authors from auth_db to avoid N+1 (router handles cross-db)
        from accounts.models import CustomUser
        author_ids = list({p.author_id for p in posts})
        author_map = {u.id: u for u in CustomUser.objects.filter(id__in=author_ids)}
        author_field = Post._meta.get_field('author')
        for p in posts:
            author_field.set_cached_value(p, author_map.get(p.author_id))
        return Response([_serialize_post(p, user) for p in posts])

    # POST — create post
    import json as _json
    from opportunities.models import Organization
    post_type = request.data.get('post_type', Post.TYPE_GENERAL)
    is_org_owner = Organization.objects.filter(owner_id=user.pk, status='approved').exists()
    if user.role not in ('organisation', 'admin') and not is_org_owner:
        return Response({'detail': 'Only organisations, admins, and organisation owners can create posts.'}, status=status.HTTP_403_FORBIDDEN)
    if post_type == Post.TYPE_OPPORTUNITY and not is_org_owner and user.role != 'admin':
        return Response({'detail': 'Only organisations can create opportunity posts.'}, status=status.HTTP_403_FORBIDDEN)

    title = request.data.get('title', '').strip()
    if not title:
        return Response({'detail': 'title is required.'}, status=status.HTTP_400_BAD_REQUEST)

    opp_deadline_raw = request.data.get('opp_deadline') or None
    post = Post.objects.create(
        author          = user,
        post_type       = post_type,
        title           = title,
        body            = request.data.get('body', ''),
        image           = request.FILES.get('image') or None,
        link_url        = request.data.get('link_url', ''),
        link_title      = request.data.get('link_title', ''),
        event_date      = request.data.get('event_date') or None,
        event_location  = request.data.get('event_location', ''),
        opp_deadline    = opp_deadline_raw,
        tags            = request.data.get('tags', ''),
        allow_comments  = request.data.get('allow_comments', 'true') not in ('false', False, '0'),
        allow_reactions = request.data.get('allow_reactions', 'true') not in ('false', False, '0'),
    )
    # Create opportunity fields if provided
    if post_type == Post.TYPE_OPPORTUNITY:
        from core.models import PostOpportunityField
        raw_fields = request.data.get('opp_fields', '[]')
        if isinstance(raw_fields, str):
            try:
                raw_fields = _json.loads(raw_fields)
            except Exception:
                raw_fields = []
        for i, f in enumerate(raw_fields):
            PostOpportunityField.objects.create(
                post       = post,
                label      = f.get('label', ''),
                field_type = f.get('field_type', 'text'),
                options    = f.get('options', []),
                required   = f.get('required', True),
                order      = f.get('order', i),
            )
    post.refresh_from_db()
    return Response(_serialize_post(post, user), status=status.HTTP_201_CREATED)


@api_view(['GET', 'PATCH', 'DELETE'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def feed_detail(request, pk):
    user = request.user
    post = get_object_or_404(Post, pk=pk)

    if request.method == 'GET':
        data = _serialize_post(post, user)
        data['comments'] = [_serialize_comment(c) for c in post.comments.all()]
        return Response(data)

    if user != post.author and user.role != 'admin':
        return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)

    if request.method == 'DELETE':
        is_admin_action = _role(user) == 'admin' and user != post.author
        _log(user, 'delete_post', 'post', post.id, {'title': post.title, 'author_id': post.author_id}) if is_admin_action else None
        post.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    # PATCH
    if _role(user) == 'admin' and user != post.author:
        _log(user, 'edit_post', 'post', post.id, {'title': post.title, 'author_id': post.author_id})
    for field in ('post_type', 'title', 'body', 'link_url', 'link_title', 'event_location', 'tags'):
        if field in request.data:
            setattr(post, field, request.data[field])
    if 'event_date' in request.data:
        post.event_date = request.data['event_date'] or None
    if 'image' in request.FILES:
        post.image = request.FILES['image']
    if 'allow_comments' in request.data:
        post.allow_comments = request.data['allow_comments'] not in ('false', False, '0')
    if 'allow_reactions' in request.data:
        post.allow_reactions = request.data['allow_reactions'] not in ('false', False, '0')
    post.save()
    post.refresh_from_db()
    return Response(_serialize_post(post, user))


@api_view(['POST', 'DELETE'])
@permission_classes([IsAuthenticated])
def post_react(request, pk):
    post = get_object_or_404(Post, pk=pk)
    if not post.allow_reactions:
        return Response({'detail': 'Reactions are disabled for this post.'}, status=status.HTTP_403_FORBIDDEN)
    user = request.user

    if request.method == 'DELETE':
        PostReaction.objects.filter(post=post, user=user).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    emoji = request.data.get('emoji', '')
    valid_emojis = [e for e, _ in PostReaction.EMOJI_CHOICES]
    if emoji not in valid_emojis:
        return Response({'detail': f'emoji must be one of: {valid_emojis}'}, status=status.HTTP_400_BAD_REQUEST)

    PostReaction.objects.update_or_create(post=post, user=user, defaults={'emoji': emoji})
    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def post_comments_list(request, pk):
    post = get_object_or_404(Post, pk=pk)
    user = request.user

    if request.method == 'GET':
        comments = post.comments.all()
        return Response([_serialize_comment(c) for c in comments])

    if not post.allow_comments:
        return Response({'detail': 'Comments are disabled for this post.'}, status=status.HTTP_403_FORBIDDEN)

    body = request.data.get('body', '').strip()
    if not body:
        return Response({'detail': 'body is required.'}, status=status.HTTP_400_BAD_REQUEST)

    comment = PostComment.objects.create(post=post, author=user, body=body)
    return Response(_serialize_comment(comment), status=status.HTTP_201_CREATED)


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def post_comment_detail(request, pk, cid):
    comment = get_object_or_404(PostComment, pk=cid, post_id=pk)
    if request.user != comment.author and _role(request.user) != 'admin':
        return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
    if _role(request.user) == 'admin' and request.user != comment.author:
        _log(request.user, 'delete_comment', 'comment', cid, {'post_id': pk, 'author_id': comment.author_id})
    comment.delete()
    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def post_pin(request, pk):
    if _role(request.user) != 'admin':
        return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
    post = get_object_or_404(Post, pk=pk)
    post.is_pinned = not post.is_pinned
    post.save(update_fields=['is_pinned'])
    _log(request.user, 'pin_post' if post.is_pinned else 'unpin_post', 'post', post.id, {'title': post.title})
    return Response(_serialize_post(post, request.user))


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def post_hide(request, pk):
    if _role(request.user) != 'admin':
        return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
    post = get_object_or_404(Post, pk=pk)
    post.is_hidden = not post.is_hidden
    post.save(update_fields=['is_hidden'])
    _log(request.user, 'hide_post' if post.is_hidden else 'unhide_post', 'post', post.id, {'title': post.title})
    return Response(_serialize_post(post, request.user))


@api_view(['POST', 'DELETE'])
@permission_classes([IsAuthenticated])
def post_flag(request, pk):
    """POST to flag a post; DELETE to remove your own flag."""
    post = get_object_or_404(Post, pk=pk)
    if request.method == 'POST':
        reason = request.data.get('reason', PostFlag.REASON_OTHER)
        if reason not in dict(PostFlag.REASON_CHOICES):
            reason = PostFlag.REASON_OTHER
        flag, _ = PostFlag.objects.get_or_create(
            post=post, flagged_by=request.user,
            defaults={'reason': reason},
        )
        flag.reason = reason
        flag.save(update_fields=['reason'])
        return Response({'flagged': True, 'reason': flag.reason, 'flag_count': post.flags.count()})
    else:
        PostFlag.objects.filter(post=post, flagged_by=request.user).delete()
        return Response({'flagged': False, 'flag_count': post.flags.count()})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def feed_activity(request):
    """Return recent feed events: new posts + new comments, merged by time."""
    limit = 10

    recent_posts = (
        Post.objects
        .filter(is_hidden=False)
        .order_by('-created_at')[:limit]
    )
    recent_comments = (
        PostComment.objects
        .select_related('post')
        .order_by('-created_at')[:limit]
    )

    def actor_name(u):
        return f"{u.first_name or ''} {u.last_name or ''}".strip() or u.username

    events = []
    for p in recent_posts:
        events.append({
            'type':       'post',
            'actor':      actor_name(p.author),
            'action':     'created a post',
            'target':     p.title[:60],
            'link':       '/feed',
            'created_at': p.created_at.isoformat(),
        })
    for c in recent_comments:
        events.append({
            'type':       'comment',
            'actor':      actor_name(c.author),
            'action':     'commented on',
            'target':     c.post.title[:60],
            'link':       '/feed',
            'created_at': c.created_at.isoformat(),
        })

    events.sort(key=lambda x: x['created_at'], reverse=True)
    return Response(events[:limit])


# ── Opportunity post: fields ────────────────────────────────────────────────

def _serialize_opp_field(f):
    return {'id': f.id, 'label': f.label, 'field_type': f.field_type,
            'options': f.options, 'required': f.required, 'order': f.order}

def _serialize_opp_application(app):
    from accounts.serializers import UserSerializer
    author_data = UserSerializer(app.applicant).data
    sp = UserProfile.objects.filter(user=app.applicant).first()
    author_data['profile_picture'] = sp.profile_picture.url if sp and sp.profile_picture else None
    return {
        'id':         app.id,
        'applicant':  author_data,
        'status':     app.status,
        'created_at': app.created_at.isoformat(),
        'answers':    [{'field_id': a.field_id, 'value': a.value} for a in app.answers.all()],
    }


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def opp_fields(request, pk):
    from core.models import PostOpportunityField
    post = get_object_or_404(Post, pk=pk, post_type='opportunity')
    if request.method == 'GET':
        return Response([_serialize_opp_field(f) for f in post.opp_fields.all()])
    if request.user.id != post.author_id and _role(request.user) != 'admin':
        return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
    f = PostOpportunityField.objects.create(
        post       = post,
        label      = request.data.get('label', ''),
        field_type = request.data.get('field_type', 'text'),
        options    = request.data.get('options', []),
        required   = request.data.get('required', True),
        order      = request.data.get('order', post.opp_fields.count()),
    )
    return Response(_serialize_opp_field(f), status=status.HTTP_201_CREATED)


@api_view(['PATCH', 'DELETE'])
@permission_classes([IsAuthenticated])
def opp_field_detail(request, pk, fid):
    from core.models import PostOpportunityField
    post = get_object_or_404(Post, pk=pk, post_type='opportunity')
    if request.user.id != post.author_id and _role(request.user) != 'admin':
        return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
    f = get_object_or_404(PostOpportunityField, pk=fid, post=post)
    if request.method == 'DELETE':
        f.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
    for field in ('label', 'field_type', 'options', 'required', 'order'):
        if field in request.data:
            setattr(f, field, request.data[field])
    f.save()
    return Response(_serialize_opp_field(f))


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def opp_apply(request, pk):
    from core.models import PostOpportunityField, PostOpportunityApplication, PostOpportunityAnswer
    post = get_object_or_404(Post, pk=pk, post_type='opportunity')
    if PostOpportunityApplication.objects.filter(post=post, applicant_id=request.user.id).exists():
        return Response({'detail': 'You have already applied.'}, status=status.HTTP_400_BAD_REQUEST)
    app = PostOpportunityApplication.objects.create(post=post, applicant_id=request.user.id)
    answers = request.data.get('answers', [])
    for ans in answers:
        field = PostOpportunityField.objects.filter(pk=ans.get('field_id'), post=post).first()
        if field:
            PostOpportunityAnswer.objects.create(application=app, field=field, value=ans.get('value', ''))
    return Response(_serialize_opp_application(app), status=status.HTTP_201_CREATED)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def opp_applications(request, pk):
    post = get_object_or_404(Post, pk=pk, post_type='opportunity')
    if request.user.id != post.author_id and _role(request.user) != 'admin':
        return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
    apps = post.opp_applications.prefetch_related('answers').all()
    return Response([_serialize_opp_application(a) for a in apps])


@api_view(['PATCH'])
@permission_classes([IsAuthenticated])
def opp_application_status(request, pk, app_pk):
    from core.models import PostOpportunityApplication
    post = get_object_or_404(Post, pk=pk, post_type='opportunity')
    if request.user.id != post.author_id and _role(request.user) != 'admin':
        return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
    app = get_object_or_404(PostOpportunityApplication, pk=app_pk, post=post)
    new_status = request.data.get('status')
    valid = [s for s, _ in PostOpportunityApplication.STATUS_CHOICES]
    if new_status not in valid:
        return Response({'detail': f'status must be one of {valid}'}, status=status.HTTP_400_BAD_REQUEST)
    app.status = new_status
    app.save(update_fields=['status'])
    return Response(_serialize_opp_application(app))


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def my_opp_application(request, pk):
    from core.models import PostOpportunityApplication
    post = get_object_or_404(Post, pk=pk, post_type='opportunity')
    app = PostOpportunityApplication.objects.prefetch_related('answers').filter(
        post=post, applicant_id=request.user.id
    ).first()
    if not app:
        return Response(None)
    return Response(_serialize_opp_application(app))


# ── Bookmarks ──────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def bookmark_list(request):
    """GET /api/bookmarks/ — return all posts bookmarked by the current user."""
    user = request.user
    post_ids = PostBookmark.objects.filter(user=user).values_list('post_id', flat=True)
    posts = Post.objects.filter(pk__in=post_ids).prefetch_related('reactions', 'comments')
    return Response([_serialize_post(p, user) for p in posts])


@api_view(['POST', 'DELETE'])
@permission_classes([IsAuthenticated])
def post_bookmark(request, pk):
    """POST /api/feed/<pk>/bookmark/ — toggle bookmark."""
    post = get_object_or_404(Post, pk=pk)
    user = request.user
    if request.method == 'POST':
        PostBookmark.objects.get_or_create(user=user, post=post)
        return Response({'is_bookmarked': True})
    else:
        PostBookmark.objects.filter(user=user, post=post).delete()
        return Response({'is_bookmarked': False})


# ── Profile Views ──────────────────────────────

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def record_profile_view(request, user_id):
    """POST /api/profile-views/<user_id>/ — record that the current user viewed a profile."""
    from accounts.models import CustomUser
    viewed = get_object_or_404(CustomUser, pk=user_id)
    if viewed.pk != request.user.pk:
        ProfileView.objects.update_or_create(
            viewed_user=viewed, viewer=request.user,
        )
    return Response({'ok': True})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def my_profile_views(request):
    """GET /api/profile-views/me/ — return recent viewers of the current user's profile."""
    views = ProfileView.objects.filter(viewed_user=request.user).select_related('viewer')[:30]
    return Response([
        {
            'id': v.viewer.id,
            'username': v.viewer.username,
            'first_name': v.viewer.first_name,
            'last_name': v.viewer.last_name,
            'role': v.viewer.role,
            'viewed_at': v.viewed_at.isoformat(),
        }
        for v in views
    ])


# ── Global Search ──────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def global_search(request):
    """GET /api/search/?q=... — search users and feed posts."""
    from accounts.models import CustomUser
    from accounts.serializers import UserSerializer
    q = request.GET.get('q', '').strip()
    if len(q) < 2:
        return Response({'users': [], 'posts': []})

    user = request.user

    # Users (organisations & users visible to all; filter out admins)
    users = CustomUser.objects.filter(
        Q(username__icontains=q) | Q(first_name__icontains=q) | Q(last_name__icontains=q)
    ).exclude(role='admin').exclude(pk=user.pk)[:8]

    # Feed posts (non-hidden)
    posts = Post.objects.filter(
        Q(title__icontains=q) | Q(body__icontains=q) | Q(tags__icontains=q),
        is_hidden=False,
    )[:6]

    return Response({
        'users': [{'id': u.id, 'username': u.username, 'first_name': u.first_name, 'last_name': u.last_name, 'role': u.role} for u in users],
        'posts': [{'id': p.id, 'title': p.title, 'body': p.body[:80]} for p in posts],
    })
