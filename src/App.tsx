import React, { useEffect, useState } from 'react';
import { AkrmnaProvider, useAkrmna } from './context/AkrmnaContext';
import { NavigationShell } from './components/NavigationShell';
import { ProfileModal } from './components/ProfileModal';
import { EmergencyModal } from './components/EmergencyModal';
import { AkrmnaPayWidgetModal } from './components/AkrmnaPayWidgetModal';
import { CommunityPayLinkGenerator } from './components/CommunityPayLinkGenerator';
import { LivePictureGateModal } from './components/LivePictureGateModal';
import { QaCertificateModal } from './components/qa/QaCertificateModal';
import { FrontMapView } from './views/FrontMapView';
import { NewsFeedView } from './views/NewsFeedView';
import { ScheduleMasteryView } from './views/ScheduleMasteryView';
import { PeaceGovernanceView } from './views/PeaceGovernanceView';
import { NetworkingView } from './views/NetworkingView';
import { EducationView } from './views/EducationView';
import { TechnologyEngineeringView } from './views/TechnologyEngineeringView';
import { HealthView } from './views/HealthView';
import { AssociationsView } from './views/AssociationsView';
import { MarketplaceLogisticsView } from './views/MarketplaceLogisticsView';
import { TravelView } from './views/TravelView';
import { QualityAssuranceView } from './views/QualityAssuranceView';
import { BankEconomyView } from './views/BankEconomyView';
import { GuideView } from './views/GuideView';
import { AdminPanelView } from './views/AdminPanelView';
import { PrivateChatDrawer } from './components/PrivateChatDrawer';

class AkrmnaErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6">
          <div className="ak-gold-container rounded-2xl max-w-md w-full p-6 space-y-3 text-center">
            <h2 className="font-cinzel font-bold text-2xl">Akrmna</h2>
            <p className="text-sm opacity-85">{this.state.message || 'An unexpected rendering issue occurred.'}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="ak-gold-btn px-4 py-2 rounded-lg text-xs cursor-pointer"
            >
              Reload Platform
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const AkrmnaWorkspace: React.FC = () => {
  const {
    activeSection,
    toast,
    authPromptReason,
    closeAuthPrompt,
    signInWithGoogle,
    adminConfig,
  } = useAkrmna();

  const [widgetCheckoutParams] = useState<{
    receiverUin: string;
    issuerUin?: string;
    amountKaram: number;
    reference: string;
    pid?: string;
    pn?: string;
    optionType?: 'Option1' | 'Option2' | 'Option3' | 'Option4' | 'Option5';
    lockOption?: boolean;
    payLinkId?: string;
    subscriptionPlanId?: string;
    initialItems?: { pn: string; receiverUin: string; productName?: string; unitPriceKaram?: number; quantity: number }[];
    parentOrigin?: string;
  } | null>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('widgetCheckout') !== '1' && params.get('payLink') !== '1') return null;
    let parsedItems: { pn: string; receiverUin: string; productName?: string; unitPriceKaram?: number; quantity: number }[] | undefined;
    const rawItems = params.get('items');
    if (rawItems) {
      try {
        const arr = JSON.parse(rawItems);
        if (Array.isArray(arr)) parsedItems = arr;
      } catch {
        // ignore invalid items param
      }
    }
    const rawOpt = (params.get('optionType') || '').trim();
    const validOpt = /^Option[1-5]$/.test(rawOpt)
      ? (rawOpt as 'Option1' | 'Option2' | 'Option3' | 'Option4' | 'Option5')
      : undefined;
    const cleanToken = (v: string | null, max = 80): string | undefined => {
      if (!v) return undefined;
      const t = v.trim().slice(0, max);
      return /^[a-zA-Z0-9_-]+$/.test(t) ? t : undefined;
    };
    const cleanUinList = (v: string | null, max = 200): string => {
      if (!v) return '';
      const t = v.trim().slice(0, max);
      return /^[a-zA-Z0-9_, -]+$/.test(t) ? t : '';
    };
    const safeIssuer = cleanToken(params.get('issuerUin'), 64);
    const safeReceiver = cleanUinList(params.get('receiverUin')) || safeIssuer || '';
    const isPayLink = params.get('payLink') === '1' || params.get('lockOption') === '1' || Boolean(params.get('linkId'));
    return {
      receiverUin: safeReceiver,
      issuerUin: safeIssuer,
      amountKaram: Number(params.get('amountKaram') || 0),
      reference: (params.get('reference') || 'Akrmna Pay').slice(0, 200),
      pid: cleanToken(params.get('pid'), 64),
      pn: cleanToken(params.get('pn'), 64),
      optionType: validOpt,
      lockOption: isPayLink,
      payLinkId: cleanToken(params.get('linkId'), 80),
      subscriptionPlanId: cleanToken(params.get('subscriptionPlanId'), 100),
      initialItems: parsedItems,
      parentOrigin: params.get('origin') || undefined,
    };
  });
  const [widgetStandaloneOpen, setWidgetStandaloneOpen] = useState(Boolean(widgetCheckoutParams));

  const [communityLinkGenParams] = useState<{
    pid?: string;
    domain?: string;
    parentOrigin?: string;
  } | null>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('communityLinkGen') !== '1') return null;
    const cleanToken = (v: string | null, max = 64): string | undefined => {
      if (!v) return undefined;
      const t = v.trim().slice(0, max);
      return /^[a-zA-Z0-9_-]+$/.test(t) ? t : undefined;
    };
    return {
      pid: cleanToken(params.get('pid'), 64),
      domain: params.get('domain')?.trim().toLowerCase().slice(0, 180) || undefined,
      parentOrigin: params.get('origin') || undefined,
    };
  });

  if (communityLinkGenParams) {
    return (
      <>
        <CommunityPayLinkGenerator
          standalone
          initialPid={communityLinkGenParams.pid}
          initialDomain={communityLinkGenParams.domain}
          parentOrigin={communityLinkGenParams.parentOrigin}
          onClose={() => {
            if (window.parent === window) {
              window.history.replaceState({}, '', window.location.pathname);
              window.location.reload();
            }
          }}
        />
        <LivePictureGateModal />
        {toast && (
          <div className="fixed bottom-4 left-3 right-3 sm:left-auto sm:right-4 z-50 sm:max-w-sm pointer-events-none">
            <div
              className={`pointer-events-auto px-4 py-3 rounded-xl shadow-xl border text-xs font-medium ${
                toast.kind === 'error'
                  ? 'bg-red-950 text-red-100 border-red-500'
                  : toast.kind === 'success'
                    ? 'ak-gold-container border-[#C5A059] shadow-2xl'
                    : 'bg-[var(--ak-surface)] text-[var(--ak-text)] border-[#C5A059]'
              }`}
            >
              {toast.message}
            </div>
          </div>
        )}
      </>
    );
  }

  if (widgetCheckoutParams) {
    return (
      <>
        <AkrmnaPayWidgetModal
          open={widgetStandaloneOpen}
          standalone
          receiverUin={widgetCheckoutParams.receiverUin}
          issuerUin={widgetCheckoutParams.issuerUin}
          amountKaram={widgetCheckoutParams.amountKaram}
          reference={widgetCheckoutParams.reference}
          pid={widgetCheckoutParams.pid}
          pn={widgetCheckoutParams.pn}
          optionType={widgetCheckoutParams.optionType}
          lockOption={widgetCheckoutParams.lockOption}
          payLinkId={widgetCheckoutParams.payLinkId}
          subscriptionPlanId={widgetCheckoutParams.subscriptionPlanId}
          initialItems={widgetCheckoutParams.initialItems}
          feePct={adminConfig.monthlyServiceFeePct || 1}
          parentOrigin={widgetCheckoutParams.parentOrigin}
          onClose={() => {
            setWidgetStandaloneOpen(false);
            if (window.parent === window) {
              window.history.replaceState({}, '', window.location.pathname);
              window.location.reload();
            }
          }}
        />
        <LivePictureGateModal />
        {toast && (
          <div className="fixed bottom-4 left-3 right-3 sm:left-auto sm:right-4 z-50 sm:max-w-sm pointer-events-none">
            <div
              className={`pointer-events-auto px-4 py-3 rounded-xl shadow-xl border text-xs font-medium ${
                toast.kind === 'error'
                  ? 'bg-red-950 text-red-100 border-red-500'
                  : toast.kind === 'success'
                    ? 'ak-gold-container border-[#C5A059] shadow-2xl'
                    : 'bg-[var(--ak-surface)] text-[var(--ak-text)] border-[#C5A059]'
              }`}
            >
              {toast.message}
            </div>
          </div>
        )}
      </>
    );
  }

  const renderSection = () => {
    switch (activeSection) {
      case 'map':
        return <FrontMapView />;
      case 'news':
        return <NewsFeedView />;
      case 'schedule':
        return <ScheduleMasteryView />;
      case 'peace':
        return <PeaceGovernanceView />;
      case 'networking':
        return <NetworkingView />;
      case 'education':
        return <EducationView />;
      case 'technology':
        return <TechnologyEngineeringView />;
      case 'health':
        return <HealthView />;
      case 'associations':
        return <AssociationsView />;
      case 'marketplace':
        return <MarketplaceLogisticsView />;
      case 'travel':
        return <TravelView />;
      case 'qa_services':
        return <QualityAssuranceView />;
      case 'bank':
        return <BankEconomyView />;
      case 'guide':
        return <GuideView />;
      case 'admin':
        return <AdminPanelView />;
      default:
        return <FrontMapView />;
    }
  };

  return (
    <>
      <NavigationShell>{renderSection()}</NavigationShell>
      <ProfileModal />
      <PrivateChatDrawer />
      <QaCertificateModal />
      <EmergencyModal />
      <LivePictureGateModal />
      {authPromptReason && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 sm:p-5 overflow-y-auto overscroll-contain"
          onClick={closeAuthPrompt}
        >
          <div
            className="w-full max-w-md ak-surface border border-[#C5A059] rounded-2xl shadow-2xl p-4 sm:p-6 space-y-4 text-center my-auto max-h-[calc(100dvh-1.5rem)] sm:max-h-[90dvh] overflow-y-auto overflow-x-hidden min-w-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="ak-gold-container rounded-xl p-3 space-y-1">
              <h3 className="font-cinzel font-bold text-lg">Google Account Required</h3>
              <p className="text-xs opacity-85">Guest View-Only Mode</p>
            </div>
            <p className="text-sm leading-relaxed">
              Guests can view everything across Akrmna, but you need to sign in with your own Google account to{' '}
              <span className="font-semibold">{authPromptReason}</span>.
            </p>
            <div className="flex flex-col sm:flex-row gap-2 justify-center pt-1">
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="ak-gold-btn px-5 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
              >
                Continue with Google
              </button>
              <button
                type="button"
                onClick={closeAuthPrompt}
                className="px-4 py-2.5 rounded-xl border border-[var(--ak-border)] text-xs font-medium cursor-pointer"
              >
                Continue Viewing as Guest
              </button>
            </div>
          </div>
        </div>
      )}
      {toast && (
        <div className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:bottom-6 left-3 right-3 sm:left-auto sm:right-6 z-50 sm:max-w-sm pointer-events-none">
          <div
            className={`pointer-events-auto px-4 py-3 rounded-xl shadow-xl border text-xs sm:text-sm font-medium ${
              toast.kind === 'error'
                ? 'bg-red-950 text-red-100 border-red-500'
                : toast.kind === 'success'
                  ? 'ak-gold-container border-[#C5A059] shadow-2xl'
                  : 'bg-[var(--ak-surface)] text-[var(--ak-text)] border-[#C5A059]'
            }`}
          >
            {toast.message}
          </div>
        </div>
      )}
    </>
  );
};

export default function App() {
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const handler = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  return (
    <AkrmnaErrorBoundary>
      <AkrmnaProvider>
        {mapsQuotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}
        <AkrmnaWorkspace />
      </AkrmnaProvider>
    </AkrmnaErrorBoundary>
  );
}
