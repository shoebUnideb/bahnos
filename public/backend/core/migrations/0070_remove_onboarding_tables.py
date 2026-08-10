from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0069_task_comment_reactions'),
    ]

    operations = [
        migrations.DeleteModel(
            name='WorkspaceOnboardingAnswer',
        ),
        migrations.DeleteModel(
            name='WorkspaceOnboardingQuestion',
        ),
    ]
