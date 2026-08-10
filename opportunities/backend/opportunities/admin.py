from django.contrib import admin
from .models import (
    PostingCategory, Organization, Posting,
    ApplicationField, Application, ApplicationFieldValue,
    SavedPosting, OrgFollow,
)


@admin.register(PostingCategory)
class PostingCategoryAdmin(admin.ModelAdmin):
    list_display = ['name']
    search_fields = ['name']


@admin.register(Organization)
class OrganizationAdmin(admin.ModelAdmin):
    list_display  = ['name', 'country', 'city', 'status', 'created_at']
    list_filter   = ['status', 'country']
    search_fields = ['name', 'slug']
    prepopulated_fields = {'slug': ('name',)}
    readonly_fields = ['created_at']


class ApplicationFieldInline(admin.TabularInline):
    model  = ApplicationField
    extra  = 0
    fields = ['label', 'field_type', 'required', 'order']


@admin.register(Posting)
class PostingAdmin(admin.ModelAdmin):
    list_display  = ['title', 'organization', 'category', 'status', 'deadline', 'created_at']
    list_filter   = ['status', 'category']
    search_fields = ['title', 'organization__name']
    readonly_fields = ['created_at', 'updated_at']
    inlines = [ApplicationFieldInline]


class ApplicationFieldValueInline(admin.TabularInline):
    model  = ApplicationFieldValue
    extra  = 0
    fields = ['field', 'value']


@admin.register(Application)
class ApplicationAdmin(admin.ModelAdmin):
    list_display  = ['applicant', 'posting', 'status', 'created_at']
    list_filter   = ['status']
    search_fields = ['posting__title']
    readonly_fields = ['created_at', 'updated_at']
    inlines = [ApplicationFieldValueInline]


@admin.register(SavedPosting)
class SavedPostingAdmin(admin.ModelAdmin):
    list_display = ['user', 'posting', 'created_at']


@admin.register(OrgFollow)
class OrgFollowAdmin(admin.ModelAdmin):
    list_display = ['user', 'organization', 'created_at']
