"""
Refactor: mentor/student/superadmin → organisation/user/admin

- Drop all workspace-related tables
- Drop assignment, session, ratings, personal tasks tables
- Rename StudentProfile → UserProfile (table: core_studentprofile → core_userprofile)
- Rename MentorProfile → OrganisationProfile (table: core_mentorprofile → core_organisationprofile)
- Remove mentee-specific fields from UserProfile
- Remove mentor-specific fields from OrganisationProfile
- Remove Post.workspace FK column
- Rename PlatformSettings fields
"""

from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0084_post_opportunity'),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        # ── Step 1: Drop all workspace + removed tables (SQL with CASCADE) ──────
        migrations.SeparateDatabaseAndState(
            database_operations=[
                migrations.RunSQL(
                    sql="""
                    DROP TABLE IF EXISTS core_workspacetaskpeerreviewscore CASCADE;
                    DROP TABLE IF EXISTS core_workspacetaskpeerreview CASCADE;
                    DROP TABLE IF EXISTS core_workspacetaskselfassessresponse CASCADE;
                    DROP TABLE IF EXISTS core_workspacetaskselfassessquestion CASCADE;
                    DROP TABLE IF EXISTS core_documentinlinecomment CASCADE;
                    DROP TABLE IF EXISTS core_workspacetaskdocument CASCADE;
                    DROP TABLE IF EXISTS core_taskcommentreaction CASCADE;
                    DROP TABLE IF EXISTS core_workspacetaskcomment CASCADE;
                    DROP TABLE IF EXISTS core_workspacetaskrubricscore CASCADE;
                    DROP TABLE IF EXISTS core_workspacetaskrubriccriteria CASCADE;
                    DROP TABLE IF EXISTS core_workspacetaskstatusevent CASCADE;
                    DROP TABLE IF EXISTS core_workspacetaskmentornote CASCADE;
                    DROP TABLE IF EXISTS core_workspacetaskdeliverablecheck CASCADE;
                    DROP TABLE IF EXISTS core_workspacetaskdeliverable CASCADE;
                    DROP TABLE IF EXISTS core_workspacetaskprerequisite CASCADE;
                    DROP TABLE IF EXISTS core_workspacetasksubmission CASCADE;
                    DROP TABLE IF EXISTS core_workspacetask_assigned_members CASCADE;
                    DROP TABLE IF EXISTS core_workspacetask CASCADE;
                    DROP TABLE IF EXISTS core_workspacetasksection CASCADE;
                    DROP TABLE IF EXISTS core_workspacenodecommentreaction CASCADE;
                    DROP TABLE IF EXISTS core_workspacenodecomment CASCADE;
                    DROP TABLE IF EXISTS core_workspacenodeactivity CASCADE;
                    DROP TABLE IF EXISTS core_nodechecklistitem CASCADE;
                    DROP TABLE IF EXISTS core_nodewatcher CASCADE;
                    DROP TABLE IF EXISTS core_nodetimelog CASCADE;
                    DROP TABLE IF EXISTS core_nodeattachment CASCADE;
                    DROP TABLE IF EXISTS core_nodelink CASCADE;
                    DROP TABLE IF EXISTS core_workspacenoderesource CASCADE;
                    DROP TABLE IF EXISTS core_workspacenode_labels CASCADE;
                    DROP TABLE IF EXISTS core_workspacenode CASCADE;
                    DROP TABLE IF EXISTS core_nodestatus CASCADE;
                    DROP TABLE IF EXISTS core_canvas CASCADE;
                    DROP TABLE IF EXISTS core_canvasfolder CASCADE;
                    DROP TABLE IF EXISTS core_project CASCADE;
                    DROP TABLE IF EXISTS core_canvaslabel CASCADE;
                    DROP TABLE IF EXISTS core_workspacechatreaction CASCADE;
                    DROP TABLE IF EXISTS core_workspacechatmessage CASCADE;
                    DROP TABLE IF EXISTS core_workspacechatchannel CASCADE;
                    DROP TABLE IF EXISTS core_workspacedmmessage CASCADE;
                    DROP TABLE IF EXISTS core_workspacepolloption_voters CASCADE;
                    DROP TABLE IF EXISTS core_workspacepolloption CASCADE;
                    DROP TABLE IF EXISTS core_workspacepoll CASCADE;
                    DROP TABLE IF EXISTS core_workspaceevent CASCADE;
                    DROP TABLE IF EXISTS core_workspacemembership CASCADE;
                    DROP TABLE IF EXISTS core_workspacementor CASCADE;
                    DROP TABLE IF EXISTS core_workspaceresource CASCADE;
                    DROP TABLE IF EXISTS core_workspace CASCADE;
                    DROP TABLE IF EXISTS core_mentorrating CASCADE;
                    DROP TABLE IF EXISTS core_session CASCADE;
                    DROP TABLE IF EXISTS core_personaltask CASCADE;
                    DROP TABLE IF EXISTS core_mentoravailabilityslot CASCADE;
                    DROP TABLE IF EXISTS core_assignment CASCADE;
                    """,
                    reverse_sql=migrations.RunSQL.noop,
                ),
            ],
            state_operations=[
                migrations.DeleteModel(name='WorkspaceTaskPeerReviewScore'),
                migrations.DeleteModel(name='WorkspaceTaskPeerReview'),
                migrations.DeleteModel(name='WorkspaceTaskSelfAssessResponse'),
                migrations.DeleteModel(name='WorkspaceTaskSelfAssessQuestion'),
                migrations.DeleteModel(name='DocumentInlineComment'),
                migrations.DeleteModel(name='WorkspaceTaskDocument'),
                migrations.DeleteModel(name='TaskCommentReaction'),
                migrations.DeleteModel(name='WorkspaceTaskComment'),
                migrations.DeleteModel(name='WorkspaceTaskRubricScore'),
                migrations.DeleteModel(name='WorkspaceTaskRubricCriteria'),
                migrations.DeleteModel(name='WorkspaceTaskStatusEvent'),
                migrations.DeleteModel(name='WorkspaceTaskMentorNote'),
                migrations.DeleteModel(name='WorkspaceTaskDeliverableCheck'),
                migrations.DeleteModel(name='WorkspaceTaskDeliverable'),
                migrations.DeleteModel(name='WorkspaceTaskPrerequisite'),
                migrations.DeleteModel(name='WorkspaceTaskSubmission'),
                migrations.DeleteModel(name='WorkspaceTask'),
                migrations.DeleteModel(name='WorkspaceTaskSection'),
                migrations.DeleteModel(name='WorkspaceNodeCommentReaction'),
                migrations.DeleteModel(name='WorkspaceNodeComment'),
                migrations.DeleteModel(name='WorkspaceNodeActivity'),
                migrations.DeleteModel(name='NodeChecklistItem'),
                migrations.DeleteModel(name='NodeWatcher'),
                migrations.DeleteModel(name='NodeTimeLog'),
                migrations.DeleteModel(name='NodeAttachment'),
                migrations.DeleteModel(name='NodeLink'),
                migrations.DeleteModel(name='WorkspaceNodeResource'),
                migrations.DeleteModel(name='WorkspaceNode'),
                migrations.DeleteModel(name='NodeStatus'),
                migrations.DeleteModel(name='Canvas'),
                migrations.DeleteModel(name='CanvasFolder'),
                migrations.DeleteModel(name='Project'),
                migrations.DeleteModel(name='CanvasLabel'),
                migrations.DeleteModel(name='WorkspaceChatReaction'),
                migrations.DeleteModel(name='WorkspaceChatMessage'),
                migrations.DeleteModel(name='WorkspaceChatChannel'),
                migrations.DeleteModel(name='WorkspaceDMMessage'),
                migrations.DeleteModel(name='WorkspacePollOption'),
                migrations.DeleteModel(name='WorkspacePoll'),
                migrations.DeleteModel(name='WorkspaceEvent'),
                migrations.DeleteModel(name='WorkspaceMembership'),
                migrations.DeleteModel(name='WorkspaceMentor'),
                migrations.DeleteModel(name='WorkspaceResource'),
                migrations.DeleteModel(name='Workspace'),
                migrations.DeleteModel(name='MentorRating'),
                migrations.DeleteModel(name='Session'),
                migrations.DeleteModel(name='PersonalTask'),
                migrations.DeleteModel(name='MentorAvailabilitySlot'),
                migrations.DeleteModel(name='Assignment'),
            ],
        ),

        # ── Step 2: Remove Post.workspace FK column ──────────────────────────────
        migrations.SeparateDatabaseAndState(
            database_operations=[
                migrations.RunSQL(
                    sql='ALTER TABLE core_post DROP COLUMN IF EXISTS workspace_id;',
                    reverse_sql=migrations.RunSQL.noop,
                ),
            ],
            state_operations=[
                migrations.RemoveField(model_name='post', name='workspace'),
            ],
        ),

        # ── Step 3: Rename StudentProfile → UserProfile ──────────────────────────
        migrations.SeparateDatabaseAndState(
            database_operations=[
                migrations.RunSQL(
                    sql='ALTER TABLE core_studentprofile RENAME TO core_userprofile;',
                    reverse_sql='ALTER TABLE core_userprofile RENAME TO core_studentprofile;',
                ),
            ],
            state_operations=[
                migrations.RenameModel(
                    old_name='StudentProfile',
                    new_name='UserProfile',
                ),
            ],
        ),

        # ── Step 4: Rename MentorProfile → OrganisationProfile ──────────────────
        migrations.SeparateDatabaseAndState(
            database_operations=[
                migrations.RunSQL(
                    sql='ALTER TABLE core_mentorprofile RENAME TO core_organisationprofile;',
                    reverse_sql='ALTER TABLE core_organisationprofile RENAME TO core_mentorprofile;',
                ),
            ],
            state_operations=[
                migrations.RenameModel(
                    old_name='MentorProfile',
                    new_name='OrganisationProfile',
                ),
            ],
        ),

        # ── Step 5: Remove mentee-specific fields from UserProfile ───────────────
        migrations.RemoveField(model_name='userprofile', name='mentorship_goals'),
        migrations.RemoveField(model_name='userprofile', name='background_experience'),
        migrations.RemoveField(model_name='userprofile', name='mentor_expectations'),
        migrations.RemoveField(model_name='userprofile', name='availability_info'),

        # ── Step 6: Remove mentor-specific fields from OrganisationProfile ───────
        migrations.RemoveField(model_name='organisationprofile', name='nationality'),
        migrations.RemoveField(model_name='organisationprofile', name='mentoring_style'),
        migrations.RemoveField(model_name='organisationprofile', name='what_i_offer'),
        migrations.RemoveField(model_name='organisationprofile', name='domain'),
        migrations.RemoveField(model_name='organisationprofile', name='preferred_student_level'),
        migrations.RemoveField(model_name='organisationprofile', name='mentoring_areas'),
        migrations.RemoveField(model_name='organisationprofile', name='own_degree'),
        migrations.RemoveField(model_name='organisationprofile', name='own_field_of_study'),
        migrations.RemoveField(model_name='organisationprofile', name='own_university'),
        migrations.RemoveField(model_name='organisationprofile', name='own_graduation_year'),

        # ── Step 7: Update profile_picture upload paths ──────────────────────────
        migrations.AlterField(
            model_name='userprofile',
            name='profile_picture',
            field=models.ImageField(blank=True, null=True, upload_to='profile_pics/users/'),
        ),
        migrations.AlterField(
            model_name='organisationprofile',
            name='profile_picture',
            field=models.ImageField(blank=True, null=True, upload_to='profile_pics/organisations/'),
        ),

        # ── Step 8: Rename PlatformSettings fields ───────────────────────────────
        migrations.RenameField(
            model_name='platformsettings',
            old_name='require_mentor_approval',
            new_name='require_org_approval',
        ),
        migrations.RenameField(
            model_name='platformsettings',
            old_name='allow_student_registration',
            new_name='allow_user_registration',
        ),

        # ── Step 9: Clean up Notification type choices (state only) ─────────────
        migrations.AlterField(
            model_name='notification',
            name='notif_type',
            field=models.CharField(
                choices=[
                    ('app_status', 'Application Status Changed'),
                    ('new_message', 'New Message'),
                    ('feed_post', 'New Feed Post'),
                    ('mention', 'Mentioned in Comment'),
                ],
                max_length=30,
            ),
        ),
    ]
