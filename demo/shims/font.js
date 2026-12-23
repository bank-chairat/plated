const f = (family) => () => ({ className: family, variable: '', style: { fontFamily: family } });
export const Pacifico = f('font-pacifico'), Inter = f('font-sans'), Fraunces = f('font-serif');
