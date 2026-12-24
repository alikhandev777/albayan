/**
 * The hero photography is part of the background, not a floating card.
 * The two existing site photographs blend into a single, edge-to-edge composition;
 * no frames, shadows, labels or decorative overlays obscure the product photography.
 */
export function HeroBackdrop({ lab, room }: { lab: string; room: string }) {
  return (
    <>
      {/* Desktop: full-bleed lab, with a sweeping furniture scene at the foot. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden overflow-hidden lg:block">
        <div className="absolute inset-y-0 end-0 w-[63%]">
          <img
            src={lab}
            alt=""
            fetchPriority="high"
            className="absolute inset-0 size-full object-cover object-[55%_center] opacity-85"
          />
          <div
            className="absolute inset-x-0 bottom-0 h-[50%] overflow-hidden"
            style={{ clipPath: "polygon(100% 0, 100% 100%, 0 100%, 34% 61%)" }}
          >
            <img src={room} alt="" className="size-full object-cover object-center brightness-[1.08] saturate-[0.9]" />
          </div>
          {/* Gradually dissolve the photographs into the readable white copy area. */}
          <div
            className="absolute inset-0"
            style={{
              background: "linear-gradient(90deg, #ffffff 0%, rgba(255,255,255,.98) 10%, rgba(255,255,255,.85) 28%, rgba(255,255,255,.32) 48%, transparent 70%)",
            }}
          />
          <div className="absolute inset-x-0 bottom-0 h-[25%] bg-gradient-to-t from-[#effafb]/80 to-transparent" />
        </div>
        <div
          className="absolute -bottom-[20%] -start-[12%] h-[45%] w-[75%] rounded-[100%] bg-[#e4f4f6]/55 blur-3xl"
        />
      </div>

      {/* Mobile: photography remains full-width and borderless below the copy. */}
      <div aria-hidden="true" className="relative -mx-4 mt-1 h-64 overflow-hidden sm:-mx-6 sm:h-80 lg:hidden">
        <img src={lab} alt="" className="absolute inset-0 size-full object-cover object-center brightness-[1.06] saturate-[.9]" />
        <div
          className="absolute bottom-0 end-0 h-[58%] w-[70%] overflow-hidden"
          style={{ clipPath: "polygon(100% 0,100% 100%,0 100%,29% 62%)" }}
        >
          <img src={room} alt="" className="size-full object-cover" />
        </div>
        <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-white to-transparent" />
      </div>
    </>
  );
}
