/** An empty plate, glazed white or black. */
export default function Ceramic({ black = false, className, children }: { black?: boolean; className: string; children?: React.ReactNode }) {
  return (
    <div
      className={`relative rounded-full ${className}`}
      style={black
        ? { background: 'linear-gradient(145deg,#2b2b2b,#141414)', boxShadow: '0 22px 44px rgba(0,0,0,.28), inset 0 1px 1px rgba(255,255,255,.19), inset 0 -2px 5px #000' }
        : { background: 'linear-gradient(145deg,#fdfdfc,#efefec)', boxShadow: '0 16px 36px rgba(0,0,0,.13), inset 0 1px 1px #fff, inset 0 -2px 5px rgba(0,0,0,.06)' }}
    >
      <span
        aria-hidden
        className="absolute inset-[12%] rounded-full"
        style={black
          ? { background: 'radial-gradient(circle at 40% 32%,#2b2b2b,#202020 60%,#141414)', boxShadow: 'inset 0 3px 9px rgba(0,0,0,.8), 0 1px 1px rgba(255,255,255,.19)' }
          : { background: 'radial-gradient(circle at 40% 32%,#fdfdfc,#f8f8f6 60%,#efefec)', boxShadow: 'inset 0 3px 9px rgba(0,0,0,.09), 0 1px 1px #fff' }}
      />
      {children && <div className="relative">{children}</div>}
    </div>
  )
}
