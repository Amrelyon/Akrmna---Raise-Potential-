import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Folder,
  FolderOpen,
  Globe,
  Paperclip,
  Plus,
  Printer,
  RotateCcw,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext';
import { SectionGuideButton } from '../components/SectionGuideButton';
import { authFetch } from '../lib/firebase';
import { ASSETS } from '../data/seedData';
import { UserBadge } from '../components/UserBadge';
import { MediaAttachmentFields, MediaBlock, sanitizeHttpUrl } from '../components/MediaBlock';
import { ParticipationControls } from '../components/ParticipationControls';
import { buildEditLogEntry, buildSnapshot, normalizeRestoredSteps } from '../lib/editHistory';
import { ShareLinkButton } from '../components/ShareLinkButton';
import { CertificatePreviewModal } from '../components/CertificatePreviewModal';
import type { CertificateRecord, EducationLesson, MediaAttachment, StepGuideItem } from '../types/akrmna';

interface LessonStepDraft {
  id: string;
  title: string;
  text: string;
  showMedia: boolean;
  media: MediaAttachment;
}

const createBlankLessonStep = (): LessonStepDraft => ({
  id: `es-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  title: '',
  text: '',
  showMedia: false,
  media: {},
});

export const EducationView: React.FC = () => {
  const {
    currentUser,
    isAdminUser,
    educationLessons,
    setEducationLessons,
    updateCurrentUser,
    payKaram,
    submitReport,
    syncRecordToFirestore,
    deleteRecordFromFirestore,
    requireAuth,
    showToast,
    globalSearch,
    focusedShareItem,
  } = useAkrmna();

  const [realityTab, setRealityTab] = useState<'everybody' | 'personal' | 'progress'>('everybody');
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [selectedLessonId, setSelectedLessonId] = useState<string>(educationLessons[0]?.id || '');

  useEffect(() => {
    if (!focusedShareItem || focusedShareItem.section !== 'education') return;
    if (
      focusedShareItem.tab === 'everybody' ||
      focusedShareItem.tab === 'personal' ||
      focusedShareItem.tab === 'progress'
    ) {
      setRealityTab(focusedShareItem.tab);
    }
    if (focusedShareItem.itemId && educationLessons.some((l) => l.id === focusedShareItem.itemId)) {
      setSelectedLessonId(focusedShareItem.itemId);
      setSelectedSubject('all');
      setQuizSubmitted(false);
    }
  }, [focusedShareItem, educationLessons]);
  const [previewCert, setPreviewCert] = useState<CertificateRecord | null>(null);

  // Quiz state
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);

  // Debate state
  const [challengeClaim, setChallengeClaim] = useState('');
  const [challengeProof, setChallengeProof] = useState('');
  const [challengeMedia, setChallengeMedia] = useState<MediaAttachment>({});
  const [rebuttalInputs, setRebuttalInputs] = useState<Record<string, string>>({});
  const [evidenceInputs, setEvidenceInputs] = useState<Record<string, { text: string; proof: string; media?: MediaAttachment }>>({});

  // Create lesson form (supports arbitrary multi-step lessons)
  const [showCreate, setShowCreate] = useState(false);
  const [newLessonMedia, setNewLessonMedia] = useState<MediaAttachment>({});
  const [newLessonForm, setNewLessonForm] = useState({
    subject: 'Technology & Systems',
    category: 'Applied Engineering',
    thing: 'Distributed Governance',
    name: 'Local Resilience Playbook',
    title: '',
  });
  const [newLessonSteps, setNewLessonSteps] = useState<LessonStepDraft[]>([createBlankLessonStep()]);

  // Append step to existing owned lesson
  const [showAddExistingStep, setShowAddExistingStep] = useState(false);
  const [existingStepDraft, setExistingStepDraft] = useState<LessonStepDraft>(createBlankLessonStep);

  const scopedLessons = useMemo(() => {
    return educationLessons.filter((l) => {
      const isPersonal = l.realityScope !== "Everybodys Reality";
      if (realityTab === 'everybody' && isPersonal) return false;
      if (realityTab === 'personal' && (!isPersonal || l.ownerUid !== currentUser.uid)) return false;
      if (selectedSubject !== 'all' && l.path.subject !== selectedSubject) return false;
      if (globalSearch.trim()) {
        const hay = `${l.title} ${l.path.reality} ${l.path.subject} ${l.path.category} ${l.path.thing} ${l.path.name}`.toLowerCase();
        if (!hay.includes(globalSearch.toLowerCase())) return false;
      }
      return true;
    });
  }, [educationLessons, realityTab, currentUser.uid, selectedSubject, globalSearch]);

  const subjects = useMemo(
    () => Array.from(new Set(educationLessons.map((l) => l.path.subject))),
    [educationLessons]
  );

  const activeLesson = useMemo(
    () => scopedLessons.find((l) => l.id === selectedLessonId) || scopedLessons[0] || educationLessons[0],
    [scopedLessons, selectedLessonId, educationLessons]
  );

  const handleGenerateAiQuiz = async () => {
    if (!requireAuth('generate an AI self-correction quiz question')) return;
    if (!activeLesson) return;
    setAiLoading(true);
    try {
      const lessonContent = activeLesson.steps.map((s) => `${s.title}: ${s.text || ''}`).join('\n');
      const res = await authFetch('/api/gemini/quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lessonTitle: activeLesson.title,
          lessonContent,
          existingQuestions: activeLesson.quiz.map((q) => q.question),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.suggestion) {
        showToast(data.error || 'Could not generate AI quiz question.', 'error');
        return;
      }
      const q = data.suggestion as { question: string; options: string[]; correctIndex: number; explanation: string };
      setEducationLessons((prev) =>
        prev.map((l) => {
          if (l.id !== activeLesson.id) return l;
          const updated: EducationLesson = {
            ...l,
            quiz: [
              ...l.quiz,
              {
                id: `q-ai-${Date.now()}`,
                question: q.question,
                options: q.options,
                correctIndex: q.correctIndex,
                explanation: q.explanation,
              },
            ],
          };
          void syncRecordToFirestore('education_lesson', updated.id, updated.title, updated, Boolean(updated.isMock), updated.ownerUid);
          return updated;
        })
      );
      setQuizSubmitted(false);
      showToast('Added new AI self-correction quiz question!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'AI quiz request failed.', 'error');
    } finally {
      setAiLoading(false);
    }
  };

  const quizScore = useMemo(() => {
    if (!activeLesson || activeLesson.quiz.length === 0) return 0;
    const correct = activeLesson.quiz.filter((q) => answers[q.id] === q.correctIndex).length;
    return Math.round((correct / activeLesson.quiz.length) * 100);
  }, [activeLesson, answers]);

  const handleCompleteQuiz = async () => {
    if (!activeLesson) return;
    setQuizSubmitted(true);
    if (quizScore >= 50) {
      const already = currentUser.earnedCertificates.some((c) => c.certificateName.includes(activeLesson.title));
      if (!already) {
        await updateCurrentUser({
          earnedCertificates: [
            ...currentUser.earnedCertificates,
            {
              id: `cert-${Date.now()}`,
              certificateName: `${activeLesson.title} — Knowledge Mastery`,
              category: activeLesson.path.subject,
              studentName: currentUser.displayName,
              studentUid: currentUser.uid,
              studentUin: currentUser.uin,
              creatorName: activeLesson.ownerName,
              completionDate: new Date().toISOString().slice(0, 10),
              score: quizScore,
              verificationId: `AKR-EDU-${Math.floor(10000 + Math.random() * 89999)}`,
              unlocked: false,
            },
          ],
        });
      }
    }
  };

  const handleSubmitDebate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLesson || !challengeClaim.trim()) return;
    const hasMedia = challengeMedia.videoUrl || challengeMedia.imageUrl || challengeMedia.documentUrl || challengeMedia.linkUrl;
    setEducationLessons((prev) =>
      prev.map((l) => {
        if (l.id !== activeLesson.id) return l;
        const updated: EducationLesson = {
          ...l,
          debates: [
            {
              id: `deb-${Date.now()}`,
              challengerUid: currentUser.uid,
              challengerName: currentUser.displayName,
              claim: challengeClaim.trim(),
              proofLink: challengeProof.trim() || 'https://akrmna.com/proof',
              media: hasMedia ? challengeMedia : undefined,
              editLog: [],
              votesChallenger: [currentUser.uid],
              votesOwner: [],
              evidenceComments: [],
              createdAt: new Date().toISOString(),
            },
            ...l.debates,
          ],
        };
        void syncRecordToFirestore('education_lesson', updated.id, updated.title, updated, Boolean(updated.isMock), updated.ownerUid);
        return updated;
      })
    );
    setChallengeClaim('');
    setChallengeProof('');
    setChallengeMedia({});
    showToast('Misinformation challenge & proof link submitted.', 'success');
  };

  const handleVoteDebate = (debateId: string, side: 'challenger' | 'owner') => {
    if (!activeLesson) return;
    setEducationLessons((prev) =>
      prev.map((l) => {
        if (l.id !== activeLesson.id) return l;
        const updated: EducationLesson = {
          ...l,
          debates: l.debates.map((d) => {
            if (d.id !== debateId) return d;
            const vc = d.votesChallenger.filter((u) => u !== currentUser.uid);
            const vo = d.votesOwner.filter((u) => u !== currentUser.uid);
            return {
              ...d,
              votesChallenger: side === 'challenger' ? [...vc, currentUser.uid] : vc,
              votesOwner: side === 'owner' ? [...vo, currentUser.uid] : vo,
            };
          }),
        };
        void syncRecordToFirestore('education_lesson', updated.id, updated.title, updated, Boolean(updated.isMock), updated.ownerUid);
        return updated;
      })
    );
  };

  const moveCreateStep = (index: number, delta: -1 | 1) => {
    setNewLessonSteps((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  const handleCreateLesson = (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuth('publish a lesson to the Tree of Knowledge')) return;
    if (!newLessonForm.title.trim()) return;

    const validDrafts = newLessonSteps.filter(
      (s) =>
        s.title.trim() ||
        s.text.trim() ||
        s.media.videoUrl ||
        s.media.imageUrl ||
        s.media.documentUrl ||
        s.media.linkUrl
    );
    const builtSteps: StepGuideItem[] = (
      validDrafts.length > 0 ? validDrafts : [newLessonSteps[0] || createBlankLessonStep()]
    ).map((s, idx) => ({
      id: s.id,
      stepNumber: idx + 1,
      title: s.title.trim() || (idx === 0 ? 'Core Concept' : `Step ${idx + 1}`),
      text: s.text.trim(),
      videoUrl: s.media.videoUrl || undefined,
      imageUrl: s.media.imageUrl || undefined,
      documentUrl: s.media.documentUrl || undefined,
      linkUrl: s.media.linkUrl || undefined,
    }));

    const firstStepTitle = builtSteps[0]?.title || 'Core Concept';
    const created: EducationLesson = {
      id: `edu-${Date.now()}`,
      ownerUid: currentUser.uid,
      ownerUin: currentUser.uin,
      ownerName: currentUser.displayName,
      realityScope: realityTab === 'everybody' ? "Everybodys Reality" : `${currentUser.displayName}'s Reality`,
      path: {
        reality: realityTab === 'everybody' ? 'Shared Reality' : 'Personal Reality',
        subject: newLessonForm.subject,
        category: newLessonForm.category,
        thing: newLessonForm.thing,
        name: newLessonForm.name,
      },
      title: newLessonForm.title.trim(),
      media: (newLessonMedia.videoUrl || newLessonMedia.imageUrl || newLessonMedia.documentUrl || newLessonMedia.linkUrl || newLessonMedia.text)
        ? newLessonMedia
        : undefined,
      editLog: [],
      steps: builtSteps,
      quiz: [
        {
          id: `q-${Date.now()}`,
          question: `What is the primary concept covered in "${newLessonForm.title.trim()}"?`,
          options: [firstStepTitle, 'Unverified Guess', 'None', 'Skip'],
          correctIndex: 0,
          explanation: `Review ${builtSteps.map((s) => `Step ${s.stepNumber}: ${s.title}`).join(' · ')}.`,
        },
      ],
      debates: [],
      createdAt: new Date().toISOString(),
      isMock: false,
    };
    setEducationLessons((prev) => [created, ...prev]);
    void syncRecordToFirestore('education_lesson', created.id, created.title, created, false, created.ownerUid);
    setSelectedLessonId(created.id);
    setShowCreate(false);
    setNewLessonMedia({});
    setNewLessonForm((f) => ({ ...f, title: '' }));
    setNewLessonSteps([createBlankLessonStep()]);
    showToast(`Published "${created.title}" with ${builtSteps.length} ${builtSteps.length === 1 ? 'step' : 'steps'}.`, 'success');
  };

  const handleAppendStepToActiveLesson = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLesson) return;
    if (!requireAuth('add a step to this lesson')) return;
    if (activeLesson.ownerUid !== currentUser.uid && !isAdminUser) {
      showToast('Only the lesson author or an admin can add steps.', 'error');
      return;
    }
    if (!existingStepDraft.title.trim() && !existingStepDraft.text.trim()) {
      showToast('Enter a step title or content before adding.', 'error');
      return;
    }
    const nextStepNumber = activeLesson.steps.length + 1;
    const newStep: StepGuideItem = {
      id: existingStepDraft.id,
      stepNumber: nextStepNumber,
      title: existingStepDraft.title.trim() || `Step ${nextStepNumber}`,
      text: existingStepDraft.text.trim(),
      videoUrl: existingStepDraft.media.videoUrl || undefined,
      imageUrl: existingStepDraft.media.imageUrl || undefined,
      documentUrl: existingStepDraft.media.documentUrl || undefined,
      linkUrl: existingStepDraft.media.linkUrl || undefined,
    };
    setEducationLessons((prev) =>
      prev.map((l) => {
        if (l.id !== activeLesson.id) return l;
        const updated: EducationLesson = {
          ...l,
          steps: [...l.steps, newStep],
          editLog: [
            ...(l.editLog || []),
            buildEditLogEntry({
              editorName: currentUser.displayName,
              editorUin: currentUser.uin,
              summary: `Added Step ${nextStepNumber}: ${newStep.title}`,
              previousSnapshot: buildSnapshot({
                title: l.title,
                media: l.media,
                steps: l.steps,
                metadata: {
                  reality: l.path.reality,
                  subject: l.path.subject,
                  category: l.path.category,
                  thing: l.path.thing,
                  name: l.path.name,
                },
              }),
              nextSnapshot: buildSnapshot({
                title: l.title,
                media: l.media,
                steps: [...l.steps, newStep],
                metadata: {
                  reality: l.path.reality,
                  subject: l.path.subject,
                  category: l.path.category,
                  thing: l.path.thing,
                  name: l.path.name,
                },
              }),
            }),
          ],
        };
        void syncRecordToFirestore('education_lesson', updated.id, updated.title, updated, Boolean(updated.isMock), updated.ownerUid);
        return updated;
      })
    );
    setExistingStepDraft(createBlankLessonStep());
    setShowAddExistingStep(false);
    showToast(`Added Step ${nextStepNumber}: "${newStep.title}".`, 'success');
  };

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--ak-border)] pb-4">
        <div>
          <p className="text-xs uppercase tracking-widest opacity-60">Reality → Subjects → Categories → Things → Names</p>
          <h1 className="text-2xl sm:text-3xl font-bold mt-1">Education & Tree of Knowledge</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setRealityTab('everybody')}
            className={`px-3 py-2 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer ${
              realityTab === 'everybody' ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
            }`}
          >
            <Globe className="w-3.5 h-3.5" /> Everybody&apos;s Reality
          </button>
          <button
            type="button"
            onClick={() => setRealityTab('personal')}
            className={`px-3 py-2 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer ${
              realityTab === 'personal' ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
            }`}
          >
            <User className="w-3.5 h-3.5" /> My Personal Reality
          </button>
          <button
            type="button"
            onClick={() => setRealityTab('progress')}
            className={`px-3 py-2 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer ${
              realityTab === 'progress' ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" /> Knowledge Map & Progress ({currentUser.enrolledCourseIds.length})
          </button>
          <button
            type="button"
            onClick={() => setShowCreate((s) => !s)}
            className="ak-gold-btn px-3 py-2 rounded-lg text-xs flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Lesson Node
          </button>
          <SectionGuideButton section="education" />
        </div>
      </div>

      {realityTab === 'progress' && (
        <div className="space-y-4">
          <div className="ak-gold-container rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-lg">Knowledge Tree Completion Map</h2>
              <p className="text-xs opacity-80">Visualizing completed vs remaining nodes across Reality → Subjects → Categories → Things → Names</p>
            </div>
            <div className="font-mono-num text-sm font-bold">
              {currentUser.earnedCertificates.length} / {educationLessons.length} Lessons Certified
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {educationLessons.map((l) => {
              const enrolled = currentUser.enrolledCourseIds.includes(l.id);
              const certified = currentUser.earnedCertificates.some((c) => c.certificateName.includes(l.title));
              return (
                <div key={l.id} className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-4 space-y-2">
                  <div className="text-[11px] font-semibold text-[#C5A059]">
                    {l.path.reality} → {l.path.subject} → {l.path.category} → {l.path.thing} → {l.path.name}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-sm">{l.title}</h3>
                    <span className={`text-xs font-bold ${certified ? 'text-emerald-600' : enrolled ? 'text-[#C5A059]' : 'opacity-60'}`}>
                      {certified ? 'Completed' : enrolled ? 'In Progress' : 'Not Started'}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                    <div className="h-full bg-[#C5A059]" style={{ width: certified ? '100%' : enrolled ? '45%' : '0%' }} />
                  </div>
                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedLessonId(l.id);
                        setRealityTab('everybody');
                      }}
                      className="ak-gold-btn px-3 py-1 rounded text-xs cursor-pointer"
                    >
                      Open Lesson
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {showCreate && (
        <form onSubmit={handleCreateLesson} className="ak-gold-container rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold text-lg">Create Knowledge Tree Lesson</h2>
            <span className="text-xs font-mono-num font-semibold px-2.5 py-1 rounded-lg bg-white/80 text-[#1A1610] border border-[#C5A059]/60">
              {newLessonSteps.length} {newLessonSteps.length === 1 ? 'Step' : 'Steps'}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
            <input type="text" value={newLessonForm.subject} onChange={(e) => setNewLessonForm((f) => ({ ...f, subject: e.target.value }))} placeholder="Subject" className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]" />
            <input type="text" value={newLessonForm.category} onChange={(e) => setNewLessonForm((f) => ({ ...f, category: e.target.value }))} placeholder="Category" className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]" />
            <input type="text" value={newLessonForm.thing} onChange={(e) => setNewLessonForm((f) => ({ ...f, thing: e.target.value }))} placeholder="Thing" className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]" />
            <input type="text" value={newLessonForm.name} onChange={(e) => setNewLessonForm((f) => ({ ...f, name: e.target.value }))} placeholder="Name" className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]" />
          </div>
          <div className="text-xs">
            <input
              type="text"
              required
              value={newLessonForm.title}
              onChange={(e) => setNewLessonForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="Lesson Title (required)"
              className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-medium"
            />
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#9C7A35]">
                Lesson Steps (Optional Multi-Step Guide)
              </span>
              <button
                type="button"
                onClick={() => setNewLessonSteps((prev) => [...prev, createBlankLessonStep()])}
                className="px-3 py-1.5 rounded-lg border border-[#C5A059] bg-white text-[#1A1610] text-xs font-semibold inline-flex items-center gap-1 hover:bg-[#FAF5E8] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-[#9C7A35]" /> Add Step
              </button>
            </div>

            {newLessonSteps.map((st, idx) => (
              <div key={st.id} className="rounded-xl border border-[#C5A059]/70 bg-white/85 text-[#1A1610] p-3.5 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-xs px-2 py-0.5 rounded bg-[#C5A059]/20 text-[#6F531B]">
                    Step {idx + 1}
                  </span>
                  <div className="flex items-center gap-1">
                    {newLessonSteps.length > 1 && (
                      <>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveCreateStep(idx, -1)}
                          title="Move step up"
                          className="p-1 rounded border border-[#C5A059]/50 hover:bg-[#FAF5E8] disabled:opacity-40 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === newLessonSteps.length - 1}
                          onClick={() => moveCreateStep(idx, 1)}
                          title="Move step down"
                          className="p-1 rounded border border-[#C5A059]/50 hover:bg-[#FAF5E8] disabled:opacity-40 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setNewLessonSteps((prev) =>
                          prev.map((item) => (item.id === st.id ? { ...item, showMedia: !item.showMedia } : item))
                        )
                      }
                      className="px-2 py-1 rounded border border-[#C5A059]/60 hover:bg-[#FAF5E8] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Paperclip className="w-3 h-3" /> {st.showMedia ? 'Hide Media' : 'Step Media'}
                    </button>
                    {newLessonSteps.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setNewLessonSteps((prev) => prev.filter((item) => item.id !== st.id))}
                        title="Remove step"
                        className="p-1 rounded border border-red-300 text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <input
                  type="text"
                  value={st.title}
                  onChange={(e) =>
                    setNewLessonSteps((prev) =>
                      prev.map((item) => (item.id === st.id ? { ...item, title: e.target.value } : item))
                    )
                  }
                  placeholder={`Step ${idx + 1} Title (e.g. Core Concept, Practical Setup, Verification)`}
                  className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                />
                <textarea
                  rows={2}
                  value={st.text}
                  onChange={(e) =>
                    setNewLessonSteps((prev) =>
                      prev.map((item) => (item.id === st.id ? { ...item, text: e.target.value } : item))
                    )
                  }
                  placeholder={`Step ${idx + 1} detailed factual content (used by AI Quiz generator)...`}
                  className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                />
                {st.showMedia && (
                  <MediaAttachmentFields
                    compact
                    value={st.media}
                    onChange={(m) =>
                      setNewLessonSteps((prev) =>
                        prev.map((item) => (item.id === st.id ? { ...item, media: m } : item))
                      )
                    }
                  />
                )}
              </div>
            ))}

            <button
              type="button"
              onClick={() => setNewLessonSteps((prev) => [...prev, createBlankLessonStep()])}
              className="w-full py-2 rounded-xl border border-dashed border-[#C5A059] bg-white/60 hover:bg-white text-[#1A1610] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#9C7A35]" /> Add Another Step (Step {newLessonSteps.length + 1})
            </button>
          </div>

          <div className="space-y-1">
            <span className="text-[11px] font-semibold opacity-80 block">Lesson Overview Media (Optional)</span>
            <MediaAttachmentFields compact value={newLessonMedia} onChange={setNewLessonMedia} />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowCreate(false);
                setNewLessonSteps([createBlankLessonStep()]);
              }}
              className="px-3 py-2 rounded-lg border border-[#C5A059] text-xs cursor-pointer"
            >
              Cancel
            </button>
            <button type="submit" className="ak-gold-btn px-4 py-2 rounded-lg text-xs cursor-pointer">
              Publish Lesson ({newLessonSteps.length} {newLessonSteps.length === 1 ? 'Step' : 'Steps'})
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Windows-Style Folder Explorer */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-4 space-y-3">
            <h2 className="font-bold text-sm flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-[#C5A059]" /> Knowledge Directory
            </h2>
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)] text-xs"
            >
              <option value="all">All Subjects</option>
              {subjects.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>

            <div className="space-y-2">
              {scopedLessons.map((lesson) => {
                const active = activeLesson?.id === lesson.id;
                return (
                  <div
                    key={lesson.id}
                    data-share-id={lesson.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      setSelectedLessonId(lesson.id);
                      setQuizSubmitted(false);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedLessonId(lesson.id);
                        setQuizSubmitted(false);
                      }
                    }}
                    className={`w-full text-left p-3 rounded-xl border transition cursor-pointer ${
                      active
                        ? 'ak-gold-container border-[#C5A059]'
                        : 'border-[var(--ak-border)] hover:border-[#C5A059]/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[11px] opacity-75 min-w-0">
                        <Folder className="w-3.5 h-3.5 text-[#C5A059] shrink-0" />
                        <span className="truncate">{lesson.path.subject}</span>
                        <ChevronRight className="w-3 h-3 shrink-0" />
                        <span className="truncate">{lesson.path.category}</span>
                      </div>
                      <ShareLinkButton
                        section="education"
                        itemId={lesson.id}
                        title={lesson.title}
                        iconOnly
                        compact
                        variant="subtle"
                      />
                    </div>
                    <p className="font-bold text-sm mt-1">{lesson.title}</p>
                    <p className="text-[11px] opacity-70">
                      {lesson.path.thing} · {lesson.steps.length} {lesson.steps.length === 1 ? 'Step' : 'Steps'} · {lesson.quiz.length} Quiz Qs
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Certificates */}
          <div className="ak-gold-container rounded-2xl p-4 space-y-3">
            <h3 className="font-bold text-sm flex items-center gap-2">
              <Award className="w-4 h-4 text-[#9C7A35]" /> Academy Certificates
            </h3>
            {currentUser.earnedCertificates.map((c) => (
              <div key={c.id} data-share-id={c.id} className="bg-white/80 rounded-xl p-3 border border-[#C5A059] space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <img src={ASSETS.certificateSeal} alt="Seal" className="w-9 h-9 rounded-lg object-cover shrink-0" />
                    <div className="min-w-0">
                      <p className="font-bold truncate text-[#1A1610]">{c.certificateName}</p>
                      <p className="font-mono-num opacity-75 text-[#5C4E36]">
                        {c.score}% · {c.completionDate} · {c.verificationId}
                      </p>
                      <p className="opacity-75 text-[#5C4E36] truncate">
                        Author: {c.creatorName} · UID: {c.studentUid || currentUser.uid}
                      </p>
                    </div>
                  </div>
                  {c.unlocked ? (
                    <span className="text-emerald-700 font-bold shrink-0">Unlocked</span>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await payKaram({
                          toUin: 'AKRMNA-TREASURY',
                          toName: 'Akrmna Certification Authority',
                          amountKaram: 50,
                          type: 'CertificateUnlock',
                          description: `Unlock ${c.certificateName}`,
                        });
                        if (ok) {
                          await updateCurrentUser({
                            earnedCertificates: currentUser.earnedCertificates.map((x) =>
                              x.id === c.id ? { ...x, unlocked: true } : x
                            ),
                          });
                        }
                      }}
                      className="ak-gold-btn px-2.5 py-1 rounded text-[11px] shrink-0 cursor-pointer"
                    >
                      Unlock 50 K
                    </button>
                  )}
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setPreviewCert({ ...c, studentUid: c.studentUid || currentUser.uid })}
                    className="px-2.5 py-1 rounded border border-[#C5A059] bg-white text-[#1A1610] font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-[#FAF5E8]"
                  >
                    <Printer className="w-3 h-3 text-[#96722D]" /> Print / Share
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Lesson Workspace + AI Self-Correction Quiz + Misinformation Debates */}
        <div className="lg:col-span-8 space-y-6">
          {activeLesson ? (
            <>
              <div data-share-id={`lesson-detail-${activeLesson.id}`} className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-4">
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#C5A059]">
                  <span>{activeLesson.path.reality}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                  <span>{activeLesson.path.subject}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                  <span>{activeLesson.path.category}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                  <span>{activeLesson.path.thing}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                  <span>{activeLesson.path.name}</span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-2xl font-bold">{activeLesson.title}</h2>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const enrolled = currentUser.enrolledCourseIds.includes(activeLesson.id);
                        const next = enrolled
                          ? currentUser.enrolledCourseIds.filter((id) => id !== activeLesson.id)
                          : [...currentUser.enrolledCourseIds, activeLesson.id];
                        void updateCurrentUser({ enrolledCourseIds: next });
                        showToast(enrolled ? 'Removed from enrolled courses.' : 'Enrolled in course!', 'success');
                      }}
                      className="ak-gold-btn px-3 py-1.5 rounded-lg text-xs cursor-pointer"
                    >
                      {currentUser.enrolledCourseIds.includes(activeLesson.id) ? 'Enrolled ✓' : 'Enroll in Course'}
                    </button>
                    <UserBadge uid={activeLesson.ownerUid} name={activeLesson.ownerName} uin={activeLesson.ownerUin} compact />
                  </div>
                </div>

                <MediaBlock media={activeLesson.media} />

                <ParticipationControls
                  shareSection="education"
                  shareItemId={activeLesson.id}
                  shareTitle={activeLesson.title}
                  shareSummary={activeLesson.steps[0]?.text || activeLesson.media?.text}
                  isOwner={activeLesson.ownerUid === currentUser.uid}
                  isAdmin={isAdminUser}
                  hasChildParticipation={activeLesson.debates.length > 0}
                  editLog={activeLesson.editLog}
                  initialTitle={activeLesson.title}
                  titleLabel="Lesson Title"
                  textLabel="Overview & Main Media / Video"
                  initialMedia={activeLesson.media || { text: '' }}
                  initialSteps={activeLesson.steps}
                  initialExtraFields={[
                    { key: 'reality', label: 'Reality / Branch', type: 'text', value: activeLesson.path.reality },
                    { key: 'subject', label: 'Subject', type: 'text', value: activeLesson.path.subject },
                    { key: 'category', label: 'Category', type: 'text', value: activeLesson.path.category },
                    { key: 'thing', label: 'Topic / Thing', type: 'text', value: activeLesson.path.thing },
                    { key: 'name', label: 'Lesson Name', type: 'text', value: activeLesson.path.name },
                  ]}
                  onSaveFullEdit={({ title, media, steps, extraFields, summary }) => {
                    setEducationLessons((prev) =>
                      prev.map((l) => {
                        if (l.id !== activeLesson.id) return l;
                        const nextPath = {
                          reality: String(extraFields?.reality ?? l.path.reality).trim() || l.path.reality,
                          subject: String(extraFields?.subject ?? l.path.subject).trim() || l.path.subject,
                          category: String(extraFields?.category ?? l.path.category).trim() || l.path.category,
                          thing: String(extraFields?.thing ?? l.path.thing).trim() || l.path.thing,
                          name: String(extraFields?.name ?? l.path.name).trim() || l.path.name,
                        };
                        const nextTitle = title || l.title;
                        const nextSteps = steps !== undefined ? steps : l.steps;
                        const prevSnap = buildSnapshot({
                          title: l.title,
                          media: l.media,
                          steps: l.steps,
                          metadata: {
                            reality: l.path.reality,
                            subject: l.path.subject,
                            category: l.path.category,
                            thing: l.path.thing,
                            name: l.path.name,
                          },
                        });
                        const nextSnap = buildSnapshot({
                          title: nextTitle,
                          media,
                          steps: nextSteps,
                          metadata: nextPath,
                        });
                        const logEntry = buildEditLogEntry({
                          editorName: currentUser.displayName,
                          editorUin: currentUser.uin,
                          summary,
                          previousSnapshot: prevSnap,
                          nextSnapshot: nextSnap,
                        });
                        const updated: EducationLesson = {
                          ...l,
                          title: nextTitle,
                          path: nextPath,
                          media,
                          steps: nextSteps,
                          editLog: [...(l.editLog || []), logEntry],
                        };
                        void syncRecordToFirestore('education_lesson', updated.id, updated.title, updated, Boolean(updated.isMock), updated.ownerUid);
                        return updated;
                      })
                    );
                    showToast('Lesson (details, media, path & steps) updated & previous version saved.', 'success');
                  }}
                  onRestoreVersion={(entry, idx) => {
                    const snap = entry.previousSnapshot;
                    if (!snap) return;
                    setEducationLessons((prev) =>
                      prev.map((l) => {
                        if (l.id !== activeLesson.id) return l;
                        const currentSnap = buildSnapshot({
                          title: l.title,
                          media: l.media,
                          steps: l.steps,
                          metadata: {
                            reality: l.path.reality,
                            subject: l.path.subject,
                            category: l.path.category,
                            thing: l.path.thing,
                            name: l.path.name,
                          },
                        });
                        const restoredPath = {
                          reality: String(snap.metadata?.reality ?? l.path.reality),
                          subject: String(snap.metadata?.subject ?? l.path.subject),
                          category: String(snap.metadata?.category ?? l.path.category),
                          thing: String(snap.metadata?.thing ?? l.path.thing),
                          name: String(snap.metadata?.name ?? l.path.name),
                        };
                        const restored: EducationLesson = {
                          ...l,
                          title: snap.title ?? l.title,
                          path: restoredPath,
                          media: snap.media ?? l.media,
                          steps: snap.steps ? normalizeRestoredSteps(snap.steps) : l.steps,
                          editLog: [
                            ...(l.editLog || []),
                            buildEditLogEntry({
                              editorName: currentUser.displayName,
                              editorUin: currentUser.uin,
                              summary: `Restored version from before edit #${idx + 1}`,
                              previousSnapshot: currentSnap,
                              nextSnapshot: snap,
                            }),
                          ],
                        };
                        void syncRecordToFirestore('education_lesson', restored.id, restored.title, restored, Boolean(restored.isMock), restored.ownerUid);
                        return restored;
                      })
                    );
                    showToast('Restored previous lesson version.', 'success');
                  }}
                  onDelete={() => {
                    setEducationLessons((prev) => prev.filter((l) => l.id !== activeLesson.id));
                    void deleteRecordFromFirestore('platform_records', activeLesson.id);
                    showToast(`Deleted lesson "${activeLesson.title}".`, 'info');
                  }}
                  onReport={(reason) => submitReport('EducationLesson', activeLesson.id, activeLesson.title, reason)}
                />

                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#C5A059]">
                      Lesson Steps ({activeLesson.steps.length})
                    </span>
                    {(activeLesson.ownerUid === currentUser.uid || isAdminUser) && (
                      <button
                        type="button"
                        onClick={() => {
                          setExistingStepDraft(createBlankLessonStep());
                          setShowAddExistingStep((v) => !v);
                        }}
                        className="px-2.5 py-1 rounded-lg border border-[#C5A059] text-xs font-semibold inline-flex items-center gap-1 hover:bg-[#C5A059]/10 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 text-[#C5A059]" />
                        {showAddExistingStep ? 'Close Step Form' : `Add Step ${activeLesson.steps.length + 1}`}
                      </button>
                    )}
                  </div>

                  {showAddExistingStep && (activeLesson.ownerUid === currentUser.uid || isAdminUser) && (
                    <form onSubmit={handleAppendStepToActiveLesson} className="ak-gold-container rounded-xl p-4 space-y-2.5 text-xs">
                      <div className="font-bold">Add Step {activeLesson.steps.length + 1} to &ldquo;{activeLesson.title}&rdquo;</div>
                      <input
                        type="text"
                        value={existingStepDraft.title}
                        onChange={(e) => setExistingStepDraft((d) => ({ ...d, title: e.target.value }))}
                        placeholder={`Step ${activeLesson.steps.length + 1} Title`}
                        className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                      />
                      <textarea
                        rows={2}
                        value={existingStepDraft.text}
                        onChange={(e) => setExistingStepDraft((d) => ({ ...d, text: e.target.value }))}
                        placeholder={`Step ${activeLesson.steps.length + 1} content...`}
                        className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                      />
                      <MediaAttachmentFields
                        compact
                        value={existingStepDraft.media}
                        onChange={(m) => setExistingStepDraft((d) => ({ ...d, media: m }))}
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowAddExistingStep(false)}
                          className="px-3 py-1.5 rounded-lg border border-[#C5A059] cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button type="submit" className="ak-gold-btn px-3.5 py-1.5 rounded-lg cursor-pointer">
                          Save Step {activeLesson.steps.length + 1}
                        </button>
                      </div>
                    </form>
                  )}

                  {activeLesson.steps.map((st) => (
                    <div key={st.id} className="ak-gold-container rounded-xl p-4">
                      <p className="font-bold text-sm">Step {st.stepNumber}: {st.title}</p>
                      <p className="text-sm opacity-90 mt-1 leading-relaxed">{st.text}</p>
                      <MediaBlock media={{ videoUrl: st.videoUrl, imageUrl: st.imageUrl, documentUrl: st.documentUrl, linkUrl: st.linkUrl }} compact />
                    </div>
                  ))}
                </div>
              </div>

              {/* Self-Correction Quiz & AI Generator */}
              <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-lg flex items-center gap-2">
                      <BookOpen className="w-5 h-5 text-[#C5A059]" /> Retakeable Self-Correction Quiz
                    </h3>
                    <p className="text-xs opacity-70">Instant answer verification & AI-generated study questions</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={aiLoading}
                      onClick={() => void handleGenerateAiQuiz()}
                      className="ak-gold-btn px-3 py-2 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {aiLoading ? 'Generating Quiz...' : 'Generate AI Quiz Question'}
                    </button>
                    {quizSubmitted && (
                      <button
                        type="button"
                        onClick={() => {
                          setQuizSubmitted(false);
                          setAnswers({});
                        }}
                        className="px-3 py-2 rounded-lg border border-[var(--ak-border)] text-xs flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Retake
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-4">
                  {activeLesson.quiz.map((q, qi) => (
                    <div key={q.id} className="p-4 rounded-xl border border-[var(--ak-border)] space-y-2">
                      <p className="font-semibold text-sm">{qi + 1}. {q.question}</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        {q.options.map((opt, oi) => {
                          const picked = answers[q.id] === oi;
                          const isCorrect = q.correctIndex === oi;
                          return (
                            <label
                              key={oi}
                              className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer ${
                                quizSubmitted && isCorrect
                                  ? 'border-emerald-500 bg-emerald-500/10 font-semibold'
                                  : quizSubmitted && picked && !isCorrect
                                    ? 'border-red-500 bg-red-500/10'
                                    : picked
                                      ? 'border-[#C5A059]'
                                      : 'border-[var(--ak-border)]'
                              }`}
                            >
                              <input
                                type="radio"
                                name={q.id}
                                checked={picked}
                                onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: oi }))}
                              />
                              <span>{opt}</span>
                            </label>
                          );
                        })}
                      </div>
                      {quizSubmitted && (
                        <p className="text-xs pt-1 text-[#C5A059] font-medium">
                          Self-Correction: {q.explanation}
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between">
                  {quizSubmitted ? (
                    <p className="font-bold text-sm flex items-center gap-1.5 text-emerald-500">
                      <CheckCircle2 className="w-4 h-4" /> Score: <span className="font-mono-num">{quizScore}%</span>
                    </p>
                  ) : (
                    <span className="text-xs opacity-65">Score ≥ 50% records a Knowledge Certificate</span>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleCompleteQuiz()}
                    className="ak-gold-btn px-5 py-2 rounded-lg text-xs cursor-pointer"
                  >
                    Submit Quiz Answers
                  </button>
                </div>
              </div>

              {/* Misinformation Debate & Proof Accuracy Polls */}
              <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-4">
                <h3 className="font-bold text-lg flex items-center gap-2">
                  <AlertCircle className="w-5 h-5 text-[#C5A059]" /> Misinformation Debate & Proof Accuracy Polls
                </h3>

                <form onSubmit={handleSubmitDebate} className="space-y-2 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      required
                      value={challengeClaim}
                      onChange={(e) => setChallengeClaim(e.target.value)}
                      placeholder="Flag misinformation or propose factual correction..."
                      className="sm:col-span-2 px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                    />
                    <div className="flex gap-2">
                      <input
                        type="url"
                        value={challengeProof}
                        onChange={(e) => setChallengeProof(e.target.value)}
                        placeholder="Proof URL"
                        className="flex-1 px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                      />
                      <button type="submit" className="ak-gold-btn px-3 py-2 rounded-lg cursor-pointer">
                        Challenge
                      </button>
                    </div>
                  </div>
                  <MediaAttachmentFields compact value={challengeMedia} onChange={setChallengeMedia} />
                </form>

                {activeLesson.debates.map((d) => {
                  const ev = evidenceInputs[d.id] || { text: '', proof: '' };
                  return (
                  <div key={d.id} className="ak-gold-container rounded-xl p-4 space-y-2 text-xs">
                    <p className="font-bold">Challenge by {d.challengerName}: {d.claim}</p>
                    {sanitizeHttpUrl(d.proofLink) && (
                      <a href={sanitizeHttpUrl(d.proofLink)} target="_blank" rel="noopener noreferrer" className="underline">
                        Challenger Proof Link
                      </a>
                    )}
                    <MediaBlock media={d.media} compact />
                    <ParticipationControls
                      compact
                      isOwner={d.challengerUid === currentUser.uid}
                      isAdmin={isAdminUser}
                      hasChildParticipation={d.evidenceComments.length > 0 || Boolean(d.ownerReply) || d.votesChallenger.length > 1 || d.votesOwner.length > 0}
                      editLog={d.editLog}
                      initialMedia={{ text: d.claim, ...(d.media || {}) }}
                      onSaveEdit={(nextMedia, summary) => {
                        setEducationLessons((prev) =>
                          prev.map((l) => {
                            if (l.id !== activeLesson.id) return l;
                            const updated: EducationLesson = {
                              ...l,
                              debates: l.debates.map((db) =>
                                db.id !== d.id
                                  ? db
                                  : {
                                      ...db,
                                      claim: nextMedia.text || db.claim,
                                      media: { ...nextMedia, text: undefined },
                                      editLog: [
                                        ...(db.editLog || []),
                                        {
                                          editedAt: new Date().toISOString(),
                                          editorName: currentUser.displayName,
                                          editorUin: currentUser.uin,
                                          summary,
                                          previousText: db.claim,
                                        },
                                      ],
                                    }
                              ),
                            };
                            void syncRecordToFirestore('education_lesson', updated.id, updated.title, updated, Boolean(updated.isMock), updated.ownerUid);
                            return updated;
                          })
                        );
                        showToast('Challenge updated & logged.', 'success');
                      }}
                      onDelete={() => {
                        setEducationLessons((prev) =>
                          prev.map((l) => {
                            if (l.id !== activeLesson.id) return l;
                            const updated: EducationLesson = { ...l, debates: l.debates.filter((db) => db.id !== d.id) };
                            void syncRecordToFirestore('education_lesson', updated.id, updated.title, updated, Boolean(updated.isMock), updated.ownerUid);
                            return updated;
                          })
                        );
                        showToast('Deleted misinformation challenge.', 'info');
                      }}
                      onReport={(reason) => submitReport('EducationDebate', `${activeLesson.id}::${d.id}`, d.claim, reason)}
                    />
                    {d.ownerReply ? (
                      <div className="bg-white/80 p-2.5 rounded-lg">
                        <strong>Author Rebuttal:</strong> {d.ownerReply}
                      </div>
                    ) : (
                      activeLesson.ownerUid === currentUser.uid && (
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={rebuttalInputs[d.id] || ''}
                            onChange={(e) => setRebuttalInputs((p) => ({ ...p, [d.id]: e.target.value }))}
                            placeholder="Write author rebuttal..."
                            className="flex-1 px-2.5 py-1.5 rounded bg-white text-[#1A1610] border border-[#C5A059]"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const txt = (rebuttalInputs[d.id] || '').trim();
                              if (!txt) return;
                              setEducationLessons((prev) =>
                                prev.map((l) => {
                                  if (l.id !== activeLesson.id) return l;
                                  const updated: EducationLesson = {
                                    ...l,
                                    debates: l.debates.map((db) => (db.id === d.id ? { ...db, ownerReply: txt } : db)),
                                  };
                                  void syncRecordToFirestore('education_lesson', updated.id, updated.title, updated, Boolean(updated.isMock), updated.ownerUid);
                                  return updated;
                                })
                              );
                            }}
                            className="ak-gold-btn px-3 py-1.5 rounded cursor-pointer"
                          >
                            Post Rebuttal
                          </button>
                        </div>
                      )
                    )}
                    {d.evidenceComments.map((ec, idx) => (
                      <div key={ec.id || idx} className="bg-white/65 p-2 rounded space-y-1">
                        <div>
                          <strong>{ec.authorName} ({ec.side}):</strong> {ec.text}{' '}
                          {sanitizeHttpUrl(ec.proof) && (
                            <a href={sanitizeHttpUrl(ec.proof)} target="_blank" rel="noopener noreferrer" className="underline">
                              [Proof]
                            </a>
                          )}
                        </div>
                        <MediaBlock media={ec.media} compact />
                        <ParticipationControls
                          compact
                          isOwner={ec.authorUid === currentUser.uid}
                          isAdmin={isAdminUser}
                          hasChildParticipation={false}
                          editLog={ec.editLog}
                          initialMedia={{ text: ec.text, ...(ec.media || {}) }}
                          onSaveEdit={(nextMedia, summary) => {
                            setEducationLessons((prev) =>
                              prev.map((l) => {
                                if (l.id !== activeLesson.id) return l;
                                const updated: EducationLesson = {
                                  ...l,
                                  debates: l.debates.map((db) =>
                                    db.id !== d.id
                                      ? db
                                      : {
                                          ...db,
                                          evidenceComments: db.evidenceComments.map((item, ei) =>
                                            ei !== idx
                                              ? item
                                              : {
                                                  ...item,
                                                  text: nextMedia.text || item.text,
                                                  media: { ...nextMedia, text: undefined },
                                                  editLog: [
                                                    ...(item.editLog || []),
                                                    {
                                                      editedAt: new Date().toISOString(),
                                                      editorName: currentUser.displayName,
                                                      editorUin: currentUser.uin,
                                                      summary,
                                                      previousText: item.text,
                                                    },
                                                  ],
                                                }
                                          ),
                                        }
                                  ),
                                };
                                void syncRecordToFirestore('education_lesson', updated.id, updated.title, updated, Boolean(updated.isMock), updated.ownerUid);
                                return updated;
                              })
                            );
                            showToast('Evidence comment updated & logged.', 'success');
                          }}
                          onDelete={() => {
                            setEducationLessons((prev) =>
                              prev.map((l) => {
                                if (l.id !== activeLesson.id) return l;
                                const updated: EducationLesson = {
                                  ...l,
                                  debates: l.debates.map((db) =>
                                    db.id !== d.id
                                      ? db
                                      : { ...db, evidenceComments: db.evidenceComments.filter((_, ei) => ei !== idx) }
                                  ),
                                };
                                void syncRecordToFirestore('education_lesson', updated.id, updated.title, updated, Boolean(updated.isMock), updated.ownerUid);
                                return updated;
                              })
                            );
                            showToast('Deleted evidence comment.', 'info');
                          }}
                          onReport={(reason) => submitReport('EducationEvidence', `${activeLesson.id}::${d.id}::${idx}`, ec.text, reason)}
                        />
                      </div>
                    ))}
                    <div className="space-y-1.5 pt-1">
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-1.5">
                        <input
                          type="text"
                          value={ev.text}
                          onChange={(e) => setEvidenceInputs((p) => ({ ...p, [d.id]: { ...ev, text: e.target.value } }))}
                          placeholder="Add evidence comment..."
                          className="sm:col-span-2 px-2.5 py-1 rounded bg-white text-[#1A1610] border border-[#C5A059]"
                        />
                        <input
                          type="url"
                          value={ev.proof}
                          onChange={(e) => setEvidenceInputs((p) => ({ ...p, [d.id]: { ...ev, proof: e.target.value } }))}
                          placeholder="Proof URL"
                          className="px-2.5 py-1 rounded bg-white text-[#1A1610] border border-[#C5A059]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!ev.text.trim()) return;
                            const hasMedia = ev.media && (ev.media.videoUrl || ev.media.imageUrl || ev.media.documentUrl || ev.media.linkUrl);
                            setEducationLessons((prev) =>
                              prev.map((l) => {
                                if (l.id !== activeLesson.id) return l;
                                const updated: EducationLesson = {
                                  ...l,
                                  debates: l.debates.map((db) =>
                                    db.id === d.id
                                      ? {
                                          ...db,
                                          evidenceComments: [
                                            ...db.evidenceComments,
                                            {
                                              id: `ev-${Date.now()}`,
                                              authorUid: currentUser.uid,
                                              authorName: currentUser.displayName,
                                              side: activeLesson.ownerUid === currentUser.uid ? 'owner' : 'challenger',
                                              text: ev.text.trim(),
                                              proof: ev.proof.trim(),
                                              media: hasMedia ? ev.media : undefined,
                                              editLog: [],
                                              createdAt: new Date().toISOString(),
                                            },
                                          ],
                                        }
                                      : db
                                  ),
                                };
                                void syncRecordToFirestore('education_lesson', updated.id, updated.title, updated, Boolean(updated.isMock), updated.ownerUid);
                                return updated;
                              })
                            );
                            setEvidenceInputs((p) => ({ ...p, [d.id]: { text: '', proof: '', media: {} } }));
                          }}
                          className="px-2.5 py-1 rounded border border-[#C5A059] bg-white font-semibold cursor-pointer"
                        >
                          Add Evidence
                        </button>
                      </div>
                      <MediaAttachmentFields
                        compact
                        value={ev.media || {}}
                        onChange={(m) => setEvidenceInputs((p) => ({ ...p, [d.id]: { ...ev, media: m } }))}
                      />
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleVoteDebate(d.id, 'challenger')}
                        className="px-3 py-1 rounded bg-white border border-[#C5A059] font-mono-num cursor-pointer"
                      >
                        Support Challenge ({d.votesChallenger.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => handleVoteDebate(d.id, 'owner')}
                        className="px-3 py-1 rounded bg-white border border-[#C5A059] font-mono-num cursor-pointer"
                      >
                        Verify Author Accurate ({d.votesOwner.length})
                      </button>
                    </div>
                  </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="rounded-2xl border border-[var(--ak-border)] p-8 text-center text-sm opacity-70">
              No lessons in this reality view yet. Create the first lesson node above.
            </div>
          )}
        </div>
      </div>
      <CertificatePreviewModal
        certificate={previewCert}
        fallbackUid={currentUser.uid}
        onClose={() => setPreviewCert(null)}
        onToast={showToast}
      />
    </div>
  );
};
