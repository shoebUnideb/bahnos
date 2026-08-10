import uuid
from django.db import models
from django.conf import settings


class PostingCategory(models.Model):
    name = models.CharField(max_length=100, unique=True)

    class Meta:
        ordering = ['name']
        verbose_name_plural = 'Posting categories'

    def __str__(self):
        return self.name


class Organization(models.Model):
    STATUS_CHOICES = [
        ('pending',  'Pending'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
    ]

    owner       = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
                                    related_name='owned_organizations', db_constraint=False)
    name        = models.CharField(max_length=200)
    slug        = models.SlugField(max_length=220, unique=True)
    description = models.TextField(blank=True)
    website     = models.URLField(blank=True)
    country     = models.CharField(max_length=100)
    city        = models.CharField(max_length=100, blank=True)
    lat         = models.FloatField(null=True, blank=True)
    lng         = models.FloatField(null=True, blank=True)
    logo        = models.ImageField(upload_to='org_logos/', null=True, blank=True)
    cover_image = models.ImageField(upload_to='org_covers/', null=True, blank=True)
    category    = models.ForeignKey('PostingCategory', null=True, blank=True,
                                    on_delete=models.SET_NULL, related_name='organizations')
    is_featured = models.BooleanField(default=False)
    status      = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    created_at  = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['name']

    def __str__(self):
        return self.name

    @property
    def logo_url(self):
        if self.logo:
            return self.logo.url
        return None

    @property
    def cover_image_url(self):
        if self.cover_image:
            return self.cover_image.url
        return None


class Posting(models.Model):
    STATUS_CHOICES = [
        ('draft',     'Draft'),
        ('published', 'Published'),
        ('closed',    'Closed'),
    ]

    organization  = models.ForeignKey(Organization, on_delete=models.CASCADE,
                                      related_name='postings')
    category      = models.ForeignKey(PostingCategory, null=True, blank=True,
                                      on_delete=models.SET_NULL, related_name='postings')
    title         = models.CharField(max_length=300)
    summary       = models.CharField(max_length=500, blank=True)
    description   = models.TextField(blank=True)
    country       = models.CharField(max_length=100, blank=True)
    city          = models.CharField(max_length=100, blank=True)
    deadline      = models.DateField(null=True, blank=True)
    cover_image   = models.ImageField(upload_to='posting_covers/', null=True, blank=True)
    status        = models.CharField(max_length=20, choices=STATUS_CHOICES, default='draft')
    created_at    = models.DateTimeField(auto_now_add=True)
    updated_at    = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return self.title

    @property
    def cover_image_url(self):
        if self.cover_image:
            return self.cover_image.url
        return None


class ApplicationField(models.Model):
    FIELD_TYPES = [
        ('text',        'Short text'),
        ('textarea',    'Long text'),
        ('number',      'Number'),
        ('url',         'URL'),
        ('boolean',     'Yes/No'),
        ('select',      'Single select'),
        ('multiselect', 'Multi select'),
    ]

    posting    = models.ForeignKey(Posting, on_delete=models.CASCADE, related_name='fields')
    label      = models.CharField(max_length=200)
    field_type = models.CharField(max_length=20, choices=FIELD_TYPES, default='text')
    options    = models.JSONField(default=list, blank=True)
    placeholder = models.CharField(max_length=300, blank=True)
    required   = models.BooleanField(default=False)
    order      = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['order']

    def __str__(self):
        return f'{self.posting.title} — {self.label}'


class Application(models.Model):
    STATUS_CHOICES = [
        ('submitted', 'Submitted'),
        ('reviewing', 'Reviewing'),
        ('accepted',  'Accepted'),
        ('rejected',  'Rejected'),
        ('withdrawn', 'Withdrawn'),
    ]

    posting      = models.ForeignKey(Posting, on_delete=models.CASCADE, related_name='applications')
    applicant    = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
                                     related_name='opp_applications', db_constraint=False)
    cover_letter = models.TextField(blank=True)
    status       = models.CharField(max_length=20, choices=STATUS_CHOICES, default='submitted')
    created_at   = models.DateTimeField(auto_now_add=True)
    updated_at   = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = [('posting', 'applicant')]
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.applicant} → {self.posting.title}'


class ApplicationFieldValue(models.Model):
    application = models.ForeignKey(Application, on_delete=models.CASCADE, related_name='field_values')
    field       = models.ForeignKey(ApplicationField, on_delete=models.CASCADE)
    value       = models.JSONField(default=None, null=True)

    class Meta:
        unique_together = [('application', 'field')]


class SavedPosting(models.Model):
    user       = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
                                   related_name='saved_postings', db_constraint=False)
    posting    = models.ForeignKey(Posting, on_delete=models.CASCADE, related_name='saved_by')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = [('user', 'posting')]


class OrgFollow(models.Model):
    user         = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
                                     related_name='followed_orgs', db_constraint=False)
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name='followers')
    created_at   = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = [('user', 'organization')]


# ── Organisation Application (configurable form) ──────────────────────────────

class OrgApplicationField(models.Model):
    FIELD_TYPES = [
        ('text',     'Short text'),
        ('textarea', 'Long text'),
        ('url',      'URL'),
        ('select',   'Single select'),
    ]
    label       = models.CharField(max_length=200)
    field_type  = models.CharField(max_length=20, choices=FIELD_TYPES, default='text')
    options     = models.JSONField(default=list, blank=True)
    placeholder = models.CharField(max_length=300, blank=True)
    help_text   = models.CharField(max_length=400, blank=True)
    required    = models.BooleanField(default=True)
    order       = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['order']

    def __str__(self):
        return self.label


class OrgApplicationSubmission(models.Model):
    STATUS_CHOICES = [
        ('pending',   'Pending'),
        ('reviewing', 'Reviewing'),
        ('approved',  'Approved'),
        ('rejected',  'Rejected'),
    ]
    user            = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL,
                                           null=True, blank=True, related_name='org_application',
                                           db_constraint=False)
    applicant_name  = models.CharField(max_length=200)
    applicant_email = models.EmailField()
    status      = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    submitted_at = models.DateTimeField(auto_now_add=True)
    reviewed_at  = models.DateTimeField(null=True, blank=True)
    reviewed_by  = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL,
                                     null=True, blank=True, related_name='reviewed_org_applications',
                                     db_constraint=False)
    review_note  = models.TextField(blank=True)

    class Meta:
        ordering = ['-submitted_at']

    def __str__(self):
        return f'OrgApplication #{self.pk} — {self.applicant_email}'


class OrgApplicationAnswer(models.Model):
    submission  = models.ForeignKey(OrgApplicationSubmission, on_delete=models.CASCADE,
                                    related_name='answers')
    field       = models.ForeignKey(OrgApplicationField, on_delete=models.SET_NULL,
                                    null=True, related_name='answers')
    field_label = models.CharField(max_length=200)
    value       = models.JSONField(null=True)

    class Meta:
        unique_together = [('submission', 'field')]
