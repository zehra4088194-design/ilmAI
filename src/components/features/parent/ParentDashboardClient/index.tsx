'use client';
import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  AlertCircle,
  BookOpen,
  CalendarCheck,
  CheckCircle2 as CheckIcon,
  Clock,
  Copy,
  Flame,
  KeyRound,
  Lock,
  LockKeyhole,
  Megaphone,
  MessageCircle,
  Plus,
  ReceiptText,
  Trophy,
  TrendingUp,
  Users,
  Zap,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils/cn';
import { formatDuration, formatXP } from '@/lib/utils/format';
import { toast } from 'sonner';
import { RoutineTestsWidget } from '@/components/ui/RoutineTestsWidget';
import { ParentMessageThread } from '@/components/ui/ParentMessageThread';
import { ParentAttachments } from '@/components/ui/ParentAttachments';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
import type { FamilyErpMap } from '@/lib/parent/erp-bridge';
import { FamilyGoals, type FamilyGoal } from '@/components/features/parent/FamilyGoals';

interface ParentDashboardClientProps {
  links: any[];
  snapshots: any[];
  insights?: Record<
    string,
    Array<{ type: string; title: string; body: string; action: string; conversationStarters?: string[] }>
  >;
  parentId: string;
  // The parent account's OWN plan (separate from any child's tier) — see ParentPlanSettings' doc
  // comment in lib/platform-settings/shared.ts. childrenCap is null for unlimited.
  parentPlan?: { tier: 'FREE' | 'PRO' | 'ELITE'; childrenCap: number | null; childrenUsed: number };
  // Per-student recent-reads + today's study minutes — only populated server-side when
  // parentPlan.tier !== 'FREE' (see parent/page.tsx).
  activityByStudent?: Record<string, { reads: any[]; todayMinutes: number; todaySessions: any[] }>;
  initialLinkId?: string;
  initialView?: 'chat' | 'files';
  // Ilmai Family additions — Homework/Attendance bridge, Achievements, Goals, Progress.
  erpData?: FamilyErpMap;
  familyQuran?: Record<string, { groupName: string; teacherName: string; sessionTime: string; daysOfWeek: number[]; currentLesson: string | null; thisMonthAttendance: number; attendedToday: boolean; practiceDoneToday: boolean } | null>;
  achievements?: { id: string; name: string; description: string; icon_url: string }[];
  earnedAchievements?: { user_id: string; achievement_id: string; earned_at: string }[];
  familyGoals?: FamilyGoal[];
  multiChildComparison?: ReactNode;
  weeklyReports?: any[];
  showAiDecisionFeatures?: boolean;
}

const FAMILY_TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'progress', label: 'Progress' },
  { key: 'homework', label: 'Homework' },
  { key: 'attendance', label: 'Attendance' },
  { key: 'fees', label: 'Fees' },
  { key: 'announcements', label: 'Announcements' },
  { key: 'achievements', label: 'Achievements' },
  { key: 'goals', label: 'Goals' },
  { key: 'alerts', label: 'Alerts' },
  { key: 'communication', label: 'Communication' },
] as const;
type FamilyTab = (typeof FAMILY_TABS)[number]['key'];

