import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Globe,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Plane,
  Plus,
  Send,
  ThumbsDown,
  ThumbsUp,
  Users,
  XCircle,
} from 'lucide-react';
import { getAssociationBin, useAkrmna } from '../context/AkrmnaContext';
import { SectionGuideButton } from '../components/SectionGuideButton';
import { ShareLinkButton } from '../components/ShareLinkButton';
import type { TravelOffer, TravelRequest } from '../types/akrmna';

type TravelTab = 'open' | 'mine' | 'offers' | 'agencies';

function isPeriodEnded(periodEnd: string): boolean {
  if (!periodEnd) return false;
  return new Date() >= new Date(`${periodEnd}T00:00:00`);
}

export const TravelView: React.FC = () => {
  const {
    currentUser,
    isSignedIn,
    requireAuth,
    associations,
    travelRequests,
    travelOffers,
    createTravelRequest,
    cancelTravelRequest,
    registerTravelAgencyAssociation,
    submitTravelOffer,
    acceptTravelOffer,
    declineTravelOffer,
    withdrawTravelOffer,
    submitTravelRecognition,
    openPrivateChat,
    openProfileModal,
    globalSearch,
    focusedShareItem,
  } = useAkrmna();

  const [tab, setTab] = useState<TravelTab>('open');

  useEffect(() => {
    if (!focusedShareItem || focusedShareItem.section !== 'travel') return;
    if (
      focusedShareItem.tab === 'open' ||
      focusedShareItem.tab === 'mine' ||
      focusedShareItem.tab === 'offers' ||
      focusedShareItem.tab === 'agencies'
    ) {
      setTab(focusedShareItem.tab);
    }
  }, [focusedShareItem]);

  const [showCreateReq, setShowCreateReq] = useState(false);
  const [showRegisterAgency, setShowRegisterAgency] = useState(false);

  // Create Travel Request state
  const [reqForm, setReqForm] = useState({
    origin: currentUser.city || '',
    destination: '',
    budgetKaram: '500',
    budgetUsd: '',
    periodStart: '',
    periodEnd: '',
    travelersCount: '1',
    requirements: '',
  });

  // Register Travel Agency Association state
  const [agencyForm, setAgencyForm] = useState({
    name: '',
    country: currentUser.country || 'Saudi Arabia',
    city: currentUser.city || 'Jeddah',
    district: currentUser.district || '',
    contactPhone: '',
    contactEmail: currentUser.email || '',
    officeAddress: '',
    websiteOrLink: '',
    servicesOffered: '',
    operatingRegions: '',
    licenseRef: '',
  });

  // Offer submission modal/inline state
  const [replyTargetReqId, setReplyTargetReqId] = useState<string | null>(null);
  const [offerForm, setOfferForm] = useState({
    agencyId: '',
    quotedPriceKaram: '',
    servicesSummary: '',
    itineraryNotes: '',
    inclusions: '',
  });

  // Post-period recognition draft per request
  const [recDraft, setRecDraft] = useState<Record<string, { sentiment: 'good' | 'bad'; comment: string }>>({});

  const travelAgencies = useMemo(
    () => associations.filter((a) => a.entityCategory === 'Travel Agency'),
    [associations]
  );

  const myAgencies = useMemo(
    () =>
      travelAgencies.filter(
        (a) =>
          a.leaderUid === currentUser.uid ||
          a.creatorUid === currentUser.uid ||
          a.memberUids.includes(currentUser.uid)
      ),
    [currentUser.uid, travelAgencies]
  );

  const q = globalSearch.trim().toLowerCase();

  const openRequests = useMemo(
    () =>
      travelRequests.filter((r) => {
        if (r.status !== 'Open') return false;
        if (!q) return true;
        return `${r.destination} ${r.origin || ''} ${r.requirements} ${r.requesterName} ${r.requesterUin}`
          .toLowerCase()
          .includes(q);
      }),
    [q, travelRequests]
  );

  const myRequests = useMemo(
    () => travelRequests.filter((r) => r.requesterUid === currentUser.uid),
    [currentUser.uid, travelRequests]
  );

  const offersByRequest = useMemo(() => {
    const map: Record<string, TravelOffer[]> = {};
    travelOffers.forEach((o) => {
      if (!map[o.requestId]) map[o.requestId] = [];
      map[o.requestId].push(o);
    });
    return map;
  }, [travelOffers]);

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const created = await createTravelRequest({
      origin: reqForm.origin,
      destination: reqForm.destination,
      budgetKaram: Number(reqForm.budgetKaram || 0),
      budgetUsd: reqForm.budgetUsd ? Number(reqForm.budgetUsd) : undefined,
      periodStart: reqForm.periodStart,
      periodEnd: reqForm.periodEnd,
      travelersCount: Number(reqForm.travelersCount || 1),
      requirements: reqForm.requirements,
    });
    if (created) {
      setShowCreateReq(false);
      setReqForm({
        origin: currentUser.city || '',
        destination: '',
        budgetKaram: '500',
        budgetUsd: '',
        periodStart: '',
        periodEnd: '',
        travelersCount: '1',
        requirements: '',
      });
      setTab('mine');
    }
  };

  const handleRegisterAgency = async (e: React.FormEvent) => {
    e.preventDefault();
    const created = await registerTravelAgencyAssociation({
      name: agencyForm.name,
      country: agencyForm.country,
      city: agencyForm.city,
      district: agencyForm.district,
      travelAgencyInfo: {
        contactPhone: agencyForm.contactPhone,
        contactEmail: agencyForm.contactEmail,
        officeAddress: agencyForm.officeAddress,
        websiteOrLink: agencyForm.websiteOrLink,
        servicesOffered: agencyForm.servicesOffered,
        operatingRegions: agencyForm.operatingRegions,
        licenseRef: agencyForm.licenseRef,
      },
    });
    if (created) {
      setShowRegisterAgency(false);
      setAgencyForm({
        name: '',
        country: currentUser.country || 'Saudi Arabia',
        city: currentUser.city || 'Jeddah',
        district: currentUser.district || '',
        contactPhone: '',
        contactEmail: currentUser.email || '',
        officeAddress: '',
        websiteOrLink: '',
        servicesOffered: '',
        operatingRegions: '',
        licenseRef: '',
      });
      setTab('agencies');
    }
  };

  const openReplyBox = (req: TravelRequest) => {
    if (!requireAuth('reply with a Travel Agency offer')) return;
    if (myAgencies.length === 0) {
      setShowRegisterAgency(true);
      setTab('agencies');
      return;
    }
    setReplyTargetReqId(req.id);
    setOfferForm({
      agencyId: myAgencies[0].id,
      quotedPriceKaram: String(req.budgetKaram),
      servicesSummary: '',
      itineraryNotes: '',
      inclusions: '',
    });
  };

  const handleSubmitOffer = async (e: React.FormEvent, requestId: string) => {
    e.preventDefault();
    const sent = await submitTravelOffer({
      requestId,
      agencyId: offerForm.agencyId,
      quotedPriceKaram: Number(offerForm.quotedPriceKaram || 0),
      servicesSummary: offerForm.servicesSummary,
      itineraryNotes: offerForm.itineraryNotes,
      inclusions: offerForm.inclusions,
    });
    if (sent) {
      setReplyTargetReqId(null);
      setOfferForm({ agencyId: '', quotedPriceKaram: '', servicesSummary: '', itineraryNotes: '', inclusions: '' });
    }
  };

  const renderApprovedAgencyContact = (offer: TravelOffer | undefined, req: TravelRequest) => {
    if (!offer && !req.acceptedAgencyName) return null;
    const assoc = travelAgencies.find((a) => a.id === req.acceptedAgencyId);
    const phone = offer?.contactPhone || assoc?.travelAgencyInfo?.contactPhone || 'Not provided';
    const email = offer?.contactEmail || assoc?.travelAgencyInfo?.contactEmail || 'Not provided';
    const address =
      offer?.officeAddress ||
      assoc?.travelAgencyInfo?.officeAddress ||
      (assoc ? `${assoc.district}, ${assoc.city}, ${assoc.country}` : 'Not provided');
    const website = offer?.websiteOrLink || assoc?.travelAgencyInfo?.websiteOrLink;
    return (
      <div className="p-3.5 rounded-xl border border-emerald-500/50 bg-emerald-500/10 space-y-2 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-bold text-emerald-700 inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            Approved Travel Agency — Contact Info Unlocked
          </div>
          {offer?.agencyBin && (
            <span className="font-mono-num text-[11px] px-2 py-0.5 rounded bg-white/80 text-[#1A1610] border border-emerald-500/40 font-bold">
              {offer.agencyBin}
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          <div>
            <strong>Agency:</strong> {offer?.agencyName || req.acceptedAgencyName}
          </div>
          <div>
            <strong>Representative:</strong> {offer?.agencyOwnerName || 'Agency Owner'} ({offer?.agencyOwnerUin || req.acceptedAgencyOwnerUin})
          </div>
          <div className="inline-flex items-center gap-1">
            <Phone className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            <span>{phone}</span>
          </div>
          <div className="inline-flex items-center gap-1">
            <Mail className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            <span className="break-all">{email}</span>
          </div>
          <div className="sm:col-span-2 inline-flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            <span>{address}</span>
          </div>
          {website && (
            <div className="sm:col-span-2 inline-flex items-center gap-1">
              <Globe className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span className="break-all">{website}</span>
            </div>
          )}
        </div>
        {offer && (
          <div className="pt-1.5 border-t border-emerald-500/30 space-y-1">
            <div><strong>Approved Quote:</strong> {offer.quotedPriceKaram} Karam</div>
            <div><strong>Services Provided:</strong> {offer.servicesSummary}</div>
            {offer.inclusions && <div><strong>Inclusions:</strong> {offer.inclusions}</div>}
            {offer.itineraryNotes && <div><strong>Itinerary Notes:</strong> {offer.itineraryNotes}</div>}
          </div>
        )}
        {req.acceptedAgencyOwnerUid && (
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => openPrivateChat(req.acceptedAgencyOwnerUid!)}
              className="ak-gold-btn px-3 py-1.5 rounded-lg text-xs inline-flex items-center gap-1 cursor-pointer"
            >
              <MessageCircle className="w-3.5 h-3.5" /> Message Agency Privately
            </button>
            <button
              type="button"
              onClick={() => openProfileModal(req.acceptedAgencyOwnerUid!)}
              className="px-3 py-1.5 rounded-lg text-xs border border-[#C5A059] hover:bg-[#C5A059]/10 cursor-pointer"
            >
              View Owner Profile
            </button>
          </div>
        )}
      </div>
    );
  };

  const renderRecognitionPanel = (req: TravelRequest) => {
    if (req.status === 'Completed' && req.recognitionSentiment) {
      return (
        <div
          className={`p-3 rounded-xl border text-xs space-y-1 ${
            req.recognitionSentiment === 'good'
              ? 'border-emerald-500/50 bg-emerald-500/10'
              : 'border-red-500/50 bg-red-500/10'
          }`}
        >
          <div className="font-bold inline-flex items-center gap-1.5">
            {req.recognitionSentiment === 'good' ? (
              <><ThumbsUp className="w-3.5 h-3.5 text-emerald-700" /> Good Recognition Recorded</>
            ) : (
              <><ThumbsDown className="w-3.5 h-3.5 text-red-700" /> Bad Recognition Recorded</>
            )}
          </div>
          <p className="opacity-90">{req.recognitionComment}</p>
        </div>
      );
    }

    if (req.status !== 'Approved' || req.requesterUid !== currentUser.uid) return null;

    const ended = isPeriodEnded(req.periodEnd);
    if (!ended) {
      return (
        <div className="p-3 rounded-xl border border-amber-500/40 bg-amber-500/10 text-xs flex items-center gap-2">
          <Clock className="w-4 h-4 text-amber-700 shrink-0" />
          <span>
            Service recognition (Good or Bad) unlocks automatically after your travel period ends on{' '}
            <strong className="font-mono-num">{req.periodEnd}</strong>.
          </span>
        </div>
      );
    }

    const draft = recDraft[req.id] || { sentiment: 'good' as const, comment: '' };
    return (
      <div className="p-3.5 rounded-xl border border-[#C5A059] bg-[#C5A059]/10 space-y-2.5 text-xs">
        <div className="font-bold">Travel Period Ended — Report Recognition for {req.acceptedAgencyName}</div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setRecDraft((p) => ({ ...p, [req.id]: { ...draft, sentiment: 'good' } }))}
            className={`px-3 py-1.5 rounded-lg font-semibold inline-flex items-center gap-1 cursor-pointer border ${
              draft.sentiment === 'good'
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'border-[var(--ak-border)] hover:border-emerald-600'
            }`}
          >
            <ThumbsUp className="w-3.5 h-3.5" /> Good Recognition
          </button>
          <button
            type="button"
            onClick={() => setRecDraft((p) => ({ ...p, [req.id]: { ...draft, sentiment: 'bad' } }))}
            className={`px-3 py-1.5 rounded-lg font-semibold inline-flex items-center gap-1 cursor-pointer border ${
              draft.sentiment === 'bad'
                ? 'bg-red-600 text-white border-red-600'
                : 'border-[var(--ak-border)] hover:border-red-600'
            }`}
          >
            <ThumbsDown className="w-3.5 h-3.5" /> Bad Recognition
          </button>
        </div>
        <textarea
          rows={2}
          value={draft.comment}
          onChange={(e) => setRecDraft((p) => ({ ...p, [req.id]: { ...draft, comment: e.target.value } }))}
          placeholder="Describe how the Travel Agency delivered against your budget, period, and agreed services..."
          className="w-full px-3 py-2 rounded-lg border border-[#C5A059] bg-white text-[#1A1610] text-xs"
        />
        <button
          type="button"
          onClick={() => void submitTravelRecognition(req.id, draft.sentiment, draft.comment)}
          className="ak-gold-btn px-3.5 py-1.5 rounded-lg text-xs cursor-pointer"
        >
          Submit {draft.sentiment === 'good' ? 'Good' : 'Bad'} Recognition
        </button>
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--ak-border)] pb-4">
        <div>
          <p className="text-xs uppercase tracking-widest opacity-60">
            Travel Requests · Travel Agency Associations · Post-Trip Recognition
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold mt-1 flex items-center gap-2">
            <Plane className="w-7 h-7 text-[#C5A059]" />
            The Travel
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['open', `Open Requests (${openRequests.length})`],
              ['mine', `My Requests (${myRequests.length})`],
              ['offers', `Offers & Replies (${travelOffers.length})`],
              ['agencies', `Travel Agencies (${travelAgencies.length})`],
            ] as [TravelTab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-2 rounded-lg text-xs font-medium cursor-pointer ${
                tab === id ? 'ak-gold-btn' : 'border border-[var(--ak-border)] hover:border-[#C5A059]'
              }`}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              if (!requireAuth('post a travel request')) return;
              setShowCreateReq((v) => !v);
              setTab('mine');
            }}
            className="ak-gold-btn px-3 py-2 rounded-lg text-xs inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> New Request
          </button>
          <SectionGuideButton section="travel" />
        </div>
      </div>

      {/* Create Travel Request Form */}
      {showCreateReq && (
        <form onSubmit={(e) => void handleCreateRequest(e)} className="ak-gold-container rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-bold text-base">Post a Travel Request</h2>
            <button
              type="button"
              onClick={() => setShowCreateReq(false)}
              className="text-xs underline cursor-pointer"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block font-semibold mb-1">Origin City</label>
              <input
                type="text"
                value={reqForm.origin}
                onChange={(e) => setReqForm((f) => ({ ...f, origin: e.target.value }))}
                placeholder="e.g. Jeddah"
                className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Destination *</label>
              <input
                type="text"
                required
                value={reqForm.destination}
                onChange={(e) => setReqForm((f) => ({ ...f, destination: e.target.value }))}
                placeholder="e.g. Istanbul, Turkey"
                className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Budget (Karam) *</label>
              <input
                type="number"
                required
                min={1}
                value={reqForm.budgetKaram}
                onChange={(e) => setReqForm((f) => ({ ...f, budgetKaram: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Budget USD Est. (optional)</label>
              <input
                type="number"
                min={0}
                value={reqForm.budgetUsd}
                onChange={(e) => setReqForm((f) => ({ ...f, budgetUsd: e.target.value }))}
                placeholder="Optional"
                className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Period Start *</label>
              <input
                type="date"
                required
                value={reqForm.periodStart}
                onChange={(e) => setReqForm((f) => ({ ...f, periodStart: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Period End *</label>
              <input
                type="date"
                required
                value={reqForm.periodEnd}
                onChange={(e) => setReqForm((f) => ({ ...f, periodEnd: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Travelers Count</label>
              <input
                type="number"
                min={1}
                max={100}
                value={reqForm.travelersCount}
                onChange={(e) => setReqForm((f) => ({ ...f, travelersCount: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-4">
              <label className="block font-semibold mb-1">Travel Requirements & Preferences</label>
              <textarea
                rows={2}
                value={reqForm.requirements}
                onChange={(e) => setReqForm((f) => ({ ...f, requirements: e.target.value }))}
                placeholder="Flights, hotel class, airport transfers, visa assistance, family-friendly plans..."
                className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
              />
            </div>
          </div>
          <button type="submit" className="ak-gold-btn px-4 py-2 rounded-lg text-xs cursor-pointer">
            Publish Travel Request
          </button>
        </form>
      )}

      {/* Register Travel Agency Form */}
      {showRegisterAgency && (
        <form onSubmit={(e) => void handleRegisterAgency(e)} className="ak-gold-container rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-bold text-base">Register Special Travel Agency Association</h2>
            <button
              type="button"
              onClick={() => setShowRegisterAgency(false)}
              className="text-xs underline cursor-pointer"
            >
              Close
            </button>
          </div>
          <p className="text-xs opacity-80">
            Creates an official <strong>Travel Agency</strong> Association pinned on the Front Map so you can reply to travel requests and share contact details once approved.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <input
              type="text"
              required
              value={agencyForm.name}
              onChange={(e) => setAgencyForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Travel Agency Name *"
              className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
            />
            <input
              type="text"
              required
              value={agencyForm.contactPhone}
              onChange={(e) => setAgencyForm((f) => ({ ...f, contactPhone: e.target.value }))}
              placeholder="Contact Phone *"
              className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
            />
            <input
              type="email"
              value={agencyForm.contactEmail}
              onChange={(e) => setAgencyForm((f) => ({ ...f, contactEmail: e.target.value }))}
              placeholder="Contact Email"
              className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
            />
            <input
              type="text"
              value={agencyForm.country}
              onChange={(e) => setAgencyForm((f) => ({ ...f, country: e.target.value }))}
              placeholder="Country"
              className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
            />
            <input
              type="text"
              value={agencyForm.city}
              onChange={(e) => setAgencyForm((f) => ({ ...f, city: e.target.value }))}
              placeholder="City"
              className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
            />
            <input
              type="text"
              value={agencyForm.officeAddress}
              onChange={(e) => setAgencyForm((f) => ({ ...f, officeAddress: e.target.value }))}
              placeholder="Office Address"
              className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
            />
            <input
              type="text"
              value={agencyForm.operatingRegions}
              onChange={(e) => setAgencyForm((f) => ({ ...f, operatingRegions: e.target.value }))}
              placeholder="Operating Regions (e.g. MENA, Asia, Europe)"
              className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
            />
            <input
              type="text"
              value={agencyForm.websiteOrLink}
              onChange={(e) => setAgencyForm((f) => ({ ...f, websiteOrLink: e.target.value }))}
              placeholder="Website / Social Link (optional)"
              className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
            />
            <input
              type="text"
              value={agencyForm.licenseRef}
              onChange={(e) => setAgencyForm((f) => ({ ...f, licenseRef: e.target.value }))}
              placeholder="License / Registration Ref (optional)"
              className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
            />
            <textarea
              rows={2}
              value={agencyForm.servicesOffered}
              onChange={(e) => setAgencyForm((f) => ({ ...f, servicesOffered: e.target.value }))}
              placeholder="Services offered (flights, hotels, visas, guided tours, transfers, insurance...)"
              className="sm:col-span-2 lg:col-span-3 px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
            />
          </div>
          <button type="submit" className="ak-gold-btn px-4 py-2 rounded-lg text-xs cursor-pointer">
            Register Travel Agency Association
          </button>
        </form>
      )}

      {/* TAB 1: Open Requests */}
      {tab === 'open' && (
        <div className="space-y-4">
          {openRequests.length === 0 ? (
            <div className="p-8 rounded-2xl border border-[var(--ak-border)] text-center space-y-2">
              <Plane className="w-8 h-8 text-[#C5A059] mx-auto opacity-70" />
              <p className="text-sm font-semibold">No open travel requests right now</p>
              <p className="text-xs ak-text-muted">Post where you want to go, your budget, and your dates so Travel Agency Associations can reply.</p>
            </div>
          ) : (
            openRequests.map((req) => (
              <div
                key={req.id}
                data-share-id={req.id}
                className="p-5 rounded-2xl border border-[var(--ak-border)] space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-[#C5A059]/20 text-[#96722D] text-[11px] font-bold">
                        {req.status}
                      </span>
                      <span className="text-xs ak-text-muted">
                        By{' '}
                        <button
                          type="button"
                          onClick={() => openProfileModal(req.requesterUid)}
                          className="underline font-semibold cursor-pointer"
                        >
                          {req.requesterName} ({req.requesterUin})
                        </button>
                      </span>
                    </div>
                    <h3 className="text-lg font-bold">
                      {req.origin ? `${req.origin} → ` : ''}
                      {req.destination}
                    </h3>
                    <div className="flex flex-wrap items-center gap-4 text-xs ak-text-muted">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-[#C5A059]" />
                        <span className="font-mono-num">{req.periodStart}</span> → <span className="font-mono-num">{req.periodEnd}</span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-[#C5A059]" />
                        {req.travelersCount} traveler(s)
                      </span>
                      <span className="font-bold text-[#96722D] font-mono-num">
                        Budget: {req.budgetKaram} K{req.budgetUsd ? ` (~$${req.budgetUsd})` : ''}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {req.requesterUid !== currentUser.uid && (
                      <>
                        <button
                          type="button"
                          onClick={() => openReplyBox(req)}
                          className="ak-gold-btn px-3 py-1.5 rounded-lg text-xs inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          {myAgencies.length > 0 ? 'Reply as Travel Agency' : 'Register Agency to Reply'}
                        </button>
                        <button
                          type="button"
                          onClick={() => openPrivateChat(req.requesterUid)}
                          className="px-3 py-1.5 rounded-lg text-xs border border-[var(--ak-border)] hover:border-[#C5A059] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5" /> DM
                        </button>
                      </>
                    )}
                    <ShareLinkButton
                      section="travel"
                      tab="open"
                      itemId={req.id}
                      title={`${req.origin ? `${req.origin} → ` : ''}${req.destination}`}
                      summary={req.requirements}
                      compact
                    />
                  </div>
                </div>
                {req.requirements && <p className="text-xs leading-relaxed opacity-90">{req.requirements}</p>}

                {/* Inline Offer Form */}
                {replyTargetReqId === req.id && (
                  <form
                    onSubmit={(e) => void handleSubmitOffer(e, req.id)}
                    className="p-4 rounded-xl ak-gold-container space-y-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold">Submit Travel Agency Offer for {req.destination}</span>
                      <button type="button" onClick={() => setReplyTargetReqId(null)} className="underline cursor-pointer">
                        Cancel
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block font-semibold mb-1">Travel Agency Association</label>
                        <select
                          value={offerForm.agencyId}
                          onChange={(e) => setOfferForm((f) => ({ ...f, agencyId: e.target.value }))}
                          className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                        >
                          {myAgencies.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.name} ({getAssociationBin(a)})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold mb-1">Quoted Price (Karam) *</label>
                        <input
                          type="number"
                          required
                          min={0}
                          value={offerForm.quotedPriceKaram}
                          onChange={(e) => setOfferForm((f) => ({ ...f, quotedPriceKaram: e.target.value }))}
                          className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">All Services You Can Provide for This Budget & Period *</label>
                      <textarea
                        rows={3}
                        required
                        value={offerForm.servicesSummary}
                        onChange={(e) => setOfferForm((f) => ({ ...f, servicesSummary: e.target.value }))}
                        placeholder="List flights, hotels, visas, airport pickup, tours, meals, insurance, etc."
                        className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={offerForm.inclusions}
                        onChange={(e) => setOfferForm((f) => ({ ...f, inclusions: e.target.value }))}
                        placeholder="Inclusions (e.g. Breakfast, 20kg luggage, e-Visa)"
                        className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                      />
                      <input
                        type="text"
                        value={offerForm.itineraryNotes}
                        onChange={(e) => setOfferForm((f) => ({ ...f, itineraryNotes: e.target.value }))}
                        placeholder="Itinerary / Notes (optional)"
                        className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                      />
                    </div>
                    <button type="submit" className="ak-gold-btn px-4 py-2 rounded-lg text-xs cursor-pointer">
                      Send Private Offer to {req.requesterName}
                    </button>
                  </form>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 2: My Requests */}
      {tab === 'mine' && (
        <div className="space-y-4">
          {!isSignedIn ? (
            <p className="text-xs ak-text-muted p-6 text-center border border-[var(--ak-border)] rounded-2xl">
              Sign in with Google to post travel requests and review agency offers.
            </p>
          ) : myRequests.length === 0 ? (
            <p className="text-xs ak-text-muted p-6 text-center border border-[var(--ak-border)] rounded-2xl">
              You have not posted any travel requests yet. Click &quot;New Request&quot; above to begin.
            </p>
          ) : (
            myRequests.map((req) => {
              const reqOffers = offersByRequest[req.id] || [];
              const approvedOffer = reqOffers.find((o) => o.id === req.acceptedOfferId || o.status === 'Approved');
              return (
                <div
                  key={req.id}
                  data-share-id={req.id}
                  className="p-5 rounded-2xl border border-[var(--ak-border)] space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                            req.status === 'Approved' || req.status === 'Completed'
                              ? 'bg-emerald-500/20 text-emerald-700'
                              : req.status === 'Cancelled'
                                ? 'bg-red-500/20 text-red-700'
                                : 'bg-[#C5A059]/20 text-[#96722D]'
                          }`}
                        >
                          {req.status}
                        </span>
                        <span className="text-xs ak-text-muted font-mono-num">
                          {req.periodStart} → {req.periodEnd} · {req.budgetKaram} K · {req.travelersCount} traveler(s)
                        </span>
                      </div>
                      <h3 className="text-lg font-bold mt-1">
                        {req.origin ? `${req.origin} → ` : ''}
                        {req.destination}
                      </h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <ShareLinkButton
                        section="travel"
                        tab="mine"
                        itemId={req.id}
                        title={`${req.origin ? `${req.origin} → ` : ''}${req.destination}`}
                        summary={req.requirements}
                        compact
                      />
                      {req.status === 'Open' && (
                        <button
                          type="button"
                          onClick={() => void cancelTravelRequest(req.id)}
                          className="px-3 py-1.5 rounded-lg text-xs border border-red-500/50 text-red-700 hover:bg-red-50 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Cancel Request
                        </button>
                      )}
                    </div>
                  </div>
                  {req.requirements && <p className="text-xs opacity-85">{req.requirements}</p>}

                  {(req.status === 'Approved' || req.status === 'Completed') &&
                    renderApprovedAgencyContact(approvedOffer, req)}

                  {renderRecognitionPanel(req)}

                  {/* Incoming offers */}
                  <div className="space-y-2 pt-2 border-t border-[var(--ak-border)]/70">
                    <div className="text-xs font-bold">Travel Agency Replies ({reqOffers.length})</div>
                    {reqOffers.length === 0 ? (
                      <p className="text-xs ak-text-muted">No agency offers received yet.</p>
                    ) : (
                      reqOffers.map((o) => (
                        <div key={o.id} className="p-3 rounded-xl border border-[var(--ak-border)] space-y-1.5 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <strong>{o.agencyName}</strong> ({o.agencyBin || 'BIN'}) ·{' '}
                              <span className="font-mono-num font-bold text-[#96722D]">{o.quotedPriceKaram} K</span>
                            </div>
                            <span className="px-2 py-0.5 rounded bg-[#C5A059]/15 text-[11px] font-semibold">
                              {o.status}
                            </span>
                          </div>
                          <p className="opacity-90">{o.servicesSummary}</p>
                          {o.inclusions && <p className="text-[11px] ak-text-muted">Inclusions: {o.inclusions}</p>}
                          {o.itineraryNotes && <p className="text-[11px] ak-text-muted">Itinerary: {o.itineraryNotes}</p>}
                          {req.status === 'Open' && o.status === 'Pending' && (
                            <div className="flex flex-wrap gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => void acceptTravelOffer(req.id, o.id)}
                                className="ak-gold-btn px-3 py-1 rounded-lg text-xs inline-flex items-center gap-1 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" /> Accept Offer & Unlock Contact
                              </button>
                              <button
                                type="button"
                                onClick={() => void declineTravelOffer(o.id)}
                                className="px-3 py-1 rounded-lg text-xs border border-[var(--ak-border)] hover:border-red-500 cursor-pointer"
                              >
                                Decline
                              </button>
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 3: Offers & Replies */}
      {tab === 'offers' && (
        <div className="space-y-3">
          {!isSignedIn ? (
            <p className="text-xs ak-text-muted p-6 text-center border border-[var(--ak-border)] rounded-2xl">
              Sign in with Google to view private Travel Agency offers sent or received.
            </p>
          ) : travelOffers.length === 0 ? (
            <p className="text-xs ak-text-muted p-6 text-center border border-[var(--ak-border)] rounded-2xl">
              No private offers yet.
            </p>
          ) : (
            travelOffers.map((o) => {
              const req = travelRequests.find((r) => r.id === o.requestId);
              const isRequester = o.requesterUid === currentUser.uid;
              const isAgencyOwner = o.agencyOwnerUid === currentUser.uid;
              return (
                <div
                  key={o.id}
                  data-share-id={o.id}
                  className="p-4 rounded-2xl border border-[var(--ak-border)] space-y-2 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <strong>{o.agencyName}</strong> →{' '}
                      <strong>{req?.destination || o.requestId}</strong> ·{' '}
                      <span className="font-mono-num font-bold text-[#96722D]">{o.quotedPriceKaram} K</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                          o.status === 'Approved'
                            ? 'bg-emerald-500/20 text-emerald-700'
                            : o.status === 'Declined' || o.status === 'Withdrawn'
                              ? 'bg-red-500/20 text-red-700'
                              : 'bg-[#C5A059]/20 text-[#96722D]'
                        }`}
                      >
                        {o.status}
                      </span>
                      <ShareLinkButton
                        section="travel"
                        tab="offers"
                        itemId={o.id}
                        title={`Travel Offer: ${o.agencyName}`}
                        summary={o.servicesSummary}
                        compact
                      />
                    </div>
                  </div>
                  <p className="opacity-90">{o.servicesSummary}</p>
                  {o.status === 'Approved' && req && renderApprovedAgencyContact(o, req)}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {isRequester && o.status === 'Pending' && req?.status === 'Open' && (
                      <>
                        <button
                          type="button"
                          onClick={() => void acceptTravelOffer(o.requestId, o.id)}
                          className="ak-gold-btn px-3 py-1 rounded-lg cursor-pointer"
                        >
                          Accept Offer
                        </button>
                        <button
                          type="button"
                          onClick={() => void declineTravelOffer(o.id)}
                          className="px-3 py-1 rounded-lg border border-[var(--ak-border)] cursor-pointer"
                        >
                          Decline
                        </button>
                      </>
                    )}
                    {isAgencyOwner && o.status === 'Pending' && (
                      <button
                        type="button"
                        onClick={() => void withdrawTravelOffer(o.id)}
                        className="px-3 py-1 rounded-lg border border-red-500/50 text-red-700 cursor-pointer"
                      >
                        Withdraw Offer
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 4: Travel Agencies */}
      {tab === 'agencies' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs ak-text-muted">
              Anyone can register a special Travel Agency Association to reply to member travel requests.
            </p>
            <button
              type="button"
              onClick={() => {
                if (!requireAuth('register a Travel Agency Association')) return;
                setShowRegisterAgency(true);
              }}
              className="ak-gold-btn px-3.5 py-2 rounded-lg text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Building2 className="w-4 h-4" /> Register Travel Agency Association
            </button>
          </div>
          {travelAgencies.length === 0 ? (
            <div className="p-8 rounded-2xl border border-[var(--ak-border)] text-center space-y-2">
              <Building2 className="w-8 h-8 text-[#C5A059] mx-auto opacity-70" />
              <p className="text-sm font-semibold">No Travel Agency Associations registered yet</p>
              <p className="text-xs ak-text-muted">Be the first to launch a special Travel Agency Association inside Akrmna.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {travelAgencies.map((a) => (
                <div
                  key={a.id}
                  data-share-id={a.id}
                  className="p-4 rounded-2xl border border-[var(--ak-border)] space-y-2 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[10px] uppercase tracking-wider font-bold text-[#96722D]">
                        Travel Agency Association · {getAssociationBin(a)}
                      </span>
                      <h3 className="text-base font-bold">{a.name}</h3>
                    </div>
                    <ShareLinkButton
                      section="travel"
                      tab="agencies"
                      itemId={a.id}
                      title={a.name}
                      summary={a.travelAgencyInfo?.servicesOffered}
                      compact
                    />
                  </div>
                  <div className="ak-text-muted">
                    {a.district}, {a.city}, {a.country} · Lead: <strong>{a.leaderName}</strong>
                  </div>
                  {a.travelAgencyInfo?.operatingRegions && (
                    <div><strong>Regions:</strong> {a.travelAgencyInfo.operatingRegions}</div>
                  )}
                  {a.travelAgencyInfo?.servicesOffered && (
                    <div><strong>Services:</strong> {a.travelAgencyInfo.servicesOffered}</div>
                  )}
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => openPrivateChat(a.leaderUid)}
                      className="px-3 py-1.5 rounded-lg border border-[#C5A059] hover:bg-[#C5A059]/10 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <MessageCircle className="w-3.5 h-3.5" /> Message Agency
                    </button>
                    <button
                      type="button"
                      onClick={() => openProfileModal(a.leaderUid)}
                      className="px-3 py-1.5 rounded-lg border border-[var(--ak-border)] hover:border-[#C5A059] cursor-pointer"
                    >
                      View Owner
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
