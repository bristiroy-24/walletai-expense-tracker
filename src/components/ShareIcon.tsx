import { BRAND_ICONS, type BrandKey } from '../constants/brandIcons';

export type ShareIconKind = BrandKey | 'story' | 'whatsappStatus' | 'notes';

/** App-icon style tiles: each brand's real mark on its own brand-coloured background. */
const TILE: Record<BrandKey, { bg: string; fg: string }> = {
  whatsapp: { bg: '#25D366', fg: '#fff' },
  facebook: { bg: '#0866FF', fg: '#fff' },
  instagram: { bg: 'linear-gradient(45deg,#FEDA75,#FA7E1E 25%,#D62976 50%,#962FBF 75%,#4F5BD5)', fg: '#fff' },
  gmail: { bg: '#fff', fg: '#EA4335' },
  linkedin: { bg: '#0A66C2', fg: '#fff' },
  chrome: { bg: '#fff', fg: '#4285F4' },
  pinterest: { bg: '#E60023', fg: '#fff' },
  openai: { bg: '#000', fg: '#fff' },
  claude: { bg: '#F4F3EE', fg: '#D97757' },
};

const Glyph = ({ k, fill, size = 26 }: { k: BrandKey; fill: string; size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true"><path d={BRAND_ICONS[k].path} fill={fill} /></svg>
);

const Tile = ({ bg, children }: { bg: string; children: React.ReactNode }) => (
  <span className="grid h-12 w-12 place-items-center rounded-[14px] shadow-md" style={{ background: bg }}>{children}</span>
);

export function ShareIcon({ kind }: { kind: ShareIconKind }) {
  if (kind === 'story')
    // Instagram Story: gradient "story ring" around the Instagram mark
    return (
      <span className="grid h-12 w-12 place-items-center rounded-full p-[3px]" style={{ background: TILE.instagram.bg }}>
        <span className="grid h-full w-full place-items-center rounded-full bg-white"><Glyph k="instagram" fill="#fff" size={22} /></span>
      </span>
    );
  if (kind === 'whatsappStatus')
    // WhatsApp Status: the segmented green status ring
    return (
      <span className="relative grid h-12 w-12 place-items-center">
        <svg viewBox="0 0 48 48" className="absolute inset-0" aria-hidden="true">
          <circle cx="24" cy="24" r="22" fill="none" stroke="#25D366" strokeWidth="3" strokeDasharray="30 4.5" strokeLinecap="round" />
        </svg>
        <Glyph k="whatsapp" fill="#25D366" size={24} />
      </span>
    );
  if (kind === 'notes')
    // Notes app: yellow header, ruled paper
    return (
      <span className="h-12 w-12 overflow-hidden rounded-[14px] bg-white shadow-md">
        <span className="block h-3.5 bg-[#FFD52E]" />
        {[0, 1, 2].map((i) => <span key={i} className="mx-2 mt-[7px] block h-px bg-slate-300" />)}
      </span>
    );
  const t = TILE[kind];
  return <Tile bg={t.bg}><Glyph k={kind} fill={t.fg} /></Tile>;
}
