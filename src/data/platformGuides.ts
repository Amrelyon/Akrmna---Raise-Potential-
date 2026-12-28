import type { GuideSectionId } from '../types/akrmna';

export interface GuideChapter {
  heading: string;
  summary: string;
  steps: string[];
}

export interface GuideRuleItem {
  label: string;
  detail: string;
}

export interface PlatformSectionGuide {
  id: GuideSectionId;
  tabLabel: string;
  sectionTitle: string;
  subtitle: string;
  overview: string;
  audienceAndAccess: string;
  defaultGuideUpdatedAt: string;
  keyHighlights: GuideRuleItem[];
  chapters: GuideChapter[];
  tipsAndSafeguards: string[];
}

export const DEFAULT_GUIDE_BASELINE_ISO = '2026-12-22T01:25:00.000Z';

export const GUIDE_SECTION_ORDER: GuideSectionId[] = [
  'general',
  'map',
  'news',
  'schedule',
  'peace',
  'networking',
  'education',
  'technology',
  'health',
  'associations',
  'marketplace',
  'travel',
  'qa_services',
  'bank',
  'admin',
];

export const PLATFORM_SECTION_GUIDES: Record<GuideSectionId, PlatformSectionGuide> = {
  general: {
    id: 'general',
    tabLabel: 'General Guide',
    sectionTitle: 'General Guide — How Akrmna Works',
    subtitle: 'Your complete starting overview of Akrmna: accounts, Karam, area scopes, navigation, universal shareable links, privacy, and core platform rules.',
    overview:
      'Akrmna connects real-world communities from the street level up to the global level across 14 active sections—Front Map, News Feed, Schedule & Rooms, The Peace, Networking, Education, Technology, Healthcare, Associations, Marketplace, The Travel, QA & Services, Akrmna Bank, and Admin Panel. This General Guide explains the shared rules, navigation controls, account types, and safety systems that apply everywhere on the platform.',
    audienceAndAccess:
      'Guests can freely browse public content, maps, guides, listings, lessons, and shared links in View-Only mode. Signing in with Google creates your personal member account (UIN) so you can post, vote, message privately, bookmark, join rooms, submit verified work logs, trade, and earn or spend Karam.',
    defaultGuideUpdatedAt: '2026-12-28T14:30:00.000Z',
    keyHighlights: [
      {
        label: '5 Nested Area Scopes',
        detail: 'Everything on Akrmna can be organized under House, District, City, Country, or Global so updates, laws, services, and rooms reach the right community.',
      },
      {
        label: 'UIN (Personal) vs. BIN (Organizational)',
        detail: 'Every member receives a unique personal UIN. Associations, companies, and Travel Agencies receive a separate BIN so group funds, projects, and permissions stay cleanly separated.',
      },
      {
        label: 'Proof-of-Service Karam Economy',
        detail: 'New Karam is minted only from verified work: Karam = Work Hours (capped at 12h/day) × Appreciation (1–10) ÷ Availability (1–10). Once tagged verifier(s) confirm, verified Karam releases immediately—flagged logs notify Admin instead of being held in escrow.',
      },
      {
        label: 'Shareable Links for Every Section & Card',
        detail: 'Every section has a Share Section button in the top bar (and hover link on the sidebar), and every card has its own Share button. Browser URLs stay synced (?section=...&tab=...&item=...) so opening any shared link jumps straight to that tab and spotlights the card.',
      },
      {
        label: 'Non-Exclusive 20% Profit-Share Patents',
        detail: 'Patents checked across QA, Physical Engineering, Marketplace, and Associations are strictly internal and non-exclusive: anyone can still build or sell the idea, sharing 20% of commercial net profit with the registered owner.',
      },
      {
        label: 'Immutable Edit Logs, Bookmarks & Private Chat',
        detail: 'Edits preserve a visible Edit Log history, abusive content can be reported to Admin, and members can bookmark posts, message privately, share ?profile= links, and trigger Emergency SOS anytime.',
      },
    ],
    chapters: [
      {
        heading: '01. Getting Started (Guest Browsing vs. Google Sign-In)',
        summary: 'Explore freely first, then sign in with Google to participate.',
        steps: [
          'Browse any section—Map, News, Schedule, Peace, Networking, Education, Technology, Health, Associations, Marketplace, Travel, QA, Bank, or Guide—without needing an account.',
          'Click "Google Login" in the top header to create your personal UIN profile with 100 Locked Trial Karam (for platform fees only until Admin graduates your account).',
          'Open your Profile from the top-right header to set your location scope, share your ?profile= link, view your certificates, and inspect your active Interest posts.',
        ],
      },
      {
        heading: '02. Navigating the Platform Quickly',
        summary: 'Use the sidebar, bottom mobile bar, global search, themes, and languages.',
        steps: [
          'On desktop, switch sections from the collapsible left sidebar (hover any section to copy its link directly); on mobile, use the bottom bar and "More" menu.',
          'Use the Global Search bar in the header to jump directly to people (name/UIN), map pins, news posts, rooms, courses, listings, QA entries, or Guide tabs.',
          'Customize your experience from the header with 5 themes (Light White, Dark Gray, Dark Green, Dark Blue, Dark Red), Language selector, Saved Bookmarks drawer, and Private Messages.',
        ],
      },
      {
        heading: '03. Sharing Any Section, Guide Tab, or Card',
        summary: 'Every view and individual card has its own permanent deep link.',
        steps: [
          'Click "Share Section" in the thin bar right above any section (or click the link icon when hovering a sidebar item) to copy that section’s direct link.',
          'Click the Share icon on any post, room, schedule table (including Weekly Schedule and Yearly Schedule), lesson, doctor, blueprint, listing, travel request, QA entry, P2P order, or guide chapter.',
          'When someone opens your link, Akrmna automatically opens the matching section and sub-tab, scrolls smoothly to that exact card, and briefly pulses a gold border around it.',
        ],
      },
      {
        heading: '04. Core Rules, Verification & Safety',
        summary: 'How trust, disputes, and accountability work across every section.',
        steps: [
          'Unverified service logs remain pending in Authentication Logs until confirmed or denied by independent tagged verifier(s)—self-confirmation is always blocked.',
          'Once confirmed, Karam releases immediately to your Spendable Balance; if anti-cheat flags a log, it notifies the Admin for optional review without locking funds in a 24-hour escrow hold.',
          'Anyone can submit Advice to any group in The Peace: majority agreement adds it to the Advice Book, while majority rejection moves it to Unapproved Advice where members can still vote it back to approve.',
          'Use the red Emergency SOS button in the top header anytime to lock GPS coordinates, post a priority red map pin, and alert eligible responders in your city.',
        ],
      },
    ],
    tipsAndSafeguards: [
      'Always use each section’s dedicated Guide button to jump directly to that section’s detailed workflows and optional explainer video.',
      'Check the "Guide Last Updated" and "Video Last Updated" timestamps at the top of each Guide tab to see what changed recently.',
      'Never share private passwords or sensitive documents publicly—use Private Messages for direct coordination and Report buttons for violations.',
    ],
  },

  map: {
    id: 'map',
    tabLabel: 'Front Map',
    sectionTitle: 'Front Map & Live Reality View',
    subtitle: 'Geolocated services, rooms, emergencies, active online work, and scope-based filtering on the world map.',
    overview:
      'The Front Map is Akrmna’s spatial command surface. Every verified post across News, Live Rooms, Services, Products, Jobs, Associations, Courts, Interests, Logistics, Healthcare, and Emergency SOS alerts can appear as a color-coded marker anchored to its real GPS coordinates and Area Scope (House, District, City, Country, or Global).',
    audienceAndAccess:
      'Guests can freely explore markers, inspect hover video/image cards, and read section details. Signed-in Google members can pin locations, track active online work hours, respond to Emergency SOS alerts, and relocate their own pins.',
    defaultGuideUpdatedAt: DEFAULT_GUIDE_BASELINE_ISO,
    keyHighlights: [
      {
        label: 'Area Scopes',
        detail: 'Every pin is scoped to House, District, City, Country, or Global so communities organize from the street level up.',
      },
      {
        label: 'Hover Media Preview',
        detail: 'Hovering any desktop pin renders its attached video frame first (or image preview fallback) with owner UIN and price.',
      },
      {
        label: 'Aligned Section Pin Dialog',
        detail: 'Creating a pin on the map opens the exact structured fields aligned with that section (Service, Room, News, Logistics, Health, or Active Work).',
      },
      {
        label: 'Emergency SOS Lock',
        detail: 'Triggering Emergency SOS locks your GPS coordinates, publishes a high-priority red pin, and notifies verified respondents in the same city.',
      },
    ],
    chapters: [
      {
        heading: '01. Browsing & Filtering Map Pins',
        summary: 'Use the collapsible Map Filters panel on the top-right to focus on what matters right now.',
        steps: [
          'Default view shows Rooms, News, and active Emergency alerts so immediate local activity is visible without clutter.',
          'Expand "More Map Filters" to filter by Pin Kind (Services, Products, Jobs, Associations, Courts, Interests, Logistics, Healthcare), 22 Economic Categories, Area Scope, Date Range, or Person.',
          'Click any marker to open its action card—join rooms, view owner profiles, confirm active work logs, or jump directly into the linked section.',
        ],
      },
      {
        heading: '02. Pinning Locations & Aligned Section Workflows',
        summary: 'Right-click anywhere on the map or click "Pin to Map" at the bottom-left to drop a marker at exact coordinates.',
        steps: [
          'Choose the exact Pin Kind (Service, Product, Job, Physical/Online Room, Entity, Court, Interest, Logistics, Health, or News).',
          'Fill in the aligned section metadata—such as room mode, 3-word active work service description, listing price in Karam, or duration.',
          'Use "Re-pin / Move" on any pin you own, then tap the new map coordinate to relocate it without losing linked history.',
        ],
      },
      {
        heading: '03. Pin Active Work & Emergency Response',
        summary: 'Log verified live work hours straight from the map or respond as an authorized Emergency Respondent.',
        steps: [
          'Click "Pin Active Work" to start a live work session defined by your 3-word service (<Scope> <Industry> <Action>), hourly appreciation, and computed availability score.',
          'Log daily hours directly on the Active Work pin, then tag real beneficiaries when completing work so they receive verification prompts.',
          'If an Emergency SOS pin appears in your city, eligible Peace/Health/Emergency respondents can claim response ownership directly from the pin dialog.',
        ],
      },
    ],
    tipsAndSafeguards: [
      'Always verify your target Area Scope before pinning so neighbors in your House, District, or City receive relevant updates.',
      'Pinned News and Emergency reports sync bidirectionally with the News Feed so moderation or deletion removes both together.',
      'Unverified or guest accounts cannot drop pins or submit work logs; sign in with Google first.',
    ],
  },

  news: {
    id: 'news',
    tabLabel: 'News Feed',
    sectionTitle: 'Akrmna News Feed & Civic Journalism',
    subtitle: 'Map-synced community journalism, emergency dispatches, judicial law references, and ranked verification.',
    overview:
      'The News Feed captures live public reporting across all five geographical scopes. Every post supports structured text, video, images, documents, and web links, and automatically syncs with the Front Map when location-tagged so readers see both the narrative and where it happened.',
    audienceAndAccess:
      'Guests may browse both Recent and Popular feeds, read comments, and inspect attached Peace Law citations or judicial rulings. Signed-in members can publish reports, attach multimedia evidence, vote, and comment.',
    defaultGuideUpdatedAt: DEFAULT_GUIDE_BASELINE_ISO,
    keyHighlights: [
      {
        label: 'Dual Ranking',
        detail: 'Switch between New (Recent Rank) for chronological dispatches and Popular for community-vetted priority stories.',
      },
      {
        label: 'Judicial & Law Linking',
        detail: 'Cite Peace Laws or attach court rulings directly inside news threads so civic accountability stays transparent.',
      },
      {
        label: 'Category & Scope Tagging',
        detail: 'Classify posts under any of the 22 Akrmna Economic Categories and scopes from House up to Global.',
      },
    ],
    chapters: [
      {
        heading: '01. Publishing Map-Synced Reports',
        summary: 'Share verified community news or emergency updates with optional multimedia proof.',
        steps: [
          'Click "Publish News / Emergency" and select whether the post is a standard News report or an urgent Emergency dispatch.',
          'Choose the Area Scope, category, title, narrative text, and attach optional Video, Image, Document, or Link URLs.',
          'When published, Akrmna syncs a corresponding News or Emergency pin to the Front Map and notifies tagged UINs.',
        ],
      },
      {
        heading: '02. Participating, Voting & Citing Laws',
        summary: 'Engage constructively on reports with evidence-backed comments and votes.',
        steps: [
          'Like or dislike posts based on accuracy and civic value; click the author’s name or avatar anytime to inspect their profile.',
          'Add comments or nested replies with supporting video, image, or document URLs.',
          'Use "Cite Peace Law" or review attached Judicial Rulings to ground public debate in documented rules.',
        ],
      },
    ],
    tipsAndSafeguards: [
      'All edited posts preserve an immutable Edit Log showing previous text and editor timestamps.',
      'Misleading or abusive reports can be flagged via the Report button for immediate Admin Panel review.',
    ],
  },

  schedule: {
    id: 'schedule',
    tabLabel: 'Schedule & Rooms',
    sectionTitle: 'Personal Schedule, Mastery & Live Video Rooms',
    subtitle: 'Weekly mastery planning, Complete Life Tiers, and moderated Public or Private multi-speaker rooms.',
    overview:
      'Schedule & Rooms combines personal time discipline with live community coordination. Organize your weekly schedule across 8 Mastery Categories, track Mastery & Leadership hours toward certificates, and host or join Public or Private Live Video Rooms with host-controlled speaker moderation.',
    audienceAndAccess:
      'Everyone can browse public rooms and inspect schedule structures. Signed-in members customize and save their personal weekly schedule to the cloud, raise hands in rooms, vote for room leaders, and request access to Private rooms.',
    defaultGuideUpdatedAt: '2026-12-28T14:30:00.000Z',
    keyHighlights: [
      {
        label: 'Public vs. Private Rooms',
        detail: 'Hosts set rooms to Public (open entry) or Private (join only via explicit host invitation or approved Join Request).',
      },
      {
        label: 'Speaker Moderation & Auto-Hidden Video',
        detail: 'Attendees raise their hand to speak; the host or leader grants or mutes the mic for one or multiple active speakers at once. Non-speakers stay hidden on camera until granted the floor.',
      },
      {
        label: '8 Mastery Categories',
        detail: 'Track hours across Mental, Physical, Social, Economic, Technical, Creative, Civic, and Spiritual/Reflective mastery.',
      },
      {
        label: '24-Hour Recording Retention',
        detail: 'Room recordings and chat workflows are governed by room leader moderation and retention limits.',
      },
    ],
    chapters: [
      {
        heading: '01. Structuring Your Weekly Schedule & Mastery',
        summary: 'Design your ideal weekly cadence and see daily hours aligned with the 22-Category Basket.',
        steps: [
          'Click any day block or the schedule title to customize your workdays, focus blocks, and Friday rest/review schedule.',
          'Scroll to the Yearly Schedule (12 → 1) to view Hijri and Gregorian months, events, vacations, and seasons—your current Hijri month (green) and current Gregorian month (gold) are highlighted automatically. Click Edit to modify any month, use Download PNG or Download CSV to save a copy, or share it directly with its Share Card link.',
          'Switch to the "Mastery & Certificates" tab to inspect hours logged across the 8 Mastery Categories and Complete Life Tiers.',
          'Use "Print Schedule" for a clean paper sheet or reset to defaults anytime.',
        ],
      },
      {
        heading: '02. Creating & Securing Group Rooms (Public or Private)',
        summary: 'Launch online WebRTC video rooms or coordinate physical in-person meetups.',
        steps: [
          'Click "Create Room", choose Online or Physical mode, Area Scope, and visibility (Public or Private).',
          'For Private rooms, invite specific UINs directly or approve/decline incoming Join Requests from the host moderation bar.',
          'Participants inside the room can view linked listings, participate in polls, chat, and cast votes for room leadership.',
        ],
      },
      {
        heading: '03. Hand Raising & Multi-Speaker Video Moderation',
        summary: 'Keep large discussions orderly by granting microphones only to selected speakers.',
        steps: [
          'Listeners click "Raise Hand" to enter the speaker queue.',
          'The Host or elected Room Leader sees the raised-hand queue and can toggle one or multiple simultaneous active speakers ("Give Mic" / "Mute Mic").',
          'Only users currently marked as active speakers broadcast visible video tiles—all muted attendees have their video hidden automatically until invited to speak.',
        ],
      },
    ],
    tipsAndSafeguards: [
      'Private room join requests and chat streams are strictly scoped in Firestore rules to approved members and invited UIDs.',
      'Room leadership changes democratically when attendees vote in the Room Leadership poll.',
    ],
  },

  peace: {
    id: 'peace',
    tabLabel: 'The Peace',
    sectionTitle: 'The Peace — 5-Level Civic Governance & Law',
    subtitle: 'House, District, City, National, and Global governance with hierarchy leader posting, candidate videos, elections, related-area Court benches, and Peace Forces.',
    overview:
      'The Peace is Akrmna’s structured civic governance framework spanning five nested geographical tiers: House (Family/Street), District, City, National (Country), and Global. It separates official executive posting authority from universal member participation—members vote, submit and update candidacy videos, debate laws, and comment on leader posts—while every group’s Peace Court is formed by its elected Group Leader together with the elected Leaders of the immediate lower groups from that exact related area.',
    audienceAndAccess:
      'Guests can inspect every level’s laws, records, candidates, Court benches, and Peace Forces. Signed-in verified members can vote in elections, post/update candidacy videos, comment on leader posts, join Peace Force tasks, and propose opinions in the Decision Ledger.',
    defaultGuideUpdatedAt: '2026-12-28T14:30:00.000Z',
    keyHighlights: [
      {
        label: 'Strict Hierarchy Posting Authority',
        detail: 'Only elected/designated leaders post official directives: Global Leader posts in any tier; National Leader in National, City, District, and House; City Leader in City, District, and House; District Leader in District and House; House Leader in House.',
      },
      {
        label: 'Related-Area Group Court Bench',
        detail: 'Each group’s Court is formed by that group’s elected Leader plus every elected Leader of the immediate lower sub-groups strictly within the same related area (Global = Global Leader + National Leaders; National = Country Leader + City Leaders in that country; City = City Leader + District Leaders in that city; District = District Leader + Family/House Leaders in that district).',
      },
      {
        label: 'Member Voting, Candidacy Videos & Comments',
        detail: 'Every group member can vote, publish or update their own candidacy pitch video, and comment or reply inside leader posts.',
      },
      {
        label: 'Open Advice & Advice Book',
        detail: 'Anyone can give advice to any group regardless of leadership or residency. Majority agreement places it in the Advice Book; majority rejection moves it to Unapproved Advice, where people can still vote it back to approve.',
      },
      {
        label: 'Peace Forces & Courts',
        detail: 'Apply to serve in Peace Forces, verify GPS residency, accept community safety tasks for verified Karam rewards, and follow Court bench rulings.',
      },
    ],
    chapters: [
      {
        heading: '01. Navigating the 5 Governance Levels',
        summary: 'Select House, District, City, National, or Global from the level switcher at the top.',
        steps: [
          'Verify your GPS Residency when voting or applying for local leadership so your District and City alignment is recorded.',
          'Review active directives, Peace Laws, Court cases, Commands, and Advice Book entries published for your chosen tier—anyone can submit Advice to any group, and majority-rejected items sit in Unapproved Advice where members can vote them back to approve.',
          'Read and respond inside comment threads under any leader post using text, video, image, or document links.',
        ],
      },
      {
        heading: '02. How Group Courts Are Formed (Related Area)',
        summary: 'Shared judicial oversight combining each group leader with lower-tier elected leaders from the same area.',
        steps: [
          'Every group’s Court Bench automatically includes the top-voted elected Group Leader for that scope and area alongside the top-voted elected Leaders of all immediate lower sub-groups belonging strictly inside that area.',
          'Leaders from unrelated countries, cities, or districts never sit on another area’s Court Bench—geographic containment is enforced on every level.',
          'Any authorized bench member on that related-area Court (as well as Admin) can deliver Court Rulings recorded with their exact leadership seat and synced back to escalated News posts.',
        ],
      },
      {
        heading: '03. Running for Leader & Updating Your Candidacy Video',
        summary: 'Present your vision transparently to voters at your chosen tier.',
        steps: [
          'Click "Run for Leader & Video" on your desired governance level and submit your pitch statement plus candidacy video URL.',
          'Return anytime while listed as a candidate and click "Add / Update Candidacy Video" to refresh your pitch or video URL.',
          'Voters inspect candidate videos directly inline and cast their vote; vote counts update the active leader and Court Bench automatically.',
        ],
      },
      {
        heading: '04. Peace Forces & Public Decision Ledger',
        summary: 'Coordinate verified civic security operations and community policy decisions.',
        steps: [
          'Browse open Peace Force tasks, apply to join a Force unit, and submit task completion reports for Karam rewards.',
          'Use the Platform/Peace Decision Ledger to submit Questions, Problems, Solutions, or Suggestions and vote on community opinions.',
        ],
      },
    ],
    tipsAndSafeguards: [
      'Firestore security rules prevent candidates from tampering with other candidates’ votes or non-leaders from forging leader records.',
      'Higher-tier leaders inherit posting authority downward strictly according to the verified hierarchy, while Court Benches draw lower-group leaders strictly from the matching related area.',
    ],
  },

  networking: {
    id: 'networking',
    tabLabel: 'Networking',
    sectionTitle: 'Interest Network, Deal Lifecycle & Service Logs',
    subtitle: 'Connect around shared goals, negotiate terms privately, log verified work with the Karam Equation, and inspect member profiles.',
    overview:
      'Networking & Community lets members publish Interest Posts ("I am" / "Looking for"), negotiate offers step by step, and log verified work Recognitions that mint Karam through the Akrmna Service Log Equation with immediate release on confirmation and Admin alerts for flagged logs.',
    audienceAndAccess:
      'Guests can browse public interest posts and recognitions. Signed-in members can publish interest posts, send deal responses, negotiate in threaded messages, log service recognitions, and click any member’s name or avatar to inspect their full profile and resume.',
    defaultGuideUpdatedAt: '2026-12-28T14:30:00.000Z',
    keyHighlights: [
      {
        label: 'Shareable Member Profiles & Active Looking-For Feed',
        detail: 'Click any user’s name or avatar across the platform—or open a shared ?profile= link—to view their Profile front tab displaying their live Interest Network posts ("I’m" / "Looking For") and copyable Share Profile link.',
      },
      {
        label: 'Karam Service Log Equation',
        detail: 'Karam Earned = (Work Hours × Appreciation [1–10]) ÷ Availability [1–10], capped at 12 hours per single service log.',
      },
      {
        label: 'Anti-Cheat & Admin Alerts',
        detail: 'Service recognitions require third-party or beneficiary confirmation and release immediately once confirmed—flagged logs notify Admin for optional review instead of being held in escrow.',
      },
      {
        label: 'Negotiation Lifecycle',
        detail: 'Track Sent and Received responses from initial pitch through counter-offers, agreement, or cancellation.',
      },
    ],
    chapters: [
      {
        heading: '01. Publishing & Responding to Interest Posts',
        summary: 'Broadcast skills, partnerships, mentorship, or project needs.',
        steps: [
          'Open the "Interests Feed" tab and click "Create Interest Post" specifying Category, Scope, "I am", "Looking for", and optional Karam price.',
          'Browse matches and click "Respond / Offer" on any card; track incoming offers in "Received" and outgoing offers in "Sent".',
          'Negotiate terms in the response thread until both sides confirm.',
        ],
      },
      {
        heading: '02. Logging Work & Earning Verified Karam',
        summary: 'Turn real community work into verified Karam using the Service Log Matcher.',
        steps: [
          'Switch to the "Recognitions" tab and enter a structured 3-word service (<Scope> <Industry> <Action>) plus work hours (≤12h) and Appreciation score (1–10).',
          'Akrmna automatically computes the local Availability score (1–10) by scanning active providers in your scope and industry.',
          'Tagged verifiers vote Confirm or Deny; once authenticated, claim your Karam immediately into spendable balance (flagged logs notify Admin for optional review without an escrow hold).',
        ],
      },
    ],
    tipsAndSafeguards: [
      'Self-dealing and repeat-pair inflation are flagged automatically by the Anti-Cheat engine for Admin audit.',
      'Trial credit remains non-transferable until verified and graduated by an authorized Admin.',
    ],
  },

  education: {
    id: 'education',
    tabLabel: 'Education',
    sectionTitle: 'Education & Tree of Knowledge',
    subtitle: 'Structured multi-step lessons mapped to Reality → Subjects → Categories → Things, plus evidence debates and verified certificates.',
    overview:
      'Education organizes human knowledge as a navigable Reality Tree—comparing Everybody’s Reality with My Personal Reality. Creators publish multi-step lessons with media at every step, learners track step completion toward official certificates, and peers challenge or defend concepts in evidence-backed debates.',
    audienceAndAccess:
      'Guests can browse all published Knowledge Tree lessons, view multi-step content, and read evidence debates. Signed-in members can publish multi-step lessons, enroll, mark steps complete, participate in debates, and generate printable Certificates.',
    defaultGuideUpdatedAt: DEFAULT_GUIDE_BASELINE_ISO,
    keyHighlights: [
      {
        label: 'Multi-Step Lesson Builder',
        detail: 'Add as many ordered learning steps as needed when publishing a lesson—each with its own title, explanation, and optional Video, Image, Document, or Web link.',
      },
      {
        label: 'Personal vs. Shared Reality Tree',
        detail: 'Explore global peer-reviewed branches or curate and practice your own personal Knowledge Tree path.',
      },
      {
        label: 'Evidence-Backed Debates',
        detail: 'Attach verifiable citations, videos, or documents inside lesson debate threads to refine accuracy over time.',
      },
      {
        label: 'Verifiable Certificates',
        detail: 'Complete lesson requirements to earn a dated Akrmna Certificate with a unique verification seal and print preview.',
      },
    ],
    chapters: [
      {
        heading: '01. Navigating the Knowledge Tree & Enrolling',
        summary: 'Filter lessons by Reality branch, Subject, Category, Thing, and Name.',
        steps: [
          'Use "Everybody’s Reality" to browse shared public lessons or "My Personal Reality" for your enrolled curriculum.',
          'Select any lesson node to read its overview, inspect all sequential steps, and watch embedded lesson videos.',
          'Check off each completed step; your completion bar updates live under "My Learning Progress".',
        ],
      },
      {
        heading: '02. Publishing a Multi-Step Lesson',
        summary: 'Share structured expertise step by step.',
        steps: [
          'Click "Publish Knowledge Lesson" and enter the Knowledge Tree placement (Subject, Category, Thing, Name) and summary.',
          'Use the Step Builder to add multiple steps in order—click "+ Add Step" as many times as needed, reorder steps up/down, and attach per-step media.',
          'Publish live; learners can immediately enroll, verify, and debate your lesson.',
        ],
      },
    ],
    tipsAndSafeguards: [
      'Certificate issuance records exact completion date and lesson ID inside your private profile record.',
      'Debate challenges help surface errors constructively without deleting the original educational record.',
    ],
  },

  technology: {
    id: 'technology',
    tabLabel: 'Technology',
    sectionTitle: 'AI Ecosystem, Physical Engineering & Patents',
    subtitle: 'Universal AI Functions, Automated Object Lifecycle (AOL), certified Physical Engineering blueprints, and Non-Exclusive 20% Profit-Share patents.',
    overview:
      'Technology & Engineering bridges software capabilities with physical manufacturing. It houses the Universal AI Function Store, Automated Object Lifecycle (AOL) device workflows, and certified Physical Engineering blueprints with escrow orders and automated internal patent checks.',
    audienceAndAccess:
      'Guests can browse AI Functions, Physical Engineering blueprints, and AOL device specs. Signed-in members can publish AI Functions or hardware blueprints (with automatic internal non-exclusive 20% profit-share checking) and place escrowed engineering orders.',
    defaultGuideUpdatedAt: '2026-12-28T14:30:00.000Z',
    keyHighlights: [
      {
        label: 'Certified Physical Engineering Blueprints',
        detail: 'Publish structured hardware and fabrication blueprints with measurements, tools, materials, safety warnings, costs, and supplier links. Buyers unlock full steps after escrow fulfillment confirmation.',
      },
      {
        label: 'Non-Exclusive 20% Profit-Share Patent Check',
        detail: 'Every blueprint automatically runs an internal Akrmna patent check on save: patents are non-exclusive profit-share records only — anyone may still build or commercialize the idea, routing 20% of commercial net profit to the registered owner.',
      },
      {
        label: 'Engineering Escrow Orders',
        detail: 'Buyers fund hardware/blueprint orders into escrow; engineers mark delivery and buyers confirm fulfillment before funds release.',
      },
      {
        label: 'AI Function Layer & AOL',
        detail: 'Connect physical devices through the Akrmna Operating Layer and execute reusable AI Functions across workflows.',
      },
    ],
    chapters: [
      {
        heading: '01. Publishing a Physical Engineering Blueprint',
        summary: 'Document any hardware project with clear build stages, tooling, and pricing.',
        steps: [
          'Open "Physical Engineering" and click "AI Build Guide" to generate a multi-step blueprint with parts, supplier links, YouTube tutorials, costs calculated from the current live Karam value (with USD equivalents), and an internal patent check using free Google AI (gemini-helium), or click "Publish Blueprint" to write one manually.',
          'Before or after publishing, the publisher can edit the blueprint info, service locations, Step Guide/Hire/Product prices (showing live USD equivalents), and every build guide stage (instructions, measurements, tools, materials, warnings, costs in Karam/USD, shopping links, and YouTube links).',
          'On save, the platform automatically runs an internal non-exclusive 20% profit-share patent check against Akrmna records.',
        ],
      },
      {
        heading: '02. Non-Exclusive Profit-Share Patent Check (20% of Net Profit)',
        summary: 'Automated internal profit-share attribution — never exclusive rights or blocking ownership.',
        steps: [
          'Patents inside Akrmna are strictly NON-EXCLUSIVE profit-share records: anyone may still build, use, or commercialize the idea.',
          'The platform automatically checks internal Akrmna records on save/publish. If it matches an existing registered patent, 20% of commercial net profit goes to that owner; otherwise publishing registers your non-exclusive 20% profit-share claim.',
        ],
      },
      {
        heading: '03. AI Function Store & AOL Device Workflows',
        summary: 'Publish or run modular AI capabilities and device automations.',
        steps: [
          'In "AI Section", test or publish AI Functions with transparent fee splits.',
          'Use AOL to bind registered devices into repeatable multi-step automation runs.',
        ],
      },
    ],
    tipsAndSafeguards: [
      'Full blueprint steps, measurements, and tooling stay locked until order fulfillment confirmation protects both buyer and engineer.',
      'Engineering orders follow strict Firestore state transitions: EscrowedPendingFulfillment → DeliveredAwaitingConfirmation → FulfillmentConfirmed.',
    ],
  },

  health: {
    id: 'health',
    tabLabel: 'Healthcare',
    sectionTitle: 'Healthcare, Treatment Guides & Certified Doctors',
    subtitle: 'Peer-reviewed multi-step treatment guides, personal healthcare library, Admin-verified doctors, and live consultations.',
    overview:
      'Healthcare & Wellness connects patients with structured treatment protocols and verified physicians. Doctors apply with medical board license numbers and registry documents, which must be reviewed and approved by the Platform Admin before the doctor can consult patients for Karam fees.',
    audienceAndAccess:
      'Guests can read public peer-reviewed treatment guides and browse approved doctor directories. Signed-in members can save guides to their personal healthcare profile, vote on guide helpfulness, book consultations with approved doctors, and chat inside active bookings.',
    defaultGuideUpdatedAt: DEFAULT_GUIDE_BASELINE_ISO,
    keyHighlights: [
      {
        label: 'Admin-Approved Doctor Credentials',
        detail: 'Physicians cannot self-approve. Medical board license numbers and registry URLs are reviewed and verified in the Admin Panel before booking opens.',
      },
      {
        label: 'Step-by-Step Treatment Guides',
        detail: 'Every treatment guide breaks care into clear ordered steps with dosage/measurement notes, warnings, and attached media.',
      },
      {
        label: 'Private Saved Healthcare Profile',
        detail: 'Bookmark any guide to your personal healthcare profile for quick offline-friendly reference.',
      },
    ],
    chapters: [
      {
        heading: '01. Exploring & Saving Treatment Guides',
        summary: 'Find structured wellness protocols and save what applies to you.',
        steps: [
          'Search guides by condition name or review peer upvotes and doctor attribution.',
          'Open any guide to read sequential steps, measurements, and safety warnings.',
          'Click "Save to Healthcare Profile" to store it under your "My Healthcare Profile" tab.',
        ],
      },
      {
        heading: '02. Applying as a Doctor or Booking Consultations',
        summary: 'Verified credential workflow for medical providers and patients.',
        steps: [
          'To practice as a doctor, submit your specialty, license number, licensing authority, and registry proof document URL in the Doctor Profile form.',
          'Once Admin approves your license, members can book consultation slots and exchange clinical notes in the private booking chat.',
        ],
      },
    ],
    tipsAndSafeguards: [
      'Firestore security rules explicitly block users from modifying their own doctor verificationStatus.',
      'Guides are educational references; consult a verified licensed doctor for emergency or acute medical care.',
    ],
  },

  associations: {
    id: 'associations',
    tabLabel: 'Associations',
    sectionTitle: 'Associations (BIN), Projects & Investments',
    subtitle: 'Organizational BIN accounts for Govern, Educate, Work, and Social entities with democratic leadership, projects, and automated profit splits.',
    overview:
      'Associations let groups operate under an organizational Business Identification Number (BIN) separate from personal UINs. Entities organize teams into Staff Leaders and Employees, elect leaders democratically, run multi-function Project Guides, raise investor capital with auto-closing fundraising goals, and distribute net profits fairly (after 20% Patent Royalty if applicable).',
    audienceAndAccess:
      'Guests can inspect public associations, project functions, and open investment requests. Signed-in members can request to join associations, vote in leader elections, invest Karam in open projects, and participate in investor polls.',
    defaultGuideUpdatedAt: DEFAULT_GUIDE_BASELINE_ISO,
    keyHighlights: [
      {
        label: 'BIN Permissions & Roles',
        detail: 'Creators and Leaders grant granular BIN permissions and designate Staff Leaders vs. Staff Employees for salary/profit distribution.',
      },
      {
        label: 'Auto-Closing Investment Rounds',
        detail: 'Set a Karam fundraising goal and Investor Share %; once raised Karam hits the goal, the round closes automatically.',
      },
      {
        label: 'Waterfall Profit Distribution',
        detail: 'Net income distributes across Project Costs, 20% Patent Royalty (if patented), Investors Pool, Development Sustainability reserve, Staff Leaders, and Staff Employees.',
      },
    ],
    chapters: [
      {
        heading: '01. Launching & Governing an Association',
        summary: 'Form an entity and organize geographical scopes.',
        steps: [
          'Create an Association under Govern, Educate, Work, or Social category and anchor its GPS coordinates.',
          'Approve incoming membership requests, assign Staff roles, and configure BIN permissions for trusted managers.',
          'Members vote anytime in the Leader Election panel to keep leadership accountable.',
        ],
      },
      {
        heading: '02. Projects, Guides & Investor Fundraising',
        summary: 'Structure operational functions and raise community capital.',
        steps: [
          'Add Projects with Functions and Execution Guides containing costed steps and completion logs.',
          'Launch an Investment Request with goal amount, investor share percentage, pitch video, and financial study link.',
          'Execute Profit Distribution once revenue arrives to allocate every stakeholder’s exact share transparently.',
        ],
      },
    ],
    tipsAndSafeguards: [
      'Firestore rules protect association creatorUid integrity and lock sensitive BIN permission edits to creators and elected leaders.',
      'Investors gain access to Investor Polls and Private Leader Chat for transparent oversight.',
    ],
  },

  marketplace: {
    id: 'marketplace',
    tabLabel: 'Marketplace',
    sectionTitle: 'Marketplace, Patents, Jobs & Logistics',
    subtitle: '22-category Services, Products, and Job Offers with stock choices, 20% patent checks, installment/subscription models, and delivery couriers.',
    overview:
      'Marketplace & Logistics powers peer-to-peer and association commerce across all 22 economic categories. Listings support product variants/inventory, job applications with qualification links, automatic patent checks (20% royalty), One-Time/Installment/Subscription payment models, and tracked delivery orders.',
    audienceAndAccess:
      'Guests can browse Supply, Demand, Job Offers, and Logistics providers. Signed-in members can publish listings, apply to jobs, order products/services using UIN or Association BIN accounts, and track courier deliveries.',
    defaultGuideUpdatedAt: DEFAULT_GUIDE_BASELINE_ISO,
    keyHighlights: [
      {
        label: 'Supply, Demand & Jobs',
        detail: 'Post ServiceSupply, ServiceDemand, ProductSupply, ProductDemand, JobOffer, or JobDemand with optional stock choices.',
      },
      {
        label: 'Versioned Inspection Log',
        detail: 'Editing a listing after deals are made preserves previous versions and deal counts in the public Inspection Log.',
      },
      {
        label: '20% Patent Royalty Enforcement',
        detail: 'Commercial products checked for patent status automatically reflect the 20% net profit royalty allocation.',
      },
      {
        label: 'Tracked Logistics Couriers',
        detail: 'Pair Marketplace orders with scoped Logistics Providers and follow delivery milestones.',
      },
    ],
    chapters: [
      {
        heading: '01. Listing Services, Products & Jobs',
        summary: 'Configure pricing, inventory variants, and payment schedules.',
        steps: [
          'Click "Create Listing", pick listing type, economic category, Area Scope, and price in Karam.',
          'Optionally add product Choices with per-choice quantities, select Payment Model (OneTime, Installments, or Subscription), and attach media.',
          'If posting a Job Offer, include qualification requirements and recommended Education course links; review applicants under "Job Applicants".',
        ],
      },
      {
        heading: '02. Purchasing & Logistics Fulfillment',
        summary: 'Buy safely with inspection logs and tracked delivery.',
        steps: [
          'Inspect a listing’s historical versions and deal count before ordering.',
          'Select quantity/choice, pay with Karam, and monitor fulfillment inside the "Orders & Delivery" tab.',
        ],
      },
    ],
    tipsAndSafeguards: [
      'Always verify seller UIN or Association BIN identity and review the Inspection Log before large orders.',
      'Patented commercial goods transparently display the patent holder receiving 20% of net profit.',
    ],
  },

  bank: {
    id: 'bank',
    tabLabel: 'Bank & Pay',
    sectionTitle: 'Akrmna Bank, Karam Generation & Akrmna Pay',
    subtitle: 'How Karam is generated (Proof-of-Service equation, 1–10 scales, verification & immediate claim with admin alerts), 22-category basket, P2P Escrow, Printed Karam, UIN-locked Pay Links (Options 1–5), and UIN/PID/PN/TID checkout.',
    overview:
      'Akrmna Bank anchors the entire Karam currency system. Unlike fiat money printed by central banks, new Karam is only generated through verified human service using the Proof-of-Service Equation: Karam = Work Hours (capped at 12h/day) × Appreciation Score (1–10) ÷ Matched Availability Score (1–10). By default, 1 Karam equals $16 USD and the monthly living basket spans 22 essential categories totaling 88 Karam/month (matching 4h × 5 ÷ 5 = 4 K/day across 22 workdays). Beyond minting and claiming earned Karam, Akrmna Bank hosts P2P Karam ⇄ Fiat trading, Wealth Successors, Akrmna Pay (Options 1–6), UIN-locked Pay Links with Reference Numbers (TIDs), and embeddable widgets.',
    audienceAndAccess:
      'Guests can inspect the Proof-of-Service equation, 22-Category Living Basket, exchange rates, widget integration guides, and preview any locked Pay Link before signing in. Signed-in members submit service logs, confirm tagged verifications, claim verified Karam immediately (flagged logs notify Admin without holding funds in escrow), trade on P2P Escrow, register PIDs/PNs, create and revoke UIN-locked Pay Links for Options 1–5, pay via Options 1–5, issue/redeem Option 6 Printed Karam, and configure Wealth Successors.',
    defaultGuideUpdatedAt: '2026-12-28T14:30:00.000Z',
    keyHighlights: [
      {
        label: 'How Karam Is Generated (Proof-of-Service Equation)',
        detail: 'Karam = Verified Work Hours (≤12h/day) × Appreciation (1–10) ÷ Matched Availability (1–10). Scarcity rewards higher output when fewer providers exist locally (Availability 1–4) and lowers output when widely supplied (Availability 5–10).',
      },
      {
        label: '3-Stage Minting Lifecycle (Unverified → Authenticated → Credited)',
        detail: 'Submitted service logs enter Unverified Karam (non-spendable) and stay until confirmed or denied. Once independent tagged verifiers confirm (self-confirmation is blocked), Karam releases immediately to your Spendable Balance—flagged logs simply notify Admin for optional review.',
      },
      {
        label: 'Peace Force Rewards & 100 K Locked Trial Credit',
        detail: 'Verified Peace Force civic missions issue task Karam rewards directly via claim receipts. New Google sign-ins also start with 100 non-transferable Trial Karam (usable only for platform fees like certificates, room ad unlocks, and schedule exports) until an Admin graduates your account.',
      },
      {
        label: 'UIN · PID · PN · TID Architecture & Options 1–6',
        detail: 'UIN identifies each account; PID identifies a platform under an owner UIN; PN identifies a product under PID + Receiver UIN; TID is the unique payment reference number issued across Options 1–5 and Option 6 SHA-256 Printed Karam vouchers.',
      },
      {
        label: 'UIN-Locked Pay Links (Options 1–5) & Widget Buttons',
        detail: 'Generate immutable, shareable payment links and embeddable button HTML locked strictly to your issuer UIN and chosen payment option (Options 1–5). Opening a link routes payers straight to that exact option, disables option switching, and records every paid TID reference number live beneath the link.',
      },
      {
        label: 'Zero-Sum Circulation vs. Minting',
        detail: 'Only Proof-of-Service logs and verified Peace Force rewards mint new Karam. P2P Fiat Escrow, Marketplace orders, Association profit splits, Akrmna Pay (Options 1–5), and Printed Karam (Option 6) circulate existing Verified Spendable Karam.',
      },
    ],
    chapters: [
      {
        heading: '01. How Karam Is Generated (Equation, 1–10 Scales & Instant Claim Lifecycle)',
        summary: 'Understand the exact math, verifier requirements, and immediate claim workflow that mint new Karam.',
        steps: [
          'Build a 3-Word Service Description (<Scope> <Industry> <Action>, e.g., "City Medical Nursing") in Bank → "Service Log Equation & Authentication" (or from the Map / Networking log panels). Akrmna expands meaning synonyms against real local providers to compute Availability (1–10): 1–4 when only one person/entity serves that scope (Global, Country, City, District), 5–8 when many serve it regionally, 9 for single-provider household work, and 10 when everyone serves it.',
          'Select Verified Work Hours (capped at 12 hours per day) and your Appreciation Score (1–10), which automatically sets the required independent verifier: 10 Saved Many Lives (Area Leader) · 9 Saved a Person/Family Life (Tagged Person) · 8 Helped Person/Family Life for Best (Tagged Person) · 7 Helped an Entity (Entity Leader) · 6 Helped a Person Work (Tagged Person) · 5 Saved My Family Life (Family Majority) · 4 Improved My Family Life (Family Majority) · 3 Worked for My Family (Family Majority) · 2 Sick/Unable to Work (Certified Doctor) · 1 No Work Available (Tags City Entities in help-request mode and mints 0 Karam).',
          'Submit the log (Target UIN is optional; even logging your own work requires the tagged verifier). Newly minted Karam lands in Unverified Karam—you cannot spend, trade, or transfer it yet.',
          'Once the tagged verifier(s) confirm ("Authenticated"), click "Claim Verified Karam" in your Authentication Logs (or allow automatic credit) to move the funds immediately into your Verified Spendable Balance—flagged logs notify Admin for optional review without any 24-hour escrow hold. Peace Force task rewards follow the same claim receipt path, whereas new accounts start with 100 Locked Trial Karam (fee-only credit) until Admin verification.',
        ],
      },
      {
        heading: '02. 22-Category Living Basket, 50% Ceiling & P2P Escrow',
        summary: 'Measure purchasing power, safeguard obligations, and trade Karam transparently.',
        steps: [
          'Check "Balance & Equation" to compare your Verified Spendable Karam, Unverified/Escrowed Karam, and Locked Trial credit against the 88 K/Month 22-Category Living Basket and the 50% monthly obligation safety ceiling.',
          'Use "P2P Exchange" to trade existing Verified Karam for fiat currency: seller Karam locks in escrow until the buyer attaches a payment invoice and the seller confirms release (or Admin resolves any dispute)—no new Karam is created in P2P trades.',
          'Set up "Wealth Successors" with percentage shares and inactivity threshold days so verified funds transfer safely if you are inactive.',
        ],
      },
      {
        heading: '03. Operating Akrmna Pay (Options 1–5, Locked Pay Links & Widgets)',
        summary: 'Accept or pay existing Verified Karam with UIN-locked links, exact option routing, and copyable TID reference numbers.',
        steps: [
          'Register a unique PID under your UIN in "Akrmna Pay (PID · PN · Print)" → "Options 1 & 2: PID & Products", then add PNs with unit price and limited or unlimited stock (Option 1), or authorize extra receiver UINs to register their own PNs (Option 2).',
          'Launch Subscription plans (Option 3) where subscribers see price, frequency, and next billing date and can cancel anytime before the next charge.',
          'Send direct P2P transfers with purpose notes (Option 4) or run Community Service open PIDs (Option 5) where Payment Status stays separate from Service Status: Receiver submits delivery → Sender examines & confirms → Refund examination unlocks only after confirmation.',
          'Open "Pay Links (5 Options)" (or the bottom of "Embeddable Widgets") to generate a UIN-locked link for any of the 5 options: pick Option 1–5, attach the matching PID/PN, subscription plan, optional fixed amount, and label, then click Generate Locked Pay Link.',
          'Share the link or click "Copy Widget Code" to embed a locked payment button on any external website. When someone opens the link, Akrmna verifies the link record and takes them straight to that exact payment option with your issuer UIN locked and option switching disabled.',
          'After payment, the payer receives a prominent, copyable Payment Reference Number (TID) showing the option, issuer UIN, and link ID, and every paid TID appears live under the link in your Pay Links list (works on both AI Studio and static GitHub Pages deployments via Firestore). Click the trash icon to revoke any link you issued.',
        ],
      },
      {
        heading: '04. Self-Printing & Redeeming Printed Karam (Option 6)',
        summary: 'Convert spendable Karam into transferable single-use reference vouchers.',
        steps: [
          'Open "Option 6: Printed Karam", enter an amount within your Verified Spendable balance, and click Print Karam Voucher.',
          'Akrmna atomically deducts the amount and generates a single-use code (AKP-XXXX-XXXX-XXXX-XXXX); only its SHA-256 hash is stored on servers.',
          'Share or print the voucher slip. Any verified UIN (including the issuer) can paste the reference code to credit their spendable balance and permanently deactivate the code.',
        ],
      },
    ],
    tipsAndSafeguards: [
      'Self-confirmation is strictly blocked by server rules—only independent tagged persons, family majority, entity leaders, doctors, or area leaders can verify a service log.',
      'Unverified Karam and the 100 K Locked Trial credit cannot be transferred, traded on P2P Escrow, or printed as vouchers until verified/graduated and claimed.',
      'Locked Pay Links are immutable once created and verified against Firestore on open, so editing URL parameters cannot change the payment option, issuer UIN, PID/PN, plan, or fixed price. Revoked links block payment immediately.',
      'Save or print your Printed Karam voucher code immediately—plaintext codes are never stored in Firestore.',
      'External websites cannot forge PN prices or receiver splits; Akrmna Pay always re-verifies canonical Firestore records before executing a TID.',
    ],
  },

  travel: {
    id: 'travel',
    tabLabel: 'Travel',
    sectionTitle: 'The Travel — Requests & Special Travel Agency Associations',
    subtitle: 'Post travel requests with destination, budget, and dates; register special Travel Agency Associations; compare offers, unlock approved agency contact info, and record post-trip recognition.',
    overview:
      'The Travel connects travelers directly with registered Travel Agency Associations inside Akrmna. Any member can post a travel request specifying where they want to go, their budget, and their travel period. Any member can register a special Travel Agency Association to reply with tailored service proposals. Once the requester approves an offer, full agency contact details are revealed—and after the travel period ends, the requester submits Good or Bad recognition to the agency.',
    audienceAndAccess:
      'Guests can browse open travel requests and registered Travel Agency Associations. Signed-in members can post travel requests, register Travel Agency Associations, submit private offers (restricted to the requester and agency owner), approve offers to unlock agency contact details, message agencies privately, and record Good or Bad recognition after the travel period ends.',
    defaultGuideUpdatedAt: '2026-12-23T06:30:00.000Z',
    keyHighlights: [
      {
        label: 'Structured Travel Requests',
        detail: 'Specify origin, destination, traveler count, budget (Karam & optional USD estimate), travel start/end dates, and special requirements.',
      },
      {
        label: 'Special Travel Agency Associations',
        detail: 'Any member can register a Travel Agency Association pinned on the Front Map with full contact phone, email, office address, operating regions, and services offered.',
      },
      {
        label: 'Private Offers & Approval Contact Unlock',
        detail: 'Agency replies and quotes remain private between the requester and the agency. Accepting an offer marks it Approved and reveals the agency’s full contact information and itinerary commitment.',
      },
      {
        label: 'Post-Period Good / Bad Recognition',
        detail: 'After the travel period end date passes, the requester records Good or Bad recognition with a comment—linked directly to Akrmna’s recognition system.',
      },
    ],
    chapters: [
      {
        heading: '01. Posting a Travel Request',
        summary: 'Share where you are traveling, your budget, and your exact period so agencies can reply with matching plans.',
        steps: [
          'Open the "My Travel Requests" tab and click "New Travel Request".',
          'Enter Origin, Destination, Travelers Count, Budget in Karam (plus optional USD estimate), Start Date, End Date, and Requirements.',
          'Publish so registered Travel Agency Associations can submit tailored offers.',
        ],
      },
      {
        heading: '02. Registering a Travel Agency Association',
        summary: 'Launch a specialized Travel Agency entity in The Travel or inside Associations.',
        steps: [
          'Open the "Travel Agencies" tab and click "Register Travel Agency Association" (or create an Association with category "Travel Agency").',
          'Fill in Agency Name, Phone, Email, Office Address, Website/Link, Operating Regions, License Reference, and Services Offered.',
          'Once registered, your agency receives a BIN, pins onto the Front Map, and can reply to any open travel request.',
        ],
      },
      {
        heading: '03. Submitting Offers, Approving & Unlocking Contact Info',
        summary: 'Compare agency replies privately and accept the best match for your budget and period.',
        steps: [
          'Travel Agencies open any active request and submit a detailed offer covering all services provided for the stated budget and period.',
          'Requesters review private quotes inside "Agency Offers & Replies" or directly on their request card.',
          'Clicking "Accept Offer" marks the offer Approved (declining other pending quotes), reveals full agency contact information, and enables Direct Private Messaging.',
        ],
      },
      {
        heading: '04. Reporting Good or Bad Recognition After the Trip',
        summary: 'Build transparent accountability once the travel period concludes.',
        steps: [
          'After the travel period end date passes, the "Submit Service Recognition" form unlocks on the approved request.',
          'Select Good Recognition or Bad Recognition, explain how the agency fulfilled the agreed services, and submit.',
          'The report updates the request to Completed and records a real Akrmna recognition entry on the agency owner’s profile.',
        ],
      },
    ],
    tipsAndSafeguards: [
      'Unaccepted offers and agency quotes remain visible only to the requester and the submitting Travel Agency owner.',
      'Good or Bad recognition can only be recorded after the trip’s scheduled end date has passed to prevent premature ratings.',
      'Use Private Messages to coordinate documents and itineraries privately, and Mute/Unmute any user at any time.',
    ],
  },

  qa_services: {
    id: 'qa_services',
    tabLabel: 'QA & Services',
    sectionTitle: 'Akrmna Quality Assurance & Hands-On Services',
    subtitle: 'Interconnected Materials, Engineering, Programming, and Healthcare research library with pre-registered testing, Test Subject Applications, participation-only Karam rewards, 7-criterion Student Research Rewards, internal Akrmna Patent Checking, 20% Licensing Revenue, and Verifiable Certifications.',
    overview:
      'Quality Assurance & Hands-On Services combines a standardized practical knowledge base across Materials (19 fields), Engineering (18 fields), Programming (18 fields), and Healthcare (20 fields) with a real-world testing ledger, Test Subject Application & No-Exclusion accounting (with participation-only Karam rewards independent of test results), 7-criterion value-evaluated student research funding, strictly internal Akrmna Patent Registry originality checks, confidential pre-publication invention protection, contractual 20% commercial innovation royalties, and official verifiable Student Certificates.',
    audienceAndAccess:
      'Visitors and Guests can browse approved entries, verify AKR-CERT-... certificates, and audit test statistics and application counts cleanly. Signed-in users can apply as Test Subjects for open research studies, track documented application outcomes and participation-only Karam payouts, contribute missing research fields, submit inventions for internal Akrmna patent screening, issue/authorize commercial licensing agreements, earn 20% co-inventor royalties, and verify certificates.',
    defaultGuideUpdatedAt: '2026-12-23T06:30:00.000Z',
    keyHighlights: [
      {
        label: 'Four Standardized Category Schemas & Completeness Tracking',
        detail: 'Exact field blueprints for Materials (19 fields), Engineering (18 fields), Programming (18 fields), and Healthcare (20 fields) linked cleanly via immutable Source Numbers, plus an Incomplete filter highlighting entries ready for student contributions.',
      },
      {
        label: 'Test Subject Application System & No-Exclusion Accounting',
        detail: 'Every research entry supports "Apply as Test Subject" when open. Reviewers approve eligible candidates (issuing unique SUBJ-... IDs), reject ineligible applicants with mandatory documented reasons, track withdrawals, and display all 7 live application metrics.',
      },
      {
        label: 'Participation-Only Test Subject Karam Rewards & Healthcare Safeguards',
        detail: 'Administrators configure per-examination Karam reward amounts, partial completion %, and withdrawal % upfront. Rewards depend strictly on fulfilled participation—never on Positive results or favorable testimony—with Healthcare ethical review and isolated PII contact handling.',
      },
      {
        label: '7-Criterion Student Rewards, Non-Exclusive 20% Profit-Share Patents & Certificates',
        detail: 'Student research contributions are scored across 7 quality criteria separately from Test Subject rewards. Patents inside Akrmna are strictly NON-EXCLUSIVE 20% profit-share records (anyone may still build or sell them; only 20% of commercial net profit goes to the owner), checked automatically inside the platform across QA entries, non-confidential inventions, Physical Engineering, and Marketplace listings.',
      },
    ],
    chapters: [
      {
        heading: '01. Publishing & Cross-Linking Research Entries',
        summary: 'Document Materials, Engineering hardware, Programming software, and Healthcare protocols with connected Source Numbers.',
        steps: [
          'Click "New Research Entry", choose a category, assign a unique Source Number (e.g. SRC-MAT-002), and fill out the numbered specification fields including the Practical Implementation Video URL.',
          'Select related Source Numbers to connect dependent materials, devices, firmware, and medical protocols without duplicating records.',
          'Set your Added Value Score (1–10) to establish the Karam fee students contribute upon completing the entry, run an Internal Akrmna Patent Check, and Submit for Independent Review.',
        ],
      },
      {
        heading: '02. Pre-Registered Testing, Testimonies & Denominators',
        summary: 'Prevent survivorship bias by locking subject rosters before evaluation begins.',
        steps: [
          'Open any entry’s Section D (Quality Assurance), create a Testing Study with Methodology and Eligibility Criteria, and pre-register coded subjects (SUBJ-001, ...).',
          'Lock the Pre-Registration Roster before starting evaluation. Record individual Successful, Failed, Inconclusive, Incomplete, and Withdrawn outcomes alongside supporting proof URLs and testimonies.',
          'Once test results are published, numeric counts cannot be silently overwritten—Reviewer corrections create a documented entry in Revision History.',
        ],
      },
      {
        heading: '03. Student Research Contributions & 7-Criterion Karam Rewards',
        summary: 'Complete unfinished research fields, pass QA verification, and earn value-weighted Karam.',
        steps: [
          'Filter the Research Library by "Incomplete" to find open entries listing missing specification fields.',
          'Open the entry’s "Contributions & Karam" tab, submit missing explanations, practical instructions, references, or testing evidence with full contributor attribution.',
          'Once a QA Reviewer evaluates the 7 quality criteria (and any Practical Competency Exam), approved Karam is credited atomically to your UIN and tracked separately from Test Subject rewards.',
        ],
      },
      {
        heading: '04. Automated Non-Exclusive Profit-Share Patent Check (20%), Licensing & Certificates',
        summary: 'Automated internal screening for non-exclusive 20% profit-share (never exclusive or blocking), confidential pre-publication protection, and verifiable certificates.',
        steps: [
          'Saving any QA entry or invention automatically runs the internal Akrmna patent check across platform records — no external registries are queried.',
          'Registered Akrmna patents are non-exclusive: others can still build, use, or commercialize the work, sharing 20% of net profit with the registered co-inventors in Karam and USD.',
          'Inspect earned diplomas in the Certificates sub-tab or your Profile Research Dashboard, share your AKR-CERT-... verification link, and follow all 9 stages from Learn to Earn.',
        ],
      },
      {
        heading: '05. Test Subject Applications & No-Exclusion Accounting',
        summary: 'Apply transparently to participate in real-world studies while ensuring every application, rejection reason, and withdrawal remains accounted for.',
        steps: [
          'Click "Apply as Test Subject" on any entry with open enrollment to inspect study methodology, eligibility criteria, minimal contact needs, and pre-agreed Karam terms before consenting.',
          'Testers or QA Reviewers check eligibility in the Application Review Queue, approve candidates with unique coded IDs (SUBJ-...), or record a mandatory rejection reason.',
          'Monitor all 7 Application Dashboard metrics—Total, Pending, Approved, Rejected, Withdrawn, Registered Test Subjects, and Completed Tests—and withdraw cleanly if needed.',
        ],
      },
      {
        heading: '06. Participation-Only Test Subject Karam & Healthcare Safeguards',
        summary: 'Earn pre-agreed Karam for participation regardless of Positive, Negative, or Inconclusive test outcomes.',
        steps: [
          'Administrators set per-examination Base Participation Reward, Incomplete %, Withdrawal %, and Healthcare ethical influence review rules inside Admin Settings.',
          'Approved participants receive 100% of pre-agreed Karam for both Successful and Failed outcomes (and Inconclusive outcomes when participation requirements are fulfilled).',
          'Earned Test Subject Karam syncs atomically into your Akrmna Bank balance via Sync & Claim while remaining clearly separated from Researcher rewards in your Profile and Bank Ledger.',
        ],
      },
    ],
    tipsAndSafeguards: [
      'Success Rate = Successful ÷ (Successful + Failed) × 100 and is always presented alongside exact numerator/denominator counts and full Test Subject application accounting.',
      'Test Subject Karam is never tied to positive product outcomes or favorable testimonies, and Healthcare studies isolate personal contact data behind Tester/Reviewer access controls.',
      'All patent checks across QA, Physical Engineering, Marketplace, and Associations operate strictly internally inside Akrmna records—they do not query external patent offices or grant government patents.',
    ],
  },

  admin: {
    id: 'admin',
    tabLabel: 'Admin Panel',
    sectionTitle: 'Admin Panel & Platform Governance Controls',
    subtitle: 'Exchange rates, 22-category calibration, member/doctor verification, P2P dispute rulings, anti-cheat audits, announcements, recovery, and Guide Video management.',
    overview:
      'The Admin Panel is restricted to the authorized platform administrator (UIN-1) and governs system-wide economic parameters, safety moderation, credential approvals, version recovery, and this Akrmna Guide’s optional explainer videos and update timestamps.',
    audienceAndAccess:
      'Strictly restricted to verified Administrator Google accounts (amrelyon@gmail.com or appointed Admin UIDs). Non-admin members can read this Admin Guide tab to understand platform governance and transparency guarantees.',
    defaultGuideUpdatedAt: '2026-12-28T14:30:00.000Z',
    keyHighlights: [
      {
        label: '22-Category Basket & Exchange Calibration',
        detail: 'Adjust Karam-to-USD, USD-to-SAR, fee percentages, and feasible work parameters—changes sync live across Akrmna Bank.',
      },
      {
        label: 'Trust & Moderation Queues',
        detail: 'Approve/reject Doctor medical board licenses, graduate trial credits, settle P2P fraud disputes from escrow evidence, and audit flagged Service Logs.',
      },
      {
        label: 'Guide & Explainer Video Manager',
        detail: 'Add or update an optional explainer video for any of the 15 section guide tabs (including General Guide), add addendum notes, and track independent Guide vs. Video last-update timestamps.',
      },
      {
        label: 'Mock Data Toggle & Single Previous-Version Recovery',
        detail: 'Cleanly remove or restore demo data and create/restore single previous-version snapshots.',
      },
    ],
    chapters: [
      {
        heading: '01. Managing Section Guides & Explainer Videos',
        summary: 'Keep onboarding fresh with per-section videos and transparent timestamps.',
        steps: [
          'Scroll to "Akrmna Guide & Explainer Videos" inside the Admin Panel and pick any section tab.',
          'Paste a YouTube, Vimeo, or MP4/WebM explainer video URL, give it a clear title and summary, and save—this updates that section’s Video Last Updated timestamp immediately.',
          'Edit optional Admin Addendum notes or refresh the Guide Last Updated timestamp whenever written section documentation changes.',
        ],
      },
      {
        heading: '02. Settling Disputes, Licenses & Moderation',
        summary: 'Exercise transparent authority backed by audit trails.',
        steps: [
          'Review pending Doctor registry documents before granting Doctor privileges.',
          'Inspect buyer invoices and dispute evidence on flagged P2P exchange orders before releasing escrowed Karam to buyer or refunding seller.',
          'Publish site-wide Platform Announcements and record official rulings in the Public Platform Decision Ledger.',
        ],
      },
    ],
    tipsAndSafeguards: [
      'Firestore security rules restrict writes to /platform_config/guide_config and all admin moderation queues strictly to verified isAdmin() accounts.',
      'Guide Last Updated and Video Last Updated timestamps are tracked separately so video updates never obscure guide revision history.',
    ],
  },
};
