from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0073_visibility_owner_lock'),
    ]

    operations = [
        migrations.RenameField(
            model_name='project',
            old_name='visibility_set_by_owner',
            new_name='visibility_locked',
        ),
        migrations.RenameField(
            model_name='canvas',
            old_name='visibility_set_by_owner',
            new_name='visibility_locked',
        ),
        migrations.RenameField(
            model_name='workspacenode',
            old_name='visibility_set_by_owner',
            new_name='visibility_locked',
        ),
    ]