export function ParentDashboardClient({
  links,
  snapshots,
  insights = {},
  parentId,
  parentPlan,
  activityByStudent,
  initialLinkId,
  initialView,
  erpData = {},
  familyQuran = {},
  achievements = [],
  earnedAchievements = [],
  familyGoals = [],
  multiChildComparison,
  weeklyReports = [],
  showAiDecisionFeatures,
}: ParentDashboardClientProps) {
  const approvedLinks = links.filter((link) => link.status === 'approved' && link.student);
  const dashboardLinks = approvedLinks.filter((link) => link.student?.parent_entitlement?.dashboard);
  const pendingLinks = links.filter((link) => link.status === 'pending');
  const [showLinkForm, setShowLinkForm] = useState(approvedLinks.length === 0);
  const [inviteCode, setInviteCode] = useState(pendingLinks[0]?.invite_code || '');
  const [creating, setCreating] = useState(false);
  const [activeTab, setActiveTab] = useState<FamilyTab>('overview');
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    const channel = supabase
      .channel(`parent_links:${parentId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'parent_student_links',
          filter: `parent_id=eq.${parentId}`,
        },
        () => router.refresh()
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [parentId, router, supabase]);

  const generateInvite = async () => {
    setCreating(true);
    try {
      const res = await fetch('/api/parent/generate-invite', { method: 'POST' });
      const json = await res.json();
      if (json.status === 'error') {
        toast.error(json.error);
        return;
      }
      setInviteCode(json.data.code);
      toast.success('Parent code generated.');
    } catch {
      toast.error('The code could not be generated.');
    } finally {
      setCreating(false);
    }
  };

  const copyCode = async () => {
    await navigator.clipboard.writeText(inviteCode);
    toast.success('Code copied.');
  };

  const getStudentSnapshots = (studentId: string) =>
    snapshots.filter((snapshot) => snapshot.student_id === studentId).slice(0, 4);

  if (approvedLinks.length === 0) {
    return (
      <div className="space-y-6">
        <Card className="border-violet-500/30 bg-violet-500/5">
          <CardContent className="p-6 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-violet-500/10 text-violet-300">
              <LockKeyhole className="h-6 w-6" />
            </div>
            <h2 className="text-xl font-bold">Parent dashboard is locked</h2>
            <p className="text-muted-foreground mx-auto mt-2 max-w-xl text-sm">
              Generate a parent code first. The dashboard will open after at least one student accepts this code in
              their account, showing progress, chat, and schedules.
            </p>
            <div className="mx-auto mt-5 max-w-md">
              <InviteBox
                inviteCode={inviteCode}
                creating={creating}
                generateInvite={generateInvite}
                copyCode={copyCode}
              />
            </div>
          </CardContent>
        </Card>

        {pendingLinks.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <AlertCircle className="h-4 w-4 text-amber-500" /> Waiting for student
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {pendingLinks.map((link) => (
                <div key={link.id} className="bg-muted/30 rounded-lg p-3 text-sm">
                  <p className="font-mono font-semibold tracking-wider">{link.invite_code || 'Code generated'}</p>
                  <p className="text-muted-foreground text-xs">
                    The student should enter this code under Settings &gt; Parent Link.
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {parentPlan && parentPlan.tier === 'FREE' && (
        <Card className="border-violet-500/30 bg-violet-500/5">
          <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-semibold">
                {parentPlan.childrenCap !== null && parentPlan.childrenUsed >= parentPlan.childrenCap
                  ? `You've linked ${parentPlan.childrenUsed} of ${parentPlan.childrenCap} free children`
                  : 'Upgrade your parent plan'}
              </p>
              <p className="text-muted-foreground mt-1 text-sm">
                Link more children and unlock full analytics — study time trends, notes read, and activity feed for
                every child.
              </p>
            </div>
            <Button asChild variant="gradient" className="shrink-0">
              <Link href="/parent/pricing">View parent plans</Link>
            </Button>
          </CardContent>
        </Card>
      )}
      {dashboardLinks.length < approvedLinks.length && (
        <Card className="border-amber-500/30 bg-amber-500/5">
          <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-semibold">Parent Link is connected on the Free plan</p>
              <p className="text-muted-foreground mt-1 text-sm">
                Live progress, reports, chat, and files unlock with the student&apos;s Pro or Elite plan. The
                connect code setup will remain connected.
              </p>
            </div>
            <Button asChild variant="gradient" className="shrink-0">
              <Link href="/subscription">View plans</Link>
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard icon={Users} label="Linked Students" value={approvedLinks.length} tone="text-violet-400" />
        <StatCard
          icon={TrendingUp}
          label="Avg XP"
          value={
            dashboardLinks.length
              ? Math.round(
                  dashboardLinks.reduce((sum, link) => sum + ((link.student as any)?.xp || 0), 0) /
                    dashboardLinks.length
                )
              : '-'
          }
          tone="text-green-400"
        />
        <StatCard
          icon={Flame}
          label="Best Streak"
          value={Math.max(...dashboardLinks.map((link) => (link.student as any)?.streak || 0), 0)}
          tone="text-orange-400"
        />
        <StatCard
          icon={Clock}
          label="Total Study Time"
          value={
            dashboardLinks.length
              ? `${dashboardLinks.reduce((sum, link) => sum + Math.round(((link.student as any)?.total_study_time || 0) / 60), 0)}h`
              : '-'
          }
          tone="text-blue-400"
        />
      </div>

      <Card>
        <CardContent className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 font-semibold">
                <Plus className="h-4 w-4 text-violet-400" /> Add another student
              </h3>
              <p className="text-muted-foreground mt-1 text-xs">Generate a new parent code and share it with the student.</p>
            </div>
            <Button variant="gradient" onClick={() => setShowLinkForm((value) => !value)} size="sm">
              <KeyRound className="h-4 w-4" /> Generate Code
            </Button>
          </div>
          {showLinkForm && (
            <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mt-4 max-w-md">
              <InviteBox
                inviteCode={inviteCode}
                creating={creating}
                generateInvite={generateInvite}
                copyCode={copyCode}
              />
            </motion.div>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-1.5 border-b pb-2">
        {FAMILY_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={cn(
              'rounded-full px-3 py-1.5 text-xs font-semibold transition-colors',
              activeTab === tab.key
                ? 'bg-violet-600 text-white'
                : 'bg-muted/40 text-muted-foreground hover:bg-muted'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
      <div className={cn('grid gap-6', approvedLinks.length > 1 ? 'xl:grid-cols-2' : 'grid-cols-1')}>
        {approvedLinks.map((link, index) => {
          const student = link.student as any;
          const studentSnaps = getStudentSnapshots(student.id);
          const lastWeek = studentSnaps[0];
          const weekBefore = studentSnaps[1];
          const xpTrend = lastWeek && weekBefore ? lastWeek.xp_earned - weekBefore.xp_earned : 0;
          const studentInsights = insights[student.id] || [];
          const chartData = [...studentSnaps].reverse().map((snapshot) => ({
            week: new Date(`${snapshot.week_start}T00:00:00`).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
            }),
            xp: Number(snapshot.xp_earned) || 0,
            score: Number(snapshot.average_score) || 0,
            study: Number(snapshot.study_minutes) || 0,
          }));

          if (!student.parent_entitlement?.dashboard) {
            return (
              <motion.div
                key={link.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
              >
                <Card className="h-full border-dashed">
                  <CardContent className="space-y-4 p-5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-linear-to-br from-violet-500 to-indigo-600 text-lg font-bold text-white">
                          {student.full_name?.[0]?.toUpperCase() || 'S'}
                        </div>
                        <div>
                          <h3 className="font-bold">{student.full_name}</h3>
                          <p className="text-muted-foreground text-xs">Parent link connected</p>
                        </div>
                      </div>
                      <Badge variant="outline">FREE</Badge>
                    </div>

                    <div className="relative grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {['Weekly XP', 'Quiz average', 'Study time', 'Accuracy', 'Streak', 'AI activity'].map((label) => (
                        <div key={label} className="bg-muted/35 rounded-xl border p-3">
                          <LockKeyhole className="text-muted-foreground mb-2 h-4 w-4" />
                          <p className="text-lg font-bold blur-sm select-none">88%</p>
                          <p className="text-muted-foreground text-[10px]">{label}</p>
                        </div>
                      ))}
                    </div>

                    <div className="relative flex h-36 items-end gap-2 overflow-hidden rounded-xl border bg-linear-to-b from-violet-500/5 to-violet-500/15 p-4">
                      {[34, 62, 48, 78, 58, 88, 72].map((height, chartIndex) => (
                        <span
                          key={chartIndex}
                          className="flex-1 rounded-t bg-violet-500/35 blur-[1px]"
                          style={{ height: `${height}%` }}
                        />
                      ))}
                      <span className="bg-background/85 absolute inset-0 flex flex-col items-center justify-center text-center backdrop-blur-[2px]">
                        <LockKeyhole className="mb-2 h-5 w-5 text-violet-500" />
                        <span className="text-sm font-semibold">Weekly learning graph locked</span>
                        <span className="text-muted-foreground mt-1 text-xs">Unlock live indicators with Pro or Elite</span>
                      </span>
                    </div>

                    <Button asChild variant="gradient" className="w-full">
                      <Link href="/subscription">Unlock parent dashboard</Link>
                    </Button>
                  </CardContent>
                </Card>
              </motion.div>
            );
          }

          return (
            <motion.div
              key={link.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <Card className="h-full">
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-linear-to-br from-violet-500 to-indigo-600 text-lg font-bold text-white">
                        {student.full_name?.[0]?.toUpperCase() || 'S'}
                      </div>
                      <div>
                        <h3 className="font-bold">{student.full_name}</h3>
                        <p className="text-muted-foreground text-xs">
                          {student.board && `${student.board} | `}
                          {student.grade_level?.replace('GRADE_', 'Grade ').replace('_', '-') || 'Grade not set'}
                        </p>
                      </div>
                    </div>
                    <Badge
                      variant={student.subscription_tier === 'FREE' ? 'outline' : 'default'}
                      className={cn(student.subscription_tier !== 'FREE' && 'bg-violet-600')}
                    >
                      {student.subscription_tier}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {studentInsights.length > 0 && (
                    <div className="grid gap-2">
                      {studentInsights.map((insight) => (
                        <div
                          key={`${student.id}-${insight.type}-${insight.title}`}
                          className="rounded-xl border border-violet-500/20 bg-violet-500/5 p-3"
                        >
                          <div className="flex items-start gap-2">
                            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" />
                            <div className="min-w-0">
                              <p className="text-sm font-semibold">{insight.title}</p>
                              <p className="text-muted-foreground mt-1 text-xs">{insight.body}</p>
                              <p className="mt-2 text-xs font-medium text-violet-300">{insight.action}</p>
                              {/* Phase 7d */}
                              {(insight.conversationStarters?.length ?? 0) > 0 && (
                                <div className="mt-2 space-y-1 border-t border-violet-500/20 pt-2">
                                  <p className="text-[11px] font-semibold text-violet-300">Ask your child this week:</p>
                                  {(insight.conversationStarters ?? []).map((question: string) => (
                                    <p key={question} className="text-muted-foreground text-xs italic">
                                      &ldquo;{question}&rdquo;
                                    </p>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                    <MiniStat label="XP" value={formatXP(student.xp)} tone="text-violet-400" />
                    <MiniStat label="Level" value={`Level ${student.level}`} tone="text-blue-400" />
                    <MiniStat label="Study" value={formatDuration(student.total_study_time)} tone="text-green-400" />
                    <MiniStat
                      label="Trend"
                      value={`${xpTrend >= 0 ? '+' : ''}${xpTrend} XP`}
                      tone={xpTrend >= 0 ? 'text-green-400' : 'text-red-400'}
                    />
                  </div>

                  <div className="border-border/70 rounded-xl border p-3">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold">Weekly learning graph</p>
                        <p className="text-muted-foreground text-[11px]">XP and average quiz score</p>
                      </div>
                      <Badge variant="outline">{chartData.length || 0} weeks</Badge>
                    </div>
                    {chartData.length ? (
                      <div className="h-48 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={chartData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                            <XAxis dataKey="week" tick={{ fontSize: 10 }} />
                            <YAxis tick={{ fontSize: 10 }} />
                            <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                            <Line type="monotone" dataKey="xp" stroke="#8b5cf6" strokeWidth={3} dot={{ r: 3 }} />
                            <Line type="monotone" dataKey="score" stroke="#22c55e" strokeWidth={2} dot={{ r: 2 }} />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    ) : (
                      <div className="text-muted-foreground flex h-28 items-center justify-center text-xs">
                      The graph will appear here after the first weekly snapshot is created.
                      </div>
                    )}
                  </div>

                  {/* "What did they actually do" — a paid parent-plan feature (see
                      ParentPlanSettings), independent of the child's own tier. FREE parents see a
                      locked teaser instead, mirroring the pattern used above for a FREE-tier child. */}
                  {parentPlan && parentPlan.tier !== 'FREE' ? (
                    <div className="border-border/70 rounded-xl border p-3">
                      <p className="text-sm font-semibold">Recent activity</p>
                      <p className="text-muted-foreground mb-2 text-[11px]">
                        Studied today: {activityByStudent?.[student.id]?.todayMinutes || 0} min
                      </p>
                      {activityByStudent?.[student.id]?.reads?.length ? (
                        <ul className="space-y-1.5">
                          {(activityByStudent[student.id]?.reads || []).map((read: any, readIndex: number) => (
                            <li
                              key={readIndex}
                              className="flex items-center justify-between gap-2 rounded-lg bg-violet-500/5 px-2.5 py-1.5 text-xs"
                            >
                              <span className="min-w-0 truncate">
                                {read.subjects?.name || 'Resource'}
                                {read.chapters?.name ? ` — ${read.chapters.name}` : ''}
                              </span>
                              <span className="text-muted-foreground shrink-0">
                                {new Date(read.created_at).toLocaleDateString(undefined, {
                                  month: 'short',
                                  day: 'numeric',
                                })}
                              </span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-muted-foreground text-xs">No files read yet.</p>
                      )}
                    </div>
                  ) : (
                    <div className="relative overflow-hidden rounded-xl border p-3">
                      <p className="text-sm font-semibold blur-sm select-none">Recent activity</p>
                      <p className="text-muted-foreground blur-sm select-none text-xs">
                        Studied today: 42 min — Physics, Chapter 4 read
                      </p>
                      <span className="bg-background/85 absolute inset-0 flex flex-col items-center justify-center text-center backdrop-blur-[2px]">
                        <LockKeyhole className="mb-1.5 h-4 w-4 text-violet-500" />
                        <span className="text-xs font-semibold">Unlock with a Paid or Elite parent plan</span>
                        <Link href="/parent/pricing" className="mt-1 text-[11px] text-violet-400 underline">
                          View parent plans
                        </Link>
                      </span>
                    </div>
                  )}

                  {studentSnaps.length > 0 && (
                    <div>
                      <p className="text-muted-foreground mb-2 text-xs font-semibold tracking-wide uppercase">
                        Last 4 Weeks
                      </p>
                      <div className="grid grid-cols-4 gap-2">
                        {[...Array(4)].map((_, weekIndex) => {
                          const snap = studentSnaps[3 - weekIndex];
                          return (
                            <div
                              key={weekIndex}
                              className={cn(
                                'rounded-lg p-2 text-center text-xs',
                                snap ? 'border border-violet-500/20 bg-violet-500/10' : 'bg-muted/20'
                              )}
                            >
                              <p className="text-sm font-bold">{snap ? snap.xp_earned : '-'}</p>
                              <p className="text-muted-foreground text-[10px]">XP</p>
                              {snap && (
                                <p className="text-muted-foreground text-[10px]">{snap.quizzes_completed} quizzes</p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {lastWeek && (
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <InfoPill icon={BookOpen} label="Quizzes" value={lastWeek.quizzes_completed} />
                      <InfoPill
                        icon={TrendingUp}
                        label="Avg Score"
                        value={`${lastWeek.average_score?.toFixed(0) || 0}%`}
                      />
                      <InfoPill icon={Zap} label="AI Msgs" value={lastWeek.ai_messages_sent} />
                    </div>
                  )}

                  {!student.is_profile_complete && (
                    <div className="flex items-center gap-2 rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-500">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      The student&apos;s profile is incomplete. Board and grade still need to be set.
                    </div>
                  )}

                  <RoutineTestsWidget studentId={student.id} />

                  <div className="flex flex-wrap gap-2">
                    <Button asChild variant="gradient" size="sm">
                      <Link href={`/parent/analytics?studentId=${encodeURIComponent(student.id)}`}>
                        <TrendingUp className="h-3.5 w-3.5" />
                        {student.parent_entitlement?.advancedAnalytics ? 'Detailed analytics' : 'Progress details'}
                      </Link>
                    </Button>
                    <ParentMessageThread
                      linkId={link.id}
                      currentUserId={parentId}
                      autoOpen={initialLinkId === link.id && initialView === 'chat'}
                    />
                    <ParentAttachments
                      linkId={link.id}
                      currentUserId={parentId}
                      autoOpen={initialLinkId === link.id && initialView === 'files'}
                    />
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          );
        })}
      </div>
      )}

      {activeTab === 'progress' && (
        <div className="space-y-6">
          {multiChildComparison}
          {weeklyReports.length > 0 ? (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Weekly Family Report</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3 md:grid-cols-2">
                {weeklyReports.map((report: any) => (
                  <div key={report.id} className="rounded-lg border p-3">
                    <p className="text-muted-foreground text-xs">{report.week_start_date}</p>
                    <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
                      <span className="bg-muted rounded p-2">
                        XP {report.summary?.xp_earned ?? report.summary?.xp_gained ?? 0}
                      </span>
                      <span className="bg-muted rounded p-2">
                        Quizzes {report.summary?.quizzes_completed ?? report.summary?.quizzes_taken ?? 0}
                      </span>
                      <span className="bg-muted rounded p-2">Study {report.summary?.study_minutes ?? 0}m</span>
                    </div>
                    {report.ai_narrative && (
                      <>
                        <p className="mt-3 text-sm">{report.ai_narrative}</p>
                        <ul className="text-muted-foreground mt-2 list-inside list-disc text-sm">
                          {(report.suggested_actions || []).map((action: string) => (
                            <li key={action}>{action}</li>
                          ))}
                        </ul>
                      </>
                    )}
                    {showAiDecisionFeatures && report.predictionSignal && (
                      <div className="mt-3 rounded-lg border border-violet-500/30 p-2 text-xs">
                        <p>Study continuity signal: {Math.round(report.predictionSignal.dropout_risk_score || 0)}%</p>
                        <p>Study load signal: {Math.round(report.predictionSignal.burnout_risk_score || 0)}%</p>
                      </div>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="text-muted-foreground p-6 text-center text-sm">
                No weekly reports yet — these appear once a full study week has been recorded.
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {activeTab === 'homework' && (
        <div className="grid gap-4 md:grid-cols-2">
          {approvedLinks.map((link) => {
            const student = link.student as any;
            const erp = erpData[student.id];
            return (
              <Card key={link.id}>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <BookOpen className="h-4 w-4 text-violet-400" /> {student.full_name}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {!erp || !erp.erpLinked ? (
                    <p className="text-muted-foreground text-xs">
                      Not linked to a school/college homework tracker yet.
                    </p>
                  ) : erp.homework.upcoming.length === 0 ? (
                    <p className="text-muted-foreground text-xs">No homework recorded.</p>
                  ) : (
                    <div className="space-y-2">
                      {erp.homework.overdueCount > 0 && (
                        <Badge variant="destructive">{erp.homework.overdueCount} overdue</Badge>
                      )}
                      {erp.homework.upcoming.map((item) => (
                        <div key={item.id} className="bg-muted/20 flex items-center justify-between gap-2 rounded-lg p-2 text-xs">
                          <span className="min-w-0 truncate">{item.title}</span>
                          <Badge variant={item.overdue ? 'destructive' : 'outline'}>
                            {item.due_at ? new Date(item.due_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'No due date'}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {activeTab === 'attendance' && (
        <div className="grid gap-4 md:grid-cols-2">
          {approvedLinks.map((link) => {
            const student = link.student as any;
            const erp = erpData[student.id];
            return (
              <Card key={link.id}>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <CalendarCheck className="h-4 w-4 text-violet-400" /> {student.full_name}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {!erp || !erp.erpLinked || erp.attendance.percentage === null ? (
                    <p className="text-muted-foreground text-xs">
                      Not linked to a school/college attendance record yet.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex items-center gap-3">
                        <p className={cn('text-3xl font-bold', erp.attendance.percentage < 75 ? 'text-red-500' : 'text-green-500')}>
                          {erp.attendance.percentage}%
                        </p>
                        <p className="text-muted-foreground text-xs">last 30 days</p>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <InfoPill icon={CalendarCheck} label="Present" value={erp.attendance.presentCount} />
                        <InfoPill icon={AlertCircle} label="Absent" value={erp.attendance.absentCount} />
                        <InfoPill icon={Clock} label="Late" value={erp.attendance.lateCount} />
                      </div>
                    </div>
                  )}
                  {erp?.erpLinked && erp.examResults.length > 0 && (
                    <div className="border-border/70 mt-3 space-y-2 rounded-xl border p-3">
                      <p className="flex items-center gap-1.5 text-xs font-semibold">
                        <Trophy className="h-3.5 w-3.5 text-amber-500" /> Recent exam results
                      </p>
                      {erp.examResults.map((exam) => (
                        <div
                          key={exam.examId}
                          className="bg-muted/20 flex items-center justify-between gap-2 rounded-lg p-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium">
                              {exam.examName}
                              {exam.term ? ` · ${exam.term}` : ''}
                            </p>
                            <p className="text-muted-foreground">
                              {exam.obtainedMarks ?? '—'}/{exam.totalMarks ?? '—'}
                              {exam.percentage !== null ? ` (${exam.percentage}%)` : ''}
                              {exam.classPosition ? ` · Rank #${exam.classPosition}` : ''}
                            </p>
                          </div>
                          {exam.grade && <Badge variant="outline">{exam.grade}</Badge>}
                        </div>
                      ))}
                    </div>
                  )}
                  {familyQuran[student.id] && (
                    <div className="border-border/70 mt-3 rounded-xl border p-3">
                      <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold">
                        <BookOpen className="h-3.5 w-3.5 text-emerald-500" /> Quran Class — {familyQuran[student.id]!.groupName}
                      </p>
                      <p className="text-muted-foreground text-[11px]">
                        with {familyQuran[student.id]!.teacherName} · {familyQuran[student.id]!.sessionTime}
                      </p>
                      {familyQuran[student.id]!.currentLesson && (
                        <p className="mt-1 text-xs">
                          <span className="font-medium">Today&apos;s lesson:</span> {familyQuran[student.id]!.currentLesson}
                        </p>
                      )}
                      <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                        <InfoPill icon={CalendarCheck} label="This month" value={familyQuran[student.id]!.thisMonthAttendance} />
                        <InfoPill
                          icon={CheckIcon}
                          label="Practice today"
                          value={familyQuran[student.id]!.practiceDoneToday ? 'Done' : 'Not yet'}
                        />
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {activeTab === 'fees' && (
        <div className="grid gap-4 md:grid-cols-2">
          {approvedLinks.map((link) => {
            const student = link.student as any;
            const erp = erpData[student.id];
            return (
              <Card key={link.id}>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <ReceiptText className="h-4 w-4 text-emerald-500" /> {student.full_name} — Fee Status
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {!erp || !erp.erpLinked ? (
                    <p className="text-muted-foreground text-xs">Not linked to a school/college fee tracker yet.</p>
                  ) : erp.feeInvoices.length === 0 ? (
                    <p className="text-muted-foreground text-xs">No fee records found.</p>
                  ) : (
                    <div className="space-y-2">
                      {(() => {
                        const totalDue = erp.feeInvoices.reduce((sum, inv) => sum + inv.balance, 0);
                        return (
                          <div className="mb-3 flex items-center justify-between rounded-lg bg-muted/30 p-3">
                            <span className="text-sm font-medium">Total outstanding</span>
                            <span className={cn('text-lg font-bold', totalDue > 0 ? 'text-red-500' : 'text-green-500')}>
                              {totalDue.toLocaleString()} PKR
                            </span>
                          </div>
                        );
                      })()}
                      {erp.feeInvoices.map((inv) => (
                        <div
                          key={inv.id}
                          className="flex items-center justify-between gap-2 rounded-lg border p-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-medium">{inv.voucherNumber}</p>
                            <p className="text-muted-foreground">
                              {inv.dueDate ? new Date(inv.dueDate).toLocaleDateString() : 'No due date'}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="font-semibold">{inv.balance.toLocaleString()} PKR</p>
                            <Badge
                              variant={
                                inv.status === 'paid' ? 'secondary' : inv.status === 'overdue' ? 'destructive' : 'outline'
                              }
                              className="capitalize"
                            >
                              {inv.status}
                            </Badge>
                          </div>
                        </div>
                      ))}
                      {erp.feeInvoices.length > 0 && (
                        <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                          <InfoPill icon={CheckIcon} label="Paid" value={erp.feeInvoices.filter((i) => i.status === 'paid').length} />
                          <InfoPill icon={AlertCircle} label="Overdue" value={erp.feeInvoices.filter((i) => i.status === 'overdue').length} />
                          <InfoPill icon={Clock} label="Pending" value={erp.feeInvoices.filter((i) => i.status === 'issued' || i.status === 'partial').length} />
                        </div>
                      )}
                    </div>
                  )}
                  {erp?.erpLinked && (
                    <Button asChild variant="outline" size="sm" className="mt-3 w-full">
                      <Link href={erp.orgType === 'school' ? '/school/fees' : '/college/fees'}>
                        <ReceiptText className="h-3.5 w-3.5" />
                        View full fee history
                      </Link>
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {activeTab === 'announcements' && (
        <div className="grid gap-4 md:grid-cols-2">
          {approvedLinks.map((link) => {
            const student = link.student as any;
            const erp = erpData[student.id];
            return (
              <Card key={link.id}>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Megaphone className="h-4 w-4 text-amber-500" /> {student.full_name} — Announcements
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {!erp || !erp.erpLinked || erp.announcements.length === 0 ? (
                    <p className="text-muted-foreground text-xs">No recent announcements from the school/college.</p>
                  ) : (
                    <div className="space-y-2">
                      {erp.announcements.map((ann) => (
                        <div
                          key={ann.id}
                          className="rounded-lg border p-2.5 text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{ann.title}</span>
                            {ann.priority && (
                              <Badge
                                variant={ann.priority === 'high' ? 'destructive' : 'secondary'}
                                className="ml-auto text-[10px] capitalize"
                              >
                                {ann.priority}
                              </Badge>
                            )}
                          </div>
                          {ann.body && (
                            <p className="text-muted-foreground mt-1 line-clamp-2">{ann.body}</p>
                          )}
                          {ann.publishedAt && (
                            <p className="text-muted-foreground mt-1 text-[10px]">
                              {new Date(ann.publishedAt).toLocaleDateString(undefined, {
                                weekday: 'short',
                                month: 'short',
                                day: 'numeric',
                              })}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {activeTab === 'achievements' && (
        <div className="grid gap-4 md:grid-cols-2">
          {approvedLinks.map((link) => {
            const student = link.student as any;
            const earnedIds = new Set(
              earnedAchievements.filter((row) => row.user_id === student.id).map((row) => row.achievement_id)
            );
            return (
              <Card key={link.id}>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Trophy className="h-4 w-4 text-amber-500" /> {student.full_name}
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-2 gap-3">
                  {achievements.length === 0 && (
                    <p className="text-muted-foreground col-span-2 text-center text-sm">No achievements set up yet.</p>
                  )}
                  {achievements.map((achievement) => {
                    const isEarned = earnedIds.has(achievement.id);
                    return (
                      <div
                        key={achievement.id}
                        className={cn(
                          'rounded-xl border p-3 text-center',
                          isEarned ? 'border-amber-500/30 bg-amber-500/5' : 'border-border opacity-50'
                        )}
                      >
                        <div className={cn('mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full', isEarned ? 'bg-amber-500/20' : 'bg-muted')}>
                          {isEarned ? <Trophy className="h-5 w-5 text-amber-500" /> : <Lock className="text-muted-foreground h-4 w-4" />}
                        </div>
                        <p className="text-xs font-medium">{achievement.name}</p>
                        <p className="text-muted-foreground mt-0.5 text-[10px]">{achievement.description}</p>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {activeTab === 'goals' && (
        <FamilyGoals
          students={approvedLinks.map((link) => ({ id: (link.student as any).id, full_name: (link.student as any).full_name }))}
          goals={familyGoals}
        />
      )}

      {activeTab === 'alerts' && (
        <div className="space-y-3">
          {(() => {
            const alertItems: { key: string; title: string; body: string; studentName: string; tone: 'amber' | 'red' }[] = [];
            for (const link of approvedLinks) {
              const student = link.student as any;
              for (const insight of insights[student.id] || []) {
                if (insight.type === 'steady') continue;
                alertItems.push({
                  key: `${student.id}-${insight.type}-${insight.title}`,
                  title: insight.title,
                  body: insight.body,
                  studentName: student.full_name,
                  tone: 'amber',
                });
              }
              const erp = erpData[student.id];
              if (erp?.erpLinked) {
                if (erp.homework.overdueCount > 0) {
                  alertItems.push({
                    key: `${student.id}-homework-overdue`,
                    title: `${erp.homework.overdueCount} overdue homework`,
                    body: 'Some assignments have passed their due date.',
                    studentName: student.full_name,
                    tone: 'red',
                  });
                }
                if (erp.attendance.percentage !== null && erp.attendance.percentage < 75) {
                  alertItems.push({
                    key: `${student.id}-attendance-low`,
                    title: `Attendance at ${erp.attendance.percentage}%`,
                    body: 'This is below the typical 75% requirement for the last 30 days.',
                    studentName: student.full_name,
                    tone: 'red',
                  });
                }
              }
              const today = new Date().toISOString().slice(0, 10);
              for (const goal of familyGoals.filter((g) => g.student_id === student.id && g.status === 'active')) {
                if (goal.due_date && goal.due_date < today) {
                  alertItems.push({
                    key: `goal-${goal.id}`,
                    title: `Goal overdue: ${goal.title}`,
                    body: `Was due ${new Date(`${goal.due_date}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}.`,
                    studentName: student.full_name,
                    tone: 'amber',
                  });
                }
              }
            }
            if (alertItems.length === 0) {
              return (
                <Card>
                  <CardContent className="text-muted-foreground p-6 text-center text-sm">
                    No important alerts right now.
                  </CardContent>
                </Card>
              );
            }
            return alertItems.map((alert) => (
              <div
                key={alert.key}
                className={cn(
                  'flex items-start gap-2 rounded-xl border p-3',
                  alert.tone === 'red' ? 'border-red-500/30 bg-red-500/5' : 'border-amber-500/30 bg-amber-500/5'
                )}
              >
                <AlertCircle className={cn('mt-0.5 h-4 w-4 shrink-0', alert.tone === 'red' ? 'text-red-500' : 'text-amber-500')} />
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{alert.title}</p>
                  <p className="text-muted-foreground text-xs">{alert.studentName} · {alert.body}</p>
                </div>
              </div>
            ));
          })()}
        </div>
      )}

      {activeTab === 'communication' && (
        <div className="grid gap-4 md:grid-cols-2">
          {approvedLinks.map((link) => {
            const student = link.student as any;
            const erp = erpData[student.id];
            return (
              <Card key={link.id}>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <MessageCircle className="h-4 w-4 text-violet-400" /> {student.full_name}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <ParentMessageThread
                      linkId={link.id}
                      currentUserId={parentId}
                      autoOpen={initialLinkId === link.id && initialView === 'chat'}
                    />
                    <ParentAttachments
                      linkId={link.id}
                      currentUserId={parentId}
                      autoOpen={initialLinkId === link.id && initialView === 'files'}
                    />
                  </div>
                  {erp?.erpLinked && (
                    <div className="bg-muted/20 rounded-lg border p-2.5 text-xs">
                      <p className="mb-1 font-medium">Talk to teachers</p>
                      <p className="text-muted-foreground mb-2">
                        This child is enrolled in a school/college portal with its own teacher messaging and PTM scheduling.
                      </p>
                      <Button asChild variant="outline" size="sm">
                        <Link href={erp.orgType === 'school' ? '/school' : '/college/dashboard'}>Open school portal</Link>
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

function InviteBox({
  inviteCode,
  creating,
  generateInvite,
  copyCode,
}: {
  inviteCode: string;
  creating: boolean;
  generateInvite: () => void;
  copyCode: () => void;
}) {
  if (!inviteCode) {
    return (
      <Button variant="gradient" onClick={generateInvite} loading={creating} className="w-full">
        <KeyRound className="h-4 w-4" /> Generate Parent Code
      </Button>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-muted-foreground text-xs">
        Share this code with the student. They will enter it under Settings &gt; Parent Link to approve the
        connection.
      </p>
      <div className="flex gap-2">
        <Input value={inviteCode} readOnly className="text-center font-mono text-lg tracking-widest" />
        <Button variant="outline" onClick={copyCode}>
          <Copy className="h-4 w-4" />
        </Button>
      </div>
      <p className="text-xs text-amber-500">This code expires after 24 hours.</p>
      <Button variant="ghost" size="sm" onClick={generateInvite} loading={creating}>
        New Code
      </Button>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: any;
  label: string;
  value: string | number;
  tone: string;
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <Icon className={cn('mb-2 h-5 w-5', tone)} />
        <p className="text-2xl font-bold">{value}</p>
        <p className="text-muted-foreground text-xs">{label}</p>
      </CardContent>
    </Card>
  );
}

function MiniStat({ label, value, tone }: { label: string; value: string | number; tone: string }) {
  return (
    <div className="bg-muted/30 rounded-xl p-3 text-center">
      <p className={cn('text-xl font-bold', tone)}>{value}</p>
      <p className="text-muted-foreground text-[10px]">{label}</p>
    </div>
  );
}

function InfoPill({ icon: Icon, label, value }: { icon: any; label: string; value: string | number }) {
  return (
    <div className="bg-muted/20 flex items-center gap-2 rounded-lg p-2">
      <Icon className="h-3.5 w-3.5 shrink-0 text-violet-400" />
      <div>
        <p className="font-medium">{value}</p>
        <p className="text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}
