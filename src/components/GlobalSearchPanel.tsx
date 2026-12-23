import React, { useMemo } from 'react';
import {
  BookOpen,
  Building2,
  Cpu,
  DoorOpen,
  FlaskConical,
  GraduationCap,
  HeartPulse,
  MapPin as MapPinIcon,
  Newspaper,
  Scale,
  Search,
  Store,
  User,
  Users,
  X,
} from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext';
import { GUIDE_SECTION_ORDER, PLATFORM_SECTION_GUIDES } from '../data/platformGuides';
import { resolveDisplayImageUrl } from './MediaBlock';

interface SearchResultItem {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  badge?: string;
  avatarUrl?: string;
  onSelect: () => void;
}

interface GlobalSearchPanelProps {
  open: boolean;
  onClose: () => void;
}

export const GlobalSearchPanel: React.FC<GlobalSearchPanelProps> = ({ open, onClose }) => {
  const {
    globalSearch,
    setGlobalSearch,
    setActiveSection,
    openProfileModal,
    openNewsById,
    openRoomById,
    openPeaceSection,
    openQaEntryById,
    openGuideTab,
    setSosFocusCoords,
    users,
    mapPins,
    newsPosts,
    rooms,
    educationLessons,
    marketplaceListings,
    logisticsProviders,
    healthGuides,
    doctorProfiles,
    associations,
    interestPosts,
    peaceRecords,
    aiFunctions,
    physicalProducts,
    qaEntries,
  } = useAkrmna();

  const q = globalSearch.trim().toLowerCase();

  const groups = useMemo(() => {
    if (!q) return [];
    const now = Date.now();
    const out: { label: string; icon: React.ComponentType<{ className?: string }>; items: SearchResultItem[] }[] = [];

    // 1. People & UINs
    const peopleItems: SearchResultItem[] = users
      .filter((u) => !u.isBlocked)
      .filter((u) =>
        `${u.displayName} ${u.uin} ${u.city} ${u.country} ${u.district} ${u.serviceProfile} ${u.bio} ${u.roles.join(' ')}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 6)
      .map((u) => ({
        id: `user-${u.uid}`,
        group: 'People & UINs',
        title: u.displayName,
        subtitle: `${u.uin} · ${[u.district, u.city, u.country].filter(Boolean).join(', ')}`,
        badge: u.isVerified ? 'Verified' : undefined,
        avatarUrl: u.avatarUrl,
        onSelect: () => {
          openProfileModal(u.uid);
          onClose();
        },
      }));
    if (peopleItems.length) out.push({ label: 'People & UINs', icon: User, items: peopleItems });

    // 2. Map Pins
    const pinItems: SearchResultItem[] = mapPins
      .filter((p) => new Date(p.expiresAt).getTime() >= now && !(p.kind === 'emergency' && p.emergencyStatus === 'responded'))
      .filter((p) =>
        `${p.title} ${p.description} ${p.category} ${p.kind} ${p.ownerName} ${p.ownerUin} ${p.city} ${p.district}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 6)
      .map((p) => ({
        id: `pin-${p.id}`,
        group: 'Map Pins',
        title: p.title,
        subtitle: `${p.kind.replace('_', ' ')} · ${p.ownerName} · ${p.city}`,
        badge: p.scope,
        onSelect: () => {
          setActiveSection('map');
          setSosFocusCoords({ lat: p.lat, lng: p.lng, nonce: Date.now() });
          onClose();
        },
      }));
    if (pinItems.length) out.push({ label: 'Front Map Pins', icon: MapPinIcon, items: pinItems });

    // 3. News & Emergency
    const newsItems: SearchResultItem[] = newsPosts
      .filter((n) =>
        `${n.title} ${n.text} ${n.category} ${n.ownerName} ${n.ownerUin} ${n.city}`.toLowerCase().includes(q)
      )
      .slice(0, 5)
      .map((n) => ({
        id: `news-${n.id}`,
        group: 'News Feed',
        title: n.title,
        subtitle: `${n.isEmergency ? 'Emergency Alert' : n.category} · ${n.ownerName}`,
        badge: n.scope,
        onSelect: () => {
          openNewsById(n.id);
          onClose();
        },
      }));
    if (newsItems.length) out.push({ label: 'News & Emergency', icon: Newspaper, items: newsItems });

    // 4. Group Rooms
    const roomItems: SearchResultItem[] = rooms
      .filter((r) =>
        `${r.title} ${r.category} ${r.mode} ${r.leaderName} ${r.leaderUin} ${r.city} ${r.areaScope}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 5)
      .map((r) => ({
        id: `room-${r.id}`,
        group: 'Rooms',
        title: r.title,
        subtitle: `${r.mode} Room · Leader: ${r.leaderName} (${r.city})`,
        badge: r.visibility === 'private' ? 'Private' : r.areaScope,
        onSelect: () => {
          openRoomById(r.id);
          onClose();
        },
      }));
    if (roomItems.length) out.push({ label: 'Group Rooms', icon: DoorOpen, items: roomItems });

    // 5. Reality Tree & Education
    const eduItems: SearchResultItem[] = educationLessons
      .filter((l) =>
        `${l.title} ${l.path.reality} ${l.path.subject} ${l.path.category} ${l.path.thing} ${l.path.name} ${l.ownerName}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 5)
      .map((l) => ({
        id: `edu-${l.id}`,
        group: 'Education',
        title: l.title,
        subtitle: `${l.path.subject} · ${l.path.category} (${l.ownerName})`,
        badge: l.realityScope,
        onSelect: () => {
          setActiveSection('education');
          onClose();
        },
      }));
    if (eduItems.length) out.push({ label: 'Reality Tree & Lessons', icon: GraduationCap, items: eduItems });

    // 6. Marketplace & Logistics
    const marketItems: SearchResultItem[] = [
      ...marketplaceListings
        .filter((m) =>
          `${m.title} ${m.description} ${m.category} ${m.listingType} ${m.ownerName} ${m.city}`.toLowerCase().includes(q)
        )
        .slice(0, 5)
        .map((m) => ({
          id: `mkt-${m.id}`,
          group: 'Marketplace',
          title: m.title,
          subtitle: `${m.listingType} · ${m.ownerName} · ${m.priceKaram} K`,
          badge: m.scope,
          onSelect: () => {
            setActiveSection('marketplace');
            onClose();
          },
        })),
      ...logisticsProviders
        .filter((lp) =>
          `${lp.providerName} ${lp.itemTypes.join(' ')} ${lp.city} ${lp.country}`.toLowerCase().includes(q)
        )
        .slice(0, 3)
        .map((lp) => ({
          id: `log-${lp.id}`,
          group: 'Marketplace',
          title: lp.providerName,
          subtitle: `Logistics (${lp.itemTypes.slice(0, 2).join(', ')}) · ${lp.priceKaram} K`,
          badge: lp.scope,
          onSelect: () => {
            setActiveSection('marketplace');
            onClose();
          },
        })),
    ];
    if (marketItems.length) out.push({ label: 'Services, Products, Jobs & Logistics', icon: Store, items: marketItems });

    // 7. Healthcare & Doctors
    const healthItems: SearchResultItem[] = [
      ...healthGuides
        .filter((hg) =>
          `${hg.conditionName} ${hg.symptomTags.join(' ')} ${hg.doctorName}`.toLowerCase().includes(q)
        )
        .slice(0, 4)
        .map((hg) => ({
          id: `hg-${hg.id}`,
          group: 'Healthcare',
          title: hg.conditionName,
          subtitle: `Treatment Guide · Dr. ${hg.doctorName}`,
          badge: 'Guide',
          onSelect: () => {
            setActiveSection('health');
            onClose();
          },
        })),
      ...doctorProfiles
        .filter((dp) =>
          `${dp.doctorName} ${dp.specialty} ${dp.city} ${dp.country}`.toLowerCase().includes(q)
        )
        .slice(0, 3)
        .map((dp) => ({
          id: `doc-${dp.id}`,
          group: 'Healthcare',
          title: `Dr. ${dp.doctorName}`,
          subtitle: `${dp.specialty} · ${dp.city}`,
          badge: dp.isGovtVerifiedFree ? 'Free' : `${dp.consultationPriceKaram} K`,
          onSelect: () => {
            setActiveSection('health');
            onClose();
          },
        })),
    ];
    if (healthItems.length) out.push({ label: 'Healthcare & Doctors', icon: HeartPulse, items: healthItems });

    // 8. Associations
    const assocItems: SearchResultItem[] = associations
      .filter((a) =>
        `${a.name} ${a.entityCategory} ${a.leaderName} ${a.city} ${a.projects.map((p) => p.title).join(' ')}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 4)
      .map((a) => ({
        id: `assoc-${a.id}`,
        group: 'Associations',
        title: a.name,
        subtitle: `${a.entityCategory} Entity · Leader: ${a.leaderName} (${a.city})`,
        badge: `${a.memberUids.length} members`,
        onSelect: () => {
          setActiveSection('associations');
          onClose();
        },
      }));
    if (assocItems.length) out.push({ label: 'Associations & Projects', icon: Building2, items: assocItems });

    // 9. Networking & Interests
    const netItems: SearchResultItem[] = interestPosts
      .filter((ip) =>
        `${ip.lookingFor} ${ip.iAm} ${ip.interestCategory} ${ip.obligation || ''} ${ip.ownerName} ${ip.ownerUin}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 4)
      .map((ip) => ({
        id: `int-${ip.id}`,
        group: 'Networking',
        title: ip.lookingFor,
        subtitle: `${ip.interestCategory} · ${ip.ownerName} (${ip.ownerUin})`,
        badge: ip.scope,
        onSelect: () => {
          setActiveSection('networking');
          onClose();
        },
      }));
    if (netItems.length) out.push({ label: 'Interests & Networking', icon: Users, items: netItems });

    // 10. The Peace
    const peaceItems: SearchResultItem[] = peaceRecords
      .filter((pr) =>
        `${pr.title} ${pr.sectionType} ${pr.level} ${pr.ownerName} ${pr.city}`.toLowerCase().includes(q)
      )
      .slice(0, 4)
      .map((pr) => ({
        id: `peace-${pr.id}`,
        group: 'The Peace',
        title: pr.title,
        subtitle: `${pr.level} · ${pr.sectionType} (${pr.ownerName})`,
        badge: pr.level,
        onSelect: () => {
          openPeaceSection({ level: pr.level, sectionType: pr.sectionType, recordId: pr.id });
          onClose();
        },
      }));
    if (peaceItems.length) out.push({ label: 'The Peace Governance', icon: Scale, items: peaceItems });

    // 11. Technology & Engineering
    const techItems: SearchResultItem[] = [
      ...aiFunctions
        .filter((f) => `${f.title} ${f.description} ${f.sector} ${f.developerName} ${f.developerUin} ${f.deviceMachine}`.toLowerCase().includes(q))
        .slice(0, 3)
        .map((f) => ({
          id: `tech-fn-${f.id}`,
          group: 'Technology',
          title: f.title,
          subtitle: `${f.sector} · ${f.developerName}`,
          badge: 'Digital Tool',
          onSelect: () => {
            setActiveSection('technology');
            onClose();
          },
        })),
      ...physicalProducts
        .filter((p) => `${p.title} ${p.description} ${p.category} ${p.engineerName} ${p.engineerUin}`.toLowerCase().includes(q))
        .slice(0, 3)
        .map((p) => ({
          id: `tech-phy-${p.id}`,
          group: 'Technology',
          title: p.title,
          subtitle: `${p.category} · ${p.engineerName} · ${p.productPriceKaram} K`,
          badge: 'Physical Tech',
          onSelect: () => {
            setActiveSection('technology');
            onClose();
          },
        })),
    ];
    if (techItems.length) out.push({ label: 'Technology & Engineering', icon: Cpu, items: techItems });

    // 11b. Quality Assurance & Hands-On Services
    const qaItems: SearchResultItem[] = qaEntries
      .filter((qe) =>
        `${qe.sourceNumber} ${qe.name} ${qe.category} ${qe.usageSummary} ${qe.location} ${qe.authorName} ${qe.authorUin}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 5)
      .map((qe) => ({
        id: `qa-${qe.id}`,
        group: 'QA & Hands-On Services',
        title: `${qe.sourceNumber} · ${qe.name}`,
        subtitle: `${qe.category} · ${qe.authorName} · ${qe.studentCompletionFeeKaram} K funding`,
        badge: qe.workflowStatus,
        onSelect: () => {
          openQaEntryById(qe.id);
          onClose();
        },
      }));
    if (qaItems.length) out.push({ label: 'QA & Hands-On Services', icon: FlaskConical, items: qaItems });

    // 11. Akrmna Guide Tabs
    const guideItems: SearchResultItem[] = GUIDE_SECTION_ORDER.filter((id) => {
      const g = PLATFORM_SECTION_GUIDES[id];
      return `${g.tabLabel} ${g.sectionTitle} ${g.subtitle} ${g.overview} guide explainer video`.toLowerCase().includes(q);
    })
      .slice(0, 4)
      .map((id) => {
        const g = PLATFORM_SECTION_GUIDES[id];
        return {
          id: `guide-${id}`,
          group: 'Akrmna Guide',
          title: `${g.tabLabel} Guide — ${g.sectionTitle}`,
          subtitle: g.subtitle,
          badge: 'Guide Tab',
          onSelect: () => {
            openGuideTab(id);
            onClose();
          },
        };
      });
    if (guideItems.length) out.push({ label: 'Akrmna Platform Guide', icon: BookOpen, items: guideItems });

    return out;
  }, [
    q,
    users,
    mapPins,
    newsPosts,
    rooms,
    educationLessons,
    marketplaceListings,
    logisticsProviders,
    healthGuides,
    doctorProfiles,
    associations,
    interestPosts,
    peaceRecords,
    aiFunctions,
    physicalProducts,
    qaEntries,
    openProfileModal,
    setActiveSection,
    setSosFocusCoords,
    openNewsById,
    openRoomById,
    openPeaceSection,
    openQaEntryById,
    openGuideTab,
    onClose,
  ]);

  const totalResults = groups.reduce((sum, g) => sum + g.items.length, 0);

  if (!open || !q) return null;

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/25" onClick={onClose} />
      <div className="fixed inset-x-2.5 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 top-[calc(6.3rem+env(safe-area-inset-top))] lg:top-[calc(3.6rem+env(safe-area-inset-top))] z-50 sm:w-full sm:max-w-2xl ak-surface border-2 border-[#C5A059] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[min(72dvh,560px)]">
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-[var(--ak-border)] ak-gold-container-soft text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Search className="w-3.5 h-3.5 text-[#9C7A35] shrink-0" />
            <span className="font-semibold truncate">
              Platform Search: &ldquo;{globalSearch.trim()}&rdquo;
            </span>
            <span className="font-mono-num text-[11px] opacity-75 shrink-0">
              ({totalResults} {totalResults === 1 ? 'match' : 'matches'})
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setGlobalSearch('');
                onClose();
              }}
              className="px-2 py-1 rounded border border-[var(--ak-border)] hover:border-[#C5A059] text-[11px] cursor-pointer"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close search results"
              className="p-1 rounded-lg hover:bg-[#C5A059]/15 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-3 space-y-3 text-xs">
          {groups.length === 0 ? (
            <div className="py-8 text-center space-y-1.5 ak-text-muted">
              <p className="font-semibold text-sm">No matching results found across Akrmna</p>
              <p className="text-xs">Try searching a person&apos;s name, UIN (e.g. UIN-1), city, service, news headline, room, or lesson.</p>
            </div>
          ) : (
            groups.map((grp) => {
              const Icon = grp.icon;
              return (
                <div key={grp.label} className="space-y-1.5">
                  <div className="flex items-center gap-1.5 px-1 text-[11px] font-bold uppercase tracking-wider text-[#B89246]">
                    <Icon className="w-3.5 h-3.5" />
                    <span>{grp.label}</span>
                  </div>
                  <div className="grid grid-cols-1 gap-1">
                    {grp.items.map((item) => {
                      const avatarSrc = item.avatarUrl ? resolveDisplayImageUrl(item.avatarUrl) : undefined;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={item.onSelect}
                          className="w-full text-left px-3 py-2 rounded-xl border border-[var(--ak-border)] hover:border-[#C5A059] hover:bg-[#C5A059]/10 transition-colors flex items-center justify-between gap-2.5 cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {item.group === 'People & UINs' && (
                              avatarSrc ? (
                                <img
                                  src={avatarSrc}
                                  alt={item.title}
                                  referrerPolicy="no-referrer"
                                  className="w-7 h-7 rounded-full object-cover border border-[#C5A059]/60 shrink-0"
                                />
                              ) : (
                                <span className="w-7 h-7 rounded-full ak-gold-container flex items-center justify-center font-semibold text-[10px] shrink-0">
                                  {item.title.slice(0, 2).toUpperCase()}
                                </span>
                              )
                            )}
                            <div className="min-w-0">
                              <div className="font-semibold text-xs sm:text-sm truncate">{item.title}</div>
                              <div className="text-[11px] ak-text-muted truncate">{item.subtitle}</div>
                            </div>
                          </div>
                          {item.badge && (
                            <span className="px-2 py-0.5 rounded-md ak-gold-container-soft text-[10px] font-semibold shrink-0">
                              {item.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </>
  );
};
