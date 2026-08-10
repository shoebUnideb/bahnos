from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0072_canvas_visibility'),
    ]

    operations = [
        migrations.AddField(
            model_name='project',
            name='visibility_set_by_owner',
            field=models.BooleanField(default=False),
        ),
        migrations.AddField(
            model_name='canvas',
            name='visibility_set_by_owner',
            field=models.BooleanField(default=False),
        ),
        migrations.AddField(
            model_name='workspacenode',
            name='visibility_set_by_owner',
            field=models.BooleanField(default=False),
        ),
    ]
