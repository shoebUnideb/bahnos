from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('opportunities', '0003_org_application_no_auth'),
    ]

    operations = [
        migrations.AddField(
            model_name='orgapplicationsubmission',
            name='invite_token',
            field=models.UUIDField(blank=True, null=True, unique=True),
        ),
        migrations.AddField(
            model_name='orgapplicationsubmission',
            name='invite_used',
            field=models.BooleanField(default=False),
        ),
    ]
