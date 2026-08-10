from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0083_alter_assignment_assigned_by_alter_auditlog_actor_and_more'),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        # Extend post_type max_length and add opportunity choice
        migrations.AlterField(
            model_name='post',
            name='post_type',
            field=models.CharField(
                choices=[('general', 'General'), ('event', 'Event'), ('opportunity', 'Opportunity')],
                default='general',
                max_length=20,
            ),
        ),
        # Deadline field for opportunity posts
        migrations.AddField(
            model_name='post',
            name='opp_deadline',
            field=models.DateField(blank=True, null=True),
        ),
        # Application fields table
        migrations.CreateModel(
            name='PostOpportunityField',
            fields=[
                ('id',         models.BigAutoField(auto_created=True, primary_key=True, serialize=False)),
                ('label',      models.CharField(max_length=200)),
                ('field_type', models.CharField(
                    choices=[('text', 'Short text'), ('textarea', 'Long text'), ('url', 'URL'), ('select', 'Single select')],
                    default='text', max_length=20,
                )),
                ('options',  models.JSONField(blank=True, default=list)),
                ('required', models.BooleanField(default=True)),
                ('order',    models.PositiveIntegerField(default=0)),
                ('post',     models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='opp_fields', to='core.post')),
            ],
            options={'ordering': ['order']},
        ),
        # Applications table
        migrations.CreateModel(
            name='PostOpportunityApplication',
            fields=[
                ('id',         models.BigAutoField(auto_created=True, primary_key=True, serialize=False)),
                ('status',     models.CharField(
                    choices=[('pending', 'Pending'), ('shortlisted', 'Shortlisted'), ('accepted', 'Accepted'), ('rejected', 'Rejected')],
                    default='pending', max_length=20,
                )),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('post',       models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='opp_applications', to='core.post')),
                ('applicant',  models.ForeignKey(
                    db_constraint=False,
                    on_delete=django.db.models.deletion.CASCADE,
                    related_name='opp_post_applications',
                    to=settings.AUTH_USER_MODEL,
                )),
            ],
            options={'ordering': ['-created_at'], 'unique_together': {('post', 'applicant')}},
        ),
        # Answers table
        migrations.CreateModel(
            name='PostOpportunityAnswer',
            fields=[
                ('id',          models.BigAutoField(auto_created=True, primary_key=True, serialize=False)),
                ('value',       models.TextField()),
                ('application', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='answers', to='core.postopportunityapplication')),
                ('field',       models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, to='core.postopportunityfield')),
            ],
        ),
    ]
