import * as React from 'react';
import { Info, Play, Scale, SlidersHorizontal } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/ui/state-blocks';
import { api, ApiError } from '@/services/api';
import type { LouvainCommunitiesResult } from '@/types/api';

const GROUP_ACCENTS = [
  'border-t-indigo-600',
  'border-t-emerald-600',
  'border-t-sky-600',
  'border-t-amber-600',
  'border-t-violet-600',
  'border-t-rose-600',
];

export function StudyGroupsPage() {
  const [numGroups, setNumGroups] = React.useState<string>('auto');
  const [tolerance, setTolerance] = React.useState(0.65);
  const [maxSwaps, setMaxSwaps] = React.useState(25);

  const [result, setResult] = React.useState<LouvainCommunitiesResult | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const runDetection = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const parsedGroups = numGroups === 'auto' ? null : Number(numGroups);
      const data = await api.runCommunities({
        num_groups: parsedGroups,
        tolerance,
        max_swaps: maxSwaps,
      });
      setResult(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to detect study groups.');
    } finally {
      setLoading(false);
    }
  }, [numGroups, tolerance, maxSwaps]);

  React.useEffect(() => {
    runDetection();
  }, [runDetection]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Study groups"
        subtitle="Partition the cohort with Louvain community detection and post-processing fairness swaps."
        action={
          <Button onClick={runDetection} disabled={loading}>
            <Play className="h-4 w-4" aria-hidden="true" />
            Recompute groups
          </Button>
        }
      />

      <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-700" aria-hidden="true" />
        <p>
          Study group assignments are computed dynamically on demand from the active cohort graph
          and are not persisted to a database.
        </p>
      </div>

      {/* Controls */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm">
            <SlidersHorizontal className="h-4 w-4 text-indigo-700" aria-hidden="true" />
            Community & fairness controls
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="sg-count" className="block text-xs font-medium text-slate-700">
              Target group count
            </label>
            <select
              id="sg-count"
              value={numGroups}
              onChange={(e) => setNumGroups(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="auto">Automatic (Louvain modularity)</option>
              {[2, 3, 4, 5, 6, 7, 8].map((k) => (
                <option key={k} value={String(k)}>
                  {k} groups
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="sg-tolerance" className="block text-xs font-medium text-slate-700">
              Fairness tolerance: <span className="font-mono">{tolerance.toFixed(2)}</span>
            </label>
            <input
              id="sg-tolerance"
              type="range"
              min="0.15"
              max="1.50"
              step="0.05"
              value={tolerance}
              onChange={(e) => setTolerance(parseFloat(e.target.value))}
              className="mt-2.5 w-full accent-indigo-700"
            />
          </div>

          <div>
            <label htmlFor="sg-swaps" className="block text-xs font-medium text-slate-700">
              Max fairness swaps
            </label>
            <input
              id="sg-swaps"
              type="number"
              min="0"
              max="100"
              value={maxSwaps}
              onChange={(e) => setMaxSwaps(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
              className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm"
            />
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <LoadingState message="Computing Louvain communities and fairness swaps..." />
      ) : error ? (
        <ErrorState message={error} onRetry={runDetection} />
      ) : !result || result.fairness_balanced.clusters.length === 0 ? (
        <EmptyState
          title="No study groups generated"
          description="Ensure there are enough connected students in the cohort to form communities."
        />
      ) : (
        <>
          {/* Fairness Metrics Summary */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-medium text-slate-500">Groups created</p>
                <p className="mt-1 text-xl font-semibold text-slate-900">
                  {result.num_groups_created}
                </p>
                <p className="text-xs text-slate-500">
                  Global mean skill: {result.global_mean_skill.toFixed(2)}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-medium text-slate-500">Skill disparity (Std Dev)</p>
                <p className="mt-1 font-mono text-xl font-semibold text-emerald-700">
                  {result.fairness_balanced.skill_disparity_std.toFixed(3)}
                </p>
                <p className="text-xs text-slate-500">
                  Raw Louvain: {result.raw_louvain.skill_disparity_std.toFixed(3)}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-medium text-slate-500">Disparity reduction</p>
                <p className="mt-1 text-xl font-semibold text-indigo-900">
                  {result.tradeoff_analysis.disparity_reduction_percent}%
                </p>
                <p className="text-xs text-slate-500">
                  Swaps executed: {result.fairness_balanced.swaps_executed}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-medium text-slate-500">Modularity (Balanced)</p>
                <p className="mt-1 font-mono text-xl font-semibold text-slate-900">
                  {result.fairness_balanced.modularity.toFixed(3)}
                </p>
                <p className="text-xs text-slate-500">
                  Modularity cost: {result.tradeoff_analysis.modularity_cost_percent}%
                </p>
              </CardContent>
            </Card>
          </div>

          <Card className="border-indigo-100 bg-indigo-50/40">
            <CardContent className="flex items-start gap-3 p-4 text-sm text-slate-700">
              <Scale className="mt-0.5 h-4 w-4 shrink-0 text-indigo-700" aria-hidden="true" />
              <p>{result.tradeoff_analysis.explanation}</p>
            </CardContent>
          </Card>

          {/* Study Group Cards */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {result.fairness_balanced.clusters.map((cluster, idx) => (
              <Card
                key={cluster.cluster_id}
                className={`border-t-4 ${GROUP_ACCENTS[idx % GROUP_ACCENTS.length]}`}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle>Group {cluster.cluster_id}</CardTitle>
                    <div className="flex items-center gap-2">
                      <Badge variant="neutral">{cluster.size} members</Badge>
                      <Badge
                        variant={
                          Math.abs(cluster.deviation_from_global) <= tolerance
                            ? 'strength'
                            : 'warning'
                        }
                      >
                        Mean {cluster.stats.mean_skill.toFixed(2)} (
                        {cluster.deviation_from_global >= 0 ? '+' : ''}
                        {cluster.deviation_from_global.toFixed(2)})
                      </Badge>
                    </div>
                  </div>
                  <CardDescription>
                    Skill range: {cluster.stats.min_skill.toFixed(1)} to{' '}
                    {cluster.stats.max_skill.toFixed(1)} (std {cluster.stats.std_skill.toFixed(2)})
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="divide-y divide-slate-100">
                    {cluster.members.map((member) => (
                      <li
                        key={member.id}
                        className="flex items-center justify-between gap-2 py-2 text-sm first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0">
                          <span className="font-medium text-slate-900">{member.name}</span>
                          <span className="ml-2 font-mono text-xs text-slate-400">{member.id}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {Object.entries(member.skills)
                            .filter(([, score]) => score >= 7.5)
                            .slice(0, 2)
                            .map(([sub]) => (
                              <Badge key={sub} variant="strength">
                                {sub}
                              </Badge>
                            ))}
                          <span className="ml-1 font-mono text-xs font-semibold text-slate-700">
                            {member.average_skill.toFixed(1)}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
