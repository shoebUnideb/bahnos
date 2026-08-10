import asyncio
import json
import logging
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async

logger = logging.getLogger(__name__)


# ── DB helpers ─────────────────────────────────────────────────────────────

@database_sync_to_async
def _can_access_workspace(user, workspace_pk):
    from .models import Workspace, WorkspaceMembership, WorkspaceMentor
    try:
        ws = Workspace.objects.select_related('mentor__user').get(pk=workspace_pk)
    except Workspace.DoesNotExist:
        return False
    if user.role in ('superadmin',):
        return True
    if ws.mentor.user_id == user.id:
        return True
    if WorkspaceMentor.objects.filter(workspace=ws, mentor__user=user).exists():
        return True
    return WorkspaceMembership.objects.filter(
        workspace=ws, student__user=user, status='approved'
    ).exists()


@database_sync_to_async
def _save_channel_message(user, workspace_pk, channel_pk, body, message_type='message', reply_to_id=None):
    from .models import WorkspaceChatMessage, WorkspaceChatChannel, Workspace
    try:
        ws = Workspace.objects.get(pk=workspace_pk)
        ch = WorkspaceChatChannel.objects.get(pk=channel_pk, workspace=ws)
    except (Workspace.DoesNotExist, WorkspaceChatChannel.DoesNotExist):
        return None
    reply_to = None
    if reply_to_id:
        try:
            reply_to = WorkspaceChatMessage.objects.get(pk=reply_to_id)
        except WorkspaceChatMessage.DoesNotExist:
            pass
    msg = WorkspaceChatMessage.objects.create(
        workspace=ws,
        channel=ch,
        sender=user,
        body=body,
        message_type=message_type,
        reply_to=reply_to,
    )
    msg = WorkspaceChatMessage.objects.select_related(
        'sender__mentor_profile', 'sender__student_profile',
    ).get(pk=msg.pk)
    return _serialize_channel_msg(msg)


@database_sync_to_async
def _toggle_reaction(user, message_pk, emoji):
    from .models import WorkspaceChatMessage, WorkspaceChatReaction
    VALID = {c[0] for c in WorkspaceChatReaction.EMOJI_CHOICES}
    if emoji not in VALID:
        return None
    try:
        msg = WorkspaceChatMessage.objects.get(pk=message_pk)
    except WorkspaceChatMessage.DoesNotExist:
        return None
    existing = WorkspaceChatReaction.objects.filter(message=msg, user=user, emoji=emoji).first()
    if existing:
        existing.delete()
    else:
        WorkspaceChatReaction.objects.create(message=msg, user=user, emoji=emoji)
    reactions = list(
        WorkspaceChatReaction.objects.filter(message=msg).select_related('user')
    )
    return {
        'message_id': message_pk,
        'reactions': [
            {'id': r.id, 'emoji': r.emoji, 'user': {'id': r.user.id, 'username': r.user.username,
             'first_name': r.user.first_name, 'last_name': r.user.last_name}}
            for r in reactions
        ],
    }


def _get_user_pic(user):
    """Return relative profile picture URL for a user, or None."""
    try:
        mp = getattr(user, 'mentor_profile', None)
        if mp and mp.profile_picture:
            return mp.profile_picture.url
    except Exception:
        logger.debug('Failed to get mentor profile picture for user %s', user.id, exc_info=True)
    try:
        sp = getattr(user, 'student_profile', None)
        if sp and sp.profile_picture:
            return sp.profile_picture.url
    except Exception:
        logger.debug('Failed to get student profile picture for user %s', user.id, exc_info=True)
    return None


def _serialize_channel_msg(msg):
    sender = msg.sender
    reply_data = None
    if msg.reply_to_id:
        try:
            rt = msg.reply_to
            reply_data = {
                'id': rt.id,
                'body': rt.body[:80],
                'sender_name': (f"{rt.sender.first_name} {rt.sender.last_name}".strip()
                                or rt.sender.username),
            }
        except Exception:
            logger.debug('Failed to serialize reply_to %s for message %s', msg.reply_to_id, msg.id, exc_info=True)
    reactions = list(msg.reactions.select_related('user').all()) if msg.pk else []
    return {
        'id':           msg.id,
        'sender': {
            'id': sender.id, 'username': sender.username,
            'first_name': sender.first_name, 'last_name': sender.last_name,
            'role': sender.role,
            'profile_picture': _get_user_pic(sender),
        },
        'body':         msg.body,
        'attachment_url':  None,
        'attachment_name': None,
        'message_type': msg.message_type,
        'is_pinned':    msg.is_pinned,
        'reply_to':     reply_data,
        'reactions':    [
            {'id': r.id, 'emoji': r.emoji, 'user': {
                'id': r.user.id, 'username': r.user.username,
                'first_name': r.user.first_name, 'last_name': r.user.last_name,
            }} for r in reactions
        ],
        'created_at':   msg.created_at.isoformat(),
    }


