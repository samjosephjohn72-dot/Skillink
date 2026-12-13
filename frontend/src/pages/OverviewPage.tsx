import * as React from 'react';
import {
  ArrowRight,
  BookOpen,
  GitFork,
  RefreshCw,
  Sparkles,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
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
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/ui/state-blocks';
import type { NavSectionId } from '@/components/layout/AppShell';
import { api, ApiError } from '@/services/api';
import type { AllSubjectsMatchResult, MatchPair, NetworkSummary, SubjectItem } from '@/types/api';

interface OverviewPageProps {
  onNavigate: (section: NavSectionId) => void;
  onDataMutated: () => void;
}

export function OverviewPage({ onNavigate, onDataMutated }: OverviewPageProps) {
  const [summary, setSummary] = React.useState<NetworkSummary | null>(null);
  const [subjects, setSubjects] = React.useState<SubjectItem[]>([]);
  const [allMatches, setAllMatches] = React.useState<AllSubjectsMatchResult | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [actionBusy, setActionBusy] = React.useState(false);

  const loadOverview = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sumData, subData, matchData] = await Promise.all([
        api.getSummary(),
        api.getSubjects(),
        api.runMatching({
          subject: 'ALL',
          algorithm: 'max_weight',
          threshold: 0.4,
          capacity: 1,
        }),
      ]);
      setSummary(sumData);
      setSubjects(subData);
      setAllMatches(matchData as AllSubjectsMatchResult);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load network overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleReset = async () => {
    setActionBusy(true);
    try {
      await api.resetDataset();
      await loadOverview();
      onDataMutated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to reset dataset.');
    } finally {
      setActionBusy(false);
    }
  };

  const subjectChartData = React.useMemo(() => {
    if (!allMatches?.by_subject) return [];
    return Object.entries(allMatches.by_subject).map(([subId, res]) => ({
      subject: subId,
      Helpers: res.stats.total_helpers,
      Learners: res.stats.total_learners,
      Matched: res.stats.matched_count,
    }));
  }, [allMatches]);

  const topRecommendedMatches = React.useMemo<MatchPair[]>(() => {
    if (!allMatches?.by_subject) return [];
    const flattened: MatchPair[] = [];
    Object.values(allMatches.by_subject).forEach((res) => {
      flattened.push(...res.matches);
    });
    return flattened.sort((a, b) => b.weight - a.weight).slice(0, 6);
  }, [allMatches]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Network overview"
        subtitle="Live peer tutoring capacity, learning needs, and optimal matches across the active student cohort."
        action={
          <>
            <Button variant="outline" onClick={handleReset} disabled={actionBusy || loading}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Reset sample data
            </Button>
            <Button onClick={() => onNavigate('matches')}>
              Explore matches
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </>
        }
      />

      {loading ? (
        <LoadingState message="Computing live network summary..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadOverview} />
      ) : !summary || summary.student_count === 0 ? (
        <EmptyState
          title="No cohort data available"
          description="Add students or reset the sample cohort to inspect peer tutoring connections."
          action={
            <Button onClick={handleReset}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Load sample cohort
            </Button>
          }
        />
      ) : (
        <>
          {/* Primary Metric Grid */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <Card>
              <CardContent className="flex items-center justify-between p-5">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                    Students
                  </p>
                  <p className="mt-1 text-2xl font-semibold text-slate-900">
                    {summary.student_count}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">Active profiles in cohort</p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
                  <Users className="h-5 w-5" aria-hidden="true" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex items-center justify-between p-5">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                    Subjects
                  </p>
                  <p className="mt-1 text-2xl font-semibold text-slate-900">
                    {summary.subjects_count}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {subjects.slice(0, 4).map((s) => s.id).join(', ')}
                    {subjects.length > 4 ? ` +${subjects.length - 4}` : ''}
                  </p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                  <BookOpen className="h-5 w-5" aria-hidden="true" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex items-center justify-between p-5">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                    Average skill score
                  </p>
                  <p className="mt-1 text-2xl font-semibold text-slate-900">
                    {summary.batch_average_skill.toFixed(2)}{' '}
                    <span className="text-sm font-normal text-slate-500">/ 10</span>
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">Mean across declared subjects</p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
                  <TrendingUp className="h-5 w-5" aria-hidden="true" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex items-center justify-between p-5">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                    Tutoring connections
                  </p>
                  <p className="mt-1 text-2xl font-semibold text-slate-900">
                    {summary.tutoring_edges_count}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Directed learner-to-helper edges
                  </p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                  <UserCheck className="h-5 w-5" aria-hidden="true" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex items-center justify-between p-5">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                    Collaboration connections
                  </p>
                  <p className="mt-1 text-2xl font-semibold text-slate-900">
                    {summary.collaboration_edges_count}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Undirected peer similarity edges
                  </p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                  <GitFork className="h-5 w-5" aria-hidden="true" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex items-center justify-between p-5">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                    Strengths vs. learning needs
                  </p>
                  <div className="mt-1.5 flex items-baseline gap-2">
                    <span className="text-2xl font-semibold text-emerald-700">
                      {summary.total_declared_strengths}
                    </span>
                    <span className="text-xs text-slate-400">/</span>
                    <span className="text-2xl font-semibold text-rose-700">
                      {summary.total_declared_needs}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Helper competencies (&ge;7.5) vs. needs (&lt;7.5)
                  </p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                  <Sparkles className="h-5 w-5" aria-hidden="true" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Chart & Recommended Matches */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardHeader>
                <CardTitle>Subject supply, demand, and matched pairs</CardTitle>
                <CardDescription>
                  Qualified helpers (score &ge; 7.5), learners seeking support (score &lt; 7.5), and
                  1-to-1 maximum-weight matches per subject.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {subjectChartData.length === 0 ? (
                  <p className="py-10 text-center text-sm text-slate-500">
                    No subject breakdown available.
                  </p>
                ) : (
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={subjectChartData}
                        margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="subject" tick={{ fontSize: 12, fill: '#475569' }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                        <Tooltip
                          contentStyle={{
                            borderRadius: '8px',
                            border: '1px solid #e2e8f0',
                            fontSize: '12px',
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: '12px' }} />
                        <Bar dataKey="Helpers" fill="#059669" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="Learners" fill="#e11d48" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="Matched" fill="#4338ca" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader className="flex flex-row items-start justify-between gap-2">
                <div>
                  <CardTitle>Top recommended matches</CardTitle>
                  <CardDescription>
                    Highest-weight pairings from maximum-weight bipartite optimization.
                  </CardDescription>
                </div>
                <Button variant="ghost" size="sm" onClick={() => onNavigate('matches')}>
                  View all
                </Button>
              </CardHeader>
              <CardContent>
                {topRecommendedMatches.length === 0 ? (
                  <p className="py-10 text-center text-sm text-slate-500">
                    No matches met the default threshold (0.40).
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {topRecommendedMatches.map((m) => (
                      <li
                        key={`${m.subject}-${m.learner.id}-${m.helper.id}`}
                        className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <Badge variant="primary">{m.subject}</Badge>
                            <span className="truncate text-sm font-medium text-slate-900">
                              {m.learner.name}
                            </span>
                            <span className="text-xs text-slate-400">to</span>
                            <span className="truncate text-sm font-medium text-indigo-900">
                              {m.helper.name}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-500">
                            Scores: {m.learner_score.toFixed(1)} vs {m.helper_score.toFixed(1)} (+
                            {m.score_differential.toFixed(1)})
                          </p>
                        </div>
                        <Badge variant="strength" className="shrink-0 font-mono">
                          W {m.weight.toFixed(2)}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
