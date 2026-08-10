import uuid
from django.db import migrations, models


def populate_share_tokens(apps, schema_editor):
    WorkspaceResource = apps.get_model('core', 'WorkspaceResource')
    for resource in WorkspaceResource.objects.all():
        resource.share_token = uuid.uuid4()
        resource.save(update_fields=['share_token'])


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0080_add_platform_settings'),
    ]

    operations = [
        migrations.AddField(
            model_name='workspaceresource',
            name='is_public',
            field=models.BooleanField(default=False, help_text='Allow public access via share link'),
        ),
        # Step 1: add without unique so we can populate per-row
        migrations.AddField(
            model_name='workspaceresource',
            name='share_token',
            field=models.UUIDField(default=uuid.uuid4, editable=False, null=True),
        ),
        # Step 2: fill each existing row with a unique UUID
        migrations.RunPython(populate_share_tokens, migrations.RunPython.noop),
        # Step 3: make non-null and unique now that every row has a distinct value
        migrations.AlterField(
            model_name='workspaceresource',
            name='share_token',
            field=models.UUIDField(default=uuid.uuid4, editable=False, unique=True),
        ),
        migrations.AlterField(
            model_name='notification',
            name='notif_type',
            field=models.CharField(
                choices=[
                    ('step_submitted', 'Step Submitted'),
                    ('step_reviewed', 'Step Reviewed'),
                    ('app_status', 'Application Status Changed'),
                    ('ws_request', 'Workspace Join Request'),
                    ('ws_approved', 'Workspace Request Approved'),
                    ('ws_rejected', 'Workspace Request Rejected'),
                    ('ws_invite', 'Workspace Invitation'),
                    ('mentor_invite', 'Workspace Mentor Invite'),
                    ('new_message', 'New Message'),
                    ('feed_post', 'New Feed Post'),
                    ('session', 'Session Booked'),
                    ('deadline', 'Deadline Reminder'),
                    ('task_reminder', 'Personal Task Reminder'),
                    ('mention', 'Mentioned in Comment'),
                    ('peer_review_assigned', 'Peer Review Assigned'),
                    ('resource_shared', 'Resource Shared'),
                ],
                max_length=30,
            ),
        ),
    ]
