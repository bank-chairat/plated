// Food "stickers" scattered around the edges of a card (see TiltModal's
// `decorations` / `decorationsFront` props) — just native emoji rather
// than hand-drawn SVGs, so they render using the OS's own polished
// sticker/emoji art (Apple's on iOS, etc.) for free instead of us
// maintaining illustration code. Split into two layers so some can sit
// tucked behind the card and others on top of it — see TiltModal for
// how the two layers get stacked. Purely visual — aria-hidden and
// pointer-events-none so they never intercept taps or get announced by
// screen readers.

const stickerClass =
  'absolute leading-none select-none [filter:drop-shadow(0_3px_4px_rgba(0,0,0,0.25))]'

export function FoodStickerDecorationsBack() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <span className={`${stickerClass} -top-[26px] -left-[24px] text-6xl -rotate-[16deg]`}>
        🍇🥦
      </span>
      <span className={`${stickerClass} -bottom-[22px] -right-[20px] text-5xl rotate-[12deg]`}>
        🥦
      </span>
      <span className={`${stickerClass} top-[34%] -right-[22px] text-5xl rotate-[18deg]`}>
        🧀
      </span>
    </div>
  )
}

export function FoodStickerDecorationsFront() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <span className={`${stickerClass} -top-[18px] -right-[18px] text-5xl rotate-[15deg]`}>
        🍓🫐🍒
      </span>
      <span className={`${stickerClass} -bottom-[18px] -left-[20px] text-5xl rotate-[9deg]`}>
        🍠🌽
      </span>
    </div>
  )
}
