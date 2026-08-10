from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ('opportunities', '0002_orgapplicationfield_orgapplicationsubmission_and_more'),
    ]

    operations = [
        migrations.RemoveField(
            model_name='orgapplicationsubmission',
            name='applicant',
        ),
        migrations.AddField(
            model_name='orgapplicationsubmission',
            name='applicant_name',
            field=models.CharField(default='', max_length=200),
            preserve_default=False,
        ),
        migrations.AddField(
            model_name='orgapplicationsubmission',
            name='applicant_email',
            field=models.EmailField(default='', max_length=254),
            preserve_default=False,
        ),
    ]
