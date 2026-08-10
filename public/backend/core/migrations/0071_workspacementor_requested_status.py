from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0070_remove_onboarding_tables'),
    ]

    operations = [
        migrations.AlterField(
            model_name='workspacementor',
            name='status',
            field=models.CharField(
                choices=[('requested', 'Requested'), ('invited', 'Invited'), ('active', 'Active')],
                default='invited',
                max_length=20,
            ),
        ),
    ]
