import * as React from 'react';
import { Maximize2, Pause, Play, RefreshCw } from 'lucide-react';
import { DataSet } from 'vis-data';
import { Network } from 'vis-network';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ErrorState, LoadingState, PageHeader } from '@/components/ui/state-blocks';
import { api, ApiError } from '@/services/api';
import type { GraphResponseData, SubjectItem, VisGraphNode } from '@/types/api';

export function NetworkPage() {
  const [subjects, setSubjects] = React.useState<SubjectItem[]>([]);
  const [graphType, setGraphType] = React.useState<'directed' | 'general'>('directed');
  const [subjectFilter, setSubjectFilter] = React.useState('ALL');
  const [threshold, setThreshold] = React.useState(0.4);
  const [physicsEnabled, setPhysicsEnabled] = React.useState(true);

  const [graphData, setGraphData] = React.useState<GraphResponseData | null>(null);
  const [selectedNode, setSelectedNode] = React.useState<VisGraphNode['student_profile'] | null>(
    null
  );
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const networkRef = React.useRef<Network | null>(null);

  const loadGraph = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getGraph({
        type: graphType,
        subject: subjectFilter,
        threshold,
      });
      setGraphData(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load network graph.');
    } finally {
      setLoading(false);
    }
  }, [graphType, subjectFilter, threshold]);

  React.useEffect(() => {
    api.getSubjects().then(setSubjects).catch(() => {});
  }, []);

  React.useEffect(() => {
    loadGraph();
  }, [loadGraph]);

  // Render Vis.js network whenever graphData changes
  React.useEffect(() => {
    if (!containerRef.current || !graphData) return;

    if (networkRef.current) {
      networkRef.current.destroy();
      networkRef.current = null;
    }

    const nodes = new DataSet(
      graphData.nodes.map((n) => ({
        ...n,
        title: undefined, // Keep canvas clean; full details appear in the accessible inspector panel
        font: { color: '#0f172a', size: 12, face: 'Inter, sans-serif' },
      }))
    );

    const edges = new DataSet(
      graphData.edges.map((e, idx) => ({
        id: `edge-${idx}`,
        ...e,
        title: undefined,
        color: {
          color: graphType === 'directed' ? 'rgba(67, 56, 202, 0.35)' : 'rgba(15, 118, 110, 0.35)',
          highlight: '#4338ca',
          hover: '#4338ca',
        },
        font: e.label ? { size: 10, color: '#475569', align: 'middle' } : undefined,
      }))
    );

    const instance = new Network(
      containerRef.current,
      { nodes, edges },
      {
        nodes: {
          shape: 'dot',
          shadow: false,
        },
        edges: {
          smooth: { enabled: true, type: 'curvedCW', roundness: 0.14 },
          arrows: {
            to: { enabled: graphType === 'directed', scaleFactor: 0.65 },
          },
        },
        physics: {
          enabled: physicsEnabled,
          barnesHut: {
            gravitationalConstant: -2600,
            centralGravity: 0.25,
            springLength: 120,
            springConstant: 0.04,
            damping: 0.09,
          },
          stabilization: { iterations: 120 },
        },
        interaction: {
          hover: true,
          zoomView: true,
          dragView: true,
          navigationButtons: false,
        },
      }
    );

    instance.on('click', (params) => {
      if (params.nodes && params.nodes.length > 0) {
        const nodeId = String(params.nodes[0]);
        const match = graphData.nodes.find((n) => n.id === nodeId);
        setSelectedNode(match?.student_profile ?? null);
      }
    });

    networkRef.current = instance;

    return () => {
      instance.destroy();
      networkRef.current = null;
    };
  }, [graphData, graphType, physicsEnabled]);

  const handleTogglePhysics = () => {
    const next = !physicsEnabled;
    setPhysicsEnabled(next);
    networkRef.current?.setOptions({ physics: { enabled: next } });
  };

  const handleFit = () => {
    networkRef.current?.fit({ animation: true });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Peer network"
        subtitle="Interactive visualization of directed tutoring demand and undirected peer collaboration communities."
        action={
          <Button variant="outline" onClick={loadGraph} disabled={loading}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh graph
          </Button>
        }
      />

      {/* Graph Controls */}
      <Card>
        <CardContent className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="net-type" className="block text-xs font-medium text-slate-700">
              Graph view
            </label>
            <select
              id="net-type"
              value={graphType}
              onChange={(e) => setGraphType(e.target.value as 'directed' | 'general')}
              className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="directed">Directed tutoring (Learner to Helper)</option>
              <option value="general">Collaboration (Communities & Bridges)</option>
            </select>
          </div>

          <div>
            <label htmlFor="net-subject" className="block text-xs font-medium text-slate-700">
              Subject filter {graphType === 'general' ? '(directed only)' : ''}
            </label>
            <select
              id="net-subject"
              disabled={graphType === 'general'}
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm disabled:bg-slate-100 disabled:text-slate-400"
            >
              <option value="ALL">All subjects</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.id})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="net-threshold" className="block text-xs font-medium text-slate-700">
              Min edge weight: <span className="font-mono">{threshold.toFixed(2)}</span>
            </label>
            <input
              id="net-threshold"
              type="range"
              min="0.20"
              max="0.80"
              step="0.05"
              disabled={graphType === 'general'}
              value={threshold}
              onChange={(e) => setThreshold(parseFloat(e.target.value))}
              className="mt-2.5 w-full accent-indigo-700 disabled:opacity-40"
            />
          </div>

          <div className="flex items-end gap-2">
            <Button variant="outline" size="sm" onClick={handleTogglePhysics} className="flex-1">
              {physicsEnabled ? (
                <>
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  Pause physics
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  Resume physics
                </>
              )}
            </Button>
            <Button variant="outline" size="sm" onClick={handleFit}>
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              Fit
            </Button>
          </div>
        </CardContent>
      </Card>

      {error ? (
        <ErrorState message={error} onRetry={loadGraph} />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Interactive Canvas */}
          <Card className="lg:col-span-8">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
              <div>
                <CardTitle>
                  {graphType === 'directed'
                    ? 'Directed tutoring graph'
                    : 'Undirected collaboration graph'}
                </CardTitle>
                <CardDescription>
                  Click any student node to inspect strengths, learning needs, and bridge status.
                </CardDescription>
              </div>
              {graphData ? (
                <div className="flex items-center gap-2 text-xs">
                  <Badge variant="neutral">{graphData.stats.node_count} nodes</Badge>
                  <Badge variant="primary">{graphData.stats.edge_count} edges</Badge>
                  <Badge variant="neutral">Density {graphData.stats.density}</Badge>
                </div>
              ) : null}
            </CardHeader>
            <CardContent>
              {loading ? (
                <LoadingState message="Building network visualization..." />
              ) : (
                <div
                  ref={containerRef}
                  aria-label="Interactive student network graph"
                  className="h-[420px] sm:h-[520px] w-full rounded-lg border border-slate-200 bg-slate-50/70"
                />
              )}
              <p className="mt-3 text-xs text-slate-500">
                Node colors represent detected Louvain communities. Larger nodes with rose borders
                indicate top betweenness-centrality bridge connectors. Drag to pan, scroll to zoom.
              </p>
            </CardContent>
          </Card>

          {/* Node Inspector */}
          <Card className="lg:col-span-4">
            <CardHeader>
              <CardTitle>Student inspector</CardTitle>
              <CardDescription>
                Select a node in the graph to view its profile and subject scores.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!selectedNode ? (
                <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
                  No node selected. Click a student circle in the network canvas to inspect details.
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <p className="font-semibold text-slate-900">{selectedNode.name}</p>
                      <p className="text-xs text-slate-500">
                        {selectedNode.id} &middot; {selectedNode.batch}
                      </p>
                    </div>
                    {selectedNode.is_bridge ? (
                      <Badge variant="need">Bridge connector</Badge>
                    ) : null}
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div className="rounded-lg bg-slate-50 p-2.5">
                      <p className="text-xs text-slate-500">Avg skill</p>
                      <p className="font-mono font-semibold text-slate-900">
                        {selectedNode.avg_skill.toFixed(1)} / 10
                      </p>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-2.5">
                      <p className="text-xs text-slate-500">Peer rating</p>
                      <p className="font-mono font-semibold text-slate-900">
                        {selectedNode.past_rating.toFixed(1)} / 5.0
                      </p>
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-semibold uppercase text-emerald-700">
                      Strengths
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {Object.entries(selectedNode.skills).length > 0 ? (
                        Object.entries(selectedNode.skills).map(([sub, val]) => (
                          <Badge key={sub} variant={val >= 7.5 ? 'strength' : 'neutral'}>
                            {sub}: {Number(val).toFixed(1)}
                          </Badge>
                        ))
                      ) : (
                        <span className="text-xs text-slate-400">None declared</span>
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-semibold uppercase text-rose-700">
                      Learning needs
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {Object.entries(selectedNode.needs).length > 0 ? (
                        Object.entries(selectedNode.needs).map(([sub, val]) => (
                          <Badge key={sub} variant="need">
                            {sub} ({Number(val).toFixed(1)})
                          </Badge>
                        ))
                      ) : (
                        <span className="text-xs text-slate-400">None declared</span>
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-semibold uppercase text-slate-500">Availability</p>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {selectedNode.availability.map((slot) => (
                        <Badge key={slot} variant="neutral">
                          {slot}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
