from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0065_node_parent_set_null'),
    ]

    operations = [
        migrations.CreateModel(
            name='NodeStatus',
            fields=[
                ('id',         models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('slug',       models.CharField(max_length=100)),
                ('name',       models.CharField(max_length=100)),
                ('color',      models.CharField(default='#6B7280', max_length=7)),
                ('category',   models.CharField(choices=[('todo', 'To Do'), ('in_progress', 'In Progress'), ('done', 'Done')], default='todo', max_length=20)),
                ('order',      models.PositiveIntegerField(default=0)),
                ('is_default', models.BooleanField(default=False)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('workspace',  models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='node_statuses', to='core.workspace')),
                ('canvas',     models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='custom_statuses', to='core.canvas')),
            ],
            options={
                'ordering': ['order', 'id'],
            },
        ),
        migrations.AddConstraint(
            model_name='nodestatus',
            constraint=models.UniqueConstraint(fields=['workspace', 'slug'], name='unique_workspace_status_slug'),
        ),
    ]
