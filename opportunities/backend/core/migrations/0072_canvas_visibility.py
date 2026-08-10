from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0071_workspacementor_requested_status'),
    ]

    operations = [
        migrations.AddField(
            model_name='project',
            name='visibility',
            field=models.CharField(
                max_length=10,
                choices=[('everyone', 'Everyone'), ('staff', 'Private (staff)'), ('owner', 'Owner only')],
                default='everyone',
            ),
        ),
        migrations.AddField(
            model_name='canvas',
            name='visibility',
            field=models.CharField(
                max_length=10,
                choices=[('inherit', 'Inherit'), ('everyone', 'Everyone'), ('staff', 'Private (staff)'), ('owner', 'Owner only')],
                default='inherit',
            ),
        ),
        migrations.AddField(
            model_name='workspacenode',
            name='visibility',
            field=models.CharField(
                max_length=10,
                choices=[('inherit', 'Inherit'), ('everyone', 'Everyone'), ('staff', 'Private (staff)'), ('owner', 'Owner only')],
                default='inherit',
            ),
        ),
    ]
