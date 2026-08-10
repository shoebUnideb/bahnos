from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.text import slugify
from rest_framework.decorators import api_view, permission_classes, parser_classes
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.response import Response
from rest_framework import status

from accounts.models import CustomUser
from .models import (
    PostingCategory, Organization, Posting,
    ApplicationField, Application, ApplicationFieldValue,
    SavedPosting, OrgFollow,
    OrgApplicationField, OrgApplicationSubmission, OrgApplicationAnswer,
)
from .serializers import (
    PostingCategorySerializer,
    OrganizationSerializer, OrganizationWriteSerializer,
    PostingListSerializer, PostingDetailSerializer, PostingWriteSerializer,
    ApplicationFieldSerializer,
    ApplicationSerializer, ApplicationSubmitSerializer,
    ApplicationFieldValueSerializer,
    OrgApplicationFieldSerializer,
    OrgApplicationSubmissionSerializer,
    OrgApplicationSubmitSerializer,
)


# ── Helpers ────────────────────────────────────

def _org_owner_or_403(request, org):
    if org.owner_id != request.user.id:
        return Response({'detail': 'Forbidden.'}, status=403)
    return None


# ── Categories ─────────────────────────────────

@api_view(['GET'])
@permission_classes([AllowAny])
def category_list(request):
    cats = PostingCategory.objects.all()
    return Response(PostingCategorySerializer(cats, many=True).data)


# ── Public postings ────────────────────────────

@api_view(['GET'])
@permission_classes([AllowAny])
def posting_list(request):
    qs = Posting.objects.filter(status='published').select_related('organization', 'category')

    q        = request.GET.get('q', '').strip()
    category = request.GET.get('category')
    country  = request.GET.get('country')
    org_slug = request.GET.get('org')

    if q:
        qs = qs.filter(title__icontains=q)
    if category:
        qs = qs.filter(category_id=category)
    if country:
        qs = qs.filter(country__iexact=country)
    if org_slug:
        qs = qs.filter(organization__slug=org_slug)

    serializer = PostingListSerializer(qs, many=True, context={'request': request})
    return Response(serializer.data)


@api_view(['GET'])
@permission_classes([AllowAny])
def posting_detail(request, pk):
    posting = get_object_or_404(Posting, pk=pk, status='published')
    return Response(PostingDetailSerializer(posting, context={'request': request}).data)


# ── Public organisations ───────────────────────

