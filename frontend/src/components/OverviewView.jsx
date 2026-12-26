import { Sparkles, Plus } from 'lucide-react'
import OverviewHeader from './OverviewHeader'
import { getNextReelOrdinal } from '../utils/ordinal'

const REEL_IDEAS = [
  {
    id: 'campus',
    title: 'A day on campus',
    image: '/assets/campus.webp',
    alt: 'Students walking through a sunlit campus archway',
    idea: 'Show a day on campus in three clips, from the morning walk to the last laugh after class.',
  },
  {
    id: 'bts',
    title: 'Behind the scenes',
    image: '/assets/behind-the-scenes.webp',
    alt: 'Hands adjusting controls on a lit mixing console',
    idea: 'Open with the finished moment, then cut to the setup and the take that went wrong.',
  },
  {
    id: 'team',
    title: 'Meet the team',
    image: '/assets/team.webp',
    alt: 'Friends laughing together outdoors at golden hour',
    idea: 'Introduce each teammate with a quick cut and one thing the rest of the team always says about them.',
  },
]

function getSecondLineFontSize(ordinalWord) {
  const len = String(ordinalWord || '').length
  // Keep line 2 on a single clean line without ever overlapping the concert portrait.
  if (len >= 9) return 'clamp(40px, min(4.6vw, 9.2svh), 86px)'
  if (len >= 7) return 'clamp(46px, min(5.4vw, 10.6svh), 102px)'
  if (len >= 6) return 'clamp(50px, min(5.9vw, 11.4svh), 112px)'
  return 'clamp(54px, min(6.5vw, 12svh), 122px)'
}

