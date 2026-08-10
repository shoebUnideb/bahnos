from rest_framework import serializers
from accounts.serializers import UserSerializer
from .models import (
    PostingCategory, Organization, Posting,
    ApplicationField, Application, ApplicationFieldValue,
    SavedPosting, OrgFollow,
    OrgApplicationField, OrgApplicationSubmission, OrgApplicationAnswer,
)


class PostingCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model  = PostingCategory
        fields = ['id', 'name']


class OrganizationSerializer(serializers.ModelSerializer):
    logo_url        = serializers.ReadOnlyField()
    cover_image_url = serializers.ReadOnlyField()
    follower_count  = serializers.SerializerMethodField()
    is_following    = serializers.SerializerMethodField()
    posting_count   = serializers.SerializerMethodField()
    category_name   = serializers.SerializerMethodField()

    class Meta:
        model  = Organization
        fields = [
            'id', 'name', 'slug', 'description', 'website',
            'country', 'city', 'lat', 'lng', 'logo', 'logo_url',
            'cover_image', 'cover_image_url', 'is_featured',
            'category', 'category_name',
            'status', 'created_at', 'follower_count', 'is_following',
            'posting_count',
        ]
        read_only_fields = [
            'id', 'slug', 'status', 'created_at',
            'logo_url', 'cover_image_url',
            'follower_count', 'is_following', 'posting_count', 'category_name',
        ]

    def get_follower_count(self, obj):
        return obj.followers.count()

    def get_is_following(self, obj):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return False
        return obj.followers.filter(user_id=request.user.id).exists()

    def get_posting_count(self, obj):
        return obj.postings.filter(status='published').count()

    def get_category_name(self, obj):
        return obj.category.name if obj.category_id else None


class OrganizationWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Organization
        fields = ['name', 'description', 'website', 'country', 'city', 'lat', 'lng', 'logo']


class ApplicationFieldSerializer(serializers.ModelSerializer):
    class Meta:
        model  = ApplicationField
        fields = ['id', 'label', 'field_type', 'options', 'placeholder', 'required', 'order']


class PostingListSerializer(serializers.ModelSerializer):
    organization     = OrganizationSerializer(read_only=True)
    category         = PostingCategorySerializer(read_only=True)
    cover_image_url  = serializers.ReadOnlyField()
    is_saved         = serializers.SerializerMethodField()
    application_count = serializers.SerializerMethodField()

    class Meta:
        model  = Posting
        fields = [
            'id', 'organization', 'category', 'title', 'summary',
            'country', 'city', 'deadline', 'cover_image_url',
            'status', 'created_at', 'is_saved', 'application_count',
        ]

    def get_is_saved(self, obj):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return False
        return obj.saved_by.filter(user_id=request.user.id).exists()

    def get_application_count(self, obj):
        return obj.applications.count()


class PostingDetailSerializer(PostingListSerializer):
    fields_config = ApplicationFieldSerializer(source='fields', many=True, read_only=True)
    has_applied   = serializers.SerializerMethodField()

    class Meta(PostingListSerializer.Meta):
        fields = PostingListSerializer.Meta.fields + [
            'description', 'cover_image', 'fields_config', 'updated_at', 'has_applied',
        ]

    def get_has_applied(self, obj):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return False
        return obj.applications.filter(applicant_id=request.user.id).exists()


class PostingWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Posting
        fields = [
            'category', 'title', 'summary', 'description',
            'country', 'city', 'deadline', 'cover_image', 'status',
        ]


class ApplicationFieldValueSerializer(serializers.ModelSerializer):
    class Meta:
        model  = ApplicationFieldValue
        fields = ['field', 'value']


class ApplicationSerializer(serializers.ModelSerializer):
    applicant    = UserSerializer(read_only=True)
    posting      = PostingListSerializer(read_only=True)
    field_values = ApplicationFieldValueSerializer(many=True, read_only=True)

    class Meta:
        model  = Application
        fields = [
            'id', 'posting', 'applicant', 'cover_letter',
            'status', 'created_at', 'updated_at', 'field_values',
        ]
        read_only_fields = ['id', 'applicant', 'created_at', 'updated_at']


class ApplicationSubmitSerializer(serializers.Serializer):
    cover_letter = serializers.CharField(required=False, allow_blank=True, default='')
    field_values = ApplicationFieldValueSerializer(many=True, required=False, default=list)


# ── Org Application (configurable form) ──────────────────────────────────────

class OrgApplicationFieldSerializer(serializers.ModelSerializer):
    class Meta:
        model  = OrgApplicationField
        fields = ['id', 'label', 'field_type', 'options', 'placeholder', 'help_text', 'required', 'order']


class OrgApplicationAnswerSerializer(serializers.ModelSerializer):
    class Meta:
        model  = OrgApplicationAnswer
        fields = ['field', 'field_label', 'value']


class OrgApplicationSubmissionSerializer(serializers.ModelSerializer):
    reviewed_by = UserSerializer(read_only=True)
    answers     = OrgApplicationAnswerSerializer(many=True, read_only=True)
    user        = UserSerializer(read_only=True)

    class Meta:
        model  = OrgApplicationSubmission
        fields = [
            'id', 'user', 'applicant_name', 'applicant_email', 'status', 'submitted_at',
            'reviewed_at', 'reviewed_by', 'review_note', 'answers',
        ]
        read_only_fields = ['id', 'submitted_at', 'reviewed_at', 'reviewed_by']


class OrgApplicationSubmitSerializer(serializers.Serializer):
    applicant_name  = serializers.CharField(max_length=200)
    applicant_email = serializers.EmailField()
    answers = serializers.ListField(
        child=serializers.DictField(),
        required=False,
        default=list,
    )
