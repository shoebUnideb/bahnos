from django.db import models
from django.conf import settings


# ---------------------------------------------------------------------------
# 1. UserProfile  (was StudentProfile)
# ---------------------------------------------------------------------------

class UserProfile(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='user_profile',
        limit_choices_to={'role': 'user'},
        db_constraint=False,
    )
    bio = models.TextField(blank=True)
    headline = models.CharField(max_length=120, blank=True, null=True)
    pronouns = models.CharField(max_length=50, blank=True, null=True)
    phone = models.CharField(max_length=30, blank=True)
    linkedin_url = models.URLField(blank=True)
    github_url = models.URLField(blank=True, null=True)
    portfolio_url = models.URLField(blank=True, null=True)
    profile_picture = models.ImageField(
        upload_to='profile_pics/users/', blank=True, null=True
    )
    city = models.CharField(max_length=100, blank=True, null=True)
    date_of_birth = models.DateField(blank=True, null=True)
    university = models.CharField(max_length=255, blank=True, null=True)
    field_of_study = models.CharField(max_length=255, blank=True, null=True)
    graduation_year = models.CharField(max_length=4, blank=True, null=True)
    CAREER_STAGE_CHOICES = [
        ('high_school',    'High school student'),
        ('undergraduate',  'Undergraduate student'),
        ('postgraduate',   'Postgraduate student'),
        ('early_career',   'Early career (0–3 years)'),
        ('mid_career',     'Mid career (3–10 years)'),
        ('career_changer', 'Career changer'),
        ('other',          'Other'),
    ]
    career_stage = models.CharField(max_length=30, choices=CAREER_STAGE_CHOICES, blank=True, null=True)
    skills = models.TextField(blank=True, null=True)
    interests = models.TextField(blank=True, null=True)
    hobbies = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"User: {self.user.username}"

    class Meta:
        verbose_name = 'User Profile'
        verbose_name_plural = 'User Profiles'
        ordering = ['user__username']
        db_table = 'core_userprofile'


# ---------------------------------------------------------------------------
# 2. OrganisationProfile  (was MentorProfile)
# ---------------------------------------------------------------------------

class OrganisationProfile(models.Model):
    ORG_TYPE_CHOICES = [
        ('ngo',         'NGO / Non-profit'),
        ('startup',     'Startup'),
        ('corporate',   'Corporate'),
        ('government',  'Government / Public sector'),
        ('education',   'Education / University'),
        ('research',    'Research Institute'),
        ('foundation',  'Foundation'),
        ('other',       'Other'),
    ]
    TEAM_SIZE_CHOICES = [
        ('1-5',    '1–5'),
        ('6-15',   '6–15'),
        ('16-50',  '16–50'),
        ('51-200', '51–200'),
        ('200+',   '200+'),
    ]

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='organisation_profile',
        limit_choices_to={'role': 'organisation'},
        db_constraint=False,
    )
    # Organisation identity
    org_name            = models.CharField(max_length=160, blank=True)
    org_type            = models.CharField(max_length=20, choices=ORG_TYPE_CHOICES, blank=True)
    founded_year        = models.CharField(max_length=4, blank=True)
    mission             = models.TextField(blank=True)
    team_size           = models.CharField(max_length=10, choices=TEAM_SIZE_CHOICES, blank=True)
    # Personal / contact
    bio                 = models.TextField(blank=True)
    headline            = models.CharField(max_length=160, blank=True)
    city                = models.CharField(max_length=100, blank=True)
    profile_picture     = models.ImageField(upload_to='profile_pics/organisations/', blank=True, null=True)
    phone               = models.CharField(max_length=30, blank=True)
    linkedin_url        = models.URLField(blank=True)
    github_url          = models.URLField(blank=True)
    website_url         = models.URLField(blank=True)
    current_role        = models.CharField(max_length=120, blank=True)
    current_company     = models.CharField(max_length=120, blank=True)
    years_experience    = models.CharField(max_length=10, blank=True)
    education           = models.CharField(max_length=255, blank=True)
    languages           = models.CharField(max_length=300, blank=True)
    expertise           = models.CharField(max_length=255, blank=True)
    countries_expertise = models.CharField(max_length=300, blank=True)
    timezone            = models.CharField(max_length=60, blank=True)
    created_at          = models.DateTimeField(auto_now_add=True)
    updated_at          = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Organisation: {self.user.username}"

    class Meta:
        verbose_name = 'Organisation Profile'
        verbose_name_plural = 'Organisation Profiles'
        ordering = ['user__username']
        db_table = 'core_organisationprofile'


