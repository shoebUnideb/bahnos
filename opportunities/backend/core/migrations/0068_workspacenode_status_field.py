from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0067_nodestatus_defaults'),
    ]

    operations = [
        migrations.AlterField(
            model_name='workspacenode',
            name='status',
            field=models.CharField(default='todo', max_length=100),
        ),
    ]
