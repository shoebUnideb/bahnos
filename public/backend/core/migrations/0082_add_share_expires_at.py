from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0081_add_resource_sharing'),
    ]

    operations = [
        migrations.AddField(
            model_name='workspaceresource',
            name='share_expires_at',
            field=models.DateTimeField(blank=True, null=True, help_text='UTC datetime after which the public link is disabled'),
        ),
    ]