# ---------------------------------------------------------------------------
# 3. Message
# ---------------------------------------------------------------------------

class Message(models.Model):
    sender   = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='sent_messages',
        db_constraint=False,
    )
    receiver = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='received_messages',
        db_constraint=False,
    )
    body        = models.TextField(blank=True)
    attachment  = models.FileField(upload_to='message_attachments/', blank=True, null=True)
    timestamp   = models.DateTimeField(auto_now_add=True)
    is_read     = models.BooleanField(default=False)
    reply_to    = models.ForeignKey('self', on_delete=models.SET_NULL, null=True, blank=True, related_name='replies')
    is_edited   = models.BooleanField(default=False)
    edited_at   = models.DateTimeField(null=True, blank=True)
    deleted_at  = models.DateTimeField(null=True, blank=True)
    deleted_by  = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name='deleted_messages',
        db_constraint=False,
    )

    def __str__(self):
        return f"{self.sender.username} → {self.receiver.username}: {self.body[:40]}"

    class Meta:
        verbose_name = 'Message'
        verbose_name_plural = 'Messages'
        ordering = ['timestamp']


class MessageReaction(models.Model):
    EMOJI_CHOICES = [
        ('👍','👍'), ('❤️','❤️'), ('😂','😂'), ('😮','😮'), ('😢','😢'), ('😡','😡'),
        ('🔥','🔥'), ('🎉','🎉'), ('👏','👏'), ('🙏','🙏'), ('💯','💯'), ('😍','😍'),
        ('🤔','🤔'), ('👀','👀'), ('✅','✅'), ('🚀','🚀'),
    ]
    message    = models.ForeignKey(Message, on_delete=models.CASCADE, related_name='reactions')
    user       = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, db_constraint=False)
    emoji      = models.CharField(max_length=10)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('message', 'user', 'emoji')


class MessageStar(models.Model):
    message    = models.ForeignKey(Message, on_delete=models.CASCADE, related_name='stars')
    user       = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, db_constraint=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('message', 'user')


# ---------------------------------------------------------------------------
# 4. Notification
# ---------------------------------------------------------------------------

class Notification(models.Model):
    TYPE_APP_STATUS  = 'app_status'
    TYPE_MESSAGE     = 'new_message'
    TYPE_FEED_POST   = 'feed_post'
    TYPE_MENTION     = 'mention'
    TYPE_CHOICES = [
        (TYPE_APP_STATUS,  'Application Status Changed'),
        (TYPE_MESSAGE,     'New Message'),
        (TYPE_FEED_POST,   'New Feed Post'),
        (TYPE_MENTION,     'Mentioned in Comment'),
    ]

    recipient  = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='notifications',
        db_constraint=False,
    )
    notif_type = models.CharField(max_length=30, choices=TYPE_CHOICES)
    title      = models.CharField(max_length=255)
    body       = models.TextField(blank=True)
    link       = models.CharField(max_length=255, blank=True)
    is_read    = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Notification'
        verbose_name_plural = 'Notifications'

    def __str__(self):
        return f"[{self.notif_type}] → {self.recipient.username}"


# ---------------------------------------------------------------------------
# 5. ContactRequest
# ---------------------------------------------------------------------------