@database_sync_to_async
def _save_dm_message(sender, workspace_pk, receiver_pk, body):
    from .models import WorkspaceDMMessage, Workspace
    from accounts.models import CustomUser
    try:
        ws = Workspace.objects.get(pk=workspace_pk)
        receiver = CustomUser.objects.select_related(
            'mentor_profile', 'student_profile'
        ).get(pk=receiver_pk)
    except (Workspace.DoesNotExist, CustomUser.DoesNotExist):
        return None
    # Re-fetch sender with profiles so _get_user_pic works
    sender_with_pic = CustomUser.objects.select_related(
        'mentor_profile', 'student_profile'
    ).get(pk=sender.pk)
    msg = WorkspaceDMMessage.objects.create(
        workspace=ws, sender=sender_with_pic, receiver=receiver, body=body,
    )
    return _serialize_dm_msg(msg)


def _serialize_dm_msg(msg):
    sender, receiver = msg.sender, msg.receiver
    return {
        'id': msg.id,
        'sender': {'id': sender.id, 'username': sender.username,
                   'first_name': sender.first_name, 'last_name': sender.last_name,
                   'profile_picture': _get_user_pic(sender)},
        'receiver': {'id': receiver.id, 'username': receiver.username,
                     'first_name': receiver.first_name, 'last_name': receiver.last_name,
                     'profile_picture': _get_user_pic(receiver)},
        'body': msg.body,
        'attachment_url': None,
        'created_at': msg.created_at.isoformat(),
        'is_read': msg.is_read,
    }


# ── Consumers ──────────────────────────────────────────────────────────────

class ChatConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        self.pk    = self.scope['url_route']['kwargs']['pk']
        self.cid   = self.scope['url_route']['kwargs']['cid']
        self.group = f'ws_wsch_{self.pk}_{self.cid}'
        user = self.scope['user']
        if not user.is_authenticated or not await _can_access_workspace(user, self.pk):
            await self.close()
            return
        await self.channel_layer.group_add(self.group, self.channel_name)
        await self.accept()

    async def disconnect(self, code):
        await self.channel_layer.group_discard(self.group, self.channel_name)

    async def receive(self, text_data):
        try:
            data = json.loads(text_data)
        except (json.JSONDecodeError, TypeError):
            logger.warning('ChatConsumer: invalid JSON from user %s in ws=%s ch=%s',
                           self.scope['user'].id, self.pk, self.cid)
            return
        event_type = data.get('type')
        user = self.scope['user']

        if event_type == 'message':
            body = (data.get('body') or '').strip()
            if not body:
                return
            msg = await _save_channel_message(
                user, self.pk, self.cid, body,
                data.get('message_type', 'message'),
                data.get('reply_to_id'),
            )
            if not msg:
                logger.warning('ChatConsumer: message save failed (ws=%s ch=%s user=%s)',
                               self.pk, self.cid, user.id)
                return
            await self.channel_layer.group_send(
                self.group, {'type': 'chat.message', 'payload': msg}
            )

        elif event_type == 'react':
            result = await _toggle_reaction(user, data.get('mid'), data.get('emoji'))
            if result:
                await self.channel_layer.group_send(
                    self.group, {'type': 'chat.reaction', 'payload': result}
                )

        elif event_type == 'typing':
            name = (f"{user.first_name} {user.last_name}".strip() or user.username)
            await self.channel_layer.group_send(
                self.group, {'type': 'chat.typing',
                             'payload': {'user_id': user.id, 'user_name': name}}
            )

    async def chat_message(self, event):
        await self.send(text_data=json.dumps({'type': 'message', 'data': event['payload']}))

    async def chat_reaction(self, event):
        await self.send(text_data=json.dumps({'type': 'reaction', 'data': event['payload']}))

    async def chat_typing(self, event):
        await self.send(text_data=json.dumps({'type': 'typing', 'data': event['payload']}))

    async def chat_broadcast(self, event):
        await self.send(text_data=json.dumps(event['payload']))


class DMConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        self.pk       = self.scope['url_route']['kwargs']['pk']
        self.other_id = int(self.scope['url_route']['kwargs']['user_id'])
        user = self.scope['user']
        if not user.is_authenticated or not await _can_access_workspace(user, self.pk):
            await self.close()
            return
        uid1, uid2 = sorted([user.id, self.other_id])
        self.group = f'ws_wsdm_{self.pk}_{uid1}_{uid2}'
        await self.channel_layer.group_add(self.group, self.channel_name)
        await self.accept()

    async def disconnect(self, code):
        await self.channel_layer.group_discard(self.group, self.channel_name)

    async def receive(self, text_data):
        try:
            data = json.loads(text_data)
        except (json.JSONDecodeError, TypeError):
            logger.warning('DMConsumer: invalid JSON from user %s in ws=%s',
                           self.scope['user'].id, self.pk)
            return
        if data.get('type') != 'message':
            return
        body = (data.get('body') or '').strip()
        if not body:
            return
        msg = await _save_dm_message(self.scope['user'], self.pk, self.other_id, body)
        if not msg:
            logger.warning('DMConsumer: DM save failed (ws=%s sender=%s receiver=%s)',
                           self.pk, self.scope['user'].id, self.other_id)
            return
        await self.channel_layer.group_send(
            self.group, {'type': 'dm.message', 'payload': msg}
        )

    async def dm_message(self, event):
        await self.send(text_data=json.dumps({'type': 'message', 'data': event['payload']}))

    async def dm_broadcast(self, event):
        await self.send(text_data=json.dumps(event['payload']))


# ── CanvasConsumer ────────────────────────────────────────────────────────────

# In-memory presence: { canvas_id: { channel_name: {user_id, name, avatar} } }
_canvas_presence: dict[int, dict[str, dict]] = {}


@database_sync_to_async
def _can_access_canvas(user, canvas_id):
    from .models import Canvas, WorkspaceMembership, WorkspaceMentor
    try:
        canvas = Canvas.objects.select_related(
            'folder__project__workspace__mentor__user'
        ).get(pk=canvas_id)
    except Canvas.DoesNotExist:
        return False
    ws = canvas.folder.project.workspace
    if user.role in ('superadmin',):
        return True
    if ws.mentor.user_id == user.id:
        return True
    if WorkspaceMentor.objects.filter(workspace=ws, mentor__user=user).exists():
        return True
    return WorkspaceMembership.objects.filter(
        workspace=ws, student__user=user, status='approved'
    ).exists()


@database_sync_to_async
def _get_canvas_nodes(canvas_id):
    from .models import WorkspaceNode
    from .serializers import WorkspaceNodeSerializer
    nodes = WorkspaceNode.objects.filter(canvas_id=canvas_id).select_related(
        'assignee', 'created_by', 'linked_task',
    ).prefetch_related('children')
    return WorkspaceNodeSerializer(nodes, many=True).data


@database_sync_to_async
def _canvas_create_node(canvas_id, user, data):
    from .models import WorkspaceNode, Canvas, WorkspaceNodeActivity, WorkspaceMentor, NodeStatus
    canvas = Canvas.objects.select_related('folder__project__workspace__mentor').get(pk=canvas_id)
    workspace = canvas.folder.project.workspace
    is_owner  = workspace.mentor.user_id == user.id
    is_mentor = (
        not is_owner and
        WorkspaceMentor.objects.filter(workspace=workspace, mentor__user=user).exists()
    )

    status_val = data.get('status', 'todo')
    valid_slugs = set(NodeStatus.objects.filter(workspace=workspace).values_list('slug', flat=True))
    if status_val not in valid_slugs:
        status_val = 'todo'

    parent_id = data.get('parent') or None
    if parent_id:
        try:
            parent_node = WorkspaceNode.objects.select_related('assignee').get(pk=parent_id, canvas=canvas)
            effective = parent_node.permission_override or canvas.permission_mode
            if effective == 'restricted':
                can_add = (
                    is_owner or is_mentor
                    or parent_node.created_by_id == user.id
                    or (parent_node.assignee_id is not None and parent_node.assignee_id == user.id)
                )
                if not can_add:
                    return None
        except WorkspaceNode.DoesNotExist:
            return None

    node = WorkspaceNode.objects.create(
        canvas=canvas,
        created_by=user,
        title=data.get('title', 'New Node'),
        description=data.get('description', ''),
        status=status_val,
        priority=data.get('priority', 'medium'),
        node_type=data.get('node_type', 'task'),
        assignee_id=data.get('assignee') or None,
        due_date=data.get('due_date') or None,
        effort_points=data.get('effort_points') or None,
        parent_id=data.get('parent') or None,
        linked_task_id=data.get('linked_task') or None,
        position_x=float(data.get('position_x', 0)),
        position_y=float(data.get('position_y', 0)),
        order=data.get('order', 0),
    )
    WorkspaceNodeActivity.objects.create(node=node, user=user, action='created')
    node = WorkspaceNode.objects.select_related(
        'assignee', 'created_by', 'linked_task',
    ).prefetch_related('children').get(pk=node.pk)
    from .serializers import WorkspaceNodeSerializer
    return WorkspaceNodeSerializer(node).data


