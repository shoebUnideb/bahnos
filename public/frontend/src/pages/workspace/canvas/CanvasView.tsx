import { useCallback, useMemo, useEffect, useState } from 'react';
import {
  ReactFlow, Background,
  useNodesState, useEdgesState, addEdge,
  useReactFlow, ReactFlowProvider, MarkerType,
  type Node, type Edge, type Connection, type Viewport,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import * as dagre from '@dagrejs/dagre';
import { LayoutTemplate, ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';
import { CanvasNode } from './CanvasNode';
import type { WorkspaceNode } from '../../../types/canvas';

const NODE_TYPES = { workspaceNode: CanvasNode };

const NODE_W = 190;
const NODE_H = 90;

function toFlowNodes(nodes: WorkspaceNode[]): Node[] {
  return nodes.map(n => ({
    id:       String(n.id),
    type:     'workspaceNode',
    position: { x: n.position_x, y: n.position_y },
    data:     { node: n },
  }));
}

const EDGE_STYLE = { stroke: '#94a3b8', strokeWidth: 1.5 };
const EDGE_MARKER = { type: MarkerType.ArrowClosed, width: 10, height: 10, color: '#94a3b8' };

function toFlowEdges(nodes: WorkspaceNode[]): Edge[] {
  return nodes
    .filter(n => n.parent != null)
    .map(n => ({
      id:        `e${n.parent}-${n.id}`,
      source:    String(n.parent),
      target:    String(n.id),
      type:      'smoothstep',
      style:     EDGE_STYLE,
      markerEnd: EDGE_MARKER,
    }));
}

function runDagreLayout(nodes: WorkspaceNode[]): Map<number, { x: number; y: number }> {
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: 'TB', ranksep: 80, nodesep: 40 });
  nodes.forEach(n => g.setNode(String(n.id), { width: NODE_W, height: NODE_H }));
  nodes.filter(n => n.parent != null).forEach(n =>
    g.setEdge(String(n.parent), String(n.id))
  );
  dagre.layout(g);
  const positions = new Map<number, { x: number; y: number }>();
  nodes.forEach(n => {
    const pos = g.node(String(n.id));
    positions.set(n.id, { x: pos.x - NODE_W / 2, y: pos.y - NODE_H / 2 });
  });
  return positions;
}

interface Props {
  nodes: WorkspaceNode[];
  onNodeClick: (node: WorkspaceNode) => void;
  onNodeMoved: (nodeId: number, x: number, y: number) => void;
  onPaneDoubleClick: (position: { x: number; y: number }) => void;
  onEdgeConnect?: (childId: number, parentId: number) => void;
}


function CanvasInner({ nodes, onNodeClick, onNodeMoved, onPaneDoubleClick, onEdgeConnect }: Props) {
  const { zoomIn, zoomOut, fitView } = useReactFlow();
  const [zoom, setZoom] = useState(1);

  const flowNodes = useMemo(() => toFlowNodes(nodes), [nodes]);
  const flowEdges = useMemo(() => toFlowEdges(nodes), [nodes]);

  const [rfNodes, setRfNodes, onNodesChange] = useNodesState(flowNodes);
  const [rfEdges, setRfEdges, onEdgesChange] = useEdgesState(flowEdges);

  useEffect(() => {
    setRfNodes(toFlowNodes(nodes));
    setRfEdges(toFlowEdges(nodes));
  }, [nodes, setRfNodes, setRfEdges]);

  const onConnect = useCallback((conn: Connection) => {
    // source = parent node (bottom handle), target = child node (top handle)
    if (conn.source && conn.target) {
      onEdgeConnect?.(Number(conn.target), Number(conn.source));
    }
    setRfEdges(eds => addEdge({ ...conn, type: 'smoothstep', style: EDGE_STYLE, markerEnd: EDGE_MARKER }, eds));
  }, [setRfEdges, onEdgeConnect]);

  const handleNodeDragStop = useCallback((_: React.MouseEvent | React.TouchEvent, rfNode: Node) => {
    onNodeMoved(Number(rfNode.id), rfNode.position.x, rfNode.position.y);
  }, [onNodeMoved]);

  const handleNodeClick = useCallback((_: React.MouseEvent, rfNode: Node) => {
    const node = nodes.find(n => String(n.id) === rfNode.id);
    if (node) onNodeClick(node);
  }, [nodes, onNodeClick]);

  const handlePaneDblClick = useCallback((e: React.MouseEvent) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    onPaneDoubleClick({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  }, [onPaneDoubleClick]);

  const handleAutoLayout = useCallback(() => {
    const positions = runDagreLayout(nodes);
    setRfNodes(prev => prev.map(n => {
      const pos = positions.get(Number(n.id));
      if (pos) { onNodeMoved(Number(n.id), pos.x, pos.y); return { ...n, position: pos }; }
      return n;
    }));
  }, [nodes, setRfNodes, onNodeMoved]);

  const handleViewportChange = useCallback((vp: Viewport) => {
    setZoom(vp.zoom);
  }, []);

  return (
    <div className="relative w-full h-full bg-[#fafafa]">
      <ReactFlow
        nodes={rfNodes}
        edges={rfEdges}
        nodeTypes={NODE_TYPES}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onNodeDragStop={handleNodeDragStop}
        onNodeClick={handleNodeClick}
        onDoubleClick={handlePaneDblClick}
        onViewportChange={handleViewportChange}
        connectionLineStyle={{ stroke: '#94a3b8', strokeWidth: 1.5 }}
        fitView
        fitViewOptions={{ padding: 0.3 }}
        minZoom={0.15}
        maxZoom={2.5}
        deleteKeyCode={null}
      >
        <Background color="#d4d4d8" gap={24} size={1.5} />
      </ReactFlow>

      {/* Bottom toolbar — centered */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 flex items-center gap-0.5 bg-white border border-gray-200 rounded-2xl shadow-lg px-2 py-1.5 select-none">
        <button
          onClick={handleAutoLayout}
          title="Auto-arrange nodes"
          className="flex items-center gap-1.5 h-7 px-2.5 text-[11px] font-medium text-gray-600 hover:bg-gray-100 rounded-xl transition-colors"
        >
          <LayoutTemplate size={13} />
          <span>Arrange</span>
        </button>

        <div className="w-px h-4 bg-gray-200 mx-1" />

        <button
          onClick={() => zoomOut({ duration: 200 })}
          title="Zoom out"
          className="w-7 h-7 flex items-center justify-center text-gray-500 hover:bg-gray-100 rounded-lg transition-colors"
        >
          <ZoomOut size={13} />
        </button>

        <span className="text-[11px] font-mono text-gray-600 w-10 text-center tabular-nums">
          {Math.round(zoom * 100)}%
        </span>

        <button
          onClick={() => zoomIn({ duration: 200 })}
          title="Zoom in"
          className="w-7 h-7 flex items-center justify-center text-gray-500 hover:bg-gray-100 rounded-lg transition-colors"
        >
          <ZoomIn size={13} />
        </button>

        <div className="w-px h-4 bg-gray-200 mx-1" />

        <button
          onClick={() => fitView({ duration: 400, padding: 0.3 })}
          title="Fit all nodes in view"
          className="w-7 h-7 flex items-center justify-center text-gray-500 hover:bg-gray-100 rounded-lg transition-colors"
        >
          <Maximize2 size={13} />
        </button>
      </div>
    </div>
  );
}

export function CanvasView(props: Props) {
  return (
    <ReactFlowProvider>
      <CanvasInner {...props} />
    </ReactFlowProvider>
  );
}
