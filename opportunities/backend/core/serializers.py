from rest_framework import serializers
from .upload_validators import validate_image, validate_attachment
from .models import (
    UserProfile, OrganisationProfile,
    Message, MessageReaction, MessageStar,
    Notification, Post, PostReaction, PostComment,
    PostBookmark, PostFlag, ProfileView, AuditLog, PlatformSettings,
    PostOpportunityField, PostOpportunityApplication, PostOpportunityAnswer,
)
from accounts.serializers import UserSerializer


class UserProfileSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)

    class Meta:
        model = UserProfile
        fields = [
            'id', 'user',
            # Personal
            'bio', 'headline', 'pronouns', 'profile_picture',
            # Contact & links
            'phone', 'linkedin_url', 'github_url', 'portfolio_url',
            # Personal / location
            'city', 'date_of_birth',
            # Academic / professional
            'university', 'field_of_study', 'graduation_year', 'career_stage',
            'skills',
            # Interests & hobbies
            'interests', 'hobbies',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'user', 'created_at', 'updated_at']

    def validate_profile_picture(self, value):
        if value:
            return validate_image(value)
        return value


class OrganisationProfileSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)

    class Meta:
        model = OrganisationProfile
        fields = [
            'id', 'user',
            # Organisation identity
            'org_name', 'org_type', 'founded_year', 'mission', 'team_size',
            # Personal
            'bio', 'headline', 'city', 'profile_picture',
            # Contact & links
            'phone', 'linkedin_url', 'github_url', 'website_url',
            # Professional
            'current_role', 'current_company', 'years_experience', 'education', 'languages',
            # Expertise
            'expertise', 'countries_expertise',
            # Matching
            'timezone',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'user', 'created_at', 'updated_at']

    def validate_profile_picture(self, value):
        if value:
            return validate_image(value)
        return value


class MessageSerializer(serializers.ModelSerializer):
    sender      = UserSerializer(read_only=True)
    receiver    = UserSerializer(read_only=True)
    receiver_id = serializers.IntegerField(write_only=True)
    reactions   = serializers.SerializerMethodField()
    is_starred  = serializers.SerializerMethodField()
    reply_to    = serializers.SerializerMethodField()
    is_deleted  = serializers.SerializerMethodField()

    class Meta:
        model = Message
        fields = [
            'id', 'sender', 'receiver', 'receiver_id', 'body', 'attachment',
            'timestamp', 'is_read', 'reply_to', 'is_edited', 'edited_at',
            'reactions', 'is_starred', 'is_deleted',
        ]
        read_only_fields = ['id', 'sender', 'receiver', 'timestamp', 'is_read', 'is_edited', 'edited_at']

    def validate_attachment(self, value):
        if value:
            return validate_attachment(value)
        return value

    def get_reactions(self, obj):
        grouped = {}
        for r in obj.reactions.select_related('user'):
            if r.emoji not in grouped:
                grouped[r.emoji] = {'emoji': r.emoji, 'count': 0, 'reacted': False}
            grouped[r.emoji]['count'] += 1
            req = self.context.get('request')
            if req and r.user_id == req.user.id:
                grouped[r.emoji]['reacted'] = True
        return list(grouped.values())

    def get_is_starred(self, obj):
        req = self.context.get('request')
        if not req:
            return False
        return obj.stars.filter(user=req.user).exists()

    def get_reply_to(self, obj):
        if not obj.reply_to_id:
            return None
        rt = obj.reply_to
        return {
            'id': rt.id,
            'sender_name': rt.sender.get_full_name() or rt.sender.username,
            'body': (rt.body or '')[:100],
        }

    def get_is_deleted(self, obj):
        return obj.deleted_at is not None


class AuditLogSerializer(serializers.ModelSerializer):
    actor_name = serializers.SerializerMethodField()

    class Meta:
        model  = AuditLog
        fields = ['id', 'actor', 'actor_name', 'action', 'target_type', 'target_id', 'detail', 'created_at']

    def get_actor_name(self, obj):
        if not obj.actor:
            return 'Deleted user'
        name = f"{obj.actor.first_name or ''} {obj.actor.last_name or ''}".strip()
        return name or obj.actor.username


class PlatformSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model  = PlatformSettings
        fields = ['require_organisation_approval', 'allow_user_registration',
                  'maintenance_mode', 'maintenance_message', 'updated_at']
