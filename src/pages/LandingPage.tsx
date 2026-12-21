import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  FileText,
  FolderKanban,
  Headphones,
  Loader2,
  Lock,
  ShieldCheck,
  Truck,
  UserCheck,
  KeyRound,
  FileCheck2,
} from 'lucide-react';
import {useState, type FormEvent} from 'react';
import {Link} from 'react-router-dom';
import {Footer} from '../components/Footer';
import {LandingNavbar} from '../components/LandingNavbar';
import {ResilientImage} from '../components/ResilientImage';
import {useAuth} from '../context/AuthContext';
import {apiRequest} from '../lib/api';

const HERO_IMAGE = '/src/assets/images/factory_hero_1797847065270.jpg';
const CONTROL_ROOM_IMAGE = '/src/assets/images/factory_control_room_1797847065108.jpg';
const QUALITY_LAB_IMAGE = '/src/assets/images/factory_quality_lab_1797847064934.jpg';

interface FeatureItem {
  id: string;
  index: string;
  title: string;
  summary: string;
  icon: typeof FolderKanban;
  details: string[];
  outcome: string;
}

const FEATURES: FeatureItem[] = [
  {
    id: 'production',
    index: '01',
    title: 'Project & Production Management',
    summary:
      'Coordinate NPI milestones, shop-floor work orders, line schedules, and multi-site capacity in one workspace.',
    icon: FolderKanban,
    details: [
      'Cross-plant milestone tracking from engineering release through ramp-up.',
      'Structured work order scheduling aligned with line capacity constraints.',
      'Direct visibility into program bottlenecks and recovery owners.',
    ],
    outcome: 'Phase 2 module — unified schedule across 4 global plants.',
  },
  {
    id: 'quality',
    index: '02',
    title: 'Quality & Compliance',
    summary:
      'Manage NCRs, 8D corrective actions, in-line inspection checkpoints, and ISO/IATF certification records.',
    icon: ShieldCheck,
    details: [
      'Traceable non-conformance reporting with containment and root-cause logs.',
      'Structured audit preparation across ISO 9001, ISO 14001, and IATF 16949.',
      'Automated renewal calendars for plant and supplier certifications.',
    ],
    outcome: 'Phase 2 module — closed-loop defect prevention and audit readiness.',
  },
  {
    id: 'supply-chain',
    index: '03',
    title: 'Supply Chain & Materials',
    summary:
      'Track supplier delivery reliability, purchase orders, safety stock buffers, and inbound material logistics.',
    icon: Truck,
    details: [
      'Centralized purchase order tracking with milestone delivery alerts.',
      'Raw material inventory monitoring across regional warehouses.',
      'Supplier scorecard metrics covering lead time, quality, and OTIF.',
    ],
    outcome: 'Phase 2 module — fewer line stoppages from critical shortages.',
  },
  {
    id: 'service',
    index: '04',
    title: 'After-Sales Service',
    summary:
      'Streamline RMA intake, structured repair workflows, warranty reviews, and service depot spare parts.',
    icon: Headphones,
    details: [
      'End-to-end return tracking from customer ticket through root-cause feedback.',
      'Consistent 5-stage repair and diagnostics lifecycle for depot teams.',
      'Serialized unit history linked back to original production batches.',
    ],
    outcome: 'Phase 2 module — faster turnaround and clear field reliability signals.',
  },
  {
    id: 'documents',
    index: '05',
    title: 'Documents & Collaboration',
    summary:
      'Keep controlled SOPs, engineering drawings, compliance packets, and cross-team approvals organized.',
    icon: FileText,
    details: [
      'Version-controlled engineering and manufacturing documentation library.',
      'Role-based access permissions separating internal staff and external partners.',
      'Clean sign-off history for revisions, work instructions, and customer deliverables.',
    ],
    outcome: 'Phase 2 module — single controlled repository for plant teams.',
  },
  {
    id: 'analytics',
    index: '06',
    title: 'Analytics & Reporting',
    summary:
      'Deliver executive KPI summaries, multi-site operational comparisons, and scheduled compliance exports.',
    icon: BarChart3,
    details: [
      'Consistent definitions for OEE, first-pass yield, and on-time delivery.',
      'Cross-facility trend comparisons ready for weekly leadership reviews.',
      'Exportable summary reports for quality, operations, and customer QBRs.',
    ],
    outcome: 'Phase 2 module — reliable reporting built on shared operational data.',
  },
];

