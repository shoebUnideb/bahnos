from django.contrib import admin
from .models import (
    UserProfile, OrganisationProfile,
    Message, Notification, ContactRequest, Block,
    Post, ProfileView,
    AuditLog, PlatformSettings,
)


# ===========================================================================
# Helpers
# ===========================================================================

class ReadOnlyMixin:
    def has_add_permission(self, request): return False
    def has_change_permission(self, request, obj=None): return False
    def has_delete_permission(self, request, obj=None): return False


# ===========================================================================
# Profiles
# ===========================================================================

@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    list_display    = ('user', 'get_email', 'university', 'field_of_study', 'career_stage', 'created_at')
    search_fields   = ('user__username', 'user__email', 'university', 'field_of_study')
    list_filter     = ('career_stage',)
    readonly_fields = ('created_at', 'updated_at')

    @admin.display(description='Email')
    def get_email(self, obj): return obj.user.email


@admin.register(OrganisationProfile)
class OrganisationProfileAdmin(admin.ModelAdmin):
    list_display    = ('user', 'get_email', 'org_type', 'expertise', 'created_at')
    search_fields   = ('user__username', 'user__email', 'org_name', 'expertise')
    list_filter     = ('org_type',)
    readonly_fields = ('created_at', 'updated_at')

    @admin.display(description='Email')
    def get_email(self, obj): return obj.user.email


# ===========================================================================
# Feed / Posts
# ===========================================================================

@admin.register(Post)
class PostAdmin(admin.ModelAdmin):
    list_display    = ('get_author', 'get_preview', 'post_type', 'is_pinned', 'reaction_count', 'created_at')
    list_filter     = ('post_type', 'is_pinned')
    search_fields   = ('author__username', 'body')
    readonly_fields = ('created_at', 'updated_at')

    @admin.display(description='Author')
    def get_author(self, obj): return obj.author.username

    @admin.display(description='Preview')
    def get_preview(self, obj): return (obj.body or '')[:60]

    @admin.display(description='Reactions')
    def reaction_count(self, obj): return obj.reactions.count()


# ===========================================================================
# Messaging & Social
# ===========================================================================

@admin.register(Message)
class MessageAdmin(admin.ModelAdmin):
    list_display    = ('sender', 'receiver', 'get_preview', 'timestamp', 'is_read')
    list_filter     = ('is_read',)
    readonly_fields = ('sender', 'receiver', 'body', 'timestamp')

    @admin.display(description='Message')
    def get_preview(self, obj): return obj.body[:60]


@admin.register(ContactRequest)
class ContactRequestAdmin(admin.ModelAdmin):
    list_display    = ('sender', 'receiver', 'status', 'created_at')
    list_filter     = ('status',)
    readonly_fields = ('created_at',)


@admin.register(Block)
class BlockAdmin(admin.ModelAdmin):
    list_display    = ('blocker', 'blocked', 'created_at')
    readonly_fields = ('created_at',)


# ===========================================================================
# Notifications
# ===========================================================================

@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display    = ('recipient', 'notif_type', 'title', 'is_read', 'created_at')
    list_filter     = ('notif_type', 'is_read')
    search_fields   = ('recipient__username', 'title')
    readonly_fields = ('created_at',)


# ===========================================================================
# Misc
# ===========================================================================

@admin.register(ProfileView)
class ProfileViewAdmin(ReadOnlyMixin, admin.ModelAdmin):
    list_display    = ('viewer', 'viewed_user', 'viewed_at')
    readonly_fields = ('viewer', 'viewed_user', 'viewed_at')


@admin.register(AuditLog)
class AuditLogAdmin(ReadOnlyMixin, admin.ModelAdmin):
    list_display    = ('actor', 'action', 'target_type', 'target_id', 'created_at')
    search_fields   = ('actor__username', 'action', 'target_type')
    readonly_fields = ('actor', 'action', 'target_type', 'target_id', 'detail', 'created_at')


@admin.register(PlatformSettings)
class PlatformSettingsAdmin(admin.ModelAdmin):
    list_display    = ('require_org_approval', 'allow_user_registration', 'maintenance_mode', 'updated_at')
    readonly_fields = ('updated_at',)
