import React, { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  ExternalLink,
  FileText,
  GraduationCap,
  History,
  MapPin,
  Package,
  Plus,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  Truck,
  UserCheck,
  Wrench,
} from 'lucide-react';
import { getAssociationBin, useAkrmna } from '../context/AkrmnaContext';
import { SectionGuideButton } from '../components/SectionGuideButton';
import { authFetch } from '../lib/firebase';
import { runLocalInternalPatentScan } from '../lib/qaCalculations';
import { ECONOMIC_CATEGORIES_22 } from '../data/seedData';
import { UserBadge } from '../components/UserBadge';
import { MediaAttachmentFields, MediaBlock, sanitizeHttpUrl } from '../components/MediaBlock';
import { ParticipationControls } from '../components/ParticipationControls';
import { buildEditLogEntry, buildSnapshot } from '../lib/editHistory';
import type { AreaScope, Association, DeliveryOrder, LogisticsProvider, MarketplaceListing, MarketplaceListingChoice, MediaAttachment, PatentAnalysis } from '../types/akrmna';

type MarketTab = 'marketplace' | 'applicants' | 'logistics' | 'orders';

export const MarketplaceLogisticsView: React.FC = () => {
  const {
    currentUser,
    isAdminUser,
    requireAuth,
    users,
    openProfileModal,
    adminConfig,
    marketplaceListings,
    setMarketplaceListings,
    logisticsProviders,
    setLogisticsProviders,
    deliveryOrders,
    setDeliveryOrders,
    associations,
    setAssociations,
    physicalProducts,
    qaEntries,
    qaInventions,
    payKaram,
    addOrUpdateMapPin,
    submitReport,
    showToast,
    globalSearch,
    syncRecordToFirestore,
    deleteRecordFromFirestore,
    focusedShareItem,
  } = useAkrmna();

  const [tab, setTab] = useState<MarketTab>('marketplace');

  useEffect(() => {
    if (!focusedShareItem || focusedShareItem.section !== 'marketplace') return;
    if (
      focusedShareItem.tab === 'marketplace' ||
      focusedShareItem.tab === 'logistics' ||
      focusedShareItem.tab === 'applicants'
    ) {
      setTab(focusedShareItem.tab);
    }
  }, [focusedShareItem]);
  const [typeFilter, setTypeFilter] = useState<'all' | MarketplaceListing['listingType']>('all');
  const [catFilter, setCatFilter] = useState('all');
  const [scopeFilter, setScopeFilter] = useState<'all' | AreaScope>('all');
  const [applicantsScope, setApplicantsScope] = useState<'mine' | 'all'>('all');
  const [focusedJobId, setFocusedJobId] = useState<string>('all');

  // Create listing form + patent check
  const [showCreate, setShowCreate] = useState(false);
  const [newForm, setNewForm] = useState({
    listingType: 'ServiceSupply' as MarketplaceListing['listingType'],
    category: ECONOMIC_CATEGORIES_22[0].name,
    title: '',
    description: '',
    scope: 'City' as AreaScope,
    priceKaram: 15,
    unitCostKaram: 5,
    paymentModel: 'OneTime' as MarketplaceListing['paymentModel'],
    actingAccountType: 'UIN' as 'UIN' | 'BIN',
    associationId: '',
    projectId: '',
    qualification: '',
    courseLink: '',
    pinToMap: true,
  });
  const [newChoices, setNewChoices] = useState<{ id: string; label: string; quantityAvailable: number; priceDeltaKaram: number }[]>([]);
  const [newMedia, setNewMedia] = useState<MediaAttachment>({});
  const [draftPatentInfo, setDraftPatentInfo] = useState<PatentAnalysis | null>(null);
  const [checkingDraftPatent, setCheckingDraftPatent] = useState(false);
  const [checkingListingId, setCheckingListingId] = useState<string | null>(null);

  // Unfolding Delivery Service & UIN/BIN Payment for Product/Service Purchase
  const [buyingListing, setBuyingListing] = useState<MarketplaceListing | null>(null);
  const [selectedChoiceId, setSelectedChoiceId] = useState<string>('');
  const [selectedCarrierId, setSelectedCarrierId] = useState<string>(logisticsProviders[0]?.id || '');
  const [buyerAccountType, setBuyerAccountType] = useState<'UIN' | 'BIN'>('UIN');
  const [buyerAssociationId, setBuyerAssociationId] = useState<string>('');
  const [buyerProjectId, setBuyerProjectId] = useState<string>('');

  const canSellUnderAssoc = (a: Association): boolean =>
    isAdminUser ||
    a.creatorUid === currentUser.uid ||
    a.leaderUid === currentUser.uid ||
    Boolean(a.binPermissions?.find((p) => p.uid === currentUser.uid)?.canSell);

  const canPurchaseUnderAssoc = (a: Association): boolean =>
    isAdminUser ||
    a.creatorUid === currentUser.uid ||
    a.leaderUid === currentUser.uid ||
    Boolean(a.binPermissions?.find((p) => p.uid === currentUser.uid)?.canPurchase);

  const sellableAssocs = useMemo(
    () => associations.filter(canSellUnderAssoc),
    [associations, currentUser.uid, isAdminUser] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const purchasableAssocs = useMemo(
    () => associations.filter(canPurchaseUnderAssoc),
    [associations, currentUser.uid, isAdminUser] // eslint-disable-line react-hooks/exhaustive-deps
  );

  // Logistics provider registration
  const [carrierForm, setCarrierForm] = useState({
    providerName: '',
    scope: 'City' as AreaScope,
    priceKaram: 4,
    itemTypes: 'Packages, Hardware, Groceries',
  });
  const [carrierMedia, setCarrierMedia] = useState<MediaAttachment>({});

  const filteredListings = useMemo(() => {
    return marketplaceListings.filter((item) => {
      if (typeFilter !== 'all' && item.listingType !== typeFilter) return false;
      if (catFilter !== 'all' && item.category !== catFilter) return false;
      if (scopeFilter !== 'all' && item.scope !== scopeFilter) return false;
      if (globalSearch.trim()) {
        const hay = `${item.title} ${item.description} ${item.category} ${item.ownerName} ${item.ownerUin}`.toLowerCase();
        if (!hay.includes(globalSearch.toLowerCase())) return false;
      }
      return true;
    });
  }, [marketplaceListings, typeFilter, catFilter, scopeFilter, globalSearch]);

  const jobListings = useMemo(
    () => marketplaceListings.filter((m) => m.listingType === 'JobOffer' || (m.jobMeta?.applicants && m.jobMeta.applicants.length > 0)),
    [marketplaceListings]
  );

  const totalJobApplicants = useMemo(
    () => jobListings.reduce((sum, item) => sum + (item.jobMeta?.applicants?.length || 0), 0),
    [jobListings]
  );

  const getPlatformPatentsSnapshot = () => {
    const engPatents = physicalProducts
      .filter((p) => p.patentInfo?.isPatented)
      .map((p) => ({
        title: p.title,
        description: p.description,
        patentOwnerName: p.patentInfo!.patentOwnerName,
        patentOwnerUid: p.patentInfo!.patentOwnerUid,
        patentOwnerUin: p.patentInfo!.patentOwnerUin,
        patentNumberOrRef: p.patentInfo!.patentNumberOrRef,
        patentSummary: p.patentInfo!.patentSummary,
      }));
    const marketPatents = marketplaceListings
      .filter((m) => m.patentInfo?.isPatented && m.patentInfo?.patentSource === 'creator_claimed')
      .map((m) => ({
        title: m.title,
        description: m.description,
        patentOwnerName: m.patentInfo!.patentOwnerName,
        patentOwnerUid: m.patentInfo!.patentOwnerUid,
        patentOwnerUin: m.patentInfo!.patentOwnerUin,
        patentNumberOrRef: m.patentInfo!.patentNumberOrRef,
        patentSummary: m.patentInfo!.patentSummary,
      }));
    const qaPatents = qaEntries
      .filter((e) => e.patentInfo?.isPatented)
      .map((e) => ({
        title: e.name,
        description: e.usageSummary,
        patentOwnerName: e.patentInfo!.patentOwnerName,
        patentOwnerUid: e.patentInfo!.patentOwnerUid || e.authorUid,
        patentOwnerUin: e.patentInfo!.patentOwnerUin || e.authorUin,
        patentNumberOrRef: e.patentInfo!.patentNumberOrRef,
        patentSummary: e.patentInfo!.patentSummary,
      }));
    const qaInvPatents = qaInventions
      .filter((inv) => !inv.isConfidential && (inv.patentStatus === 'Existing Invention' || inv.patentStatus === 'Patent Granted'))
      .map((inv) => ({
        title: inv.title,
        description: inv.technicalSummary,
        patentOwnerName: inv.inventorName,
        patentOwnerUid: inv.inventorUid,
        patentOwnerUin: inv.inventorUin,
        patentNumberOrRef: inv.filingOrGrantNumber || inv.id,
        patentSummary: inv.originalityAssessment,
      }));
    return [...engPatents, ...marketPatents, ...qaPatents, ...qaInvPatents];
  };

  const runPatentCheckRequest = async (params: {
    title: string;
    description: string;
    category: string;
    listingType: string;
    sellerName: string;
    excludeId?: string;
  }): Promise<PatentAnalysis> => {
    const platformPatents = getPlatformPatentsSnapshot()
      .filter((p) => !params.excludeId || p.patentNumberOrRef !== params.excludeId)
      .slice(0, 80);

    const buildFallback = (): PatentAnalysis => {
      const scan = runLocalInternalPatentScan({
        title: params.title,
        summary: params.description,
        authorName: params.sellerName,
        platformPatents: platformPatents.map((p) => ({
          title: p.title,
          description: p.description,
          patentOwnerName: p.patentOwnerName,
          patentOwnerUid: p.patentOwnerUid,
          patentOwnerUin: p.patentOwnerUin,
          patentNumberOrRef: p.patentNumberOrRef,
          patentSummary: p.patentSummary,
        })),
        mode: 'marketplace',
      });
      return {
        isPatented: scan.isPatented,
        patentStatusLabel: scan.patentStatusLabel,
        patentOwnerName: scan.patentOwnerName,
        patentOwnerUid: scan.patentOwnerUid,
        patentOwnerUin: scan.patentOwnerUin,
        patentNumberOrRef: scan.patentNumberOrRef,
        patentSummary: scan.patentSummary,
        royaltySharePct: scan.royaltySharePct,
        patentSource: scan.patentSource,
        checkedAt: scan.checkedAt,
      };
    };

    try {
      const res = await authFetch('/api/marketplace/patent-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: params.title,
          description: params.description,
          category: params.category,
          listingType: params.listingType,
          sellerName: params.sellerName,
          platformPatents,
        }),
      });
      const rawText = await res.text();
      let data: { patentInfo?: PatentAnalysis; error?: string } = {};
      try {
        data = rawText ? (JSON.parse(rawText) as { patentInfo?: PatentAnalysis; error?: string }) : {};
      } catch {
        data = {};
      }
      if (!res.ok || !data.patentInfo) {
        return buildFallback();
      }
      return data.patentInfo;
    } catch {
      return buildFallback();
    }
  };

  const handleCheckListingPatent = async (item: MarketplaceListing) => {
    if (!requireAuth('check patent status for a marketplace item')) return;
    setCheckingListingId(item.id);
    try {
      const checked = await runPatentCheckRequest({
        title: item.title,
        description: item.description,
        category: item.category,
        listingType: item.listingType,
        sellerName: item.ownerName,
        excludeId: item.id,
      });
      const updated: MarketplaceListing = { ...item, patentInfo: checked };
      setMarketplaceListings((prev) => prev.map((m) => (m.id === item.id ? updated : m)));
      setBuyingListing((curr) => (curr && curr.id === item.id ? updated : curr));
      void syncRecordToFirestore(
        'marketplace_listing',
        updated.id,
        updated.title,
        updated,
        Boolean(updated.isMock),
        updated.ownerUid
      );
      showToast(
        checked.isPatented
          ? `Patent detected (${checked.patentOwnerName}) — 20% of net profit routes to the patent owner.`
          : `Patent check clear: no active patent covers "${item.title}".`,
        checked.isPatented ? 'info' : 'success'
      );
    } finally {
      setCheckingListingId(null);
    }
  };

  const openBuyModal = (item: MarketplaceListing) => {
    const firstInStock = item.choices?.find((c) => c.quantityAvailable > 0) || item.choices?.[0];
    setSelectedChoiceId(firstInStock?.id || '');
    setBuyerAccountType('UIN');
    setBuyerAssociationId(purchasableAssocs[0]?.id || '');
    setBuyerProjectId('');
    setBuyingListing(item);
    if (!item.listingType.includes('Job') && !item.patentInfo?.checkedAt) {
      void handleCheckListingPatent(item);
    }
  };

  const handleCreateListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuth('publish a Marketplace listing')) return;
    if (!newForm.title.trim()) return;
    const isJobType = newForm.listingType === 'JobOffer' || newForm.listingType === 'JobDemand';
    const pickedAssoc = newForm.associationId
      ? associations.find((a) => a.id === newForm.associationId)
      : undefined;
    if (newForm.actingAccountType === 'BIN') {
      if (!pickedAssoc) {
        showToast('Select an Association to list under its BIN.', 'error');
        return;
      }
      if (!canSellUnderAssoc(pickedAssoc)) {
        showToast(
          `You do not have BIN Sell authorization for ${pickedAssoc.name}. Ask the Creator or Elected CEO.`,
          'error'
        );
        return;
      }
    }

    let resolvedPatent = draftPatentInfo;
    if (!isJobType && !resolvedPatent) {
      setCheckingDraftPatent(true);
      resolvedPatent = await runPatentCheckRequest({
        title: newForm.title.trim(),
        description: newForm.description.trim(),
        category: newForm.category,
        listingType: newForm.listingType,
        sellerName: currentUser.displayName,
      });
      setCheckingDraftPatent(false);
    }

    const id = `mkt-${Date.now()}`;
    const hasM = Boolean(newMedia.videoUrl || newMedia.imageUrl || newMedia.documentUrl || newMedia.linkUrl);
    const cleanedChoices: MarketplaceListingChoice[] = !isJobType
      ? newChoices
          .filter((c) => c.label.trim())
          .map((c, idx) => ({
            id: c.id || `ch-${Date.now()}-${idx}`,
            label: c.label.trim(),
            quantityAvailable: Math.max(0, Number(c.quantityAvailable || 0)),
            priceDeltaKaram: Number(c.priceDeltaKaram || 0),
          }))
      : [];

    const item: MarketplaceListing = {
      id,
      ownerUid: currentUser.uid,
      ownerUin: currentUser.uin,
      ownerName: currentUser.displayName,
      listingType: newForm.listingType,
      category: newForm.category,
      title: newForm.title.trim(),
      description: newForm.description.trim(),
      scope: newForm.scope,
      country: currentUser.country,
      city: currentUser.city,
      district: currentUser.district,
      priceKaram: Number(newForm.priceKaram),
      unitCostKaram: isJobType ? undefined : Math.max(0, Number(newForm.unitCostKaram || 0)),
      paymentModel: newForm.paymentModel,
      choices: cleanedChoices.length > 0 ? cleanedChoices : undefined,
      media: hasM ? newMedia : undefined,
      patentInfo: !isJobType && resolvedPatent ? resolvedPatent : undefined,
      actingAccountType: newForm.actingAccountType,
      associationId: pickedAssoc?.id || undefined,
      associationBin: pickedAssoc && newForm.actingAccountType === 'BIN' ? getAssociationBin(pickedAssoc) : undefined,
      projectId: newForm.projectId || undefined,
      jobMeta: isJobType
        ? {
            qualification: newForm.qualification || undefined,
            courseLinks: newForm.courseLink ? [newForm.courseLink] : [],
            hired: false,
            applicants: [],
          }
        : undefined,
      inspectionLog: [],
      editLog: [],
      dealsCount: 0,
      createdAt: new Date().toISOString(),
      isMock: false,
    };
    setMarketplaceListings((prev) => [item, ...prev]);
    await syncRecordToFirestore('marketplace_listing', item.id, item.title, item, false, currentUser.uid);

    if (newForm.pinToMap) {
      const kind =
        newForm.listingType.includes('Product') ? 'product' : newForm.listingType.includes('Job') ? 'job' : 'service';
      await addOrUpdateMapPin({
        id: `pin-${id}`,
        ownerUid: currentUser.uid,
        ownerUin: currentUser.uin,
        ownerName: currentUser.displayName,
        ownerAvatar: currentUser.avatarUrl,
        kind,
        category: newForm.category,
        title: item.title,
        description: item.description,
        lat: 21.55 + (Math.random() - 0.5) * 0.08,
        lng: 39.18 + (Math.random() - 0.5) * 0.08,
        scope: newForm.scope,
        country: currentUser.country,
        city: currentUser.city,
        district: currentUser.district,
        priceKaram: item.priceKaram,
        media: hasM ? newMedia : undefined,
        editLog: [],
        expiresAt: new Date(Date.now() + 180 * 86400000).toISOString(),
        createdAt: item.createdAt,
        isMock: false,
      });
    }

    setShowCreate(false);
    setNewChoices([]);
    setNewMedia({});
    setDraftPatentInfo(null);
    setNewForm((f) => ({ ...f, title: '', description: '' }));
    showToast(
      resolvedPatent?.isPatented
        ? `Published "${item.title}" with Patent Check (${resolvedPatent.patentOwnerName} · 20% net profit royalty).`
        : `Published "${item.title}" to Marketplace & verified patent status.`,
      'success'
    );
  };

  const handleConfirmOrder = async () => {
    if (!buyingListing || !requireAuth('confirm a Marketplace purchase')) return;
    const hasChoices = Boolean(buyingListing.choices && buyingListing.choices.length > 0);
    const chosen = hasChoices
      ? buyingListing.choices!.find((c) => c.id === selectedChoiceId) || buyingListing.choices!.find((c) => c.quantityAvailable > 0)
      : undefined;

    if (hasChoices && (!chosen || chosen.quantityAvailable <= 0)) {
      showToast('Selected option is out of stock. Pick an available choice.', 'error');
      return;
    }

    const buyerAssoc =
      buyerAccountType === 'BIN'
        ? associations.find((a) => a.id === buyerAssociationId) || purchasableAssocs[0]
        : undefined;
    if (buyerAccountType === 'BIN') {
      if (!buyerAssoc) {
        showToast('Select an Association BIN authorized for purchases.', 'error');
        return;
      }
      if (!canPurchaseUnderAssoc(buyerAssoc)) {
        showToast(
          `You do not have BIN Purchase authorization for ${buyerAssoc.name}. Ask the Creator or Elected CEO.`,
          'error'
        );
        return;
      }
    }

    const itemUnitPrice = Math.max(0, buyingListing.priceKaram + (chosen?.priceDeltaKaram || 0));
    const unitCostBasis = Math.max(0, Math.min(itemUnitPrice, Number(buyingListing.unitCostKaram || 0)));
    const netProfitKaram = Math.max(0, Number((itemUnitPrice - unitCostBasis).toFixed(2)));
    const patent = buyingListing.patentInfo;
    const sellerOwnsPatent = Boolean(
      patent?.isPatented &&
        ((patent.patentOwnerUid && patent.patentOwnerUid === buyingListing.ownerUid) ||
          (patent.patentOwnerUin && patent.patentOwnerUin === buyingListing.ownerUin))
    );
    const patentRoyaltyKaram =
      patent?.isPatented && !sellerOwnsPatent && netProfitKaram > 0
        ? Number((netProfitKaram * 0.2).toFixed(2))
        : 0;
    const sellerNetProceeds = Math.max(0, Number((itemUnitPrice - patentRoyaltyKaram).toFixed(2)));

    const carrier = logisticsProviders.find((l) => l.id === selectedCarrierId);
    const deliveryFee = buyingListing.listingType.includes('Product') && carrier ? carrier.priceKaram : 0;
    const total = Number((itemUnitPrice + deliveryFee).toFixed(2));

    const sellerAssoc = buyingListing.associationId
      ? associations.find((a) => a.id === buyingListing.associationId)
      : undefined;
    const sellerBinLabel =
      buyingListing.actingAccountType === 'BIN' && sellerAssoc
        ? ` [${buyingListing.associationBin || getAssociationBin(sellerAssoc)}]`
        : '';
    const buyerBinLabel = buyerAssoc ? ` via ${getAssociationBin(buyerAssoc)}` : ` via ${currentUser.uin}`;

    if (sellerNetProceeds > 0) {
      const ok = await payKaram({
        toUin: buyingListing.ownerUin,
        toName: buyingListing.ownerName,
        amountKaram: sellerNetProceeds,
        type: 'MarketplaceOrder',
        description: `Order${buyerBinLabel}: ${buyingListing.title}${sellerBinLabel}${chosen ? ` (${chosen.label})` : ''}${patentRoyaltyKaram > 0 ? ` (after ${patentRoyaltyKaram} K 20% patent royalty)` : ''}`,
        scope: buyingListing.scope,
        monthlyObligationAdd: buyingListing.paymentModel === 'Subscription' ? itemUnitPrice : 0,
      });
      if (!ok) return;
    }

    if (patentRoyaltyKaram > 0 && patent) {
      const buyerIsPatentOwner =
        (patent.patentOwnerUid && patent.patentOwnerUid === currentUser.uid) ||
        (patent.patentOwnerUin && patent.patentOwnerUin === currentUser.uin);
      if (!buyerIsPatentOwner) {
        const royaltyTargetUin = patent.patentOwnerUin || 'AKRMNA-PATENT-ESCROW';
        await payKaram({
          toUin: royaltyTargetUin,
          toName: patent.patentOwnerName,
          amountKaram: patentRoyaltyKaram,
          type: 'PatentRoyalty',
          description: `20% Net Profit Patent Royalty for "${buyingListing.title}" (${patent.patentNumberOrRef || 'Verified Patent'})`,
          scope: buyingListing.scope,
        });
      }
    }

    if (deliveryFee > 0 && carrier) {
      await payKaram({
        toUin: carrier.ownerUin,
        toName: carrier.providerName,
        amountKaram: deliveryFee,
        type: 'LogisticsDelivery',
        description: `Delivery${buyerBinLabel} for ${buyingListing.title}`,
        scope: carrier.scope,
      });
    }

    const updatedListing: MarketplaceListing = {
      ...buyingListing,
      dealsCount: buyingListing.dealsCount + 1,
      choices: buyingListing.choices?.map((c) =>
        chosen && c.id === chosen.id ? { ...c, quantityAvailable: Math.max(0, c.quantityAvailable - 1) } : c
      ),
    };
    setMarketplaceListings((prev) => prev.map((m) => (m.id === buyingListing.id ? updatedListing : m)));
    void syncRecordToFirestore(
      'marketplace_listing',
      updatedListing.id,
      updatedListing.title,
      updatedListing,
      Boolean(updatedListing.isMock),
      updatedListing.ownerUid
    );

    const sellerAssocId =
      buyingListing.associationId && (buyingListing.actingAccountType === 'BIN' || Boolean(buyingListing.associationId))
        ? buyingListing.associationId
        : undefined;
    const buyerAssocId = buyerAssoc?.id;

    if (sellerAssocId || buyerAssocId) {
      const updatedAssocs: Association[] = [];
      setAssociations((prev) =>
        prev.map((a) => {
          let next = a;
          let changed = false;
          if (sellerAssocId && a.id === sellerAssocId) {
            next = { ...next, totalIncomeKaram: Number((next.totalIncomeKaram + sellerNetProceeds).toFixed(2)) };
            changed = true;
          }
          if (buyerAssocId && a.id === buyerAssocId) {
            next = {
              ...next,
              totalSpendingKaram: Number((next.totalSpendingKaram + total).toFixed(2)),
              projects: buyerProjectId
                ? next.projects.map((p) =>
                    p.id === buyerProjectId
                      ? { ...p, binSpentCostKaram: Number(((p.binSpentCostKaram || 0) + total).toFixed(2)) }
                      : p
                  )
                : next.projects,
            };
            changed = true;
          }
          if (changed) updatedAssocs.push(next);
          return next;
        })
      );
      updatedAssocs.forEach((ua) => {
        void syncRecordToFirestore('association', ua.id, ua.name, ua, Boolean(ua.isMock), ua.creatorUid || ua.leaderUid);
      });
    }

    const newOrder: DeliveryOrder = {
      id: `ord-${Date.now()}`,
      listingId: buyingListing.id,
      listingTitle: buyingListing.title,
      choiceId: chosen?.id,
      choiceLabel: chosen?.label,
      buyerUid: currentUser.uid,
      buyerUin: currentUser.uin,
      buyerAccountType,
      buyerAssociationId: buyerAssoc?.id,
      buyerAssociationBin: buyerAssoc ? getAssociationBin(buyerAssoc) : undefined,
      buyerProjectId: buyerAssoc && buyerProjectId ? buyerProjectId : undefined,
      sellerUin: buyingListing.ownerUin,
      sellerAssociationId: sellerAssocId,
      sellerAssociationBin:
        buyingListing.actingAccountType === 'BIN' && sellerAssoc
          ? buyingListing.associationBin || getAssociationBin(sellerAssoc)
          : undefined,
      providerId: carrier?.id,
      providerName: carrier?.providerName,
      deliveryPriceKaram: deliveryFee,
      itemPriceKaram: itemUnitPrice,
      netProfitKaram,
      patentRoyaltyKaram: patentRoyaltyKaram > 0 ? patentRoyaltyKaram : undefined,
      patentOwnerName: patent?.isPatented ? patent.patentOwnerName : undefined,
      patentOwnerUin: patent?.isPatented ? (patent.patentOwnerUin || 'AKRMNA-PATENT-ESCROW') : undefined,
      status: carrier ? 'InTransit' : 'Ordered',
      createdAt: new Date().toISOString(),
    };
    setDeliveryOrders((prev) => [newOrder, ...prev]);
    void syncRecordToFirestore(
      'delivery_order',
      newOrder.id,
      newOrder.listingTitle,
      newOrder,
      false,
      currentUser.uid
    );
    setBuyingListing(null);
    setSelectedChoiceId('');
    setBuyerProjectId('');
    showToast(
      patentRoyaltyKaram > 0
        ? `Order placed (${total} K). Routed 20% net profit royalty (${patentRoyaltyKaram} K) to patent owner ${patent?.patentOwnerName}.`
        : `Order placed (${total} K${buyerAssoc ? ` under ${getAssociationBin(buyerAssoc)}` : ''}). Confirm delivery once received.`,
      'success'
    );
  };

  const handleApplyJob = (listing: MarketplaceListing) => {
    if (!requireAuth('apply for a Job')) return;
    const existing = listing.jobMeta?.applicants || [];
    if (existing.some((a) => a.uid === currentUser.uid)) {
      showToast('You have already applied to this position.', 'info');
      return;
    }
    const updatedListing: MarketplaceListing = {
      ...listing,
      jobMeta: {
        ...listing.jobMeta,
        applicants: [
          ...existing,
          {
            uid: currentUser.uid,
            uin: currentUser.uin,
            name: currentUser.displayName,
            profileUrl: `https://akrmna.com/uin/${currentUser.uin}`,
            appliedAt: new Date().toISOString(),
          },
        ],
      },
    };
    setMarketplaceListings((prev) => prev.map((m) => (m.id === listing.id ? updatedListing : m)));
    void syncRecordToFirestore(
      'marketplace_listing',
      updatedListing.id,
      updatedListing.title,
      updatedListing,
      Boolean(updatedListing.isMock),
      updatedListing.ownerUid
    );
    showToast(`Applied to "${listing.title}" with your profile & resume (${currentUser.uin}).`, 'success');
  };

  const handleHireApplicant = (listing: MarketplaceListing, applicantUid: string, applicantName: string) => {
    if (!requireAuth('hire an applicant')) return;
    const updatedListing: MarketplaceListing = {
      ...listing,
      dealsCount: listing.dealsCount + 1,
      jobMeta: { ...listing.jobMeta, hired: true },
    };
    setMarketplaceListings((prev) =>
      prev
        .map((m) => (m.id === listing.id ? updatedListing : m))
        .filter((m) => !(m.listingType === 'JobDemand' && m.ownerUid === applicantUid))
    );
    void syncRecordToFirestore(
      'marketplace_listing',
      updatedListing.id,
      updatedListing.title,
      updatedListing,
      Boolean(updatedListing.isMock),
      updatedListing.ownerUid
    );

    if (listing.associationId) {
      const assoc = associations.find((a) => a.id === listing.associationId);
      if (assoc && !assoc.memberUids.includes(applicantUid)) {
        const updatedAssoc = { ...assoc, memberUids: [...assoc.memberUids, applicantUid] };
        setAssociations((prev) => prev.map((a) => (a.id === assoc.id ? updatedAssoc : a)));
        void syncRecordToFirestore('association', updatedAssoc.id, updatedAssoc.name, updatedAssoc, Boolean(updatedAssoc.isMock), updatedAssoc.creatorUid || updatedAssoc.leaderUid);
      }
    }
    showToast(`Hired ${applicantName}! Enrolled in linked Association.`, 'success');
  };

  const handleAddCarrier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuth('register a logistics provider')) return;
    if (!carrierForm.providerName.trim()) return;
    const hasM = Boolean(carrierMedia.videoUrl || carrierMedia.imageUrl || carrierMedia.documentUrl || carrierMedia.linkUrl);
    const created: LogisticsProvider = {
      id: `log-${Date.now()}`,
      ownerUid: currentUser.uid,
      ownerUin: currentUser.uin,
      providerName: carrierForm.providerName.trim(),
      scope: carrierForm.scope,
      country: currentUser.country,
      city: currentUser.city,
      district: currentUser.district,
      priceKaram: Number(carrierForm.priceKaram),
      itemTypes: carrierForm.itemTypes.split(',').map((s) => s.trim()).filter(Boolean),
      media: hasM ? carrierMedia : undefined,
      editLog: [],
      isMock: false,
    };
    setLogisticsProviders((prev) => [created, ...prev]);
    void syncRecordToFirestore(
      'logistics_provider',
      created.id,
      created.providerName,
      created,
      false,
      currentUser.uid
    );
    setCarrierForm({ providerName: '', scope: 'City', priceKaram: 4, itemTypes: 'Packages, Hardware' });
    setCarrierMedia({});
    showToast(`Registered logistics provider "${created.providerName}".`, 'success');
  };

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--ak-border)] pb-4">
        <div>
          <p className="text-xs uppercase tracking-widest opacity-60">Services · Products · Jobs · Logistics Couriers</p>
          <h1 className="text-2xl sm:text-3xl font-bold mt-1">Marketplace & Logistics</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['marketplace', 'Marketplace Listings'],
              ['applicants', `Job Applicants (${totalJobApplicants})`],
              ['logistics', 'Logistics Providers'],
              ['orders', `Orders & Delivery (${deliveryOrders.length})`],
            ] as [MarketTab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-2 rounded-lg text-xs sm:text-sm font-medium cursor-pointer ${
                tab === id ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
              }`}
            >
              {label}
            </button>
          ))}
          {tab === 'marketplace' && (
            <button
              type="button"
              onClick={() => setShowCreate((s) => !s)}
              className="ak-gold-btn px-3 py-2 rounded-lg text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> New Listing
            </button>
          )}
          <SectionGuideButton section="marketplace" />
        </div>
      </div>

      {tab === 'marketplace' && (
        <>
          {showCreate && (
            <form onSubmit={handleCreateListing} className="ak-gold-container rounded-2xl p-5 space-y-4">
              <h2 className="font-bold text-lg">Create Supply, Demand, or Job Listing</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="font-semibold block mb-1">Listing Type</label>
                  <select
                    value={newForm.listingType}
                    onChange={(e) => setNewForm((f) => ({ ...f, listingType: e.target.value as MarketplaceListing['listingType'] }))}
                    className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                  >
                    <option value="ServiceSupply">Service Supply</option>
                    <option value="ServiceDemand">Service Demand</option>
                    <option value="ProductSupply">Product Supply</option>
                    <option value="ProductDemand">Product Demand</option>
                    <option value="JobOffer">Job Offer</option>
                    <option value="JobDemand">Job Demand</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">Economic Category (22)</label>
                  <select
                    value={newForm.category}
                    onChange={(e) => setNewForm((f) => ({ ...f, category: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                  >
                    {(adminConfig.basketCategories?.length === 22
                      ? adminConfig.basketCategories
                      : ECONOMIC_CATEGORIES_22
                    ).map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">Area Scope</label>
                  <select
                    value={newForm.scope}
                    onChange={(e) => setNewForm((f) => ({ ...f, scope: e.target.value as AreaScope }))}
                    className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                  >
                    <option value="District">District</option>
                    <option value="City">City</option>
                    <option value="Country">Country</option>
                    <option value="Global">Global</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">Title</label>
                  <input
                    type="text"
                    required
                    value={newForm.title}
                    onChange={(e) => {
                      setNewForm((f) => ({ ...f, title: e.target.value }));
                      setDraftPatentInfo(null);
                    }}
                    className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="font-semibold block mb-1">Price (Karam)</label>
                    <input
                      type="number"
                      min={0}
                      step={0.5}
                      value={newForm.priceKaram}
                      onChange={(e) => setNewForm((f) => ({ ...f, priceKaram: Number(e.target.value) }))}
                      className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
                    />
                  </div>
                  {!newForm.listingType.includes('Job') && (
                    <div>
                      <label className="font-semibold block mb-1">Est. Unit Cost (K)</label>
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        value={newForm.unitCostKaram}
                        onChange={(e) => setNewForm((f) => ({ ...f, unitCostKaram: Number(e.target.value) }))}
                        className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
                      />
                    </div>
                  )}
                </div>
                <div className="sm:col-span-3">
                  <label className="font-semibold block mb-1">Description</label>
                  <textarea
                    rows={2}
                    value={newForm.description}
                    onChange={(e) => {
                      setNewForm((f) => ({ ...f, description: e.target.value }));
                      setDraftPatentInfo(null);
                    }}
                    className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                  />
                </div>

                {!newForm.listingType.includes('Job') && (
                  <div className="sm:col-span-3 rounded-xl border border-[#C5A059] bg-white/85 text-[#1A1610] p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-bold flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4 text-[#9C7A35]" /> Automated Internal Patent Check — Non-Exclusive 20% Profit-Share
                        </span>
                        <p className="opacity-75 mt-0.5">
                          Runs automatically inside Akrmna on publish. <strong>Not exclusive — profit-share only:</strong> anyone may still sell or build it, and 20% of net profit routes to the registered owner. Est. Net Profit:{' '}
                          <strong className="font-mono-num">
                            {Math.max(0, Number(newForm.priceKaram || 0) - Number(newForm.unitCostKaram || 0)).toFixed(2)} K
                          </strong>
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={checkingDraftPatent || !newForm.title.trim()}
                        onClick={async () => {
                          if (!requireAuth('check patent status')) return;
                          setCheckingDraftPatent(true);
                          const res = await runPatentCheckRequest({
                            title: newForm.title.trim(),
                            description: newForm.description.trim(),
                            category: newForm.category,
                            listingType: newForm.listingType,
                            sellerName: currentUser.displayName,
                          });
                          setCheckingDraftPatent(false);
                          if (res) setDraftPatentInfo(res);
                          else showToast('Could not check patent status right now.', 'error');
                        }}
                        className="px-3 py-1.5 rounded-lg border border-[#C5A059] bg-white font-semibold cursor-pointer disabled:opacity-50"
                      >
                        {checkingDraftPatent ? 'Checking Patent...' : 'Run Patent Check Now'}
                      </button>
                    </div>
                    {draftPatentInfo && (
                      <div
                        className={`p-2.5 rounded-lg border text-[11px] space-y-1 ${
                          draftPatentInfo.isPatented ? 'bg-amber-50 border-amber-400' : 'bg-emerald-50 border-emerald-400'
                        }`}
                      >
                        <p className="font-bold">
                          {draftPatentInfo.patentStatusLabel} — Owner: {draftPatentInfo.patentOwnerName}
                          {draftPatentInfo.patentNumberOrRef ? ` (${draftPatentInfo.patentNumberOrRef})` : ''}
                        </p>
                        <p>{draftPatentInfo.patentSummary}</p>
                      </div>
                    )}
                  </div>
                )}
                {/* Acting Account Linking: Personal UIN vs Authorized Association BIN */}
                <div className="sm:col-span-3 rounded-xl border border-[#C5A059] bg-white/80 text-[#1A1610] p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold">Acting Account (For Income &amp; Project Cost Tracking)</span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setNewForm((f) => ({ ...f, actingAccountType: 'UIN', projectId: '' }))}
                        className={`px-3 py-1 rounded-lg font-semibold cursor-pointer ${
                          newForm.actingAccountType === 'UIN'
                            ? 'ak-gold-btn'
                            : 'border border-[#C5A059]/60 bg-white'
                        }`}
                      >
                        Personal UIN ({currentUser.uin})
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setNewForm((f) => ({
                            ...f,
                            actingAccountType: 'BIN',
                            associationId: f.associationId || sellableAssocs[0]?.id || '',
                          }))
                        }
                        className={`px-3 py-1 rounded-lg font-semibold cursor-pointer ${
                          newForm.actingAccountType === 'BIN'
                            ? 'ak-gold-btn'
                            : 'border border-[#C5A059]/60 bg-white'
                        }`}
                      >
                        Association BIN ({sellableAssocs.length} Authorized)
                      </button>
                    </div>
                  </div>

                  {newForm.actingAccountType === 'BIN' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-[#C5A059]/30">
                      {sellableAssocs.length === 0 ? (
                        <p className="sm:col-span-2 text-red-700 font-medium">
                          You are not authorized to sell under any Association BIN yet. Ask the Creator or Elected CEO in Associations to grant BIN Sell access.
                        </p>
                      ) : (
                        <>
                          <div>
                            <label className="font-semibold block mb-1">Authorized Association BIN *</label>
                            <select
                              value={newForm.associationId}
                              onChange={(e) => setNewForm((f) => ({ ...f, associationId: e.target.value, projectId: '' }))}
                              className="w-full px-2.5 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                            >
                              {sellableAssocs.map((a) => (
                                <option key={a.id} value={a.id}>
                                  {a.name} ({getAssociationBin(a)})
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="font-semibold block mb-1">Linked Association Project (Optional)</label>
                            <select
                              value={newForm.projectId}
                              onChange={(e) => setNewForm((f) => ({ ...f, projectId: e.target.value }))}
                              className="w-full px-2.5 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                            >
                              <option value="">General Entity Income (Chart)</option>
                              {(associations.find((a) => a.id === newForm.associationId)?.projects || []).map((proj) => (
                                <option key={proj.id} value={proj.id}>
                                  Project: {proj.title}
                                </option>
                              ))}
                            </select>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {(newForm.listingType === 'JobOffer' || newForm.listingType === 'JobDemand') && (
                  <>
                    <div>
                      <label className="font-semibold block mb-1">Linked Association (Optional)</label>
                      <select
                        value={newForm.associationId}
                        onChange={(e) => setNewForm((f) => ({ ...f, associationId: e.target.value }))}
                        className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                      >
                        <option value="">None</option>
                        {associations.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name} ({getAssociationBin(a)})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Required Qualifications</label>
                      <input
                        type="text"
                        value={newForm.qualification}
                        onChange={(e) => setNewForm((f) => ({ ...f, qualification: e.target.value }))}
                        className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                      />
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Course Link</label>
                      <input
                        type="url"
                        value={newForm.courseLink}
                        onChange={(e) => setNewForm((f) => ({ ...f, courseLink: e.target.value }))}
                        className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                      />
                    </div>
                  </>
                )}
                {!newForm.listingType.includes('Job') && (
                  <div className="sm:col-span-3 rounded-xl border border-[#C5A059]/60 bg-white/75 text-[#1A1610] p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold">Choices & Available Quantities (Optional)</span>
                      <button
                        type="button"
                        onClick={() =>
                          setNewChoices((prev) => [
                            ...prev,
                            { id: `ch-${Date.now()}-${prev.length}`, label: '', quantityAvailable: 5, priceDeltaKaram: 0 },
                          ])
                        }
                        className="ak-gold-btn px-2.5 py-1 rounded text-[11px] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" /> Add Choice
                      </button>
                    </div>
                    {newChoices.length === 0 ? (
                      <p className="opacity-70">Add options/variants (e.g., Sizes, Tiers, Bundles) with stock quantities per choice.</p>
                    ) : (
                      <div className="space-y-2">
                        {newChoices.map((ch) => (
                          <div key={ch.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                            <input
                              type="text"
                              value={ch.label}
                              onChange={(e) =>
                                setNewChoices((prev) => prev.map((x) => (x.id === ch.id ? { ...x, label: e.target.value } : x)))
                              }
                              placeholder="Choice Name (e.g., Large Pack)"
                              className="sm:col-span-6 px-2.5 py-1.5 rounded border border-[#C5A059] bg-white"
                            />
                            <input
                              type="number"
                              min={0}
                              value={ch.quantityAvailable}
                              onChange={(e) =>
                                setNewChoices((prev) =>
                                  prev.map((x) => (x.id === ch.id ? { ...x, quantityAvailable: Math.max(0, Number(e.target.value)) } : x))
                                )
                              }
                              placeholder="Qty Available"
                              className="sm:col-span-3 px-2.5 py-1.5 rounded border border-[#C5A059] bg-white font-mono-num"
                            />
                            <input
                              type="number"
                              step={0.5}
                              value={ch.priceDeltaKaram}
                              onChange={(e) =>
                                setNewChoices((prev) =>
                                  prev.map((x) => (x.id === ch.id ? { ...x, priceDeltaKaram: Number(e.target.value) } : x))
                                )
                              }
                              placeholder="+/- K Price"
                              className="sm:col-span-2 px-2.5 py-1.5 rounded border border-[#C5A059] bg-white font-mono-num"
                            />
                            <button
                              type="button"
                              onClick={() => setNewChoices((prev) => prev.filter((x) => x.id !== ch.id))}
                              className="sm:col-span-1 p-1.5 rounded border border-red-400 text-red-600 flex justify-center cursor-pointer"
                              aria-label="Remove choice"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
              <MediaAttachmentFields compact value={newMedia} onChange={setNewMedia} />
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newForm.pinToMap}
                    onChange={(e) => setNewForm((f) => ({ ...f, pinToMap: e.target.checked }))}
                  />
                  Pin listing to Akrmna Front Map
                </label>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setShowCreate(false)} className="px-3 py-2 rounded-lg border border-[#C5A059] text-xs cursor-pointer">
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={checkingDraftPatent}
                    className="ak-gold-btn px-4 py-2 rounded-lg text-xs cursor-pointer disabled:opacity-60"
                  >
                    {checkingDraftPatent ? 'Checking Patent & Publishing...' : 'Publish Listing'}
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | MarketplaceListing['listingType'])}
              className="px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
            >
              <option value="all">All Types (Supply, Demand, Jobs)</option>
              <option value="ServiceSupply">Service Supply</option>
              <option value="ServiceDemand">Service Demand</option>
              <option value="ProductSupply">Product Supply</option>
              <option value="ProductDemand">Product Demand</option>
              <option value="JobOffer">Job Offer</option>
              <option value="JobDemand">Job Demand</option>
            </select>
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
            >
              <option value="all">All 22 Categories</option>
              {(adminConfig.basketCategories?.length === 22
                ? adminConfig.basketCategories
                : ECONOMIC_CATEGORIES_22
              ).map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={scopeFilter}
              onChange={(e) => setScopeFilter(e.target.value as 'all' | AreaScope)}
              className="px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
            >
              <option value="all">All Scopes</option>
              <option value="District">District</option>
              <option value="City">City</option>
              <option value="Country">Country</option>
              <option value="Global">Global</option>
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredListings.map((item) => {
              const isOwner = item.ownerUid === currentUser.uid;
              const isJob = item.listingType === 'JobOffer' || item.listingType === 'JobDemand';
              return (
                <div
                  key={item.id}
                  data-share-id={item.id}
                  className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[11px] uppercase tracking-wider font-semibold text-[#C5A059]">
                        {item.listingType} · {item.scope}
                      </span>
                      <span className="font-mono-num font-bold text-base">
                        {item.priceKaram} K
                      </span>
                    </div>

                    <h3 className="font-bold text-base leading-snug">{item.title}</h3>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      {item.actingAccountType === 'BIN' || item.associationBin ? (
                        <span className="px-2 py-0.5 rounded bg-[#C5A059]/20 border border-[#C5A059] font-mono-num font-semibold">
                          Entity BIN: {item.associationBin || (() => { const a = associations.find((x) => x.id === item.associationId); return a ? getAssociationBin(a) : item.associationId || 'BIN'; })()}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded border border-[var(--ak-border)] font-mono-num">
                          Personal UIN: {item.ownerUin}
                        </span>
                      )}
                    </div>
                    <p className="text-xs opacity-65">
                      {item.category} · {item.city}, {item.country} · {item.dealsCount} deals
                      {typeof item.unitCostKaram === 'number' && !isJob
                        ? ` · Est. Net Profit: ${Math.max(0, item.priceKaram - item.unitCostKaram).toFixed(2)} K`
                        : ''}
                    </p>
                    <p className="text-sm opacity-90 leading-relaxed">{item.description}</p>

                    {!isJob && (
                      <div className="rounded-xl border border-[#C5A059]/50 bg-[#C5A059]/10 p-2.5 text-[11px] space-y-1">
                        {item.patentInfo ? (
                          <>
                            <div className="flex items-center justify-between gap-2 font-bold">
                              <span className="inline-flex items-center gap-1 text-[#9C7A35]">
                                {item.patentInfo.isPatented ? (
                                  <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                                ) : (
                                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                                )}
                                {item.patentInfo.patentStatusLabel}
                              </span>
                              <button
                                type="button"
                                disabled={checkingListingId === item.id}
                                onClick={() => void handleCheckListingPatent(item)}
                                className="underline text-[10px] opacity-80 cursor-pointer"
                              >
                                {checkingListingId === item.id ? 'Checking...' : 'Re-check'}
                              </button>
                            </div>
                            <p className="opacity-85">
                              <strong>Owner:</strong> {item.patentInfo.patentOwnerName}
                              {item.patentInfo.isPatented ? ' · 20% of net profit routes to patent owner (non-exclusive)' : ' · Not exclusive — profit-share only'}
                            </p>
                          </>
                        ) : (
                          <div className="flex items-center justify-between gap-2">
                            <span className="opacity-80">Non-exclusive profit-share check pending (20% of net profit applies if registered).</span>
                            <button
                              type="button"
                              disabled={checkingListingId === item.id}
                              onClick={() => void handleCheckListingPatent(item)}
                              className="px-2 py-0.5 rounded border border-[#C5A059] font-semibold cursor-pointer"
                            >
                              {checkingListingId === item.id ? 'Checking...' : 'Check Patent'}
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    <MediaBlock media={item.media} />

                    {item.choices && item.choices.length > 0 && (
                      <div className="rounded-xl border border-[var(--ak-border)] bg-[var(--ak-bg)]/40 p-3 text-xs space-y-1.5">
                        <p className="font-bold text-[#9C7A35] uppercase tracking-wider text-[11px]">
                          Available Choices & Quantities
                        </p>
                        <div className="space-y-1">
                          {item.choices.map((ch) => (
                            <div key={ch.id} className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-[var(--ak-surface)] border border-[var(--ak-border)]">
                              <span className="font-medium">
                                {ch.label}
                                {ch.priceDeltaKaram ? (
                                  <span className="ml-1.5 font-mono-num opacity-75">
                                    ({ch.priceDeltaKaram > 0 ? `+${ch.priceDeltaKaram}` : ch.priceDeltaKaram} K)
                                  </span>
                                ) : null}
                              </span>
                              <span
                                className={`font-mono-num font-bold ${
                                  ch.quantityAvailable > 0 ? 'text-emerald-600' : 'text-red-500'
                                }`}
                              >
                                {ch.quantityAvailable > 0 ? `${ch.quantityAvailable} available` : 'Sold Out'}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {item.jobMeta && (
                      <div className="ak-gold-container rounded-xl p-3 text-xs space-y-2">
                        {item.jobMeta.qualification && <p><strong>Qualifications:</strong> {item.jobMeta.qualification}</p>}
                        {item.jobMeta.hired && (
                          <p className="font-bold text-emerald-700 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Position Filled
                          </p>
                        )}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <span className="font-semibold">
                            Applicants: <strong className="font-mono-num">{item.jobMeta.applicants?.length || 0}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setFocusedJobId(item.id);
                              setTab('applicants');
                            }}
                            className="px-2.5 py-1 rounded border border-[#C5A059] bg-white/85 text-[#9C7A35] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <UserCheck className="w-3.5 h-3.5" /> View Applicants & Resumes
                          </button>
                        </div>
                      </div>
                    )}

                    {item.inspectionLog.length > 0 && (
                      <details className="text-xs opacity-80">
                        <summary className="cursor-pointer inline-flex items-center gap-1 font-medium">
                          <History className="w-3.5 h-3.5" /> Inspection Log ({item.inspectionLog.length} edits)
                        </summary>
                        <ul className="mt-1 space-y-1 pl-4 list-disc">
                          {item.inspectionLog.map((log) => (
                            <li key={log.version}>
                              v{log.version} ({new Date(log.updatedAt).toLocaleDateString()}): Prior "{log.previousSummary}" · {log.dealsMadeCount} deals at edit
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                    <ParticipationControls
                      compact
                      shareSection="marketplace"
                      shareItemId={item.id}
                      shareTitle={item.title}
                      shareSummary={item.description}
                      isOwner={isOwner}
                      isAdmin={isAdminUser}
                      hasChildParticipation={item.dealsCount > 0 || Boolean(item.jobMeta?.applicants?.length)}
                      editLog={item.editLog}
                      initialTitle={item.title}
                      titleLabel="Listing Title"
                      textLabel="Description & Attachments / Video"
                      initialMedia={{ text: item.description, ...(item.media || {}) }}
                      initialExtraFields={[
                        {
                          key: 'listingType',
                          label: 'Listing Type',
                          type: 'select',
                          value: item.listingType,
                          options: ['ServiceSupply', 'ServiceDemand', 'ProductSupply', 'ProductDemand', 'JobOffer', 'JobDemand'].map((t) => ({ value: t, label: t })),
                        },
                        {
                          key: 'category',
                          label: 'Category',
                          type: 'select',
                          value: item.category,
                          options: ECONOMIC_CATEGORIES_22.map((c) => ({ value: c.name, label: c.name })),
                        },
                        {
                          key: 'scope',
                          label: 'Scope',
                          type: 'select',
                          value: item.scope,
                          options: ['Global', 'Country', 'City', 'District', 'House'].map((s) => ({ value: s, label: s })),
                        },
                        {
                          key: 'paymentModel',
                          label: 'Payment Model',
                          type: 'select',
                          value: item.paymentModel,
                          options: ['OneTime', 'Installments', 'Subscription'].map((p) => ({ value: p, label: p })),
                        },
                        {
                          key: 'priceKaram',
                          label: 'Price (Karam)',
                          type: 'number',
                          min: 0,
                          step: 'any',
                          value: item.priceKaram,
                        },
                        {
                          key: 'unitCostKaram',
                          label: 'Unit Cost (Karam)',
                          type: 'number',
                          min: 0,
                          step: 'any',
                          value: item.unitCostKaram ?? '',
                        },
                      ]}
                      onSaveFullEdit={({ title, media, extraFields, summary }) => {
                        const nextTitle = title || item.title;
                        const nextDesc = media.text || item.description;
                        const nextType = String(extraFields?.listingType ?? item.listingType) as MarketplaceListing['listingType'];
                        const nextCategory = String(extraFields?.category ?? item.category);
                        const nextScope = String(extraFields?.scope ?? item.scope) as AreaScope;
                        const nextPayment = String(extraFields?.paymentModel ?? item.paymentModel) as MarketplaceListing['paymentModel'];
                        const nextPrice = Number(extraFields?.priceKaram ?? item.priceKaram);
                        const nextUnitCostRaw = extraFields?.unitCostKaram;
                        const nextUnitCost = nextUnitCostRaw === '' || nextUnitCostRaw === undefined ? undefined : Number(nextUnitCostRaw);
                        const prevSnap = buildSnapshot({
                          title: item.title,
                          text: item.description,
                          media: { ...(item.media || {}), text: item.description },
                          metadata: {
                            listingType: item.listingType,
                            category: item.category,
                            scope: item.scope,
                            paymentModel: item.paymentModel,
                            priceKaram: item.priceKaram,
                            unitCostKaram: item.unitCostKaram,
                          },
                        });
                        const nextSnap = buildSnapshot({
                          title: nextTitle,
                          text: nextDesc,
                          media: { ...media, text: nextDesc },
                          metadata: {
                            listingType: nextType,
                            category: nextCategory,
                            scope: nextScope,
                            paymentModel: nextPayment,
                            priceKaram: Number.isNaN(nextPrice) ? item.priceKaram : nextPrice,
                            unitCostKaram: nextUnitCost,
                          },
                        });
                        const logEntry = buildEditLogEntry({
                          editorName: currentUser.displayName,
                          editorUin: currentUser.uin,
                          summary,
                          previousSnapshot: prevSnap,
                          nextSnapshot: nextSnap,
                        });
                        const updatedListing: MarketplaceListing = {
                          ...item,
                          title: nextTitle,
                          description: nextDesc,
                          listingType: nextType,
                          category: nextCategory,
                          scope: nextScope,
                          paymentModel: nextPayment,
                          priceKaram: Number.isNaN(nextPrice) ? item.priceKaram : nextPrice,
                          unitCostKaram: nextUnitCost,
                          media: { ...media, text: undefined },
                          inspectionLog: [
                            {
                              version: item.inspectionLog.length + 1,
                              updatedAt: logEntry.editedAt,
                              previousSummary: `${item.title} (${item.priceKaram} K)`,
                              dealsMadeCount: item.dealsCount,
                            },
                            ...item.inspectionLog,
                          ],
                          editLog: [...(item.editLog || []), logEntry],
                        };
                        setMarketplaceListings((prev) =>
                          prev.map((m) => (m.id === item.id ? updatedListing : m))
                        );
                        void syncRecordToFirestore(
                          'marketplace_listing',
                          updatedListing.id,
                          updatedListing.title,
                          updatedListing,
                          Boolean(updatedListing.isMock),
                          updatedListing.ownerUid
                        );
                        showToast('Listing updated & previous version saved.', 'success');
                      }}
                      onRestoreVersion={(entry, idx) => {
                        const snap = entry.previousSnapshot;
                        if (!snap) return;
                        const currentSnap = buildSnapshot({
                          title: item.title,
                          text: item.description,
                          media: { ...(item.media || {}), text: item.description },
                          metadata: {
                            listingType: item.listingType,
                            category: item.category,
                            scope: item.scope,
                            paymentModel: item.paymentModel,
                            priceKaram: item.priceKaram,
                            unitCostKaram: item.unitCostKaram,
                          },
                        });
                        const logEntry = buildEditLogEntry({
                          editorName: currentUser.displayName,
                          editorUin: currentUser.uin,
                          summary: `Restored version from before edit #${idx + 1}`,
                          previousSnapshot: currentSnap,
                          nextSnapshot: snap,
                        });
                        const restored: MarketplaceListing = {
                          ...item,
                          title: snap.title ?? item.title,
                          description: snap.text ?? snap.media?.text ?? item.description,
                          listingType: (String(snap.metadata?.listingType ?? item.listingType) as MarketplaceListing['listingType']),
                          category: String(snap.metadata?.category ?? item.category),
                          scope: (String(snap.metadata?.scope ?? item.scope) as AreaScope),
                          paymentModel: (String(snap.metadata?.paymentModel ?? item.paymentModel) as MarketplaceListing['paymentModel']),
                          priceKaram: typeof snap.metadata?.priceKaram === 'number' ? snap.metadata.priceKaram : item.priceKaram,
                          unitCostKaram: typeof snap.metadata?.unitCostKaram === 'number' ? snap.metadata.unitCostKaram : item.unitCostKaram,
                          media: {
                            videoUrl: snap.media?.videoUrl,
                            imageUrl: snap.media?.imageUrl,
                            documentUrl: snap.media?.documentUrl,
                            linkUrl: snap.media?.linkUrl,
                          },
                          inspectionLog: [
                            {
                              version: item.inspectionLog.length + 1,
                              updatedAt: logEntry.editedAt,
                              previousSummary: `${item.title} (${item.priceKaram} K)`,
                              dealsMadeCount: item.dealsCount,
                            },
                            ...item.inspectionLog,
                          ],
                          editLog: [...(item.editLog || []), logEntry],
                        };
                        setMarketplaceListings((prev) =>
                          prev.map((m) => (m.id === item.id ? restored : m))
                        );
                        void syncRecordToFirestore(
                          'marketplace_listing',
                          restored.id,
                          restored.title,
                          restored,
                          Boolean(restored.isMock),
                          restored.ownerUid
                        );
                        showToast('Restored previous listing version.', 'success');
                      }}
                      onDelete={() => {
                        setMarketplaceListings((prev) => prev.filter((m) => m.id !== item.id));
                        void deleteRecordFromFirestore('platform_records', item.id);
                        showToast(`Deleted listing "${item.title}".`, 'info');
                      }}
                      onReport={(reason) => submitReport('MarketplaceListing', item.id, item.title, reason)}
                    />
                  </div>

                  <div className="pt-3 border-t border-[var(--ak-border)] flex items-center justify-between gap-2">
                    <UserBadge uid={item.ownerUid} name={item.ownerName} uin={item.ownerUin} compact />
                    <div className="flex items-center gap-1.5">
                      {isJob ? (
                        !item.jobMeta?.hired && (
                          <button
                            type="button"
                            onClick={() => handleApplyJob(item)}
                            className="ak-gold-btn px-3 py-1.5 rounded-lg text-xs flex items-center gap-1 cursor-pointer"
                          >
                            <Briefcase className="w-3.5 h-3.5" /> Apply
                          </button>
                        )
                      ) : (() => {
                        const hasCh = Boolean(item.choices && item.choices.length > 0);
                        const inStockCount = hasCh ? item.choices!.reduce((s, c) => s + Math.max(0, c.quantityAvailable), 0) : 1;
                        const soldOut = hasCh && inStockCount <= 0;
                        return (
                          <button
                            type="button"
                            disabled={soldOut}
                            onClick={() => openBuyModal(item)}
                            className={`px-3 py-1.5 rounded-lg text-xs flex items-center gap-1 ${
                              soldOut ? 'opacity-50 border border-[var(--ak-border)] cursor-not-allowed' : 'ak-gold-btn cursor-pointer'
                            }`}
                          >
                            {item.listingType.includes('Product') ? <ShoppingBag className="w-3.5 h-3.5" /> : <Wrench className="w-3.5 h-3.5" />}
                            {soldOut ? 'Out of Stock' : item.listingType.includes('Product') ? 'Buy + Delivery' : 'Order'}
                          </button>
                        );
                      })()}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {tab === 'applicants' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div>
              <h2 className="font-bold text-base flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-[#C5A059]" /> Job Applicants & Resumes Review
              </h2>
              <p className="opacity-75 mt-0.5">
                Inspect every applicant&apos;s full Profile Resume (contact, summary, targeted jobs, experience, education, skills & reference links) before hiring into an Association.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setApplicantsScope('all');
                  setFocusedJobId('all');
                }}
                className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer ${
                  applicantsScope === 'all' ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
                }`}
              >
                All Job Offers ({jobListings.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setApplicantsScope('mine');
                  setFocusedJobId('all');
                }}
                className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer ${
                  applicantsScope === 'mine' ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
                }`}
              >
                My Job Offers ({jobListings.filter((j) => j.ownerUid === currentUser.uid).length})
              </button>
              {focusedJobId !== 'all' && (
                <button
                  type="button"
                  onClick={() => setFocusedJobId('all')}
                  className="px-2.5 py-1.5 rounded-lg border border-[#C5A059] cursor-pointer"
                >
                  Show All Jobs
                </button>
              )}
            </div>
          </div>

          {(() => {
            const visibleJobs = jobListings.filter((j) => {
              if (focusedJobId !== 'all' && j.id !== focusedJobId) return false;
              if (applicantsScope === 'mine' && j.ownerUid !== currentUser.uid) return false;
              return true;
            });
            if (visibleJobs.length === 0) {
              return (
                <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-8 text-center text-sm opacity-70">
                  No job postings match this filter yet.
                </div>
              );
            }
            return visibleJobs.map((job) => {
              const linkedAssoc = associations.find((a) => a.id === job.associationId);
              const applicants = job.jobMeta?.applicants || [];
              const canHire = job.ownerUid === currentUser.uid || isAdminUser;
              return (
                <div key={job.id} className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--ak-border)] pb-3">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-[#C5A059]">
                        {job.category} · {job.scope} {linkedAssoc ? `· Association: ${linkedAssoc.name}` : ''}
                      </span>
                      <h3 className="text-lg font-bold mt-0.5">{job.title}</h3>
                      <p className="text-xs opacity-75">
                        Posted by {job.ownerName} ({job.ownerUin}) · Compensation: <span className="font-mono-num font-bold">{job.priceKaram} K</span>
                        {job.jobMeta?.qualification ? ` · Qualification: ${job.jobMeta.qualification}` : ''}
                      </p>
                    </div>
                    <div className="text-xs font-semibold">
                      {job.jobMeta?.hired ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 font-bold">
                          <CheckCircle2 className="w-4 h-4" /> Candidate Hired
                        </span>
                      ) : (
                        <span className="text-[#C5A059] font-mono-num">{applicants.length} Applicant(s)</span>
                      )}
                    </div>
                  </div>

                  {applicants.length === 0 ? (
                    <p className="text-xs opacity-70 italic">No applications submitted for this job yet.</p>
                  ) : (
                    <div className="space-y-4">
                      {applicants.map((ap) => {
                        const apUser = users.find((u) => u.uid === ap.uid);
                        const resume = apUser?.resume;
                        const contactText = resume?.contact || apUser?.publicContact || 'On profile';
                        const addressText = resume?.address || (apUser ? `${apUser.district}, ${apUser.city}, ${apUser.country}` : '');
                        const summaryText = resume?.summary || apUser?.resumeSummary || apUser?.bio || '';

                        return (
                          <div key={ap.uid} className="ak-gold-container rounded-2xl p-4 space-y-3 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div className="flex items-center gap-3">
                                <UserBadge uid={ap.uid} name={ap.name} uin={ap.uin} compact />
                                <span className="opacity-70">Applied {new Date(ap.appliedAt).toLocaleDateString()}</span>
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => openProfileModal(ap.uid)}
                                  className="px-3 py-1.5 rounded-lg border border-[#C5A059] bg-white/85 font-semibold cursor-pointer"
                                >
                                  Open Full Profile
                                </button>
                                {canHire && !job.jobMeta?.hired && (
                                  <button
                                    type="button"
                                    onClick={() => handleHireApplicant(job, ap.uid, ap.name)}
                                    className="ak-gold-btn px-3 py-1.5 rounded-lg font-semibold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" /> Hire {linkedAssoc ? `& Enroll in ${linkedAssoc.name}` : 'Candidate'}
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="bg-white/80 rounded-xl border border-[#C5A059]/30 p-3.5 space-y-3 text-[#1A1610]">
                              <div className="flex flex-wrap gap-4 opacity-85">
                                <span><strong>Contact:</strong> {contactText}</span>
                                {addressText && (
                                  <span className="inline-flex items-center gap-1">
                                    <MapPin className="w-3 h-3 text-[#9C7A35]" /> <strong>Address:</strong> {addressText}
                                  </span>
                                )}
                              </div>

                              {summaryText && (
                                <div>
                                  <p className="font-bold uppercase tracking-wider text-[10px] text-[#9C7A35] flex items-center gap-1">
                                    <FileText className="w-3 h-3" /> Summary
                                  </p>
                                  <p className="mt-0.5 leading-relaxed">{summaryText}</p>
                                </div>
                              )}

                              {resume?.targetedJobs && resume.targetedJobs.length > 0 && (
                                <div>
                                  <p className="font-bold uppercase tracking-wider text-[10px] text-[#9C7A35] flex items-center gap-1">
                                    <Briefcase className="w-3 h-3" /> Targeted Jobs
                                  </p>
                                  <div className="mt-1 space-y-1">
                                    {resume.targetedJobs.map((tj) => {
                                      const refUrl = sanitizeHttpUrl(tj.referenceUrl);
                                      return (
                                        <div key={tj.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-black/10 pb-1 last:border-0">
                                          <span>
                                            <strong>{tj.title}</strong>
                                            {tj.industryOrScope ? ` (${tj.industryOrScope})` : ''}
                                            {tj.notes ? ` — ${tj.notes}` : ''}
                                          </span>
                                          {refUrl && (
                                            <a href={refUrl} target="_blank" rel="noopener noreferrer" className="text-[#9C7A35] underline inline-flex items-center gap-0.5">
                                              Reference <ExternalLink className="w-3 h-3" />
                                            </a>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}

                              {resume?.experiences && resume.experiences.length > 0 && (
                                <div>
                                  <p className="font-bold uppercase tracking-wider text-[10px] text-[#9C7A35] flex items-center gap-1">
                                    <Wrench className="w-3 h-3" /> Experience
                                  </p>
                                  <div className="mt-1 space-y-1.5">
                                    {resume.experiences.map((ex) => {
                                      const refUrl = sanitizeHttpUrl(ex.referenceUrl);
                                      return (
                                        <div key={ex.id} className="border-b border-black/10 pb-1 last:border-0">
                                          <div className="flex flex-wrap items-center justify-between gap-2">
                                            <span>
                                              <strong>{ex.role}</strong> · {ex.organization} ({ex.period})
                                            </span>
                                            {refUrl && (
                                              <a href={refUrl} target="_blank" rel="noopener noreferrer" className="text-[#9C7A35] underline inline-flex items-center gap-0.5">
                                                Proof / Ref <ExternalLink className="w-3 h-3" />
                                              </a>
                                            )}
                                          </div>
                                          {ex.description && <p className="opacity-80 mt-0.5">{ex.description}</p>}
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}

                              {resume?.education && resume.education.length > 0 && (
                                <div>
                                  <p className="font-bold uppercase tracking-wider text-[10px] text-[#9C7A35] flex items-center gap-1">
                                    <GraduationCap className="w-3 h-3" /> Education
                                  </p>
                                  <div className="mt-1 space-y-1">
                                    {resume.education.map((ed) => {
                                      const refUrl = sanitizeHttpUrl(ed.referenceUrl);
                                      return (
                                        <div key={ed.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-black/10 pb-1 last:border-0">
                                          <span>
                                            <strong>{ed.degree}</strong> · {ed.institution} ({ed.period})
                                            {ed.details ? ` — ${ed.details}` : ''}
                                          </span>
                                          {refUrl && (
                                            <a href={refUrl} target="_blank" rel="noopener noreferrer" className="text-[#9C7A35] underline inline-flex items-center gap-0.5">
                                              Diploma / Ref <ExternalLink className="w-3 h-3" />
                                            </a>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}

                              {resume?.skills && resume.skills.length > 0 && (
                                <div>
                                  <p className="font-bold uppercase tracking-wider text-[10px] text-[#9C7A35] flex items-center gap-1">
                                    <Sparkles className="w-3 h-3" /> Skills
                                  </p>
                                  <div className="mt-1 flex flex-wrap gap-2">
                                    {resume.skills.map((sk) => {
                                      const refUrl = sanitizeHttpUrl(sk.referenceUrl);
                                      return (
                                        <span key={sk.id} className="px-2 py-0.5 rounded border border-[#C5A059]/60 bg-white inline-flex items-center gap-1">
                                          <strong>{sk.name}</strong>
                                          {sk.level ? ` (${sk.level})` : ''}
                                          {refUrl && (
                                            <a href={refUrl} target="_blank" rel="noopener noreferrer" className="text-[#9C7A35] underline inline-flex items-center">
                                              <ExternalLink className="w-2.5 h-2.5" />
                                            </a>
                                          )}
                                        </span>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            });
          })()}
        </div>
      )}

      {tab === 'logistics' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleAddCarrier} className="lg:col-span-4 ak-gold-container rounded-2xl p-5 space-y-3 h-fit">
            <h2 className="font-bold text-lg flex items-center gap-2">
              <Truck className="w-5 h-5 text-[#9C7A35]" /> Register Logistics Provider
            </h2>
            <div className="space-y-2.5 text-xs">
              <div>
                <label className="font-semibold block mb-1">Carrier / Courier Name</label>
                <input
                  type="text"
                  required
                  value={carrierForm.providerName}
                  onChange={(e) => setCarrierForm((f) => ({ ...f, providerName: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-semibold block mb-1">Coverage Scope</label>
                  <select
                    value={carrierForm.scope}
                    onChange={(e) => setCarrierForm((f) => ({ ...f, scope: e.target.value as AreaScope }))}
                    className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                  >
                    <option value="District">District</option>
                    <option value="City">City</option>
                    <option value="Country">Country</option>
                    <option value="Global">Global</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">Fee (Karam)</label>
                  <input
                    type="number"
                    min={0.5}
                    step={0.5}
                    value={carrierForm.priceKaram}
                    onChange={(e) => setCarrierForm((f) => ({ ...f, priceKaram: Number(e.target.value) }))}
                    className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
                  />
                </div>
              </div>
              <div>
                <label className="font-semibold block mb-1">Supported Item Types</label>
                <input
                  type="text"
                  value={carrierForm.itemTypes}
                  onChange={(e) => setCarrierForm((f) => ({ ...f, itemTypes: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                />
              </div>
              <MediaAttachmentFields compact value={carrierMedia} onChange={setCarrierMedia} />
              <button type="submit" className="w-full ak-gold-btn py-2.5 rounded-lg text-xs cursor-pointer">
                Publish Courier Profile
              </button>
            </div>
          </form>

          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {logisticsProviders.map((lp) => (
              <div
                key={lp.id}
                data-share-id={lp.id}
                className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-4 space-y-2"
              >
                <div className="flex items-start justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#C5A059]">{lp.scope} Courier</span>
                  <span className="font-mono-num font-bold text-base">{lp.priceKaram} K</span>
                </div>
                <h3 className="font-bold text-base">{lp.providerName}</h3>
                <p className="text-xs opacity-70">{lp.district}, {lp.city}, {lp.country}</p>
                <p className="text-xs opacity-85">Items: {lp.itemTypes.join(', ')}</p>
                <MediaBlock media={lp.media} compact />
                <ParticipationControls
                  compact
                  shareSection="marketplace"
                  shareTab="logistics"
                  shareItemId={lp.id}
                  shareTitle={`${lp.providerName} — ${lp.scope} Courier`}
                  shareSummary={`Items: ${lp.itemTypes.join(', ')} · ${lp.priceKaram} K`}
                  isOwner={lp.ownerUid === currentUser.uid}
                  isAdmin={isAdminUser}
                  hasChildParticipation={deliveryOrders.some((o) => o.providerId === lp.id)}
                  editLog={lp.editLog}
                  initialTitle={lp.providerName}
                  titleLabel="Provider Name"
                  textLabel="Accepted Item Types (comma separated) & Media / Video"
                  initialMedia={{ text: lp.itemTypes.join(', '), ...(lp.media || {}) }}
                  initialExtraFields={[
                    {
                      key: 'scope',
                      label: 'Delivery Scope',
                      type: 'select',
                      value: lp.scope,
                      options: ['Global', 'Country', 'City', 'District', 'House'].map((s) => ({ value: s, label: s })),
                    },
                    {
                      key: 'priceKaram',
                      label: 'Price (Karam)',
                      type: 'number',
                      min: 0,
                      step: 'any',
                      value: lp.priceKaram,
                    },
                    { key: 'country', label: 'Country', type: 'text', value: lp.country },
                    { key: 'city', label: 'City', type: 'text', value: lp.city },
                    { key: 'district', label: 'District', type: 'text', value: lp.district },
                  ]}
                  onSaveFullEdit={({ title, media, extraFields, summary }) => {
                    const nextItems = media.text
                      ? media.text.split(',').map((s) => s.trim()).filter(Boolean)
                      : lp.itemTypes;
                    const nextScope = String(extraFields?.scope ?? lp.scope) as AreaScope;
                    const nextPrice = Number(extraFields?.priceKaram ?? lp.priceKaram);
                    const nextCountry = String(extraFields?.country ?? lp.country).trim() || lp.country;
                    const nextCity = String(extraFields?.city ?? lp.city).trim() || lp.city;
                    const nextDistrict = String(extraFields?.district ?? lp.district).trim() || lp.district;
                    const prevSnap = buildSnapshot({
                      title: lp.providerName,
                      text: lp.itemTypes.join(', '),
                      media: { ...(lp.media || {}), text: lp.itemTypes.join(', ') },
                      metadata: {
                        scope: lp.scope,
                        priceKaram: lp.priceKaram,
                        country: lp.country,
                        city: lp.city,
                        district: lp.district,
                      },
                    });
                    const nextSnap = buildSnapshot({
                      title: title || lp.providerName,
                      text: nextItems.join(', '),
                      media: { ...media, text: nextItems.join(', ') },
                      metadata: {
                        scope: nextScope,
                        priceKaram: Number.isNaN(nextPrice) ? lp.priceKaram : nextPrice,
                        country: nextCountry,
                        city: nextCity,
                        district: nextDistrict,
                      },
                    });
                    const updatedLp: LogisticsProvider = {
                      ...lp,
                      providerName: title || lp.providerName,
                      itemTypes: nextItems,
                      scope: nextScope,
                      priceKaram: Number.isNaN(nextPrice) ? lp.priceKaram : nextPrice,
                      country: nextCountry,
                      city: nextCity,
                      district: nextDistrict,
                      media: { ...media, text: undefined },
                      editLog: [
                        ...(lp.editLog || []),
                        buildEditLogEntry({
                          editorName: currentUser.displayName,
                          editorUin: currentUser.uin,
                          summary,
                          previousSnapshot: prevSnap,
                          nextSnapshot: nextSnap,
                        }),
                      ],
                    };
                    setLogisticsProviders((prev) =>
                      prev.map((x) => (x.id === lp.id ? updatedLp : x))
                    );
                    void syncRecordToFirestore(
                      'logistics_provider',
                      updatedLp.id,
                      updatedLp.providerName,
                      updatedLp,
                      Boolean(updatedLp.isMock),
                      updatedLp.ownerUid
                    );
                    showToast('Logistics profile updated & previous version saved.', 'success');
                  }}
                  onRestoreVersion={(entry, idx) => {
                    const snap = entry.previousSnapshot;
                    if (!snap) return;
                    const currentSnap = buildSnapshot({
                      title: lp.providerName,
                      text: lp.itemTypes.join(', '),
                      media: { ...(lp.media || {}), text: lp.itemTypes.join(', ') },
                      metadata: {
                        scope: lp.scope,
                        priceKaram: lp.priceKaram,
                        country: lp.country,
                        city: lp.city,
                        district: lp.district,
                      },
                    });
                    const restoredItems = snap.text
                      ? snap.text.split(',').map((s) => s.trim()).filter(Boolean)
                      : lp.itemTypes;
                    const restored: LogisticsProvider = {
                      ...lp,
                      providerName: snap.title ?? lp.providerName,
                      itemTypes: restoredItems,
                      scope: (String(snap.metadata?.scope ?? lp.scope) as AreaScope),
                      priceKaram: typeof snap.metadata?.priceKaram === 'number' ? snap.metadata.priceKaram : lp.priceKaram,
                      country: String(snap.metadata?.country ?? lp.country),
                      city: String(snap.metadata?.city ?? lp.city),
                      district: String(snap.metadata?.district ?? lp.district),
                      media: {
                        videoUrl: snap.media?.videoUrl,
                        imageUrl: snap.media?.imageUrl,
                        documentUrl: snap.media?.documentUrl,
                        linkUrl: snap.media?.linkUrl,
                      },
                      editLog: [
                        ...(lp.editLog || []),
                        buildEditLogEntry({
                          editorName: currentUser.displayName,
                          editorUin: currentUser.uin,
                          summary: `Restored version from before edit #${idx + 1}`,
                          previousSnapshot: currentSnap,
                          nextSnapshot: snap,
                        }),
                      ],
                    };
                    setLogisticsProviders((prev) =>
                      prev.map((x) => (x.id === lp.id ? restored : x))
                    );
                    void syncRecordToFirestore(
                      'logistics_provider',
                      restored.id,
                      restored.providerName,
                      restored,
                      Boolean(restored.isMock),
                      restored.ownerUid
                    );
                    showToast('Restored previous logistics profile version.', 'success');
                  }}
                  onDelete={() => {
                    setLogisticsProviders((prev) => prev.filter((x) => x.id !== lp.id));
                    void deleteRecordFromFirestore('platform_records', lp.id);
                    showToast(`Deleted logistics provider "${lp.providerName}".`, 'info');
                  }}
                  onReport={(reason) => submitReport('LogisticsProvider', lp.id, lp.providerName, reason)}
                />
                <div className="pt-2 border-t border-[var(--ak-border)]">
                  <UserBadge uid={lp.ownerUid} name={lp.providerName} uin={lp.ownerUin} compact />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="space-y-3">
          {deliveryOrders.length === 0 ? (
            <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-8 text-center text-sm opacity-70">
              No active marketplace or delivery orders yet. Select a product or service in the Marketplace tab to place an order.
            </div>
          ) : (
            deliveryOrders.map((ord) => (
              <div key={ord.id} className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Package className="w-4 h-4 text-[#C5A059]" />
                    <h3 className="font-bold text-sm">{ord.listingTitle}</h3>
                  </div>
                  <p className="text-xs opacity-75 font-mono-num mt-1">
                    Buyer: {ord.buyerAccountType === 'BIN' && ord.buyerAssociationBin ? `${ord.buyerAssociationBin} (by ${ord.buyerUin})` : ord.buyerUin}
                    {' · '}
                    Seller: {ord.sellerAssociationBin ? `${ord.sellerAssociationBin} (${ord.sellerUin})` : ord.sellerUin}
                    {ord.choiceLabel ? ` · Choice: ${ord.choiceLabel}` : ''}
                    {` · Item: ${ord.itemPriceKaram} K`}
                    {ord.patentRoyaltyKaram ? ` · Patent Royalty (20% Net Profit): ${ord.patentRoyaltyKaram} K → ${ord.patentOwnerName || ord.patentOwnerUin}` : ''}
                    {ord.providerName ? ` · Carrier: ${ord.providerName} (+${ord.deliveryPriceKaram} K)` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#C5A059]">{ord.status}</span>
                  {ord.status !== 'DeliveredConfirmed' && (
                    <button
                      type="button"
                      onClick={() => {
                        const updatedOrder: DeliveryOrder = { ...ord, status: 'DeliveredConfirmed' };
                        setDeliveryOrders((prev) =>
                          prev.map((o) => (o.id === ord.id ? updatedOrder : o))
                        );
                        void syncRecordToFirestore(
                          'delivery_order',
                          updatedOrder.id,
                          updatedOrder.listingTitle,
                          updatedOrder,
                          Boolean(updatedOrder.isMock),
                          updatedOrder.buyerUid
                        );
                        showToast('Delivery confirmed! Settlement finalized.', 'success');
                      }}
                      className="ak-gold-btn px-3 py-1.5 rounded-lg text-xs cursor-pointer"
                    >
                      Confirm Delivery
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Unfolding Delivery Service + Choice Selection Purchase Modal */}
      {buyingListing && (() => {
        const activeChoice = buyingListing.choices?.find((c) => c.id === selectedChoiceId) || buyingListing.choices?.find((c) => c.quantityAvailable > 0);
        const unitPrice = Math.max(0, buyingListing.priceKaram + (activeChoice?.priceDeltaKaram || 0));
        return (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto overscroll-contain" onClick={() => setBuyingListing(null)}>
          <div className="ak-gold-container rounded-2xl w-full max-w-md p-4 sm:p-5 space-y-4 my-auto max-h-[calc(100dvh-1.5rem)] sm:max-h-[90dvh] overflow-y-auto overflow-x-hidden min-w-0" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold text-lg">Confirm Order: {buyingListing.title}</h3>

            {buyingListing.choices && buyingListing.choices.length > 0 && (
              <div className="bg-white/80 p-3 rounded-xl border border-[#C5A059] space-y-2 text-[#1A1610]">
                <p className="text-xs font-bold uppercase tracking-wider text-[#9C7A35]">Select Choice</p>
                <div className="space-y-1.5">
                  {buyingListing.choices.map((ch) => {
                    const outOfStock = ch.quantityAvailable <= 0;
                    const chosen = activeChoice?.id === ch.id;
                    const choicePrice = Math.max(0, buyingListing.priceKaram + (ch.priceDeltaKaram || 0));
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        disabled={outOfStock}
                        onClick={() => setSelectedChoiceId(ch.id)}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs ${
                          outOfStock
                            ? 'opacity-50 border-gray-300 bg-gray-100 cursor-not-allowed'
                            : chosen
                              ? 'border-[#9C7A35] bg-[#C5A059]/20 font-bold cursor-pointer'
                              : 'border-[#C5A059]/40 bg-white cursor-pointer'
                        }`}
                      >
                        <span>{ch.label}</span>
                        <span className="font-mono-num">
                          {choicePrice} K · {outOfStock ? 'Sold Out' : `${ch.quantityAvailable} left`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <p className="text-xs opacity-85">
              Item Price: <strong className="font-mono-num">{unitPrice} K</strong>
              {buyingListing.associationBin && (
                <span> · Credited to Seller BIN: <strong className="font-mono-num">{buyingListing.associationBin}</strong></span>
              )}
            </p>

            {/* Patent Verification & 20% Net Profit Royalty Breakdown */}
            {(() => {
              const costBasis = Math.max(0, Math.min(unitPrice, Number(buyingListing.unitCostKaram || 0)));
              const estNetProfit = Math.max(0, Number((unitPrice - costBasis).toFixed(2)));
              const pInfo = buyingListing.patentInfo;
              const sellerOwns = Boolean(
                pInfo?.isPatented &&
                  ((pInfo.patentOwnerUid && pInfo.patentOwnerUid === buyingListing.ownerUid) ||
                    (pInfo.patentOwnerUin && pInfo.patentOwnerUin === buyingListing.ownerUin))
              );
              const royaltyAmount =
                pInfo?.isPatented && !sellerOwns && estNetProfit > 0 ? Number((estNetProfit * 0.2).toFixed(2)) : 0;
              return (
                <div className="bg-white/85 p-3 rounded-xl border border-[#C5A059] space-y-1.5 text-[#1A1610] text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold uppercase tracking-wider text-[11px] text-[#9C7A35] flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" /> Internal Patent &amp; Non-Exclusive 20% Profit-Share
                    </span>
                    <button
                      type="button"
                      disabled={checkingListingId === buyingListing.id}
                      onClick={() => void handleCheckListingPatent(buyingListing)}
                      className="underline font-semibold text-[#9C7A35] cursor-pointer"
                    >
                      {checkingListingId === buyingListing.id ? 'Checking...' : pInfo ? 'Re-verify' : 'Verify Now'}
                    </button>
                  </div>
                  {pInfo ? (
                    <>
                      <p>
                        <strong>Status:</strong> {pInfo.patentStatusLabel} · <strong>Owner:</strong> {pInfo.patentOwnerName}
                        {pInfo.patentNumberOrRef ? ` (${pInfo.patentNumberOrRef})` : ''}
                      </p>
                      <p className="font-mono-num">
                        Est. Net Profit: <strong>{estNetProfit} K</strong> (Price {unitPrice} K − Cost {costBasis} K)
                        {royaltyAmount > 0 ? (
                          <> · <strong>20% Non-Exclusive Profit-Share: {royaltyAmount} K → {pInfo.patentOwnerName}</strong></>
                        ) : pInfo.isPatented && sellerOwns ? (
                          <> · Seller is Patent Owner (retains 20% profit-share)</>
                        ) : (
                          <> · 0 K Profit-Share</>
                        )}
                      </p>
                    </>
                  ) : (
                    <p className="opacity-75">Checking patent registry...</p>
                  )}
                </div>
              );
            })()}

            {/* Buyer UIN vs Authorized Association BIN Account Selector */}
            <div className="bg-white/80 p-3 rounded-xl border border-[#C5A059] space-y-2 text-[#1A1610] text-xs">
              <p className="font-bold uppercase tracking-wider text-[#9C7A35]">Purchase Account (UIN or Association BIN)</p>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setBuyerAccountType('UIN');
                    setBuyerProjectId('');
                  }}
                  className={`px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer ${
                    buyerAccountType === 'UIN' ? 'ak-gold-btn' : 'border border-[#C5A059]/50 bg-white'
                  }`}
                >
                  Self ({currentUser.uin})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBuyerAccountType('BIN');
                    if (!buyerAssociationId && purchasableAssocs[0]) {
                      setBuyerAssociationId(purchasableAssocs[0].id);
                    }
                  }}
                  className={`px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer ${
                    buyerAccountType === 'BIN' ? 'ak-gold-btn' : 'border border-[#C5A059]/50 bg-white'
                  }`}
                >
                  Association BIN ({purchasableAssocs.length})
                </button>
              </div>
              {buyerAccountType === 'BIN' && (
                purchasableAssocs.length === 0 ? (
                  <p className="text-red-700 font-medium">
                    No Association BIN Purchase authorization granted to your UIN yet.
                  </p>
                ) : (
                  <div className="space-y-1.5 pt-1">
                    <select
                      value={buyerAssociationId}
                      onChange={(e) => {
                        setBuyerAssociationId(e.target.value);
                        setBuyerProjectId('');
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#C5A059] bg-white text-[#1A1610]"
                    >
                      {purchasableAssocs.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({getAssociationBin(a)})
                        </option>
                      ))}
                    </select>
                    <select
                      value={buyerProjectId}
                      onChange={(e) => setBuyerProjectId(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#C5A059] bg-white text-[#1A1610]"
                    >
                      <option value="">General Entity Spending (BIN)</option>
                      {(associations.find((a) => a.id === buyerAssociationId)?.projects || []).map((proj) => (
                        <option key={proj.id} value={proj.id}>
                          Log Project Cost (Karam BIN): {proj.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )
              )}
            </div>

            {buyingListing.listingType.includes('Product') && (
              <div className="bg-white/80 p-3 rounded-xl border border-[#C5A059] space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-[#9C7A35] flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5" /> Unfolded Delivery Service
                </p>
                <select
                  value={selectedCarrierId}
                  onChange={(e) => setSelectedCarrierId(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-[#C5A059] bg-white text-[#1A1610] text-xs"
                >
                  {logisticsProviders.map((lp) => (
                    <option key={lp.id} value={lp.id}>
                      {lp.providerName} ({lp.scope} · +{lp.priceKaram} K)
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setBuyingListing(null)} className="px-3 py-2 rounded-lg border border-[#C5A059] text-xs cursor-pointer">
                Cancel
              </button>
              <button
                type="button"
                disabled={buyerAccountType === 'BIN' && purchasableAssocs.length === 0}
                onClick={() => void handleConfirmOrder()}
                className="ak-gold-btn px-4 py-2 rounded-lg text-xs cursor-pointer disabled:opacity-50"
              >
                Pay & Confirm Order
              </button>
            </div>
          </div>
        </div>
        );
      })()}
    </div>
  );
};
