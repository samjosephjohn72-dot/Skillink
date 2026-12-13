import * as React from 'react';
import { Info, RefreshCw, ShieldAlert } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ErrorState, LoadingState, PageHeader } from '@/components/ui/state-blocks';
import { api, ApiError } from '@/services/api';
import type { BenchmarkResult, CentralityResult, SubjectItem } from '@/types/api';

export function InsightsPage() {
  const [subjects, setSubjects] = React.useState<SubjectItem[]>([]);
  const [benchmarkSubject, setBenchmarkSubject] = React.useState('OS');
  const [centrality, setCentrality] = React.useState<CentralityResult | null>(null);
  const [benchmark, setBenchmark] = React.useState<BenchmarkResult | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadInsights = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [centData, benchData] = await Promise.all([
        api.getCentrality(),
        api.getBenchmark(benchmarkSubject),
      ]);
      setCentrality(centData);
      setBenchmark(benchData);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load centrality and benchmarks.');
    } finally {
      setLoading(false);
    }
  }, [benchmarkSubject]);

  React.useEffect(() => {
    api
      .getSubjects()
      .then((subs) => {
        setSubjects(subs);
        if (subs.length > 0 && !subs.some((s) => s.id === 'OS')) {
          setBenchmarkSubject(subs[0].id);
        }
      })
      .catch(() => {});
  }, []);

  React.useEffect(() => {
    loadInsights();
  }, [loadInsights]);

  const benchmarkChartData = React.useMemo(() => {
    const methods = benchmark?.bipartite_benchmark?.methods;
    if (!methods) return [];
    return [
      {
        method: 'SkillLink',
        'Total Weight': methods.skilllink_graph.total_weight,
        'Coverage (%)': methods.skilllink_graph.coverage_rate,
      },
      {
        method: 'Greedy FCFS',
        'Total Weight': methods.greedy_fcfs.total_weight,
        'Coverage (%)': methods.greedy_fcfs.coverage_rate,
      },
      {
        method: 'Ad-Hoc',
        'Total Weight': methods.adhoc_manual.total_weight,
        'Coverage (%)': methods.adhoc_manual.coverage_rate,
      },
    ];
  }, [benchmark]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Network insights"
        subtitle="Centrality rankings, bridge connector resilience, and algorithmic benchmarks computed on the active cohort."
        action={
          <div className="flex items-center gap-2">
            <label htmlFor="insight-subject" className="text-xs font-medium text-slate-600">
              Benchmark subject:
            </label>
            <select
              id="insight-subject"
              value={benchmarkSubject}
              onChange={(e) => setBenchmarkSubject(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.id}
                </option>
              ))}
            </select>
            <Button variant="outline" onClick={loadInsights} disabled={loading}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh
            </Button>
          </div>
        }
      />

      <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-700" aria-hidden="true" />
        <p>
          All centrality and benchmark figures below are computed directly by the backend from the
          active cohort data (sample dataset or generated cohort), not external production logs.
        </p>
      </div>

      {loading ? (
        <LoadingState message="Analyzing centrality and baseline benchmarks..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadInsights} />
      ) : (
        <>
          {/* Centrality Top Connectors + Resilience */}
          {centrality ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-7">
                <CardHeader>
                  <CardTitle>Connector & centrality ranking</CardTitle>
                  <CardDescription>
                    <strong>Betweenness centrality</strong> measures how often a student bridges
                    shortest paths between peer groups; <strong>degree centrality</strong> reflects
                    direct collaboration links.
                  </CardDescription>
                </CardHeader>
                <CardContent className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                      <tr>
                        <th className="px-3 py-2.5">Student</th>
                        <th className="px-3 py-2.5 text-right">Betweenness</th>
                        <th className="px-3 py-2.5 text-right">Degree</th>
                        <th className="px-3 py-2.5 text-right">Help requests</th>
                        <th className="px-3 py-2.5 text-right">Role</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {centrality.ranked_students.slice(0, 10).map((stu) => (
                        <tr key={stu.student_id}>
                          <td className="px-3 py-2.5 font-medium text-slate-900">
                            {stu.name}
                            <span className="ml-1.5 font-mono text-xs text-slate-400">
                              {stu.student_id}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono">
                            {stu.betweenness_centrality.toFixed(4)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono">
                            {stu.degree_centrality.toFixed(4)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono">
                            {stu.incoming_requests_as_helper}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            {stu.is_connector ? (
                              <Badge variant="primary">Bridge connector</Badge>
                            ) : (
                              <Badge variant="neutral">Peer</Badge>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>

              <Card className="lg:col-span-5">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <ShieldAlert className="h-4 w-4 text-amber-600" aria-hidden="true" />
                    Network resilience impact
                  </CardTitle>
                  <CardDescription>
                    Simulates removing each top bridge connector from the collaboration graph
                    (baseline: {centrality.network_summary.connected_components} component(s), avg
                    path length {centrality.network_summary.baseline_avg_path_length}).
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {centrality.resilience_impact.map((item) => (
                    <div
                      key={item.removed_connector.id}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-sm"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">
                          {item.removed_connector.name}
                        </span>
                        <Badge variant="neutral" className="font-mono">
                          Betweenness {item.removed_connector.betweenness.toFixed(4)}
                        </Badge>
                      </div>
                      <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-slate-600">
                        <div>
                          Components after removal:{' '}
                          <span className="font-semibold text-slate-900">
                            {item.components_after_removal}
                          </span>{' '}
                          ({item.fragmentation_increase >= 0 ? '+' : ''}
                          {item.fragmentation_increase})
                        </div>
                        <div>
                          Path length change:{' '}
                          <span className="font-semibold text-slate-900">
                            {item.path_length_increase_pct >= 0 ? '+' : ''}
                            {item.path_length_increase_pct}%
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          ) : null}

          {/* Benchmarks */}
          {benchmark ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-7">
                <CardHeader>
                  <CardTitle>
                    Matching benchmark ({benchmark.bipartite_benchmark.subject})
                  </CardTitle>
                  <CardDescription>
                    Compares total match weight and learner coverage across SkillLink, Greedy FCFS,
                    and simulated Ad-Hoc pairings.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {benchmark.bipartite_benchmark.error ? (
                    <p className="py-8 text-center text-sm text-slate-500">
                      {benchmark.bipartite_benchmark.error}
                    </p>
                  ) : (
                    <div className="h-72 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={benchmarkChartData}
                          margin={{ top: 10, right: 12, left: -10, bottom: 0 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="method" tick={{ fontSize: 12, fill: '#475569' }} />
                          <YAxis tick={{ fontSize: 12, fill: '#475569' }} />
                          <Tooltip />
                          <Legend wrapperStyle={{ fontSize: '12px' }} />
                          <Bar dataKey="Total Weight" fill="#4338ca" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="Coverage (%)" fill="#059669" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="lg:col-span-5">
                <CardHeader>
                  <CardTitle>Fairness swap benchmark</CardTitle>
                  <CardDescription>
                    Compares skill disparity across study groups before and after fairness swaps.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div className="rounded-lg border border-slate-200 p-3">
                      <p className="text-xs text-slate-500">Raw Louvain std dev</p>
                      <p className="mt-1 font-mono text-lg font-semibold text-rose-700">
                        {benchmark.fairness_benchmark.raw_louvain_unbalanced.skill_disparity_std}
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-200 p-3">
                      <p className="text-xs text-slate-500">Balanced std dev</p>
                      <p className="mt-1 font-mono text-lg font-semibold text-emerald-700">
                        {benchmark.fairness_benchmark.skilllink_fairness_balanced.skill_disparity_std}
                      </p>
                    </div>
                  </div>
                  <p className="text-sm text-slate-700">{benchmark.fairness_benchmark.verdict}</p>
                  {benchmark.bipartite_benchmark.evaluation_metrics?.key_findings ? (
                    <ul className="list-disc space-y-1 pl-4 text-xs text-slate-600">
                      {benchmark.bipartite_benchmark.evaluation_metrics.key_findings.map(
                        (finding, i) => (
                          <li key={i}>{finding}</li>
                        )
                      )}
                    </ul>
                  ) : null}
                </CardContent>
              </Card>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
