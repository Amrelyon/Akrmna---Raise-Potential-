import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Bookmark,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  HeartPulse,
  PhoneCall,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext';
import { SectionGuideButton } from '../components/SectionGuideButton';
import { ShareLinkButton } from '../components/ShareLinkButton';
import { UserBadge } from '../components/UserBadge';
import { MediaAttachmentFields, MediaBlock, sanitizeHttpUrl } from '../components/MediaBlock';
import { ParticipationControls } from '../components/ParticipationControls';
import { buildEditLogEntry, buildSnapshot, normalizeRestoredSteps } from '../lib/editHistory';
import type { DoctorProfile, HealthGuide, MediaAttachment, StepGuideItem } from '../types/akrmna';

type HealthTab = 'guides' | 'profile' | 'doctors';

interface GuideStepDraft {
  id: string;
  title: string;
  text: string;
  media: MediaAttachment;
}

const makeBlankStep = (): GuideStepDraft => ({
  id: `hgs-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  title: '',
  text: '',
  media: {},
});

export const HealthView: React.FC = () => {
  const {
    currentUser,
    isAdminUser,
    requireAuth,
    users,
    healthGuides,
    setHealthGuides,
    doctorProfiles,
    setDoctorProfiles,
    updateCurrentUser,
    payKaram,
    setEmergencyOpen,
    openProfileModal,
    syncRecordToFirestore,
    deleteRecordFromFirestore,
    submitReport,
    showToast,
    globalSearch,
    focusedShareItem,
  } = useAkrmna();

  const [tab, setTab] = useState<HealthTab>('guides');

  useEffect(() => {
    if (!focusedShareItem || focusedShareItem.section !== 'health') return;
    if (
      focusedShareItem.tab === 'guides' ||
      focusedShareItem.tab === 'profile' ||
      focusedShareItem.tab === 'doctors'
    ) {
      setTab(focusedShareItem.tab);
    } else if (focusedShareItem.itemId.startsWith('doc-')) {
      setTab('doctors');
    }
  }, [focusedShareItem]);

  const [symptomQuery, setSymptomQuery] = useState('');

  // Step-by-step Doctor Treatment Guide Dialog Wizard
  const [showAddGuide, setShowAddGuide] = useState(false);
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3>(1);
  const [conditionName, setConditionName] = useState('');
  const [symptomTags, setSymptomTags] = useState('');
  const [guideStepsDraft, setGuideStepsDraft] = useState<GuideStepDraft[]>([makeBlankStep()]);
  const [guideMedia, setGuideMedia] = useState<MediaAttachment>({});

  // Doctor Certification Verification Modal
  const [inspectCertDoctor, setInspectCertDoctor] = useState<{
    uid: string;
    uin: string;
    name: string;
    profile?: DoctorProfile;
  } | null>(null);

  // Doctor booking state, chat & outcome inputs
  const [selectedSlot, setSelectedSlot] = useState<Record<string, string>>({});
  const [consultChats, setConsultChats] = useState<Record<string, string>>({});
  const [consultChatMedia, setConsultChatMedia] = useState<Record<string, MediaAttachment>>({});
  const [showConsultMedia, setShowConsultMedia] = useState<Record<string, boolean>>({});
  const [outcomeInputs, setOutcomeInputs] = useState<Record<string, { outcome: string; followUp: string }>>({});

  // Doctor certification & consultation profile editor
  const existingDocProfile = doctorProfiles.find((d) => d.doctorUid === currentUser.uid);
  const [docSpec, setDocSpec] = useState(existingDocProfile?.specialty || 'General Practice & Preventive Medicine');
  const [docPrice, setDocPrice] = useState(existingDocProfile?.consultationPriceKaram ?? 15);
  const [docGovFree, setDocGovFree] = useState(existingDocProfile?.isGovtVerifiedFree ?? false);
  const [docSlotsText, setDocSlotsText] = useState(existingDocProfile?.availableSlots.join(', ') || 'Mon 10:00 AM, Wed 04:00 PM');
  const [docLicenseNum, setDocLicenseNum] = useState(existingDocProfile?.certification?.licenseNumber || '');
  const [docAuthority, setDocAuthority] = useState(existingDocProfile?.certification?.authority || '');
  const [docSpecialtyCert, setDocSpecialtyCert] = useState(existingDocProfile?.certification?.specialtyCert || '');
  const [docCertUrl, setDocCertUrl] = useState(existingDocProfile?.certification?.documentUrl || '');

  // Strictly Certified Doctors only (roles includes 'doctor')
  const isDoctor = currentUser.roles.includes('doctor');

  const openCertificationDialog = (uid: string, uin: string, name: string) => {
    const matchedProfile = doctorProfiles.find((d) => d.doctorUid === uid || d.doctorUin === uin);
    setInspectCertDoctor({ uid, uin, name, profile: matchedProfile });
  };

  const resetGuideWizard = () => {
    setWizardStep(1);
    setConditionName('');
    setSymptomTags('');
    setGuideStepsDraft([makeBlankStep()]);
    setGuideMedia({});
  };

  const openGuideWizard = () => {
    if (!requireAuth('submit a certified doctor treatment guide')) return;
    if (!isDoctor) {
      showToast('Only Certified Doctors can submit treatment guides. Register your medical certification in Doctors & Booking.', 'error');
      return;
    }
    resetGuideWizard();
    setShowAddGuide(true);
  };

  const visibleGuides = useMemo(() => {
    const gq = globalSearch.trim().toLowerCase();
    return healthGuides.filter((g) => {
      if (!g.isApproved && !isDoctor) return false;
      if (symptomQuery.trim()) {
        const q = symptomQuery.toLowerCase();
        const hay = `${g.conditionName} ${g.symptomTags.join(' ')} ${g.doctorName} ${g.doctorUin} ${g.steps.map((s) => `${s.title} ${s.text}`).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (gq) {
        const hay = `${g.conditionName} ${g.symptomTags.join(' ')} ${g.doctorName} ${g.doctorUin} ${g.steps.map((s) => `${s.title} ${s.text}`).join(' ')}`.toLowerCase();
        if (!hay.includes(gq)) return false;
      }
      return true;
    });
  }, [healthGuides, isDoctor, symptomQuery, globalSearch]);

  const visibleDoctors = useMemo(() => {
    const gq = globalSearch.trim().toLowerCase();
    if (!gq) return doctorProfiles;
    return doctorProfiles.filter((d) =>
      `${d.doctorName} ${d.doctorUin} ${d.specialty} ${d.city} ${d.country}`.toLowerCase().includes(gq)
    );
  }, [doctorProfiles, globalSearch]);

  const savedGuides = useMemo(
    () => healthGuides.filter((g) => currentUser.savedHealthGuideIds.includes(g.id)),
    [healthGuides, currentUser.savedHealthGuideIds]
  );

  const handleWizardNext = () => {
    if (wizardStep === 1) {
      const words = conditionName.trim().split(/\s+/).filter(Boolean);
      if (words.length === 0 || words.length > 3) {
        showToast('Condition name must be 1 to 3 words maximum.', 'error');
        return;
      }
      if (!symptomTags.trim()) {
        showToast('Please enter at least one symptom tag.', 'error');
        return;
      }
      setWizardStep(2);
      return;
    }
    if (wizardStep === 2) {
      const validSteps = guideStepsDraft.filter((s) => s.title.trim() || s.text.trim());
      if (validSteps.length === 0) {
        showToast('Add at least one treatment protocol step before continuing.', 'error');
        return;
      }
      setWizardStep(3);
    }
  };

  const handleAddGuideSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuth('submit a treatment guide')) return;
    if (!isDoctor) {
      showToast('Restricted: Only Certified Doctors can author treatment guides.', 'error');
      return;
    }
    const words = conditionName.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0 || words.length > 3) {
      showToast('Condition name must be 1 to 3 words maximum.', 'error');
      setWizardStep(1);
      return;
    }

    const builtSteps: StepGuideItem[] = guideStepsDraft
      .filter((s) => s.title.trim() || s.text.trim())
      .map((s, idx) => ({
        id: s.id,
        stepNumber: idx + 1,
        title: s.title.trim() || `Clinical Step ${idx + 1}`,
        text: s.text.trim(),
        videoUrl: s.media.videoUrl || undefined,
        imageUrl: s.media.imageUrl || undefined,
        documentUrl: s.media.documentUrl || undefined,
        linkUrl: s.media.linkUrl || undefined,
      }));

    if (builtSteps.length === 0) {
      showToast('Add at least one treatment step.', 'error');
      setWizardStep(2);
      return;
    }

    const created: HealthGuide = {
      id: `hg-${Date.now()}`,
      doctorUid: currentUser.uid,
      doctorUin: currentUser.uin,
      doctorName: currentUser.displayName,
      conditionName: conditionName.trim(),
      symptomTags: symptomTags.split(',').map((s) => s.trim()).filter(Boolean),
      media:
        guideMedia.videoUrl || guideMedia.imageUrl || guideMedia.documentUrl || guideMedia.linkUrl || guideMedia.text
          ? guideMedia
          : undefined,
      editLog: [],
      steps: builtSteps,
      agreeVotes: [{ uid: currentUser.uid, uin: currentUser.uin, name: currentUser.displayName }],
      disagreeVotes: [],
      isApproved: true,
      createdAt: new Date().toISOString(),
      isMock: false,
    };

    setHealthGuides((prev) => [created, ...prev]);
    void syncRecordToFirestore('health_guide', created.id, created.conditionName, created, false, currentUser.uid);
    setShowAddGuide(false);
    resetGuideWizard();
    showToast(`Published ${builtSteps.length}-step treatment guide "${created.conditionName}".`, 'success');
  };

  const handlePeerVote = (guideId: string, agree: boolean) => {
    if (!requireAuth('vote on treatment guides')) return;
    if (!isDoctor) {
      showToast('Peer accuracy voting is strictly restricted to Certified Doctors.', 'error');
      return;
    }
    setHealthGuides((prev) =>
      prev.map((g) => {
        if (g.id !== guideId) return g;
        const cleanAgree = g.agreeVotes.filter((v) => v.uid !== currentUser.uid);
        const cleanDisagree = g.disagreeVotes.filter((v) => v.uid !== currentUser.uid);
        const agreeVotes = agree
          ? [...cleanAgree, { uid: currentUser.uid, uin: currentUser.uin, name: currentUser.displayName }]
          : cleanAgree;
        const disagreeVotes = !agree
          ? [...cleanDisagree, { uid: currentUser.uid, uin: currentUser.uin, name: currentUser.displayName }]
          : cleanDisagree;
        const isApproved = agreeVotes.length > disagreeVotes.length;
        const nextGuide: HealthGuide = { ...g, agreeVotes, disagreeVotes, isApproved };
        void syncRecordToFirestore('health_guide', nextGuide.id, nextGuide.conditionName, nextGuide, Boolean(nextGuide.isMock), nextGuide.doctorUid);
        return nextGuide;
      })
    );
    showToast('Recorded public peer doctor vote.', 'success');
  };

  const toggleSaveGuide = async (guideId: string) => {
    if (!requireAuth('save treatment guides to your healthcare profile')) return;
    const exists = currentUser.savedHealthGuideIds.includes(guideId);
    const next = exists
      ? currentUser.savedHealthGuideIds.filter((id) => id !== guideId)
      : [...currentUser.savedHealthGuideIds, guideId];
    await updateCurrentUser({ savedHealthGuideIds: next });
    showToast(exists ? 'Removed from Healthcare Profile.' : 'Saved to Healthcare Profile.', 'success');
  };

  const handleBookDoctor = async (docId: string) => {
    if (!requireAuth('book a doctor consultation')) return;
    const prof = doctorProfiles.find((d) => d.id === docId);
    if (!prof) return;
    const slot = selectedSlot[docId] || prof.availableSlots[0] || 'Next Available';
    if (!prof.isGovtVerifiedFree && prof.consultationPriceKaram > 0) {
      const ok = await payKaram({
        toUin: prof.doctorUin,
        toName: prof.doctorName,
        amountKaram: prof.consultationPriceKaram,
        type: 'DoctorConsult',
        description: `Consultation booking with ${prof.doctorName} (${slot})`,
        scope: 'City',
      });
      if (!ok) return;
    }
    setDoctorProfiles((prev) =>
      prev.map((d) => {
        if (d.id !== docId) return d;
        const nextDoc: DoctorProfile = {
          ...d,
          bookings: [
            {
              id: `bk-${Date.now()}`,
              patientUid: currentUser.uid,
              patientUin: currentUser.uin,
              patientName: currentUser.displayName,
              slot,
              status: 'Booked',
              dateTime: new Date().toISOString(),
            },
            ...d.bookings,
          ],
        };
        void syncRecordToFirestore('doctor_profile', nextDoc.id, nextDoc.doctorName, nextDoc, Boolean(nextDoc.isMock), nextDoc.doctorUid);
        return nextDoc;
      })
    );
    showToast(`Booked ${slot} with ${prof.doctorName}.`, 'success');
  };

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--ak-border)] pb-4">
        <div>
          <p className="text-xs uppercase tracking-widest opacity-60">
            Certified Doctor Treatment Guides · Credential Verification · Consultations
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold mt-1">Healthcare &amp; Wellness</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab('guides')}
            className={`px-3 py-2 rounded-lg text-xs cursor-pointer ${tab === 'guides' ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'}`}
          >
            Treatment Guides
          </button>
          <button
            type="button"
            onClick={() => setTab('profile')}
            className={`px-3 py-2 rounded-lg text-xs cursor-pointer ${tab === 'profile' ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'}`}
          >
            My Healthcare Profile ({savedGuides.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('doctors')}
            className={`px-3 py-2 rounded-lg text-xs cursor-pointer ${tab === 'doctors' ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'}`}
          >
            Doctors &amp; Booking
          </button>
          <button
            type="button"
            onClick={() => setEmergencyOpen(true)}
            className="px-3 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
          >
            <ShieldAlert className="w-3.5 h-3.5" /> Emergency SOS
          </button>
          <SectionGuideButton section="health" />
        </div>
      </div>

      {/* Emergency Respondent Registration Bar */}
      <div className="ak-gold-container rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="space-y-0.5">
          <div className="font-bold text-sm flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-red-600" />
            Emergency Respondent Registry ({currentUser.city || 'City'})
          </div>
          <p className="opacity-80">
            Registered Emergency Respondents are authorized to respond to active Emergency SOS pins, mark them &ldquo;Has Been Responded&rdquo;, and log verified responses in the News Feed.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (!requireAuth('register as a Health Emergency Respondent')) return;
            const nextState = !currentUser.isEmergencyRespondent;
            void updateCurrentUser({ isEmergencyRespondent: nextState });
            showToast(
              nextState
                ? 'Registered as an authorized Emergency Respondent.'
                : 'Removed Emergency Respondent registration.',
              'success'
            );
          }}
          className={`px-3.5 py-2 rounded-lg font-semibold cursor-pointer ${
            currentUser.isEmergencyRespondent ? 'bg-emerald-600 text-white' : 'ak-gold-btn'
          }`}
        >
          {currentUser.isEmergencyRespondent ? 'Emergency Respondent Active ✓' : '+ Register as Emergency Respondent'}
        </button>
      </div>

      {tab === 'guides' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full sm:w-auto sm:flex-1 sm:min-w-[220px]">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
              <input
                type="text"
                value={symptomQuery}
                onChange={(e) => setSymptomQuery(e.target.value)}
                placeholder="Search by symptoms (e.g. high blood pressure, dizziness) or condition..."
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[var(--ak-border)] bg-[var(--ak-surface)] text-sm"
              />
            </div>
            {isDoctor ? (
              <button
                type="button"
                onClick={openGuideWizard}
                className="ak-gold-btn px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Add Certified Treatment Guide
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setTab('doctors')}
                className="px-3.5 py-2.5 rounded-xl border border-[#C5A059] text-xs font-semibold flex items-center gap-1.5 cursor-pointer hover:bg-[#C5A059]/10"
              >
                <Stethoscope className="w-4 h-4 text-[#C5A059]" /> Doctors Only: Verify Certification to Author or Vote
              </button>
            )}
          </div>

          <div className="space-y-4">
            {visibleGuides.map((g) => {
              const saved = currentUser.savedHealthGuideIds.includes(g.id);
              const docProf = doctorProfiles.find((d) => d.doctorUid === g.doctorUid || d.doctorUin === g.doctorUin);
              return (
                <div
                  key={g.id}
                  data-share-id={g.id}
                  className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#C5A059]">
                        <HeartPulse className="w-4 h-4" />
                        <span>{g.isApproved ? 'Peer-Approved Medical Guide' : 'Pending / Unapproved (Hidden from Public)'}</span>
                      </div>
                      <h3 className="text-xl font-bold mt-0.5">{g.conditionName}</h3>
                      <p className="text-xs opacity-70">Symptoms: {g.symptomTags.join(', ')}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void toggleSaveGuide(g.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs flex items-center gap-1 cursor-pointer ${
                        saved ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
                      }`}
                    >
                      <Bookmark className="w-3.5 h-3.5" /> {saved ? 'Saved in Profile' : 'Save to Profile'}
                    </button>
                  </div>

                  <MediaBlock media={g.media} compact />
                  <ParticipationControls
                    compact
                    shareSection="health"
                    shareItemId={g.id}
                    shareTitle={g.conditionName}
                    shareSummary={g.steps[0]?.text || g.media?.text}
                    isOwner={g.doctorUid === currentUser.uid}
                    isAdmin={isAdminUser}
                    hasChildParticipation={g.agreeVotes.length > 1 || g.disagreeVotes.length > 0}
                    editLog={g.editLog}
                    initialTitle={g.conditionName}
                    titleLabel="Condition Name"
                    textLabel="Overview & Main Media / Video"
                    initialMedia={g.media || { text: '' }}
                    initialSteps={g.steps}
                    initialExtraFields={[
                      {
                        key: 'symptomTags',
                        label: 'Symptom Tags (comma separated)',
                        type: 'text',
                        value: g.symptomTags.join(', '),
                        placeholder: 'fever, cough, headache',
                      },
                    ]}
                    onSaveFullEdit={({ title, media, steps, extraFields, summary }) => {
                      setHealthGuides((prev) =>
                        prev.map((x) => {
                          if (x.id !== g.id) return x;
                          const nextCondition = title || x.conditionName;
                          const rawTags = String(extraFields?.symptomTags ?? x.symptomTags.join(', '));
                          const nextTags = rawTags.split(',').map((t) => t.trim()).filter(Boolean);
                          const nextSteps = steps !== undefined ? steps : x.steps;
                          const prevSnap = buildSnapshot({
                            title: x.conditionName,
                            media: x.media,
                            steps: x.steps,
                            metadata: { symptoms: x.symptomTags.join(', ') },
                          });
                          const nextSnap = buildSnapshot({
                            title: nextCondition,
                            media,
                            steps: nextSteps,
                            metadata: { symptoms: nextTags.join(', ') },
                          });
                          const nextGuide: HealthGuide = {
                            ...x,
                            conditionName: nextCondition,
                            symptomTags: nextTags,
                            media,
                            steps: nextSteps,
                            editLog: [
                              ...(x.editLog || []),
                              buildEditLogEntry({
                                editorName: currentUser.displayName,
                                editorUin: currentUser.uin,
                                summary,
                                previousSnapshot: prevSnap,
                                nextSnapshot: nextSnap,
                              }),
                            ],
                          };
                          void syncRecordToFirestore('health_guide', nextGuide.id, nextGuide.conditionName, nextGuide, Boolean(nextGuide.isMock), nextGuide.doctorUid);
                          return nextGuide;
                        })
                      );
                      showToast('Treatment guide (details, symptoms, media & steps) updated & logged.', 'success');
                    }}
                    onRestoreVersion={(entry, idx) => {
                      const snap = entry.previousSnapshot;
                      if (!snap) return;
                      setHealthGuides((prev) =>
                        prev.map((x) => {
                          if (x.id !== g.id) return x;
                          const currentSnap = buildSnapshot({
                            title: x.conditionName,
                            media: x.media,
                            steps: x.steps,
                            metadata: { symptoms: x.symptomTags.join(', ') },
                          });
                          const restoredTags = snap.metadata?.symptoms
                            ? String(snap.metadata.symptoms).split(',').map((t) => t.trim()).filter(Boolean)
                            : x.symptomTags;
                          const restored: HealthGuide = {
                            ...x,
                            conditionName: snap.title ?? x.conditionName,
                            symptomTags: restoredTags,
                            media: snap.media ?? x.media,
                            steps: snap.steps ? normalizeRestoredSteps(snap.steps) : x.steps,
                            editLog: [
                              ...(x.editLog || []),
                              buildEditLogEntry({
                                editorName: currentUser.displayName,
                                editorUin: currentUser.uin,
                                summary: `Restored version from before edit #${idx + 1}`,
                                previousSnapshot: currentSnap,
                                nextSnapshot: snap,
                              }),
                            ],
                          };
                          void syncRecordToFirestore('health_guide', restored.id, restored.conditionName, restored, Boolean(restored.isMock), restored.doctorUid);
                          return restored;
                        })
                      );
                      showToast('Restored previous treatment guide version.', 'success');
                    }}
                    onDelete={() => {
                      setHealthGuides((prev) => prev.filter((x) => x.id !== g.id));
                      void deleteRecordFromFirestore('platform_records', g.id);
                      showToast(`Deleted treatment guide "${g.conditionName}".`, 'info');
                    }}
                    onReport={(reason) => submitReport('HealthGuide', g.id, g.conditionName, reason)}
                  />

                  <div className="space-y-2">
                    {g.steps.map((st) => (
                      <div key={st.id} className="ak-gold-container rounded-xl p-3 text-xs sm:text-sm space-y-1">
                        <strong>Step {st.stepNumber}: {st.title}</strong>
                        <p className="opacity-90">{st.text}</p>
                        <MediaBlock media={{ videoUrl: st.videoUrl, imageUrl: st.imageUrl, documentUrl: st.documentUrl, linkUrl: st.linkUrl }} compact />
                      </div>
                    ))}
                  </div>

                  <div className="pt-3 border-t border-[var(--ak-border)] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <UserBadge
                        uid={g.doctorUid}
                        name={g.doctorName}
                        uin={g.doctorUin}
                        subtitle={docProf?.certification ? `License: ${docProf.certification.licenseNumber}` : docProf?.specialty || 'Certified Physician'}
                        compact
                      />
                      <button
                        type="button"
                        onClick={() => openCertificationDialog(g.doctorUid, g.doctorUin, g.doctorName)}
                        className="px-2.5 py-1.5 rounded-lg border border-[#C5A059] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-[#C5A059]/10"
                      >
                        <ShieldCheck className="w-3.5 h-3.5 text-[#C5A059]" /> Check Certification
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => handlePeerVote(g.id, true)}
                        title={isDoctor ? 'Cast Certified Doctor Agree vote' : 'Certified Doctors only'}
                        className={`px-3 py-1.5 rounded-lg border flex items-center gap-1.5 cursor-pointer ${
                          isDoctor ? 'border-[var(--ak-border)] hover:border-[#C5A059]' : 'border-[var(--ak-border)] opacity-65'
                        }`}
                      >
                        <ThumbsUp className="w-3.5 h-3.5 text-emerald-500" />
                        <span className="font-mono-num">{g.agreeVotes.length}</span> Doctor Agree
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePeerVote(g.id, false)}
                        title={isDoctor ? 'Cast Certified Doctor Disagree vote' : 'Certified Doctors only'}
                        className={`px-3 py-1.5 rounded-lg border flex items-center gap-1.5 cursor-pointer ${
                          isDoctor ? 'border-[var(--ak-border)] hover:border-red-500/60' : 'border-[var(--ak-border)] opacity-65'
                        }`}
                      >
                        <ThumbsDown className="w-3.5 h-3.5 text-red-500" />
                        <span className="font-mono-num">{g.disagreeVotes.length}</span> Disagree
                      </button>
                    </div>
                  </div>

                  {/* Public Peer Doctor Votes with Certification Verification */}
                  <details className="text-xs opacity-85 border-t border-[var(--ak-border)] pt-2">
                    <summary className="cursor-pointer font-semibold">
                      Inspect Certified Doctor Votes ({g.agreeVotes.length} Agree · {g.disagreeVotes.length} Disagree)
                    </summary>
                    <div className="mt-2 space-y-2">
                      <div>
                        <span className="font-semibold text-emerald-600">Agreed Doctors:</span>
                        <div className="flex flex-wrap gap-1.5 mt-1">
                          {g.agreeVotes.length === 0 ? (
                            <span className="opacity-65">None</span>
                          ) : (
                            g.agreeVotes.map((v) => (
                              <button
                                key={v.uid}
                                type="button"
                                onClick={() => openCertificationDialog(v.uid, v.uin, v.name)}
                                className="px-2 py-1 rounded border border-[#C5A059]/60 inline-flex items-center gap-1 hover:bg-[#C5A059]/10 cursor-pointer"
                              >
                                <ShieldCheck className="w-3 h-3 text-emerald-600" />
                                {v.name} ({v.uin}) · Check Cert
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                      <div>
                        <span className="font-semibold text-red-500">Disagreed Doctors:</span>
                        <div className="flex flex-wrap gap-1.5 mt-1">
                          {g.disagreeVotes.length === 0 ? (
                            <span className="opacity-65">None</span>
                          ) : (
                            g.disagreeVotes.map((v) => (
                              <button
                                key={v.uid}
                                type="button"
                                onClick={() => openCertificationDialog(v.uid, v.uin, v.name)}
                                className="px-2 py-1 rounded border border-red-400/50 inline-flex items-center gap-1 hover:bg-red-500/10 cursor-pointer"
                              >
                                <ShieldCheck className="w-3 h-3 text-red-500" />
                                {v.name} ({v.uin}) · Check Cert
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  </details>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'profile' && (
        <div className="space-y-4">
          <div className="ak-gold-container rounded-2xl p-5">
            <h2 className="font-bold text-lg">Personal Saved Healthcare Profile</h2>
            <p className="text-xs opacity-80">
              Saved peer-approved protocols and consultation history for {currentUser.displayName} ({currentUser.uin}).
            </p>
          </div>
          {savedGuides.length === 0 ? (
            <p className="text-sm opacity-70">No guides saved yet. Save a treatment guide to keep it accessible.</p>
          ) : (
            savedGuides.map((g) => (
              <div
                key={g.id}
                data-share-id={g.id}
                className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <h3 className="font-bold">{g.conditionName}</h3>
                  <p className="text-xs opacity-75">{g.steps.map((s) => s.title).join(' · ')}</p>
                </div>
                <ShareLinkButton
                  section="health"
                  tab="guides"
                  itemId={g.id}
                  title={g.conditionName}
                  compact
                />
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'doctors' && (
        <div className="space-y-5">
          {/* Certified Doctor License Application & Verification Status */}
          <div className="ak-gold-container rounded-2xl p-5 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-bold text-base">Doctor Certification &amp; Consultation Profile</h2>
                <p className="opacity-80">
                  Submit your verifiable medical license credentials for Admin verification to author treatment guides, peer-vote, and accept bookings.
                </p>
              </div>
              <span
                className={`px-3 py-1.5 rounded-lg font-bold inline-flex items-center gap-1 ${
                  isDoctor || existingDocProfile?.verificationStatus === 'Approved'
                    ? 'bg-emerald-600 text-white'
                    : existingDocProfile?.verificationStatus === 'Pending'
                      ? 'bg-amber-600 text-white'
                      : existingDocProfile?.verificationStatus === 'Rejected'
                        ? 'bg-red-600 text-white'
                        : 'ak-gold-btn'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                {isDoctor || existingDocProfile?.verificationStatus === 'Approved'
                  ? 'Certified Doctor Active ✓'
                  : existingDocProfile?.verificationStatus === 'Pending'
                    ? 'Pending Admin Verification'
                    : existingDocProfile?.verificationStatus === 'Rejected'
                      ? 'Rejected — Resubmit License'
                      : 'Admin License Verification Required'}
              </span>
            </div>
            <div className="space-y-2.5 pt-3 border-t border-[#C5A059]/40">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <input
                  type="text"
                  value={docLicenseNum}
                  onChange={(e) => setDocLicenseNum(e.target.value)}
                  placeholder="Medical License Number (e.g. SCFHS-MED-2026)"
                  className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                />
                <input
                  type="text"
                  value={docAuthority}
                  onChange={(e) => setDocAuthority(e.target.value)}
                  placeholder="Licensing Authority / Medical Board"
                  className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                />
                <input
                  type="text"
                  value={docSpecialtyCert}
                  onChange={(e) => setDocSpecialtyCert(e.target.value)}
                  placeholder="Board / Specialty Certification"
                  className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                />
                <input
                  type="url"
                  value={docCertUrl}
                  onChange={(e) => setDocCertUrl(e.target.value)}
                  placeholder="Verification Doc / Registry URL"
                  className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <input
                  type="text"
                  value={docSpec}
                  onChange={(e) => setDocSpec(e.target.value)}
                  placeholder="Medical Specialty"
                  className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                />
                <input
                  type="text"
                  value={docSlotsText}
                  onChange={(e) => setDocSlotsText(e.target.value)}
                  placeholder="Slots (comma separated)"
                  className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                />
                <input
                  type="number"
                  min={0}
                  value={docPrice}
                  onChange={(e) => setDocPrice(Number(e.target.value))}
                  placeholder="Fee (Karam)"
                  className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
                />
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={docGovFree} onChange={(e) => setDocGovFree(e.target.checked)} />
                    <span>Gov Free</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      if (!requireAuth('submit medical license credentials for verification')) return;
                      if (!docLicenseNum.trim() || !docAuthority.trim()) {
                        showToast('Enter your Medical License Number and Licensing Authority.', 'error');
                        return;
                      }
                      const slots = docSlotsText.split(',').map((s) => s.trim()).filter(Boolean);
                      const certData = {
                        licenseNumber: docLicenseNum.trim(),
                        authority: docAuthority.trim(),
                        specialtyCert: docSpecialtyCert.trim() || docSpec.trim(),
                        verifiedAt: existingDocProfile?.certification?.verifiedAt || new Date().toISOString().slice(0, 10),
                        documentUrl: docCertUrl.trim() || undefined,
                      };
                      const nextVerificationStatus: DoctorProfile['verificationStatus'] =
                        existingDocProfile?.verificationStatus === 'Approved' && isDoctor ? 'Approved' : 'Pending';
                      setDoctorProfiles((prev) => {
                        const exists = prev.some((d) => d.doctorUid === currentUser.uid);
                        if (exists) {
                          return prev.map((d) => {
                            if (d.doctorUid !== currentUser.uid) return d;
                            const updated: DoctorProfile = {
                              ...d,
                              specialty: docSpec,
                              availableSlots: slots,
                              consultationPriceKaram: docPrice,
                              isGovtVerifiedFree: docGovFree,
                              verificationStatus: nextVerificationStatus,
                              certification: certData,
                            };
                            void syncRecordToFirestore('doctor_profile', updated.id, updated.doctorName, updated, false, currentUser.uid);
                            return updated;
                          });
                        }
                        const createdDoc: DoctorProfile = {
                          id: `doc-${Date.now()}`,
                          doctorUid: currentUser.uid,
                          doctorUin: currentUser.uin,
                          doctorName: currentUser.displayName,
                          specialty: docSpec,
                          linkedGuideIds: healthGuides.filter((g) => g.doctorUid === currentUser.uid).map((g) => g.id),
                          availableSlots: slots,
                          consultationPriceKaram: docPrice,
                          isGovtVerifiedFree: docGovFree,
                          verificationStatus: 'Pending',
                          country: currentUser.country,
                          city: currentUser.city,
                          certification: certData,
                          bookings: [],
                          isMock: false,
                        };
                        void syncRecordToFirestore('doctor_profile', createdDoc.id, createdDoc.doctorName, createdDoc, false, currentUser.uid);
                        return [createdDoc, ...prev];
                      });
                      showToast(
                        nextVerificationStatus === 'Approved'
                          ? 'Updated your verified Certified Doctor profile.'
                          : 'Medical license submitted with Pending status. Admin will review and activate your Certified Doctor role.',
                        'success'
                      );
                    }}
                    className="ak-gold-btn px-3 py-2 rounded-lg cursor-pointer"
                  >
                    {isDoctor ? 'Update License Profile' : 'Submit for Admin Approval'}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {visibleDoctors.map((doc) => {
              const docUser = users.find((u) => u.uid === doc.doctorUid);
              const isApprovedDoc =
                doc.verificationStatus === 'Approved' ||
                Boolean(doc.isMock) ||
                Boolean(docUser?.roles.includes('doctor'));
              return (
              <div
                key={doc.id}
                data-share-id={doc.id}
                className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <UserBadge uid={doc.doctorUid} name={doc.doctorName} uin={doc.doctorUin} subtitle={doc.specialty} />
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      <span className="text-xs opacity-70">{doc.city}, {doc.country}</span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          doc.verificationStatus === 'Rejected'
                            ? 'bg-red-600/15 text-red-600'
                            : isApprovedDoc
                              ? 'bg-emerald-600/15 text-emerald-600'
                              : 'bg-amber-500/15 text-amber-600'
                        }`}
                      >
                        {doc.verificationStatus === 'Rejected'
                          ? 'Verification Rejected'
                          : isApprovedDoc
                            ? 'Admin Verified ✓'
                            : 'Pending Admin Review'}
                      </span>
                      <button
                        type="button"
                        onClick={() => openCertificationDialog(doc.doctorUid, doc.doctorUin, doc.doctorName)}
                        className="px-2 py-1 rounded border border-[#C5A059] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-[#C5A059]/10"
                      >
                        <ShieldCheck className="w-3 h-3 text-[#C5A059]" /> Check Certification
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <span className="font-mono-num font-bold text-sm text-[#C5A059]">
                      {doc.isGovtVerifiedFree ? 'FREE (Gov Verified)' : `${doc.consultationPriceKaram} K`}
                    </span>
                    <ShareLinkButton
                      section="health"
                      tab="doctors"
                      itemId={doc.id}
                      title={`Dr. ${doc.doctorName} — ${doc.specialty}`}
                      compact
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <CalendarClock className="w-4 h-4 text-[#C5A059]" />
                  <select
                    value={selectedSlot[doc.id] || doc.availableSlots[0] || ''}
                    onChange={(e) => setSelectedSlot((prev) => ({ ...prev, [doc.id]: e.target.value }))}
                    className="flex-1 px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                  >
                    {doc.availableSlots.map((sl) => <option key={sl} value={sl}>{sl}</option>)}
                  </select>
                  <button
                    type="button"
                    onClick={() => void handleBookDoctor(doc.id)}
                    className="ak-gold-btn px-4 py-2 rounded-lg flex items-center gap-1 cursor-pointer"
                  >
                    <PhoneCall className="w-3.5 h-3.5" /> Book Consultation
                  </button>
                </div>

                <div className="ak-gold-container rounded-xl p-3 space-y-2.5 text-xs">
                  <p className="font-bold">Consultation Chat, Outcome &amp; Follow-Up Log ({doc.bookings.length})</p>
                  {doc.bookings.map((bk) => {
                    const outDraft = outcomeInputs[bk.id] || { outcome: bk.outcome || '', followUp: bk.followUpNote || '' };
                    return (
                      <div key={bk.id} className="bg-white/85 p-2.5 rounded-lg space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p><strong>{bk.patientName} ({bk.patientUin})</strong> · {bk.slot}</p>
                            {bk.outcome && <p className="opacity-85">Outcome: {bk.outcome}</p>}
                            {bk.followUpNote && <p className="opacity-75">Follow-up: {bk.followUpNote}</p>}
                          </div>
                          <span className="font-semibold text-emerald-700 inline-flex items-center gap-1 shrink-0">
                            <CheckCircle2 className="w-3.5 h-3.5" /> {bk.status}
                          </span>
                        </div>

                        {(bk.consultationChat || []).map((cm, cmIdx, arr) => (
                          <div key={cm.id} className="bg-amber-50/80 px-2 py-1.5 rounded border border-[#C5A059]/30 space-y-1">
                            <div>
                              <strong>{cm.senderName}:</strong> {cm.text}
                            </div>
                            <MediaBlock media={cm.media} compact />
                            <ParticipationControls
                              compact
                              isOwner={cm.senderUid === currentUser.uid}
                              isAdmin={isAdminUser}
                              hasChildParticipation={cmIdx < arr.length - 1}
                              editLog={cm.editLog}
                              initialMedia={{ text: cm.text, ...(cm.media || {}) }}
                              onSaveEdit={(nextMedia, summary) => {
                                setDoctorProfiles((prev) =>
                                  prev.map((d) => {
                                    if (d.id !== doc.id) return d;
                                    const updated: DoctorProfile = {
                                      ...d,
                                      bookings: d.bookings.map((b) =>
                                        b.id !== bk.id
                                          ? b
                                          : {
                                              ...b,
                                              consultationChat: (b.consultationChat || []).map((msg) =>
                                                msg.id !== cm.id
                                                  ? msg
                                                  : {
                                                      ...msg,
                                                      text: nextMedia.text || msg.text,
                                                      media: { ...nextMedia, text: undefined },
                                                      editLog: [
                                                        ...(msg.editLog || []),
                                                        {
                                                          editedAt: new Date().toISOString(),
                                                          editorName: currentUser.displayName,
                                                          editorUin: currentUser.uin,
                                                          summary,
                                                          previousText: msg.text,
                                                        },
                                                      ],
                                                    }
                                              ),
                                            }
                                      ),
                                    };
                                    void syncRecordToFirestore('doctor_profile', updated.id, updated.doctorName, updated, Boolean(updated.isMock), updated.doctorUid);
                                    return updated;
                                  })
                                );
                                showToast('Consultation message updated & logged.', 'success');
                              }}
                              onDelete={() => {
                                setDoctorProfiles((prev) =>
                                  prev.map((d) => {
                                    if (d.id !== doc.id) return d;
                                    const updated: DoctorProfile = {
                                      ...d,
                                      bookings: d.bookings.map((b) =>
                                        b.id !== bk.id
                                          ? b
                                          : {
                                              ...b,
                                              consultationChat: (b.consultationChat || []).filter((msg) => msg.id !== cm.id),
                                            }
                                      ),
                                    };
                                    void syncRecordToFirestore('doctor_profile', updated.id, updated.doctorName, updated, Boolean(updated.isMock), updated.doctorUid);
                                    return updated;
                                  })
                                );
                                showToast('Deleted consultation message.', 'info');
                              }}
                              onReport={(reason) => submitReport('ConsultationChat', `${doc.id}::${bk.id}::${cm.id}`, cm.text, reason)}
                            />
                          </div>
                        ))}
                        {showConsultMedia[bk.id] && (
                          <MediaAttachmentFields
                            compact
                            value={consultChatMedia[bk.id] || {}}
                            onChange={(m) => setConsultChatMedia((p) => ({ ...p, [bk.id]: m }))}
                          />
                        )}
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={consultChats[bk.id] || ''}
                            onChange={(e) => setConsultChats((p) => ({ ...p, [bk.id]: e.target.value }))}
                            placeholder="Consultation chat message..."
                            className="flex-1 px-2 py-1 rounded border border-[#C5A059] bg-white text-[#1A1610]"
                          />
                          <button
                            type="button"
                            onClick={() => setShowConsultMedia((p) => ({ ...p, [bk.id]: !p[bk.id] }))}
                            className="px-2 py-1 rounded border border-[#C5A059] bg-white text-[11px] cursor-pointer"
                          >
                            + Media
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const txt = (consultChats[bk.id] || '').trim();
                              const media = consultChatMedia[bk.id];
                              const hasMedia = media && (media.videoUrl || media.imageUrl || media.documentUrl || media.linkUrl);
                              if (!txt && !hasMedia) return;
                              setDoctorProfiles((prev) =>
                                prev.map((d) => {
                                  if (d.id !== doc.id) return d;
                                  const updated: DoctorProfile = {
                                    ...d,
                                    bookings: d.bookings.map((b) =>
                                      b.id === bk.id
                                        ? {
                                            ...b,
                                            consultationChat: [
                                              ...(b.consultationChat || []),
                                              {
                                                id: `cc-${Date.now()}`,
                                                senderUid: currentUser.uid,
                                                senderName: currentUser.displayName,
                                                text: txt,
                                                media: hasMedia ? media : undefined,
                                                editLog: [],
                                                createdAt: new Date().toISOString(),
                                              },
                                            ],
                                          }
                                        : b
                                    ),
                                  };
                                  void syncRecordToFirestore('doctor_profile', updated.id, updated.doctorName, updated, Boolean(updated.isMock), updated.doctorUid);
                                  return updated;
                                })
                              );
                              setConsultChats((p) => ({ ...p, [bk.id]: '' }));
                              setConsultChatMedia((p) => ({ ...p, [bk.id]: {} }));
                              setShowConsultMedia((p) => ({ ...p, [bk.id]: false }));
                            }}
                            className="ak-gold-btn px-2.5 py-1 rounded cursor-pointer"
                          >
                            Send
                          </button>
                        </div>

                        {bk.status !== 'Completed' && (
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 pt-1 border-t border-[#C5A059]/30">
                            <input
                              type="text"
                              value={outDraft.outcome}
                              onChange={(e) => setOutcomeInputs((p) => ({ ...p, [bk.id]: { ...outDraft, outcome: e.target.value } }))}
                              placeholder="Clinical outcome..."
                              className="px-2 py-1 rounded border border-[#C5A059] bg-white text-[#1A1610]"
                            />
                            <input
                              type="text"
                              value={outDraft.followUp}
                              onChange={(e) => setOutcomeInputs((p) => ({ ...p, [bk.id]: { ...outDraft, followUp: e.target.value } }))}
                              placeholder="Follow-up instructions"
                              className="px-2 py-1 rounded border border-[#C5A059] bg-white text-[#1A1610]"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                setDoctorProfiles((prev) =>
                                  prev.map((d) => {
                                    if (d.id !== doc.id) return d;
                                    const updated: DoctorProfile = {
                                      ...d,
                                      bookings: d.bookings.map((b) =>
                                        b.id === bk.id
                                          ? {
                                              ...b,
                                              status: 'Completed',
                                              outcome: outDraft.outcome || 'Consultation completed',
                                              followUpNote: outDraft.followUp,
                                              dateTime: new Date().toISOString(),
                                            }
                                          : b
                                      ),
                                    };
                                    void syncRecordToFirestore('doctor_profile', updated.id, updated.doctorName, updated, Boolean(updated.isMock), updated.doctorUid);
                                    return updated;
                                  })
                                );
                                showToast('Recorded consultation outcome & follow-up.', 'success');
                              }}
                              className="ak-gold-btn px-2 py-1 rounded cursor-pointer"
                            >
                              Record Outcome
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3-Step Dialog Modal Wizard for Submitting Certified Treatment Guides */}
      {showAddGuide && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto overscroll-contain">
          <form
            onSubmit={handleAddGuideSubmit}
            className="w-full max-w-2xl ak-surface border-2 border-[#C5A059] rounded-2xl p-4 sm:p-6 space-y-5 shadow-2xl my-auto max-h-[calc(100dvh-1.5rem)] sm:max-h-[90dvh] overflow-y-auto overflow-x-hidden min-w-0"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[var(--ak-border)] pb-3">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-[#C5A059] inline-flex items-center gap-1.5">
                  <Stethoscope className="w-3.5 h-3.5" /> Certified Doctor Submission · Step {wizardStep} of 3
                </div>
                <h2 className="text-xl font-bold mt-0.5">Submit Peer-Reviewed Treatment Guide</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAddGuide(false)}
                className="p-1.5 rounded-lg border border-[var(--ak-border)] hover:border-[#C5A059] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Step Indicator */}
            <div className="grid grid-cols-3 gap-2 text-xs">
              {[
                { num: 1 as const, label: '1. Condition & Symptoms' },
                { num: 2 as const, label: '2. Clinical Steps' },
                { num: 3 as const, label: '3. Media & Submit' },
              ].map((st) => (
                <div
                  key={st.num}
                  className={`p-2 rounded-lg border text-center font-semibold ${
                    wizardStep === st.num
                      ? 'ak-gold-btn border-transparent'
                      : wizardStep > st.num
                      ? 'ak-gold-container-soft'
                      : 'border-[var(--ak-border)] opacity-60'
                  }`}
                >
                  {st.label}
                </div>
              ))}
            </div>

            {wizardStep === 1 && (
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold mb-1">Condition Tag (1 to 3 words maximum)</label>
                  <input
                    type="text"
                    required
                    value={conditionName}
                    onChange={(e) => setConditionName(e.target.value)}
                    placeholder="e.g. Essential Hypertension"
                    className="w-full px-3 py-2.5 rounded-lg border border-[var(--ak-border)] bg-transparent text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Symptom Tags (comma-separated for patient search)</label>
                  <input
                    type="text"
                    required
                    value={symptomTags}
                    onChange={(e) => setSymptomTags(e.target.value)}
                    placeholder="e.g. high blood pressure, dizziness, morning headache"
                    className="w-full px-3 py-2.5 rounded-lg border border-[var(--ak-border)] bg-transparent text-sm"
                  />
                </div>
              </div>
            )}

            {wizardStep === 2 && (
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">Step-by-Step Clinical Protocol ({guideStepsDraft.length} step(s))</span>
                  <button
                    type="button"
                    onClick={() => setGuideStepsDraft((prev) => [...prev, makeBlankStep()])}
                    className="ak-gold-btn px-2.5 py-1 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Step
                  </button>
                </div>
                <div className="space-y-3">
                  {guideStepsDraft.map((st, idx) => (
                    <div key={st.id} className="p-3.5 rounded-xl border border-[#C5A059]/60 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#C5A059]">Step {idx + 1}</span>
                        {guideStepsDraft.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setGuideStepsDraft((prev) => prev.filter((x) => x.id !== st.id))}
                            className="text-red-500 hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" /> Remove
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        value={st.title}
                        onChange={(e) =>
                          setGuideStepsDraft((prev) =>
                            prev.map((x) => (x.id === st.id ? { ...x, title: e.target.value } : x))
                          )
                        }
                        placeholder={`Step ${idx + 1} title (e.g. Baseline Assessment)`}
                        className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs"
                      />
                      <textarea
                        rows={2}
                        value={st.text}
                        onChange={(e) =>
                          setGuideStepsDraft((prev) =>
                            prev.map((x) => (x.id === st.id ? { ...x, text: e.target.value } : x))
                          )
                        }
                        placeholder="Detailed clinical protocol instructions, dosage guidelines, or safety thresholds..."
                        className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs"
                      />
                      <MediaAttachmentFields
                        compact
                        value={st.media}
                        onChange={(nextMedia) =>
                          setGuideStepsDraft((prev) =>
                            prev.map((x) => (x.id === st.id ? { ...x, media: nextMedia } : x))
                          )
                        }
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {wizardStep === 3 && (
              <div className="space-y-3 text-xs">
                <div className="p-3 rounded-xl ak-gold-container space-y-1.5">
                  <div className="font-bold text-sm">{conditionName}</div>
                  <div>Symptoms: {symptomTags}</div>
                  <div>Protocol Steps: {guideStepsDraft.filter((s) => s.title.trim() || s.text.trim()).length} step(s)</div>
                  <div className="opacity-80">
                    Authoring Certification: {currentUser.displayName} ({currentUser.uin})
                    {existingDocProfile?.certification ? ` · License ${existingDocProfile.certification.licenseNumber}` : ''}
                  </div>
                </div>
                <MediaAttachmentFields
                  compact
                  includeText
                  textPlaceholder="Clinical overview notes / medical reference summary..."
                  value={guideMedia}
                  onChange={setGuideMedia}
                />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--ak-border)] text-xs">
              <div>
                {wizardStep > 1 && (
                  <button
                    type="button"
                    onClick={() => setWizardStep((s) => (s === 3 ? 2 : 1))}
                    className="px-3 py-2 rounded-lg border border-[var(--ak-border)] cursor-pointer"
                  >
                    ← Back
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddGuide(false)}
                  className="px-3 py-2 rounded-lg border border-[var(--ak-border)] cursor-pointer"
                >
                  Cancel
                </button>
                {wizardStep < 3 ? (
                  <button
                    type="button"
                    onClick={handleWizardNext}
                    className="ak-gold-btn px-4 py-2 rounded-lg cursor-pointer"
                  >
                    Next Step →
                  </button>
                ) : (
                  <button type="submit" className="ak-gold-btn px-4 py-2 rounded-lg cursor-pointer">
                    Submit Treatment Guide for Peer Review
                  </button>
                )}
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Doctor Certification Verification Dialog */}
      {inspectCertDoctor && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto overscroll-contain">
          <div className="w-full max-w-lg ak-surface border-2 border-[#C5A059] rounded-2xl p-4 sm:p-6 space-y-4 shadow-2xl my-auto max-h-[calc(100dvh-1.5rem)] sm:max-h-[90dvh] overflow-y-auto overflow-x-hidden min-w-0">
            <div className="flex items-start justify-between gap-2 border-b border-[var(--ak-border)] pb-3">
              <div>
                <div className="text-xs font-semibold text-[#C5A059] inline-flex items-center gap-1">
                  <Award className="w-4 h-4" /> Doctor Certification Verification
                </div>
                <h3 className="text-lg font-bold mt-0.5">{inspectCertDoctor.name}</h3>
                <p className="text-xs font-mono-num ak-text-muted">
                  {inspectCertDoctor.uin} · UID: {inspectCertDoctor.uid}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectCertDoctor(null)}
                className="p-1.5 rounded-lg border border-[var(--ak-border)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {(() => {
              const member = users.find((u) => u.uid === inspectCertDoctor.uid || u.uin === inspectCertDoctor.uin);
              const prof = inspectCertDoctor.profile;
              const hasDocRole =
                prof?.verificationStatus === 'Approved' ||
                Boolean(prof?.isMock) ||
                (member ? member.roles.includes('doctor') : false);
              const cert = prof?.certification;
              const docHref = sanitizeHttpUrl(cert?.documentUrl);
              return (
                <div className="space-y-3 text-xs">
                  <div className="ak-gold-container rounded-xl p-3 space-y-1.5">
                    <div className="flex items-center justify-between font-bold">
                      <span>Platform Role Status</span>
                      <span
                        className={
                          prof?.verificationStatus === 'Rejected'
                            ? 'text-red-700'
                            : hasDocRole
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                        }
                      >
                        {prof?.verificationStatus === 'Rejected'
                          ? 'Verification Rejected'
                          : prof?.verificationStatus === 'Pending'
                            ? 'Pending Admin Verification'
                            : hasDocRole
                              ? 'Certified Doctor Active ✓'
                              : 'Unverified Role'}
                      </span>
                    </div>
                    <div>
                      <strong>Medical Specialty:</strong> {prof?.specialty || member?.serviceProfile || 'Registered Physician'}
                    </div>
                    <div>
                      <strong>Location:</strong> {prof ? `${prof.city}, ${prof.country}` : `${member?.city || '—'}, ${member?.country || '—'}`}
                    </div>
                    <div>
                      <strong>Government Verified Free Practice:</strong> {prof?.isGovtVerifiedFree ? 'Yes (Verified Free Clinic)' : 'Standard Consultation'}
                    </div>
                  </div>

                  {cert ? (
                    <div className="p-3 rounded-xl border border-[var(--ak-border)] space-y-1.5">
                      <div className="font-bold text-[#C5A059]">Medical Board &amp; License Credentials</div>
                      <div className="font-mono-num">
                        <strong>License Number:</strong> {cert.licenseNumber}
                      </div>
                      <div>
                        <strong>Licensing Authority:</strong> {cert.authority}
                      </div>
                      <div>
                        <strong>Specialty Certification:</strong> {cert.specialtyCert}
                      </div>
                      <div className="font-mono-num">
                        <strong>Verified Date:</strong> {cert.verifiedAt}
                      </div>
                      {docHref && (
                        <a
                          href={docHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#C5A059] font-semibold underline pt-1"
                        >
                          Open Certification Registry / Document <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl border border-[var(--ak-border)] ak-text-muted">
                      This certified doctor has active platform status; formal board license fields have not yet been published in their Doctors &amp; Booking card.
                    </div>
                  )}

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        const targetUid = inspectCertDoctor.uid;
                        setInspectCertDoctor(null);
                        openProfileModal(targetUid);
                      }}
                      className="px-3 py-1.5 rounded-lg border border-[#C5A059] font-semibold cursor-pointer hover:bg-[#C5A059]/10"
                    >
                      Open Member Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => setInspectCertDoctor(null)}
                      className="ak-gold-btn px-4 py-1.5 rounded-lg cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};
