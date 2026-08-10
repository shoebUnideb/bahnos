from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ('opportunities', '0004_org_invite_token'),
    ]

    operations = [
        migrations.AddField(
            model_name='organization',
            name='category',
            field=models.ForeignKey(
                blank=True, null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name='organizations',
                to='opportunities.postingcategory',
            ),
        ),
        migrations.AddField(
            model_name='organization',
            name='cover_image',
            field=models.ImageField(blank=True, null=True, upload_to='org_covers/'),
        ),
        migrations.AddField(
            model_name='organization',
            name='is_featured',
            field=models.BooleanField(default=False),
        ),
    ]