class ContactRequest(models.Model):
    STATUS_PENDING  = 'pending'
    STATUS_ACCEPTED = 'accepted'
    STATUS_DECLINED = 'declined'
    STATUS_CHOICES  = [
        (STATUS_PENDING,  'Pending'),
        (STATUS_ACCEPTED, 'Accepted'),
        (STATUS_DECLINED, 'Declined'),
    ]

    sender     = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='sent_contact_requests',
        db_constraint=False,
    )
    receiver   = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='received_contact_requests',
        db_constraint=False,
    )
    status     = models.CharField(max_length=10, choices=STATUS_CHOICES, default=STATUS_PENDING)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('sender', 'receiver')
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.sender.username} → {self.receiver.username} ({self.status})"


# ---------------------------------------------------------------------------
# 6. Block
# ---------------------------------------------------------------------------

class Block(models.Model):
    blocker = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='blocks_made',
        db_constraint=False,
    )
    blocked = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='blocks_received',
        db_constraint=False,
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('blocker', 'blocked')
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.blocker.username} blocked {self.blocked.username}"


# ---------------------------------------------------------------------------
# 7. Post
# ---------------------------------------------------------------------------

class Post(models.Model):
    TYPE_GENERAL     = 'general'
    TYPE_EVENT       = 'event'
    TYPE_OPPORTUNITY = 'opportunity'
    TYPE_CHOICES     = [
        (TYPE_GENERAL,     'General'),
        (TYPE_EVENT,       'Event'),
        (TYPE_OPPORTUNITY, 'Opportunity'),
    ]

    author          = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='posts',
        db_constraint=False,
    )
    post_type       = models.CharField(max_length=20, choices=TYPE_CHOICES, default=TYPE_GENERAL)
    title           = models.CharField(max_length=255)
    body            = models.TextField(blank=True)
    image           = models.ImageField(upload_to='feed/', blank=True, null=True)
    link_url        = models.URLField(blank=True)
    link_title      = models.CharField(max_length=255, blank=True)
    event_date      = models.DateTimeField(null=True, blank=True)
    event_location  = models.CharField(max_length=255, blank=True)
    opp_deadline    = models.DateField(null=True, blank=True)
    tags            = models.CharField(max_length=500, blank=True)
    allow_comments  = models.BooleanField(default=True)
    allow_reactions = models.BooleanField(default=True)
    is_pinned       = models.BooleanField(default=False)
    is_hidden       = models.BooleanField(default=False)
    created_at      = models.DateTimeField(auto_now_add=True)
    updated_at      = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-is_pinned', '-created_at']

    def __str__(self):
        return f"{self.title} by {self.author.username}"


# ---------------------------------------------------------------------------
# 8. PostReaction
# ---------------------------------------------------------------------------

class PostReaction(models.Model):
    EMOJI_CHOICES = [
        ('like',      'Like'),
        ('love',      'Love'),
        ('clap',      'Clap'),
        ('fire',      'Fire'),
        ('celebrate', 'Celebrate'),
    ]

    post  = models.ForeignKey(Post, on_delete=models.CASCADE, related_name='reactions')
    user  = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='post_reactions',
        db_constraint=False,
    )
    emoji = models.CharField(max_length=10, choices=EMOJI_CHOICES)

    class Meta:
        unique_together = ('post', 'user')

    def __str__(self):
        return f"{self.user.username} reacted {self.emoji} to post {self.post_id}"


# ---------------------------------------------------------------------------
# 9. PostComment
# ---------------------------------------------------------------------------

class PostComment(models.Model):
    post       = models.ForeignKey(Post, on_delete=models.CASCADE, related_name='comments')
    author     = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='post_comments',
        db_constraint=False,
    )
    body       = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at']

    def __str__(self):
        return f"Comment by {self.author.username} on post {self.post_id}"


# ---------------------------------------------------------------------------
# 10. PostBookmark
# ---------------------------------------------------------------------------

class PostBookmark(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='bookmarks', db_constraint=False)
    post = models.ForeignKey('Post', on_delete=models.CASCADE, related_name='bookmarks')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('user', 'post')
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.user} bookmarked post {self.post_id}"