@database_sync_to_async
def _canvas_update_node(canvas_id, node_id, user, changes):
    from .models import WorkspaceNode, WorkspaceNodeActivity, WorkspaceMentor, NodeStatus
    from .serializers import WorkspaceNodeSerializer
    try:
        node = WorkspaceNode.objects.select_related(
            'assignee', 'canvas__folder__project__workspace__mentor',
        ).get(pk=node_id, canvas_id=canvas_id)
    except WorkspaceNode.DoesNotExist:
        return None

    canvas    = node.canvas
    workspace = canvas.folder.project.workspace
    is_owner  = workspace.mentor.user_id == user.id
    is_mentor = (
        not is_owner and
        WorkspaceMentor.objects.filter(workspace=workspace, mentor__user=user).exists()
    )

    effective = node.permission_override or canvas.permission_mode
    can_edit_fields = (
        effective == 'open'
        or is_owner or is_mentor
        or node.created_by_id == user.id
        or (node.assignee_id is not None and node.assignee_id == user.id)
    )

    ALWAYS_ALLOWED   = {'status', 'position_x', 'position_y', 'order'}
    PERMISSION_FIELD = 'permission_override'
    RESTRICTED_FIELDS = {'title', 'description', 'assignee', 'node_type', 'priority', 'due_date', 'effort_points', 'parent'}

    if not can_edit_fields:
        changes = {k: v for k, v in changes.items() if k in ALWAYS_ALLOWED}

    if 'status' in changes:
        valid_slugs = set(NodeStatus.objects.filter(workspace=workspace).values_list('slug', flat=True))
        if changes['status'] not in valid_slugs:
            changes['status'] = 'todo'

    if PERMISSION_FIELD in changes:
        can_set_perm = is_owner or is_mentor or node.created_by_id == user.id
        if not can_set_perm:
            changes.pop(PERMISSION_FIELD)

    if not changes:
        return WorkspaceNodeSerializer(node).data

    _TRACKED = {'status', 'assignee', 'title', 'priority', 'node_type', 'due_date', 'effort_points'}
    allowed = ['title', 'description', 'status', 'priority', 'node_type',
               'assignee', 'due_date', 'effort_points', 'parent', 'position_x', 'position_y', 'order',
               'permission_override']

    activity_entries = []
    for field in allowed:
        if field not in changes:
            continue
        val = changes[field]
        if field in _TRACKED:
            if field == 'assignee':
                old_val = node.assignee.get_full_name() if node.assignee else ''
            else:
                old_val = str(getattr(node, field) or '')
            new_val = str(val or '')
            if old_val != new_val:
                activity_entries.append(
                    WorkspaceNodeActivity(node=node, user=user, action='updated',
                                         field_name=field, old_value=old_val, new_value=new_val)
                )
        if field in ('assignee', 'parent'):
            setattr(node, f'{field}_id', val or None)
        elif field in ('position_x', 'position_y'):
            setattr(node, field, float(val))
        else:
            setattr(node, field, val)

    node.save()
    if activity_entries:
        WorkspaceNodeActivity.objects.bulk_create(activity_entries)
    node.refresh_from_db()
    node = WorkspaceNode.objects.select_related(
        'assignee', 'created_by', 'linked_task',
    ).prefetch_related('children').get(pk=node.pk)
    return WorkspaceNodeSerializer(node).data


