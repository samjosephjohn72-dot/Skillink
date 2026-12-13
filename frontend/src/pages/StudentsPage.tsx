import * as React from 'react';
import { Eye, EyeOff, Plus, Search, Star } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/ui/state-blocks';
import { api, ApiError } from '@/services/api';
import type { StudentProfile, SubjectItem } from '@/types/api';

const AVAILABILITY_SLOTS = [
  'Mon_Morn',
  'Mon_Eve',
  'Tue_Morn',
  'Tue_Eve',
  'Wed_Morn',
  'Wed_Eve',
  'Thu_Eve',
  'Fri_Eve',
  'Sat_Morn',
];

interface StudentsPageProps {
  onDataMutated: () => void;
}

export function StudentsPage({ onDataMutated }: StudentsPageProps) {
  const [students, setStudents] = React.useState<StudentProfile[]>([]);
  const [subjects, setSubjects] = React.useState<SubjectItem[]>([]);
  const [anonymize, setAnonymize] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [subjectFilter, setSubjectFilter] = React.useState('ALL');
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Add student modal state
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [formId, setFormId] = React.useState('');
  const [formName, setFormName] = React.useState('');
  const [formBatch, setFormBatch] = React.useState('S5 CSE(AI)');
  const [formRating, setFormRating] = React.useState('4.5');
  const [formAvail, setFormAvail] = React.useState<string[]>(['Mon_Eve', 'Wed_Eve']);
  const [formStrengthSub, setFormStrengthSub] = React.useState('');
  const [formStrengthScore, setFormStrengthScore] = React.useState('8.5');
  const [formNeedSub, setFormNeedSub] = React.useState('');
  const [formNeedScore, setFormNeedScore] = React.useState('7.5');
  const [formError, setFormError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [stuList, subList] = await Promise.all([
        api.getStudents(anonymize),
        api.getSubjects(),
      ]);
      setStudents(stuList);
      setSubjects(subList);
      if (subList.length > 0 && !formStrengthSub) {
        setFormStrengthSub(subList[0].id);
        setFormNeedSub(subList[Math.min(1, subList.length - 1)].id);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load students.');
    } finally {
      setLoading(false);
    }
  }, [anonymize, formStrengthSub]);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredStudents = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      const matchesSubject =
        subjectFilter === 'ALL' ||
        subjectFilter in s.skills ||
        subjectFilter in s.needs ||
        s.courses.includes(subjectFilter);
      if (!matchesSubject) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        s.batch.toLowerCase().includes(q) ||
        Object.keys(s.skills).some((k) => k.toLowerCase().includes(q)) ||
        Object.keys(s.needs).some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [students, searchQuery, subjectFilter]);

  const toggleAvailability = (slot: string) => {
    setFormAvail((prev) =>
      prev.includes(slot) ? prev.filter((item) => item !== slot) : [...prev, slot]
    );
  };

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = formName.trim();
    if (!trimmedName) {
      setFormError('Student name is required.');
      return;
    }
    const ratingVal = Number(formRating);
    if (Number.isNaN(ratingVal) || ratingVal < 1 || ratingVal > 5) {
      setFormError('Past rating must be between 1.0 and 5.0.');
      return;
    }
    const sScore = Number(formStrengthScore);
    const nScore = Number(formNeedScore);
    if (formStrengthSub && (Number.isNaN(sScore) || sScore < 0 || sScore > 10)) {
      setFormError('Skill score must be between 0 and 10.');
      return;
    }
    if (formNeedSub && (Number.isNaN(nScore) || nScore < 0 || nScore > 10)) {
      setFormError('Need urgency score must be between 0 and 10.');
      return;
    }

    const skills: Record<string, number> = {};
    if (formStrengthSub) skills[formStrengthSub] = sScore;
    const needs: Record<string, number> = {};
    if (formNeedSub && formNeedSub !== formStrengthSub) {
      needs[formNeedSub] = nScore;
    }

    setSubmitting(true);
    try {
      await api.createStudent({
        id: formId.trim() || undefined,
        name: trimmedName,
        batch: formBatch.trim() || 'S5 CSE(AI)',
        skills,
        needs,
        availability: formAvail.length > 0 ? formAvail : ['Mon_Eve'],
        past_rating: ratingVal,
      });
      setDialogOpen(false);
      setFormId('');
      setFormName('');
      await loadData();
      onDataMutated();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Unable to save student.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Students"
        subtitle="Browse peer profiles, declared subject strengths, learning needs, and schedule availability."
        action={
          <>
            <Button
              variant="outline"
              onClick={() => setAnonymize((prev) => !prev)}
              aria-pressed={anonymize}
            >
              {anonymize ? (
                <>
                  <Eye className="h-4 w-4" aria-hidden="true" />
                  Show names
                </>
              ) : (
                <>
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                  Anonymize
                </>
              )}
            </Button>
            <Button onClick={() => setDialogOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add student
            </Button>
          </>
        }
      />

      {/* Search & Filter Bar */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <label htmlFor="student-search" className="sr-only">
              Search students
            </label>
            <input
              id="student-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                anonymize
                  ? 'Search by anonymized ID, batch, or subject...'
                  : 'Search by name, ID, batch, or subject...'
              }
              className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="student-subject-filter" className="text-xs font-medium text-slate-600">
              Subject:
            </label>
            <select
              id="student-subject-filter"
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800"
            >
              <option value="ALL">All subjects</option>
              {subjects.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name} ({sub.id})
                </option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <LoadingState message="Loading student directory..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : filteredStudents.length === 0 ? (
        <EmptyState
          title="No matching students"
          description="Try clearing your search query or switching the subject filter."
          action={
            <Button
              variant="outline"
              onClick={() => {
                setSearchQuery('');
                setSubjectFilter('ALL');
              }}
            >
              Clear filters
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Batch</th>
                  <th className="px-4 py-3">Strengths (Skill)</th>
                  <th className="px-4 py-3">Learning needs</th>
                  <th className="px-4 py-3">Availability</th>
                  <th className="px-4 py-3 text-right">Avg skill</th>
                  <th className="px-4 py-3 text-right">Rating</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredStudents.map((student) => (
                  <tr key={student.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3.5 align-top">
                      <div className="font-medium text-slate-900">{student.name}</div>
                      <div className="font-mono text-xs text-slate-500">{student.id}</div>
                    </td>
                    <td className="px-4 py-3.5 align-top text-slate-600">{student.batch}</td>
                    <td className="px-4 py-3.5 align-top">
                      <div className="flex flex-wrap gap-1.5">
                        {Object.entries(student.skills).length > 0 ? (
                          Object.entries(student.skills).map(([sub, val]) => (
                            <Badge key={sub} variant={val >= 7.5 ? 'strength' : 'neutral'}>
                              {sub}: {Number(val).toFixed(1)}
                            </Badge>
                          ))
                        ) : (
                          <span className="text-xs text-slate-400">None</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <div className="flex flex-wrap gap-1.5">
                        {Object.entries(student.needs).length > 0 ? (
                          Object.entries(student.needs).map(([sub, val]) => (
                            <Badge key={sub} variant="need">
                              {sub} ({Number(val).toFixed(1)})
                            </Badge>
                          ))
                        ) : (
                          <span className="text-xs text-slate-400">None</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <div className="flex flex-wrap gap-1">
                        {student.availability.map((slot) => (
                          <span
                            key={slot}
                            className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600"
                          >
                            {slot}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 align-top text-right font-mono font-medium text-slate-900">
                      {student.average_skill.toFixed(2)}
                    </td>
                    <td className="px-4 py-3.5 align-top text-right">
                      <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
                        {student.past_rating.toFixed(1)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Add Student Dialog */}
      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title="Add student profile"
        description="Create a new student in the active cohort. Fields are validated by the backend."
      >
        <form onSubmit={handleAddStudent} className="space-y-4">
          {formError ? (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800"
            >
              {formError}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="add-stu-name" className="block text-xs font-medium text-slate-700">
                Full name *
              </label>
              <input
                id="add-stu-name"
                type="text"
                required
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="e.g. Ananya Nair"
                className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>

            <div>
              <label htmlFor="add-stu-id" className="block text-xs font-medium text-slate-700">
                Student ID (optional)
              </label>
              <input
                id="add-stu-id"
                type="text"
                value={formId}
                onChange={(e) => setFormId(e.target.value)}
                placeholder="Auto-generated if blank"
                className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>

            <div>
              <label htmlFor="add-stu-batch" className="block text-xs font-medium text-slate-700">
                Batch
              </label>
              <input
                id="add-stu-batch"
                type="text"
                value={formBatch}
                onChange={(e) => setFormBatch(e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>

            <div>
              <label htmlFor="add-stu-rating" className="block text-xs font-medium text-slate-700">
                Peer rating (1.0 - 5.0)
              </label>
              <input
                id="add-stu-rating"
                type="number"
                step="0.1"
                min="1"
                max="5"
                value={formRating}
                onChange={(e) => setFormRating(e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="add-stu-skill-sub" className="block text-xs font-medium text-slate-700">
                Primary strength subject
              </label>
              <div className="mt-1 flex gap-2">
                <select
                  id="add-stu-skill-sub"
                  value={formStrengthSub}
                  onChange={(e) => setFormStrengthSub(e.target.value)}
                  className="h-9 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.id}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  aria-label="Primary strength score"
                  step="0.5"
                  min="0"
                  max="10"
                  value={formStrengthScore}
                  onChange={(e) => setFormStrengthScore(e.target.value)}
                  className="h-9 w-20 rounded-lg border border-slate-300 px-2.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label htmlFor="add-stu-need-sub" className="block text-xs font-medium text-slate-700">
                Primary learning need
              </label>
              <div className="mt-1 flex gap-2">
                <select
                  id="add-stu-need-sub"
                  value={formNeedSub}
                  onChange={(e) => setFormNeedSub(e.target.value)}
                  className="h-9 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.id}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  aria-label="Primary need urgency score"
                  step="0.5"
                  min="0"
                  max="10"
                  value={formNeedScore}
                  onChange={(e) => setFormNeedScore(e.target.value)}
                  className="h-9 w-20 rounded-lg border border-slate-300 px-2.5 text-sm"
                />
              </div>
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-700">Availability slots</span>
            <div className="mt-2 flex flex-wrap gap-2">
              {AVAILABILITY_SLOTS.map((slot) => {
                const selected = formAvail.includes(slot);
                return (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => toggleAvailability(slot)}
                    aria-pressed={selected}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                      selected
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {slot}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Saving...' : 'Save student'}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