class PostFlag(models.Model):
    REASON_SPAM          = 'spam'
    REASON_INAPPROPRIATE = 'inappropriate'
    REASON_HARASSMENT    = 'harassment'
    REASON_OTHER         = 'other'
    REASON_CHOICES = [
        (REASON_SPAM,          'Spam'),
        (REASON_INAPPROPRIATE, 'Inappropriate content'),
        (REASON_HARASSMENT,    'Harassment'),
        (REASON_OTHER,         'Other'),
    ]

    post       = models.ForeignKey(Post, on_delete=models.CASCADE, related_name='flags')
    flagged_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name='flagged_posts', db_constraint=False)
    reason     = models.CharField(max_length=20, choices=REASON_CHOICES, default=REASON_OTHER)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = [('post', 'flagged_by')]
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.flagged_by_id} flagged post {self.post_id} ({self.reason})"


# ---------------------------------------------------------------------------
# 11. ProfileView
# ---------------------------------------------------------------------------

class ProfileView(models.Model):
    viewed_user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='profile_views_received',
        db_constraint=False,
    )
    viewer = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='profile_views_given',
        db_constraint=False,
    )
    viewed_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('viewed_user', 'viewer')
        ordering = ['-viewed_at']

    def __str__(self):
        return f"{self.viewer} viewed {self.viewed_user}"


# ---------------------------------------------------------------------------
# 12. Audit Log
# ---------------------------------------------------------------------------

class AuditLog(models.Model):
    actor       = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name='audit_logs', db_constraint=False)
    action      = models.CharField(max_length=80)
    target_type = models.CharField(max_length=40)
    target_id   = models.IntegerField(null=True, blank=True)
    detail      = models.JSONField(default=dict)
    created_at  = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.actor_id} {self.action} {self.target_type}:{self.target_id}"


# ---------------------------------------------------------------------------
# 13. Platform Settings (singleton — always pk=1)
# ---------------------------------------------------------------------------

class PlatformSettings(models.Model):
    require_org_approval    = models.BooleanField(default=True)
    allow_user_registration = models.BooleanField(default=True)
    maintenance_mode        = models.BooleanField(default=False)
    maintenance_message     = models.TextField(blank=True, default='')
    updated_at              = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'Platform Settings'

    def __str__(self):
        return 'Platform Settings'


# ---------------------------------------------------------------------------
# 14. Opportunity post sub-models
# ---------------------------------------------------------------------------

class PostOpportunityField(models.Model):
    FIELD_TYPES = [
        ('text',     'Short text'),
        ('textarea', 'Long text'),
        ('url',      'URL'),
        ('select',   'Single select'),
    ]
    post       = models.ForeignKey(Post, on_delete=models.CASCADE, related_name='opp_fields')
    label      = models.CharField(max_length=200)
    field_type = models.CharField(max_length=20, choices=FIELD_TYPES, default='text')
    options    = models.JSONField(default=list, blank=True)
    required   = models.BooleanField(default=True)
    order      = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['order']

    def __str__(self):
        return f"{self.label} ({self.post_id})"


class PostOpportunityApplication(models.Model):
    STATUS_CHOICES = [
        ('pending',     'Pending'),
        ('shortlisted', 'Shortlisted'),
        ('accepted',    'Accepted'),
        ('rejected',    'Rejected'),
    ]
    post       = models.ForeignKey(Post, on_delete=models.CASCADE, related_name='opp_applications')
    applicant  = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
        related_name='opp_post_applications', db_constraint=False,
    )
    status     = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = [('post', 'applicant')]
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.applicant_id} → {self.post_id} ({self.status})"


class PostOpportunityAnswer(models.Model):
    application = models.ForeignKey(PostOpportunityApplication, on_delete=models.CASCADE, related_name='answers')
    field       = models.ForeignKey(PostOpportunityField, on_delete=models.CASCADE)
    value       = models.TextField()

    def __str__(self):
        return f"Answer {self.field_id} for app {self.application_id}"
