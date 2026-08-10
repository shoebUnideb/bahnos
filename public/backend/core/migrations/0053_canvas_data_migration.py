from django.db import migrations


def migrate_nodes_to_canvas(apps, schema_editor):
    Workspace = apps.get_model('core', 'Workspace')
    Project = apps.get_model('core', 'Project')
    CanvasFolder = apps.get_model('core', 'CanvasFolder')
    Canvas = apps.get_model('core', 'Canvas')
    WorkspaceNode = apps.get_model('core', 'WorkspaceNode')

    for workspace in Workspace.objects.all():
        nodes = WorkspaceNode.objects.filter(workspace=workspace)
        if not nodes.exists():
            continue
        project = Project.objects.create(
            workspace=workspace,
            name='Default Project',
            order=0,
        )
        folder = CanvasFolder.objects.create(
            project=project,
            name='General',
            order=0,
        )
        canvas = Canvas.objects.create(
            folder=folder,
            name='Main Canvas',
            order=0,
        )
        nodes.update(canvas=canvas)


def reverse_migrate(apps, schema_editor):
    pass  # non-reversible


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0052_canvas_add_structure'),
    ]

    operations = [
        migrations.RunPython(migrate_nodes_to_canvas, reverse_migrate),
    ]
