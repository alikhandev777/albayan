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
      {/* The photo itself fades out (CSS mask), so it blends into the section's tinted background with no seam. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 end-0 hidden w-[63%] overflow-hidden lg:block [mask-image:linear-gradient(to_right,transparent_0%,rgba(0,0,0,.15)_12%,rgba(0,0,0,.6)_28%,#000_50%)] rtl:[mask-image:linear-gradient(to_left,transparent_0%,rgba(0,0,0,.15)_12%,rgba(0,0,0,.6)_28%,#000_50%)]">
        <img
          src={src}
          alt=""
          fetchPriority="high"
          className="absolute inset-0 size-full object-cover object-[center_48%]"
        />
      </div>

      {/* Narrow layout: the image leads the hero so it is seen on landing, then fades into the copy below. */}
      <div aria-hidden="true" className="relative order-first h-60 w-full overflow-hidden sm:h-80 md:h-[30rem] lg:hidden">
        <img src={src} alt="" fetchPriority="high" className="absolute inset-0 size-full object-cover object-[62%_42%] md:object-[center_58%]" />
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-white to-transparent" />
      </div>
    </>
  );
}