const BENEFITS = [
  {
    label: 'Delivery',
    value: '+14%',
    description: 'Target improvement in program milestone on-time delivery across connected sites.',
  },
  {
    label: 'Quality',
    value: '98.6%',
    description: 'Benchmark first-pass yield supported by consistent in-line inspection tracking.',
  },
  {
    label: 'Inventory',
    value: '-22%',
    description: 'Targeted reduction in line-stoppage stockouts via proactive buffer visibility.',
  },
  {
    label: 'Service',
    value: '4.2d',
    description: 'Benchmark RMA diagnosis-to-resolution turnaround for regional service depots.',
  },
];

const FACILITIES = [
  {
    name: 'Stuttgart Plant',
    code: 'DE-01',
    focus: '800V Traction Inverters & Powertrains',
    lines: 12,
    oee: '92.4%',
    status: 'IATF 16949 Certified',
    healthy: true,
  },
  {
    name: 'Austin Fab',
    code: 'US-02',
    focus: 'SiC Power Modules & Gate Drivers',
    lines: 8,
    oee: '93.1%',
    status: 'ISO 9001 Certified',
    healthy: true,
  },
  {
    name: 'Penang Assembly',
    code: 'MY-03',
    focus: 'BMS Telemetry & Control Electronics',
    lines: 10,
    oee: '90.8%',
    status: 'ISO 14001 Certified',
    healthy: true,
  },
  {
    name: 'Monterrey Plant',
    code: 'MX-04',
    focus: 'Die-Cast Housings & Thermal Enclosures',
    lines: 9,
    oee: '89.2%',
    status: 'Audit Scheduled',
    healthy: false,
  },
];

const INQUIRY_TOPICS = [
  'Platform Overview',
  'Multi-Site Rollout',
  'Quality & Compliance',
  'Supply Chain Visibility',
  'Enterprise Security & SSO',
];