@api_view(['GET'])
@permission_classes([AllowAny])
def org_stats(request):
    from django.db.models import Count
    from datetime import timedelta

    now = timezone.now()
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    last_month_end = month_start
    last_month_start = (month_start - timedelta(days=1)).replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    orgs = Organization.objects.filter(status='approved')
    total          = orgs.count()
    new_this_month = orgs.filter(created_at__gte=month_start).count()
    last_month_new = orgs.filter(created_at__gte=last_month_start, created_at__lt=last_month_end).count()
    pct_change     = round((new_this_month - last_month_new) / max(last_month_new, 1) * 100) if last_month_new else 0

    total_members = OrgFollow.objects.count()
    open_postings = Posting.objects.filter(status='published').count()
    countries     = orgs.exclude(country='').values('country').distinct().count()

    category_counts = list(
        PostingCategory.objects
        .filter(organizations__status='approved')
        .annotate(org_count=Count('organizations'))
        .values('id', 'name', 'org_count')
        .order_by('-org_count')
    )

    return Response({
        'total_orgs':     total,
        'new_this_month': new_this_month,
        'pct_change':     pct_change,
        'total_members':  total_members,
        'open_postings':  open_postings,
        'countries':      countries,
        'categories':     category_counts,
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def org_list(request):
    from django.db.models import Q
    user = request.user

    # Everyone sees approved orgs; org owners also see their own regardless of status
    qs = Organization.objects.filter(
        Q(status='approved') | Q(owner=user)
    ).distinct().select_related('category')

    q        = request.GET.get('q', '').strip()
    country  = request.GET.get('country', '').strip()
    category = request.GET.get('category', '').strip()
    featured = request.GET.get('featured', '').strip()

    if q:                  qs = qs.filter(name__icontains=q)
    if country:            qs = qs.filter(country__iexact=country)
    if category:           qs = qs.filter(category_id=category)
    if featured == 'true': qs = qs.filter(is_featured=True)

    return Response(OrganizationSerializer(qs, many=True, context={'request': request}).data)


@api_view(['GET'])
@permission_classes([AllowAny])
def org_detail(request, slug):
    org = get_object_or_404(Organization, slug=slug, status='approved')
    return Response(OrganizationSerializer(org, context={'request': request}).data)


@api_view(['GET'])
@permission_classes([AllowAny])
def org_postings(request, slug):
    org = get_object_or_404(Organization, slug=slug, status='approved')
    qs  = Posting.objects.filter(organization=org, status='published').select_related('category')
    return Response(PostingListSerializer(qs, many=True, context={'request': request}).data)


# ── Apply ──────────────────────────────────────

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def apply_to_posting(request, pk):
    posting = get_object_or_404(Posting, pk=pk, status='published')

    if Application.objects.filter(posting=posting, applicant_id=request.user.id).exists():
        return Response({'detail': 'Already applied.'}, status=400)

    ser = ApplicationSubmitSerializer(data=request.data)
    ser.is_valid(raise_exception=True)

    with transaction.atomic():
        application = Application.objects.create(
            posting=posting,
            applicant_id=request.user.id,
            cover_letter=ser.validated_data.get('cover_letter', ''),
        )
        for fv in ser.validated_data.get('field_values', []):
            ApplicationFieldValue.objects.create(
                application=application,
                field=fv['field'],
                value=fv['value'],
            )

    return Response(ApplicationSerializer(application, context={'request': request}).data, status=201)


# ── My applications ────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def my_applications(request):
    from core.models import PostOpportunityApplication

    # Regular posting applications
    posting_apps = Application.objects.filter(
        applicant_id=request.user.id
    ).select_related('posting__organization', 'posting__category').prefetch_related('field_values')
    posting_data = ApplicationSerializer(posting_apps, many=True, context={'request': request}).data
    for item in posting_data:
        item['kind'] = 'posting'

    # Post opportunity applications
    post_apps = PostOpportunityApplication.objects.filter(
        applicant_id=request.user.id
    ).select_related('post__author')

    author_ids = list({a.post.author_id for a in post_apps})
    org_map = {
        org.owner_id: org
        for org in Organization.objects.filter(owner_id__in=author_ids)
    }

    post_data = []
    for app in post_apps:
        org = org_map.get(app.post.author_id)
        logo_url = None
        if org and org.logo:
            logo_url = request.build_absolute_uri(org.logo.url)
        post_data.append({
            'kind': 'post',
            'id': app.id,
            'status': app.status,
            'created_at': app.created_at.isoformat(),
            'post_id': app.post.id,
            'title': app.post.title,
            'deadline': app.post.opp_deadline.isoformat() if app.post.opp_deadline else None,
            'org': {
                'name': org.name if org else app.post.author.username,
                'slug': org.slug if org else None,
                'logo_url': logo_url,
            },
        })

    combined = list(posting_data) + post_data
    combined.sort(key=lambda x: x['created_at'], reverse=True)
    return Response(combined)


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def withdraw_application(request, pk):
    app = get_object_or_404(Application, pk=pk, applicant_id=request.user.id)
    if app.status not in ('submitted', 'reviewing'):
        return Response({'detail': 'Cannot withdraw at this stage.'}, status=400)
    app.status = 'withdrawn'
    app.save(update_fields=['status'])
    return Response(status=204)


# ── Save / unsave ──────────────────────────────

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def save_posting(request, pk):
    posting = get_object_or_404(Posting, pk=pk)
    SavedPosting.objects.get_or_create(user_id=request.user.id, posting=posting)
    return Response({'saved': True})


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def unsave_posting(request, pk):
    SavedPosting.objects.filter(user_id=request.user.id, posting_id=pk).delete()
    return Response(status=204)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def saved_postings(request):
    pks = SavedPosting.objects.filter(user_id=request.user.id).values_list('posting_id', flat=True)
    qs  = Posting.objects.filter(pk__in=pks).select_related('organization', 'category')
    return Response(PostingListSerializer(qs, many=True, context={'request': request}).data)


# ── Follow / unfollow ──────────────────────────

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def follow_org(request, slug):
    org = get_object_or_404(Organization, slug=slug, status='approved')
    OrgFollow.objects.get_or_create(user_id=request.user.id, organization=org)
    return Response({'following': True})


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def unfollow_org(request, slug):
    OrgFollow.objects.filter(user_id=request.user.id, organization__slug=slug).delete()
    return Response(status=204)


# ── NGO: manage own organisation ──────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def my_org(request):
    try:
        org = Organization.objects.get(owner_id=request.user.id)
    except Organization.DoesNotExist:
        return Response(None)
    return Response(OrganizationSerializer(org, context={'request': request}).data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def create_org(request):
    if Organization.objects.filter(owner_id=request.user.id).exists():
        return Response({'detail': 'You already have an organisation.'}, status=400)

    ser = OrganizationWriteSerializer(data=request.data)
    ser.is_valid(raise_exception=True)
    name = ser.validated_data['name']
    slug = slugify(name)

    # ensure unique slug
    base, counter = slug, 1
    while Organization.objects.filter(slug=slug).exists():
        slug = f'{base}-{counter}'
        counter += 1

    org = ser.save(owner_id=request.user.id, slug=slug)
    return Response(OrganizationSerializer(org, context={'request': request}).data, status=201)


@api_view(['PATCH'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def update_org(request):
    try:
        org = Organization.objects.get(owner_id=request.user.id)
    except Organization.DoesNotExist:
        return Response({'detail': 'Not found.'}, status=404)

    ser = OrganizationWriteSerializer(org, data=request.data, partial=True)
    ser.is_valid(raise_exception=True)
    ser.save()
    return Response(OrganizationSerializer(org, context={'request': request}).data)


# ── NGO: manage postings ───────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def ngo_postings(request):
    try:
        org = Organization.objects.get(owner_id=request.user.id)
    except Organization.DoesNotExist:
        return Response([])
    qs = Posting.objects.filter(organization=org).select_related('category')
    return Response(PostingDetailSerializer(qs, many=True, context={'request': request}).data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def ngo_create_posting(request):
    try:
        org = Organization.objects.get(owner_id=request.user.id)
    except Organization.DoesNotExist:
        return Response({'detail': 'Create an organisation first.'}, status=400)

    ser = PostingWriteSerializer(data=request.data)
    ser.is_valid(raise_exception=True)
    posting = ser.save(organization=org)
    return Response(PostingDetailSerializer(posting, context={'request': request}).data, status=201)


@api_view(['GET', 'PATCH', 'DELETE'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def ngo_posting_detail(request, pk):
    try:
        org = Organization.objects.get(owner_id=request.user.id)
    except Organization.DoesNotExist:
        return Response({'detail': 'Not found.'}, status=404)

    posting = get_object_or_404(Posting, pk=pk, organization=org)

    if request.method == 'GET':
        return Response(PostingDetailSerializer(posting, context={'request': request}).data)

    if request.method == 'PATCH':
        ser = PostingWriteSerializer(posting, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save()
        return Response(PostingDetailSerializer(posting, context={'request': request}).data)

    if request.method == 'DELETE':
        posting.delete()
        return Response(status=204)


# ── NGO: manage application fields ────────────

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def ngo_posting_fields(request, pk):
    try:
        org = Organization.objects.get(owner_id=request.user.id)
    except Organization.DoesNotExist:
        return Response({'detail': 'Not found.'}, status=404)

    posting = get_object_or_404(Posting, pk=pk, organization=org)

    if request.method == 'GET':
        return Response(ApplicationFieldSerializer(posting.fields.all(), many=True).data)

    if request.method == 'POST':
        ser = ApplicationFieldSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        field = ser.save(posting=posting)
        return Response(ApplicationFieldSerializer(field).data, status=201)


@api_view(['PATCH', 'DELETE'])
@permission_classes([IsAuthenticated])
def ngo_posting_field_detail(request, pk, field_pk):
    try:
        org = Organization.objects.get(owner_id=request.user.id)
    except Organization.DoesNotExist:
        return Response({'detail': 'Not found.'}, status=404)

    posting = get_object_or_404(Posting, pk=pk, organization=org)
    field   = get_object_or_404(ApplicationField, pk=field_pk, posting=posting)

    if request.method == 'PATCH':
        ser = ApplicationFieldSerializer(field, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save()
        return Response(ApplicationFieldSerializer(field).data)

    if request.method == 'DELETE':
        field.delete()
        return Response(status=204)


# ── NGO: review applications ───────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def ngo_posting_applications(request, pk):
    try:
        org = Organization.objects.get(owner_id=request.user.id)
    except Organization.DoesNotExist:
        return Response({'detail': 'Not found.'}, status=404)

    posting = get_object_or_404(Posting, pk=pk, organization=org)
    qs = Application.objects.filter(posting=posting).select_related('posting').prefetch_related('field_values')
    return Response(ApplicationSerializer(qs, many=True, context={'request': request}).data)


@api_view(['PATCH'])
@permission_classes([IsAuthenticated])
def ngo_application_status(request, app_pk):
    try:
        org = Organization.objects.get(owner_id=request.user.id)
    except Organization.DoesNotExist:
        return Response({'detail': 'Not found.'}, status=404)

    app = get_object_or_404(Application, pk=app_pk, posting__organization=org)
    new_status = request.data.get('status')
    valid = [s for s, _ in Application.STATUS_CHOICES]
    if new_status not in valid:
        return Response({'detail': f'Invalid status. Choose from: {valid}'}, status=400)
    app.status = new_status
    app.save(update_fields=['status'])
    return Response(ApplicationSerializer(app, context={'request': request}).data)


# ── Current user ───────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def me(request):
    from accounts.serializers import UserSerializer
    return Response(UserSerializer(request.user, context={'request': request}).data)


# ── Org Application: public form fields ───────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def org_application_fields(request):
    fields = OrgApplicationField.objects.all()
    return Response(OrgApplicationFieldSerializer(fields, many=True).data)


# ── Org Application: submit ────────────────────────────────────────────────────

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def org_application_submit(request):
    user = request.user

    if user.role == 'organisation':
        return Response({'detail': 'You are already an organisation.'}, status=400)

    if OrgApplicationSubmission.objects.filter(user=user).exists():
        return Response({'detail': 'You have already submitted an application.'}, status=400)

    with transaction.atomic():
        submission = OrgApplicationSubmission.objects.create(
            user=user,
            applicant_name=f'{user.first_name} {user.last_name}'.strip() or user.username,
            applicant_email=user.email,
        )
        for ans in request.data.get('answers', []):
            field_id = ans.get('field')
            field = OrgApplicationField.objects.filter(pk=field_id).first()
            OrgApplicationAnswer.objects.create(
                submission=submission,
                field=field,
                field_label=field.label if field else str(field_id),
                value=ans.get('value', ''),
            )

    return Response(OrgApplicationSubmissionSerializer(submission).data, status=201)


# ── Org Application: my status ─────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def my_org_application(request):
    sub = OrgApplicationSubmission.objects.filter(user=request.user).first()
    if not sub:
        return Response(None)
    return Response(OrgApplicationSubmissionSerializer(sub).data)


# ── Admin: manage application form fields ──────────────────────────────────────

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def admin_org_application_fields(request):
    if request.user.role != 'admin':
        return Response({'detail': 'Forbidden.'}, status=403)

    if request.method == 'GET':
        return Response(OrgApplicationFieldSerializer(OrgApplicationField.objects.all(), many=True).data)

    ser = OrgApplicationFieldSerializer(data=request.data)
    ser.is_valid(raise_exception=True)
    field = ser.save()
    return Response(OrgApplicationFieldSerializer(field).data, status=201)


@api_view(['PATCH', 'DELETE'])
@permission_classes([IsAuthenticated])
def admin_org_application_field_detail(request, pk):
    if request.user.role != 'admin':
        return Response({'detail': 'Forbidden.'}, status=403)

    field = get_object_or_404(OrgApplicationField, pk=pk)

    if request.method == 'PATCH':
        ser = OrgApplicationFieldSerializer(field, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save()
        return Response(OrgApplicationFieldSerializer(field).data)

    field.delete()
    return Response(status=204)


# ── Admin: review applications ──────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def admin_org_applications(request):
    if request.user.role != 'admin':
        return Response({'detail': 'Forbidden.'}, status=403)

    status_filter = request.GET.get('status')
    qs = OrgApplicationSubmission.objects.prefetch_related('answers')
    if status_filter:
        qs = qs.filter(status=status_filter)

    return Response(OrgApplicationSubmissionSerializer(list(qs), many=True).data)


@api_view(['PATCH'])
@permission_classes([IsAuthenticated])
def admin_org_application_review(request, pk):
    if request.user.role != 'admin':
        return Response({'detail': 'Forbidden.'}, status=403)

    sub = get_object_or_404(OrgApplicationSubmission, pk=pk)
    new_status = request.data.get('status')
    valid = [s for s, _ in OrgApplicationSubmission.STATUS_CHOICES]
    if new_status not in valid:
        return Response({'detail': f'Status must be one of: {valid}'}, status=400)

    sub.status      = new_status
    sub.review_note = request.data.get('review_note', sub.review_note)
    sub.reviewed_by_id = request.user.id
    sub.reviewed_at = timezone.now()
    sub.save(update_fields=['status', 'review_note', 'reviewed_by_id', 'reviewed_at'])

    if new_status == 'approved' and sub.user_id:
        from accounts.models import CustomUser
        user = CustomUser.objects.filter(pk=sub.user_id).first()
        if user:
            user.role = 'organisation'
            user.is_approved = True
            user.save(update_fields=['role', 'is_approved'])

    return Response(OrgApplicationSubmissionSerializer(sub).data)


# ── Org invite: check token ────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([AllowAny])
def org_invite_check(request, token):
    sub = get_object_or_404(OrgApplicationSubmission, invite_token=token, status='approved')
    if sub.invite_used:
        return Response({'detail': 'This invite link has already been used.'}, status=400)
    return Response({
        'applicant_name':  sub.applicant_name,
        'applicant_email': sub.applicant_email,
    })


@api_view(['POST'])
@permission_classes([AllowAny])
def org_invite_complete(request, token):
    sub = get_object_or_404(OrgApplicationSubmission, invite_token=token, status='approved')
    if sub.invite_used:
        return Response({'detail': 'This invite link has already been used.'}, status=400)
    user_id = request.data.get('user_id')
    if not user_id:
        return Response({'detail': 'user_id is required.'}, status=400)
    sub.invite_used = True
    sub.save(update_fields=['invite_used'])
    # Create the Organisation record for the new account
    if not Organization.objects.filter(owner_id=user_id).exists():
        name = sub.applicant_name
        slug = slugify(name) or f'org-{user_id}'
        base, counter = slug, 1
        while Organization.objects.filter(slug=slug).exists():
            slug = f'{base}-{counter}'
            counter += 1
        Organization.objects.create(owner_id=user_id, name=name, slug=slug, status='approved')
    return Response({'ok': True})
