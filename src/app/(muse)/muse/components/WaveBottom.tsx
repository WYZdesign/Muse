/** Decorative four-layer ocean wave band along the bottom of the Muse app shell (static SVG; animation lives in muse.css). */

export function WaveBottom() {
  return (
    <>
  {/* Torreé audit (2026-09-16): the three layers previously shared nearly
      the same baseline (85/100/115, a 30px band), the same wavelength
      (~180-220px per crest), and similar amplitude — stacked with
      decreasing opacity that reads as one wave traced three times
      ("stacked pringles chips") rather than three distinct bodies of
      water at different depths. Now each layer has its own baseline
      band, crest frequency and amplitude: layer 1 is a few big, slow,
      far-reaching swells sitting highest; layer 2 is mid-frequency
      chop sitting lower and further back; layer 3 is small, tight
      ripples hugging the bottom, furthest back. The bands only lightly
      overlap, so depth reads clearly even before the drift animation
      (staggered durations/delays, unchanged) adds motion parallax. */}
  <div className="wave-bottom" aria-hidden="true">
    <svg viewBox="0 0 1440 160" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path className="wave-path-1" d="M0,95 C240,45 480,135 720,85 C960,35 1200,120 1440,70 L1440,160 L0,160 Z" />
    </svg>
    <svg viewBox="0 0 1440 160" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path className="wave-path-2" d="M0,135 C120,108 240,152 360,122 C480,92 600,148 720,118 C840,88 960,144 1080,114 C1200,84 1320,140 1440,122 L1440,160 L0,160 Z" />
    </svg>
    <svg viewBox="0 0 1440 160" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path className="wave-path-3" d="M0,148 C60,138 120,153 180,143 C240,133 300,151 360,141 C420,131 480,149 540,139 C600,129 660,147 720,137 C780,127 840,145 900,135 C960,125 1020,143 1080,133 C1140,123 1200,141 1260,131 C1320,121 1380,139 1440,133 L1440,160 L0,160 Z" />
    </svg>
    {/* Round 43: 4th, deepest layer added per Torree's "more stacks of
        tides... more full" request. Fills in the bottom band so the
        taller container (height 22%->32%) reads as a fuller body of
        water rather than the same 3 curves just stretched over more
        space. Flattest, broadest curve, slowest drift, furthest back. */}
    <svg viewBox="0 0 1440 160" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path className="wave-path-4" d="M0,158 C180,150 360,159 540,152 C720,145 900,158 1080,150 C1200,145 1320,155 1440,150 L1440,160 L0,160 Z" />
    </svg>
  </div>
    </>
  );
}