@database_sync_to_async
def _canvas_delete_node(canvas_id, node_id, user):
    from .models import WorkspaceNode, WorkspaceNodeActivity
    try:
        node = WorkspaceNode.objects.select_related(
            'canvas__folder__project__workspace__mentor'
        ).get(pk=node_id, canvas_id=canvas_id)
        workspace_owner_user_id = node.canvas.folder.project.workspace.mentor.user_id
        if node.created_by_id != user.id and workspace_owner_user_id != user.id:
            return False
        WorkspaceNodeActivity.objects.filter(node=node).delete()
        node.delete()
        return True
    except WorkspaceNode.DoesNotExist:
        return False
    except Exception:
        return False


class CanvasConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        self.canvas_id = int(self.scope['url_route']['kwargs']['canvas_id'])
        self.group_name = f'canvas_{self.canvas_id}'
        user = self.scope.get('user')

        if not user or not user.is_authenticated:
            await self.close()
            return

        can_access = await _can_access_canvas(user, self.canvas_id)
        if not can_access:
            await self.close()
            return

        self.user = user
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()

        # Track presence
        _canvas_presence.setdefault(self.canvas_id, {})[self.channel_name] = {
            'user_id': user.id,
            'name': user.get_full_name() or user.username,
            'avatar': None,
            'cursor_x': 0,
            'cursor_y': 0,
        }

        # Send initial node state to just this client
        nodes = await _get_canvas_nodes(self.canvas_id)
        await self.send(text_data=json.dumps({'type': 'initial_state', 'nodes': list(nodes)}))

        # Broadcast updated presence to everyone
        await self._broadcast_presence()

        # Keep this consumer's Redis channel alive so BLPOP never idles out
        self._keepalive_task = asyncio.create_task(self._keepalive())

    async def _keepalive(self):
        while True:
            await asyncio.sleep(30)
            try:
                await self.channel_layer.send(self.channel_name, {'type': 'canvas.ping'})
            except Exception:
                break

    async def disconnect(self, code):
        if hasattr(self, '_keepalive_task'):
            self._keepalive_task.cancel()
        _canvas_presence.get(self.canvas_id, {}).pop(self.channel_name, None)
        await self.channel_layer.group_discard(self.group_name, self.channel_name)
        await self._broadcast_presence()

    async def receive(self, text_data):
        try:
            msg = json.loads(text_data)
        except json.JSONDecodeError:
            return

        msg_type = msg.get('type')
        data     = msg.get('data', {})

        if msg_type == 'node_create':
            node = await _canvas_create_node(self.canvas_id, self.user, data)
            if node:
                await self.channel_layer.group_send(self.group_name, {
                    'type': 'canvas_node_created',
                    'node': dict(node),
                })

        elif msg_type == 'node_update':
            node_id = data.pop('id', None)
            if node_id:
                node = await _canvas_update_node(self.canvas_id, node_id, self.user, data)
                if node:
                    await self.channel_layer.group_send(self.group_name, {
                        'type': 'canvas_node_updated',
                        'node': dict(node),
                    })

        elif msg_type == 'node_delete':
            node_id = data.get('id')
            if node_id:
                ok = await _canvas_delete_node(self.canvas_id, node_id, self.user)
                if ok:
                    await self.channel_layer.group_send(self.group_name, {
                        'type': 'canvas_node_deleted',
                        'node_id': node_id,
                    })

        elif msg_type == 'cursor_move':
            presence = _canvas_presence.get(self.canvas_id, {}).get(self.channel_name)
            if presence:
                presence['cursor_x'] = data.get('x', 0)
                presence['cursor_y'] = data.get('y', 0)
            await self._broadcast_presence()

    async def _broadcast_presence(self):
        users = list(_canvas_presence.get(self.canvas_id, {}).values())
        await self.channel_layer.group_send(self.group_name, {
            'type': 'canvas_presence',
            'users': users,
        })

    # ── group_send handlers ──────────────────────────────────────────────────

    async def canvas_node_created(self, event):
        await self.send(text_data=json.dumps({'type': 'node_created', 'node': event['node']}))

    async def canvas_node_updated(self, event):
        await self.send(text_data=json.dumps({'type': 'node_updated', 'node': event['node']}))

    async def canvas_node_deleted(self, event):
        await self.send(text_data=json.dumps({'type': 'node_deleted', 'node_id': event['node_id']}))

    async def canvas_presence(self, event):
        await self.send(text_data=json.dumps({'type': 'presence', 'users': event['users']}))

    async def canvas_ping(self, event):
        pass  # keepalive — just consume the message, nothing sent to client
