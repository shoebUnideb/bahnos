from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0053_canvas_data_migration'),
    ]

    operations = [
        # Make canvas non-nullable
        migrations.AlterField(
            model_name='workspacenode',
            name='canvas',
            field=models.ForeignKey(
                on_delete=django.db.models.deletion.CASCADE,
                related_name='nodes',
                to='core.canvas',
            ),
        ),
        # Remove the old workspace FK
        migrations.RemoveField(
            model_name='workspacenode',
            name='workspace',
        ),
    ]