export function LandingPage() {
  const {user} = useAuth();
  const [selectedFeatureId, setSelectedFeatureId] = useState<string>(FEATURES[0].id);

  // Contact form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [topic, setTopic] = useState(INQUIRY_TOPICS[0]);
  const [message, setMessage] = useState('');
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactSubmitting, setContactSubmitting] = useState(false);
  const [contactResult, setContactResult] = useState<{
    referenceCode: string;
    message: string;
  } | null>(null);

  const selectedFeature =
    FEATURES.find(feature => feature.id === selectedFeatureId) || FEATURES[0];

  const handleContactSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setContactError(null);
    setContactResult(null);

    const trimmedEmail = email.trim();
    if (name.trim().length < 2) {
      setContactError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setContactError('Please enter a valid work email address.');
      return;
    }
    if (company.trim().length < 2) {
      setContactError('Please enter your company or facility name.');
      return;
    }
    if (message.trim().length < 10) {
      setContactError('Please include at least 10 characters in your message.');
      return;
    }

    setContactSubmitting(true);
    try {
      const response = await apiRequest<{
        referenceCode: string;
        message: string;
      }>('/api/contact', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          email: trimmedEmail,
          company: company.trim(),
          topic,
          message: message.trim(),
        }),
      });
      setContactResult(response);
      setName('');
      setEmail('');
      setCompany('');
      setMessage('');
    } catch (err) {
      setContactError(
        err instanceof Error
          ? err.message
          : 'Unable to submit your inquiry right now.'
      );
    } finally {
      setContactSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink-primary">
      <LandingNavbar />

      {/* Hero Section */}
      <section
        id="home"
        className="relative bg-navy-900 text-slate-100 border-b border-navy-700 overflow-hidden"
      >
        <ResilientImage
          src={HERO_IMAGE}
          alt="Modern automated precision manufacturing facility floor with robotic assembly arms"
          className="absolute inset-0 w-full h-full object-cover opacity-35"
          fallbackLabel="Automated Manufacturing Facility"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-navy-900 via-navy-900/90 to-navy-900/65" />

        <div className="relative max-w-[1280px] mx-auto px-5 sm:px-6 lg:px-8 py-20 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <p className="text-xs font-semibold tracking-wide text-blue-300">
              Enterprise Manufacturing Intelligence Platform
            </p>
            <h1 className="text-[clamp(2rem,3.6vw,3rem)] font-bold tracking-tight text-white leading-[1.12] [text-wrap:balance]">
              Intelligent Manufacturing. Connected Operations. Better Decisions.
            </h1>
            <p className="text-base sm:text-[17px] text-slate-300 max-w-2xl leading-relaxed">
              Unify production, quality, supply chain and customer operations through one intelligent manufacturing platform.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a
                href="#platform"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150"
              >
                <span>Explore Platform</span>
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              </a>
              <Link
                to={user ? '/dashboard' : '/login'}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md border border-slate-500/60 bg-navy-800/80 hover:bg-navy-800 text-white text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150"
              >
                <span>{user ? 'Open Dashboard' : 'Sign In'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-navy-800/95 border border-navy-700 rounded-lg p-6 shadow-xl space-y-5">
              <div className="flex items-start justify-between gap-4 border-b border-navy-700 pb-4">
                <div>
                  <p className="text-xs font-medium text-slate-400">
                    Global Operations Snapshot
                  </p>
                  <h2 className="text-base font-semibold text-white mt-0.5">
                    4 Connected Manufacturing Sites
                  </h2>
                </div>
                <span className="text-xs font-medium text-emerald-300 whitespace-nowrap shrink-0">
                  Illustrative view
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                <div className="p-3.5 rounded-md bg-navy-900/90 border border-navy-700/80">
                  <div className="text-xs text-slate-400">Global OEE</div>
                  <div className="font-mono text-2xl font-medium text-white tabular-nums mt-1">
                    91.4%
                  </div>
                </div>
                <div className="p-3.5 rounded-md bg-navy-900/90 border border-navy-700/80">
                  <div className="text-xs text-slate-400">First-Pass Yield</div>
                  <div className="font-mono text-2xl font-medium text-white tabular-nums mt-1">
                    98.6%
                  </div>
                </div>
                <div className="p-3.5 rounded-md bg-navy-900/90 border border-navy-700/80">
                  <div className="text-xs text-slate-400">On-Time Delivery</div>
                  <div className="font-mono text-2xl font-medium text-white tabular-nums mt-1">
                    94.2%
                  </div>
                </div>
                <div className="p-3.5 rounded-md bg-navy-900/90 border border-navy-700/80">
                  <div className="text-xs text-slate-400">Active Programs</div>
                  <div className="font-mono text-2xl font-medium text-white tabular-nums mt-1">
                    24
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <main className="flex-1">
        {/* Six Feature Cards */}
        <section
          id="features"
          className="max-w-[1280px] mx-auto px-5 sm:px-6 lg:px-8 py-16 lg:py-20 space-y-10"
        >
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold tracking-wide text-brand-600">
              Core Capabilities
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink-primary [text-wrap:balance]">
              Six Integrated Operational Modules
            </h2>
            <p className="text-[15px] text-ink-secondary leading-relaxed">
              Designed around one shared data foundation for plant engineering, quality leadership, supply chain managers, and executive operations.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {FEATURES.map(feature => {
              const Icon = feature.icon;
              const isSelected = feature.id === selectedFeatureId;
              return (
                <button
                  key={feature.id}
                  type="button"
                  onClick={() => setSelectedFeatureId(feature.id)}
                  className={`text-left rounded-lg p-6 border transition-colors duration-150 flex flex-col gap-3.5 ${
                    isSelected
                      ? 'bg-surface-card border-brand-600 shadow-sm'
                      : 'bg-surface-card border-hairline-soft hover:border-hairline shadow-xs'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`w-10 h-10 rounded-md flex items-center justify-center shrink-0 transition-colors ${
                        isSelected
                          ? 'bg-brand-600 text-white'
                          : 'bg-brand-50 text-brand-600'
                      }`}
                    >
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <span className="font-mono text-xs text-ink-muted tabular-nums">
                      {feature.index}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-[15px] font-semibold text-ink-primary">
                      {feature.title}
                    </h3>
                    <p className="text-sm text-ink-secondary leading-relaxed">
                      {feature.summary}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Interactive Selected Module Breakdown */}
          <div className="bg-surface-card border border-hairline-soft rounded-lg p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 space-y-2">
              <p className="text-xs font-medium text-ink-muted">
                Module {selectedFeature.index} · {selectedFeature.outcome}
              </p>
              <h3 className="text-xl font-semibold text-ink-primary">
                {selectedFeature.title}
              </h3>
              <p className="text-sm text-ink-secondary leading-relaxed">
                {selectedFeature.summary}
              </p>
            </div>
            <div className="lg:col-span-7 space-y-3">
              {selectedFeature.details.map(detail => (
                <div
                  key={detail}
                  className="flex items-start gap-2.5 text-sm text-ink-primary"
                >
                  <CheckCircle2
                    className="w-4 h-4 text-status-ok shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{detail}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Platform Overview & Solutions */}
        <section
          id="platform"
          className="bg-surface-card border-y border-hairline-soft py-16 lg:py-20"
        >
          <div className="max-w-[1280px] mx-auto px-5 sm:px-6 lg:px-8 space-y-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
                <div className="space-y-2">
                  <p className="text-xs font-semibold tracking-wide text-brand-600">
                    Platform Overview
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink-primary [text-wrap:balance]">
                    One Source of Truth from Shop Floor to Boardroom
                  </h2>
                </div>
                <p className="text-[15px] text-ink-secondary leading-relaxed">
                  FactoryIQ replaces fragmented spreadsheets and disconnected site trackers. Work orders, quality records, supplier shipments, and customer service tickets connect through a structured operational model built for global manufacturing teams.
                </p>
                <ul className="space-y-3 text-sm text-ink-primary pt-1">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2
                      className="w-4 h-4 text-status-ok shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>
                      Unified project, production, quality, and supplier workflows under role-based access control.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2
                      className="w-4 h-4 text-status-ok shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>
                      Full lot-to-serial traceability linking incoming materials to finished assemblies and field RMAs.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2
                      className="w-4 h-4 text-status-ok shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>
                      Consistent operational reporting across Stuttgart, Austin, Penang, and Monterrey plants.
                    </span>
                  </li>
                </ul>
              </div>

              <div className="lg:col-span-6">
                <div className="h-full min-h-[280px] rounded-lg overflow-hidden border border-hairline-soft bg-navy-900">
                  <ResilientImage
                    src={CONTROL_ROOM_IMAGE}
                    alt="Manufacturing engineering control room overlooking automated production floor"
                    className="w-full h-full object-cover"
                    fallbackLabel="Operations Control Room"
                  />
                </div>
              </div>
            </div>

            {/* Solutions & Business Benefits */}
            <div id="solutions" className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch pt-4">
              <div className="lg:col-span-5 order-2 lg:order-1">
                <div className="h-full min-h-[260px] rounded-lg overflow-hidden border border-hairline-soft bg-navy-900">
                  <ResilientImage
                    src={QUALITY_LAB_IMAGE}
                    alt="High-precision optical quality inspection laboratory inside an automotive plant"
                    className="w-full h-full object-cover"
                    fallbackLabel="Quality Inspection Laboratory"
                  />
                </div>
              </div>

              <div className="lg:col-span-7 order-1 lg:order-2 flex flex-col justify-center space-y-6">
                <div className="space-y-2">
                  <p className="text-xs font-semibold tracking-wide text-brand-600">
                    Business Outcomes
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink-primary [text-wrap:balance]">
                    Measurable Impact Across Manufacturing Teams
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6 pt-2">
                  {BENEFITS.map(benefit => (
                    <div
                      key={benefit.label}
                      className="border-t border-hairline-soft pt-4 space-y-1.5"
                    >
                      <div className="text-xs font-medium text-ink-muted">
                        {benefit.label}
                      </div>
                      <div className="font-mono text-3xl font-semibold text-ink-primary tabular-nums">
                        {benefit.value}
                      </div>
                      <p className="text-sm text-ink-secondary leading-relaxed">
                        {benefit.description}
                      </p>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-ink-muted">
                  Benchmark targets shown for illustrative planning purposes across multi-site discrete manufacturing rollouts.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* About & Global Operations Table */}
        <section
          id="about"
          className="max-w-[1280px] mx-auto px-5 sm:px-6 lg:px-8 py-16 lg:py-20 space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold tracking-wide text-brand-600">
                Global Footprint
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink-primary">
                Manufacturing Operations Overview
              </h2>
            </div>
            <span className="text-xs text-ink-muted">
              Sample multi-site configuration
            </span>
          </div>

          <div className="overflow-x-auto bg-surface-card border border-hairline-soft rounded-lg">
            <table className="w-full text-left border-collapse text-sm">
              <thead className="bg-surface-low border-b border-hairline-soft text-xs font-semibold text-ink-secondary">
                <tr>
                  <th className="py-3.5 px-5">Facility</th>
                  <th className="py-3.5 px-5">Site Code</th>
                  <th className="py-3.5 px-5">Primary Focus</th>
                  <th className="py-3.5 px-5 text-right">Active Lines</th>
                  <th className="py-3.5 px-5 text-right">OEE</th>
                  <th className="py-3.5 px-5">Compliance Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline-soft">
                {FACILITIES.map(site => (
                  <tr
                    key={site.code}
                    className="hover:bg-surface-low/70 transition-colors"
                  >
                    <td className="py-3.5 px-5 font-medium text-ink-primary whitespace-nowrap">
                      {site.name}
                    </td>
                    <td className="py-3.5 px-5 font-mono text-xs text-ink-secondary whitespace-nowrap">
                      {site.code}
                    </td>
                    <td className="py-3.5 px-5 text-ink-secondary">
                      {site.focus}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono tabular-nums text-ink-primary">
                      {site.lines}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono tabular-nums font-medium text-ink-primary">
                      {site.oee}
                    </td>
                    <td
                      className={`py-3.5 px-5 text-xs font-medium whitespace-nowrap ${
                        site.healthy ? 'text-status-ok' : 'text-status-warn'
                      }`}
                    >
                      {site.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Enterprise Security Section */}
        <section
          id="security"
          className="bg-navy-900 text-slate-100 py-16 border-y border-navy-700"
        >
          <div className="max-w-[1280px] mx-auto px-5 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-3">
              <p className="text-xs font-semibold tracking-wide text-blue-300">
                Security & Governance
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white [text-wrap:balance]">
                Built for Industrial Access Control
              </h2>
              <p className="text-[15px] text-slate-300 leading-relaxed max-w-xl">
                Phase 1 implements bcrypt password hashing, signed JWT sessions stored in HttpOnly cookies, same-origin request validation, and protected workspace routing inside a persistent SQLite backend.
              </p>
            </div>
            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="p-4 rounded-md bg-navy-800 border border-navy-700 flex items-center gap-3">
                <KeyRound className="w-5 h-5 text-blue-400 shrink-0" aria-hidden="true" />
                <span>JWT Session Authentication</span>
              </div>
              <div className="p-4 rounded-md bg-navy-800 border border-navy-700 flex items-center gap-3">
                <Lock className="w-5 h-5 text-blue-400 shrink-0" aria-hidden="true" />
                <span>bcrypt Password Hashing</span>
              </div>
              <div className="p-4 rounded-md bg-navy-800 border border-navy-700 flex items-center gap-3">
                <UserCheck className="w-5 h-5 text-blue-400 shrink-0" aria-hidden="true" />
                <span>Protected Route Guards</span>
              </div>
              <div className="p-4 rounded-md bg-navy-800 border border-navy-700 flex items-center gap-3">
                <FileCheck2 className="w-5 h-5 text-blue-400 shrink-0" aria-hidden="true" />
                <span>SQLite Persistent Audit Log</span>
              </div>
            </div>
          </div>
        </section>

        {/* Contact Section */}
        <section
          id="contact"
          className="max-w-[1280px] mx-auto px-5 sm:px-6 lg:px-8 py-16 lg:py-20"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-semibold tracking-wide text-brand-600">
                Contact
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink-primary [text-wrap:balance]">
                Connect With the FactoryIQ Team
              </h2>
              <p className="text-[15px] text-ink-secondary leading-relaxed">
                Share your plant rollout goals, quality compliance requirements, or enterprise access questions. Submissions are stored directly in our SQLite portal database for review.
              </p>
              <div className="pt-4 border-t border-hairline-soft space-y-2 text-sm text-ink-secondary">
                <div>
                  <span className="font-medium text-ink-primary">Operations Desk:</span>{' '}
                  operations@factoryiq-corp.com
                </div>
                <div>
                  <span className="font-medium text-ink-primary">Identity Support:</span>{' '}
                  iam-support@factoryiq-corp.com
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="bg-surface-card border border-hairline-soft rounded-lg p-6 sm:p-8 shadow-xs">
                {contactResult ? (
                  <div className="space-y-5 py-4">
                    <div className="flex items-start gap-3 text-status-ok">
                      <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                      <div className="space-y-1">
                        <h3 className="text-base font-semibold text-ink-primary">
                          Inquiry saved ({contactResult.referenceCode})
                        </h3>
                        <p className="text-sm text-ink-secondary leading-relaxed">
                          {contactResult.message}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setContactResult(null)}
                      className="px-4 py-2 rounded-md border border-hairline text-sm font-medium text-ink-primary hover:bg-surface-low transition-colors"
                    >
                      Submit another inquiry
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleContactSubmit} className="space-y-4" noValidate>
                    {contactError && (
                      <div
                        role="alert"
                        className="p-3 rounded-md bg-status-err-bg border border-status-err/25 text-status-err text-sm flex items-start gap-2"
                      >
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{contactError}</span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="contactName"
                          className="block text-sm font-medium text-ink-primary mb-1.5"
                        >
                          Full name
                        </label>
                        <input
                          id="contactName"
                          type="text"
                          required
                          value={name}
                          onChange={e => setName(e.target.value)}
                          placeholder="Elena Rostova"
                          className="w-full h-10 px-3 rounded-md border border-hairline bg-white text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand-600"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="contactEmail"
                          className="block text-sm font-medium text-ink-primary mb-1.5"
                        >
                          Work email
                        </label>
                        <input
                          id="contactEmail"
                          type="email"
                          required
                          value={email}
                          onChange={e => setEmail(e.target.value)}
                          placeholder="elena@company.com"
                          className="w-full h-10 px-3 rounded-md border border-hairline bg-white text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand-600"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="contactCompany"
                          className="block text-sm font-medium text-ink-primary mb-1.5"
                        >
                          Company / Plant
                        </label>
                        <input
                          id="contactCompany"
                          type="text"
                          required
                          value={company}
                          onChange={e => setCompany(e.target.value)}
                          placeholder="Nordic Precision GmbH"
                          className="w-full h-10 px-3 rounded-md border border-hairline bg-white text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand-600"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="contactTopic"
                          className="block text-sm font-medium text-ink-primary mb-1.5"
                        >
                          Inquiry topic
                        </label>
                        <select
                          id="contactTopic"
                          value={topic}
                          onChange={e => setTopic(e.target.value)}
                          className="w-full h-10 px-3 rounded-md border border-hairline bg-white text-sm text-ink-primary focus:border-brand-600"
                        >
                          {INQUIRY_TOPICS.map(item => (
                            <option key={item} value={item}>
                              {item}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="contactMessage"
                        className="block text-sm font-medium text-ink-primary mb-1.5"
                      >
                        Message
                      </label>
                      <textarea
                        id="contactMessage"
                        required
                        rows={4}
                        value={message}
                        onChange={e => setMessage(e.target.value)}
                        placeholder="Describe your manufacturing sites, goals, or timeline..."
                        className="w-full px-3 py-2.5 rounded-md border border-hairline bg-white text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand-600 resize-y"
                      />
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                      <span className="text-xs text-ink-muted">
                        Saved in local SQLite queue · Email delivery not configured.
                      </span>
                      <button
                        type="submit"
                        disabled={contactSubmitting}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-brand-600 hover:bg-brand-700 disabled:opacity-70 text-white text-sm font-medium whitespace-nowrap shrink-0 transition-colors"
                      >
                        {contactSubmitting && (
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        )}
                        <span>{contactSubmitting ? 'Saving…' : 'Send Inquiry'}</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