export default function OverviewView({
  profile,
  isRefreshing,
  onManualRefresh,
  onDisconnect,
  onOpenStudio,
  onSelectIdea,
}) {
  // Strictly use the account's total published media count across all dates.
  // Returns "NEXT" when unavailable (null / undefined / invalid).
  const ordinalWord = getNextReelOrdinal(profile?.media_count)
  const secondLineSize = getSecondLineFontSize(ordinalWord)

  return (
    <div className="min-h-screen flex flex-col bg-[#060708] pb-20 md:pb-6">
      {/* Permanent Cinematic Hero (~63% viewport height on laptop screens) */}
      <section className="relative w-full md:h-[63svh] md:min-h-[430px] md:max-h-[640px] flex flex-col overflow-hidden bg-[#060708]">
        {/* Desktop edge-to-edge background photo */}
        <img
          src="/assets/first-reel.webp"
          alt="Creator filming herself at a concert"
          className="hidden md:block ov-hero-drift absolute inset-0 w-full h-full object-cover object-[78%_center] select-none pointer-events-none"
        />
        {/* Subtle dark fade left & bottom ONLY where needed for text readability */}
        <div
          className="hidden md:block absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(90deg, #060708 0%, rgba(6,7,8,0.92) 24%, rgba(6,7,8,0.5) 44%, rgba(6,7,8,0.08) 64%, rgba(6,7,8,0.0) 100%)',
          }}
          aria-hidden="true"
        />
        <div
          className="hidden md:block absolute inset-x-0 bottom-0 h-28 pointer-events-none"
          style={{
            background: 'linear-gradient(to top, #060708 0%, rgba(6,7,8,0.45) 45%, transparent 100%)',
          }}
          aria-hidden="true"
        />

        {/* Compact overlaid transparent header */}
        <OverviewHeader
          profile={profile}
          viewLabel="Overview"
          isRefreshing={isRefreshing}
          onManualRefresh={onManualRefresh}
          onDisconnect={onDisconnect}
          overlay
        />

        {/* Mobile photo above text with smooth fade into black */}
        <div className="relative md:hidden w-full h-[245px] sm:h-[290px] overflow-hidden -mt-14 pt-14">
          <img
            src="/assets/first-reel.webp"
            alt="Creator filming herself at a concert"
            className="absolute inset-0 w-full h-full object-cover object-[78%_18%] select-none pointer-events-none"
          />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(to bottom, rgba(6,7,8,0.55) 0%, rgba(6,7,8,0.05) 36%, rgba(6,7,8,0.2) 68%, #060708 100%)',
            }}
            aria-hidden="true"
          />
        </div>

        {/* Dynamic Headline + Supporting Copy + Primary CTA */}
        <div className="relative z-10 flex-1 flex flex-col justify-center px-5 sm:px-8 lg:px-14 pt-2 pb-6 md:py-0">
          <div className="md:max-w-[46%] lg:max-w-[44%]">
            <h1 className="ov-headline select-none space-y-1">
              <span
                className="block text-[#FAFBF6] whitespace-nowrap ov-fade-up"
                style={{
                  fontSize: 'clamp(54px, min(6.5vw, 12svh), 122px)',
                  animationDelay: '40ms',
                }}
              >
                PLAN YOUR
              </span>
              <span
                className="block text-[#D4FF39] whitespace-nowrap ov-fade-up"
                style={{
                  fontSize: secondLineSize,
                  animationDelay: '110ms',
                }}
              >
                {ordinalWord} REEL.
              </span>
            </h1>

            <p
              className="mt-5 md:mt-6 text-[15px] sm:text-base md:text-[17px] text-[#CDCDCF] leading-snug max-w-md ov-fade-up"
              style={{ animationDelay: '180ms' }}
            >
              Pick an idea or write your own caption.
            </p>

            <div className="mt-6 md:mt-7 ov-fade-up" style={{ animationDelay: '240ms' }}>
              <button
                type="button"
                onClick={onOpenStudio}
                className="ov-cta min-h-[48px] px-6 sm:px-7 text-[14px] sm:text-[15px] inline-flex items-center gap-2.5 cursor-pointer"
              >
                <Sparkles className="w-[18px] h-[18px]" strokeWidth={2.2} />
                Open Caption Studio
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Permanent Reel Ideas Section (3 Equal Cards on Laptop / Swipeable Row on Mobile) */}
      <section className="px-5 sm:px-8 lg:px-12 pt-3 md:pt-5 flex-1 flex flex-col justify-center">
        <h2
          className="text-lg sm:text-[21px] font-bold tracking-[-0.015em] text-[#FAFBF6] mb-3.5 md:mb-4 ov-fade-up"
          style={{ animationDelay: '260ms' }}
        >
          Reel ideas
        </h2>

        <div className="flex md:grid md:grid-cols-3 gap-4 md:gap-5 overflow-x-auto md:overflow-visible snap-x snap-mandatory -mx-5 px-5 md:mx-0 md:px-0 pb-2 md:pb-0 no-scrollbar">
          {REEL_IDEAS.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectIdea(item)}
              aria-label={`Use idea: ${item.title}`}
              style={{ animationDelay: `${290 + idx * 70}ms` }}
              className="group ov-card-in ov-focus relative shrink-0 w-[82vw] max-w-[330px] md:w-auto md:max-w-none snap-start aspect-[16/9] md:aspect-[16/8.6] lg:aspect-[16/8.4] rounded-[18px] overflow-hidden border border-white/[0.1] hover:border-[#D4FF39]/45 bg-[#0E1012] text-left transition-colors duration-200 cursor-pointer"
            >
              <img
                src={item.image}
                alt={item.alt}
                className="ov-card-zoom absolute inset-0 w-full h-full object-cover"
              />
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    'linear-gradient(to top, rgba(6,7,8,0.88) 0%, rgba(6,7,8,0.28) 48%, rgba(6,7,8,0.06) 100%)',
                }}
                aria-hidden="true"
              />
              <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 flex items-end justify-between gap-3">
                <span className="text-[16px] sm:text-[18px] font-bold tracking-[-0.015em] text-[#FAFBF6] leading-tight">
                  {item.title}
                </span>
                <span
                  className="ov-plus-badge w-9 h-9 rounded-[11px] bg-[#D4FF39] text-[#060708] flex items-center justify-center shrink-0"
                  aria-hidden="true"
                >
                  <Plus className="w-5 h-5" strokeWidth={2.6} />
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}
