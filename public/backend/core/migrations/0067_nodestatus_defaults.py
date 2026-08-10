from django.db import migrations

DEFAULT_STATUSES = [
    ('todo',           'To Do',           '#6B7280', 'todo',        0,  True),
    ('backlog',        'Backlog',          '#9CA3AF', 'todo',        1,  False),
    ('open',           'Open',            '#64748B', 'todo',        2,  False),
    ('ready',          'Ready',           '#3B82F6', 'todo',        3,  False),
    ('in_progress',    'In Progress',     '#2563EB', 'in_progress', 4,  True),
    ('in_development', 'In Development',  '#4F46E5', 'in_progress', 5,  False),
    ('in_review',      'In Review',       '#7C3AED', 'in_progress', 6,  False),
    ('testing',        'Testing',         '#F59E0B', 'in_progress', 7,  False),
    ('blocked',        'Blocked',         '#EF4444', 'in_progress', 8,  True),
    ('done',           'Done',            '#10B981', 'done',        9,  True),
    ('closed',         'Closed',          '#059669', 'done',        10, False),
    ('resolved',       'Resolved',        '#10B981', 'done',        11, False),
    ('wont_fix',       "Won't Fix",       '#6B7280', 'done',        12, False),
]


def seed_statuses(apps, schema_editor):
    Workspace = apps.get_model('core', 'Workspace')
    NodeStatus = apps.get_model('core', 'NodeStatus')
    for workspace in Workspace.objects.all():
        for slug, name, color, category, order, is_default in DEFAULT_STATUSES:
            NodeStatus.objects.get_or_create(
                workspace=workspace,
                slug=slug,
                defaults=dict(name=name, color=color, category=category, order=order, is_default=is_default),
            )


def remove_statuses(apps, schema_editor):
    NodeStatus = apps.get_model('core', 'NodeStatus')
    NodeStatus.objects.filter(slug__in=[s[0] for s in DEFAULT_STATUSES]).delete()


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0066_nodestatus'),
    ]

    operations = [
        migrations.RunPython(seed_statuses, remove_statuses),
    ]
