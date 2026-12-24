/**
 * The approved Albayan hero visual is used as page background artwork, rather
 * than as framed photographs. All copy, actions and the search box stay real
 * HTML elements above it, preserving accessibility and CMS control.
 */
export function HeroBackdrop() {
  const src = "/images/hero-integrated.avif";

  return (
    <>
      {/* Wide layout: the photograph flows to the edges of the section. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 end-0 hidden w-[63%] overflow-hidden lg:block">
        <img
          src={src}
          alt=""
          fetchPriority="high"
          className="absolute inset-0 size-full object-cover object-[center_48%]"
        />
        {/* Soft fade into the white copy panel, not a card border or shadow. */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(to right, #ffffff 0%, rgba(255,255,255,.98) 8%, rgba(255,255,255,.80) 23%, rgba(255,255,255,.32) 43%, transparent 66%)",
          }}
        />
      </div>

      {/* Narrow layout: the same image stays full-width, without a frame. */}
      <div aria-hidden="true" className="relative h-72 w-full overflow-hidden sm:h-96 lg:hidden">
        <img src={src} alt="" className="absolute inset-0 size-full object-cover object-center" />
        <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#f1f9fb] to-transparent" />
      </div>
    </>
  );
}
