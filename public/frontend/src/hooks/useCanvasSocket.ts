import { useEffect, useRef, useCallback } from 'react';
import { tokens } from '../api/apiClient';
import type { WorkspaceNode, CanvasPresenceUser } from '../types/canvas';

interface UseCanvasSocketOptions {
  canvasId: number;
  onInitialState: (nodes: WorkspaceNode[]) => void;
  onNodeCreated:  (node: WorkspaceNode) => void;
  onNodeUpdated:  (node: WorkspaceNode) => void;
  onNodeDeleted:  (nodeId: number) => void;
  onPresence:     (users: CanvasPresenceUser[]) => void;
}

export function useCanvasSocket({
  canvasId,
  onInitialState,
  onNodeCreated,
  onNodeUpdated,
  onNodeDeleted,
  onPresence,
}: UseCanvasSocketOptions) {
  const wsRef        = useRef<WebSocket | null>(null);
  const reconnectRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef   = useRef(true);

  const send = useCallback((msg: object) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  }, []);

  const connect = useCallback(() => {
    if (!canvasId) return;
    const token = tokens.getAccess();
    const ws = new WebSocket(`/ws/canvas/${canvasId}/?token=${token}`);
    wsRef.current = ws;

    ws.onmessage = (e) => {
      if (wsRef.current !== ws) return; // stale connection, discard
      try {
        const msg = JSON.parse(e.data);
        if      (msg.type === 'initial_state')  onInitialState(msg.nodes);
        else if (msg.type === 'node_created')   onNodeCreated(msg.node);
        else if (msg.type === 'node_updated')   onNodeUpdated(msg.node);
        else if (msg.type === 'node_deleted')   onNodeDeleted(msg.node_id);
        else if (msg.type === 'presence')       onPresence(msg.users);
      } catch { /* ignore */ }
    };

    ws.onclose = () => {
      // wsRef.current !== ws means a newer connection already replaced this one
      if (mountedRef.current && wsRef.current === ws) {
        reconnectRef.current = setTimeout(connect, 3000);
      }
    };
  }, [canvasId, onInitialState, onNodeCreated, onNodeUpdated, onNodeDeleted, onPresence]);

  useEffect(() => {
    mountedRef.current = true;
    if (reconnectRef.current) clearTimeout(reconnectRef.current);
    wsRef.current?.close();
    wsRef.current = null;
    if (canvasId) connect();
    return () => {
      mountedRef.current = false;
      if (reconnectRef.current) clearTimeout(reconnectRef.current);
      wsRef.current?.close();
    };
  }, [connect, canvasId]);

  const sendCreate = useCallback((data: Partial<WorkspaceNode>) =>
    send({ type: 'node_create', data }), [send]);

  const sendUpdate = useCallback((id: number, changes: Partial<WorkspaceNode>) =>
    send({ type: 'node_update', data: { id, ...changes } }), [send]);

  const sendDelete = useCallback((id: number) =>
    send({ type: 'node_delete', data: { id } }), [send]);

  const sendCursor = useCallback((x: number, y: number) =>
    send({ type: 'cursor_move', data: { x, y } }), [send]);

  return { sendCreate, sendUpdate, sendDelete, sendCursor };
}
