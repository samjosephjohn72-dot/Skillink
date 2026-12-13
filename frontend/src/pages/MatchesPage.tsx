import * as React from 'react';
import { ArrowRight, Play, SlidersHorizontal } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/ui/state-blocks';
import { api, ApiError } from '@/services/api';
import type {
  AllSubjectsMatchResult,
  MatchPair,
  SubjectItem,
  SubjectMatchResult,
} from '@/types/api';

function isAllSubjectsResult(
  data: SubjectMatchResult | AllSubjectsMatchResult
): data is AllSubjectsMatchResult {
  return 'by_subject' in data;
}

export function MatchesPage() {
  const [subjects, setSubjects] = React.useState<SubjectItem[]>([]);
  const [selectedSubject, setSelectedSubject] = React.useState('OS');
  const [algorithm, setAlgorithm] = React.useState<'max_weight' | 'hopcroft_karp'>('max_weight');
  const [threshold, setThreshold] = React.useState(0.4);
  const [capacity, setCapacity] = React.useState(1);

  const [result, setResult] = React.useState<SubjectMatchResult | AllSubjectsMatchResult | null>(
    null
  );
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const runMatch = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.runMatching({
        subject: selectedSubject,
        algorithm,
        threshold,
        capacity,
      });
      setResult(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to run bipartite matching.');
    } finally {
      setLoading(false);
    }
  }, [selectedSubject, algorithm, threshold, capacity]);

  React.useEffect(() => {
    api
      .getSubjects()
      .then((subs) => {
        setSubjects(subs);
        if (subs.length > 0 && !subs.some((s) => s.id === 'OS')) {
          setSelectedSubject(subs[0].id);
        }
      })
      .catch(() => {});
  }, []);

  React.useEffect(() => {
    runMatch();
  }, [runMatch]);

  const renderedMatches = React.useMemo<MatchPair[]>(() => {
    if (!result) return [];
    if (isAllSubjectsResult(result)) {
      const all: MatchPair[] = [];
      Object.values(result.by_subject).forEach((subRes) => {
        all.push(...subRes.matches);
      });
      return all.sort((a, b) => b.weight - a.weight);
    }
    return result.matches;
  }, [result]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Peer tutoring matches"
        subtitle="Compute 1-to-1 or capacity-bounded tutoring pairings using Maximum-Weight or Hopcroft-Karp bipartite matching."
        action={
          <Button onClick={runMatch} disabled={loading}>
            <Play className="h-4 w-4" aria-hidden="true" />
            Run matching
          </Button>
        }
      />

      {/* Parameters Panel */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm">
            <SlidersHorizontal className="h-4 w-4 text-indigo-700" aria-hidden="true" />
            Matching parameters
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="match-subject" className="block text-xs font-medium text-slate-700">
              Subject scope
            </label>
            <select
              id="match-subject"
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="ALL">All subjects</option>
              {subjects.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name} ({sub.id})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="match-algorithm" className="block text-xs font-medium text-slate-700">
              Algorithm
            </label>
            <select
              id="match-algorithm"
              value={algorithm}
              onChange={(e) =>
                setAlgorithm(e.target.value as 'max_weight' | 'hopcroft_karp')
              }
              className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="max_weight">Maximum-Weight Bipartite</option>
              <option value="hopcroft_karp">Hopcroft-Karp (Max Cardinality)</option>
            </select>
          </div>

          <div>
            <label htmlFor="match-threshold" className="block text-xs font-medium text-slate-700">
              Minimum edge weight: <span className="font-mono">{threshold.toFixed(2)}</span>
            </label>
            <input
              id="match-threshold"
              type="range"
              min="0.10"
              max="0.85"
              step="0.05"
              value={threshold}
              onChange={(e) => setThreshold(parseFloat(e.target.value))}
              className="mt-2.5 w-full accent-indigo-700"
            />
          </div>

          <div>
            <label htmlFor="match-capacity" className="block text-xs font-medium text-slate-700">
              Helper capacity {selectedSubject === 'ALL' ? '(1 per subject)' : ''}
            </label>
            <input
              id="match-capacity"
              type="number"
              min="1"
              max="5"
              disabled={selectedSubject === 'ALL'}
              value={capacity}
              onChange={(e) => setCapacity(Math.max(1, Math.min(5, Number(e.target.value) || 1)))}
              className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm disabled:bg-slate-100 disabled:text-slate-400"
            />
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <LoadingState message="Solving bipartite matching..." />
      ) : error ? (
        <ErrorState message={error} onRetry={runMatch} />
      ) : !result ? null : (
        <>
          {/* Summary KPI strip */}
          {isAllSubjectsResult(result) ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs font-medium text-slate-500">Subjects evaluated</p>
                  <p className="mt-1 text-xl font-semibold text-slate-900">
                    {result.overall_stats.subjects_evaluated}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs font-medium text-slate-500">Total matches generated</p>
                  <p className="mt-1 text-xl font-semibold text-indigo-900">
                    {result.overall_stats.total_matches_generated}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs font-medium text-slate-500">Aggregate satisfaction weight</p>
                  <p className="mt-1 font-mono text-xl font-semibold text-emerald-700">
                    {result.overall_stats.aggregate_satisfaction_weight.toFixed(3)}
                  </p>
                </CardContent>
              </Card>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs font-medium text-slate-500">Learners / Helpers</p>
                  <p className="mt-1 text-xl font-semibold text-slate-900">
                    {result.stats.total_learners} / {result.stats.total_helpers}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs font-medium text-slate-500">Matched pairs</p>
                  <p className="mt-1 text-xl font-semibold text-indigo-900">
                    {result.stats.matched_count}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs font-medium text-slate-500">Learner coverage</p>
                  <p className="mt-1 text-xl font-semibold text-emerald-700">
                    {result.stats.coverage_rate}%
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs font-medium text-slate-500">Avg / Total weight</p>
                  <p className="mt-1 font-mono text-xl font-semibold text-slate-900">
                    {result.stats.avg_weight.toFixed(2)}{' '}
                    <span className="text-xs font-normal text-slate-500">
                      ({result.stats.total_weight.toFixed(2)})
                    </span>
                  </p>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Match List */}
          {renderedMatches.length === 0 ? (
            <EmptyState
              title="No compatible matches found"
              description="No learner-helper pairs met the minimum edge weight threshold with a positive score advantage. Try lowering the threshold."
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {renderedMatches.map((m, idx) => (
                <Card key={`${m.subject}-${m.learner.id}-${m.helper.id}-${idx}`}>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge variant="primary">{m.subject}</Badge>
                        <span className="text-xs text-slate-500">{m.algorithm_used}</span>
                      </div>
                      <Badge variant="strength" className="font-mono">
                        Weight {m.weight.toFixed(3)}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 p-3">
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium uppercase text-rose-700">Learner</p>
                        <p className="truncate font-semibold text-slate-900">{m.learner.name}</p>
                        <p className="text-xs text-slate-500">
                          Score: {m.learner_score.toFixed(1)} / 10
                        </p>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                      <div className="min-w-0 text-right">
                        <p className="text-[11px] font-medium uppercase text-emerald-700">Helper</p>
                        <p className="truncate font-semibold text-slate-900">{m.helper.name}</p>
                        <p className="text-xs text-slate-500">
                          Score: {m.helper_score.toFixed(1)} / 10 (+{m.score_differential.toFixed(1)})
                        </p>
                      </div>
                    </div>

                    {/* API-returned compatibility breakdown */}
                    <div className="grid grid-cols-3 gap-2 text-center text-xs">
                      <div className="rounded border border-slate-100 px-2 py-1.5">
                        <p className="text-slate-500">Skill depth</p>
                        <p className="font-mono font-semibold text-slate-900">
                          {m.breakdown.skill_depth_score.toFixed(2)}
                        </p>
                      </div>
                      <div className="rounded border border-slate-100 px-2 py-1.5">
                        <p className="text-slate-500">Schedule fit</p>
                        <p className="font-mono font-semibold text-slate-900">
                          {m.breakdown.availability_overlap_score.toFixed(2)}
                        </p>
                      </div>
                      <div className="rounded border border-slate-100 px-2 py-1.5">
                        <p className="text-slate-500">Helper rating</p>
                        <p className="font-mono font-semibold text-slate-900">
                          {m.breakdown.helper_rating_score.toFixed(2)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                      <span className="font-medium text-slate-700">Common slots:</span>
                      {m.common_availability.length > 0 ? (
                        m.common_availability.map((slot) => (
                          <Badge key={slot} variant="neutral">
                            {slot}
                          </Badge>
                        ))
                      ) : (
                        <span className="text-slate-400">Baseline overlap</span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* Unmatched summary for single-subject runs */}
          {!isAllSubjectsResult(result) &&
          (result.unmatched_learners.length > 0 || result.unmatched_helpers.length > 0) ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Unmatched participants ({result.subject})</CardTitle>
                <CardDescription>
                  Participants not paired under the current capacity and threshold constraints.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold uppercase text-rose-700">
                    Unmatched learners ({result.unmatched_learners.length})
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {result.unmatched_learners.length > 0 ? (
                      result.unmatched_learners.map((u) => (
                        <Badge key={u.id} variant="need">
                          {u.name} ({u.subject_score.toFixed(1)})
                        </Badge>
                      ))
                    ) : (
                      <span className="text-xs text-slate-500">All learners matched.</span>
                    )}
                  </div>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-emerald-700">
                    Available helpers ({result.unmatched_helpers.length})
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {result.unmatched_helpers.length > 0 ? (
                      result.unmatched_helpers.map((u) => (
                        <Badge key={u.id} variant="strength">
                          {u.name} ({u.subject_score.toFixed(1)})
                        </Badge>
                      ))
                    ) : (
                      <span className="text-xs text-slate-500">All helpers assigned.</span>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : null}
        </>
      )}
    </div>
  );
}
