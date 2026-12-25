/** Lista em português: "Ana, Bia e Caio". */
export function listed(names: (string | undefined)[]): string { const l = names.filter((x): x is string => !!x); return l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}`; }
/** "o Polo Norte" vira "do Polo Norte", "as Montanhas" vira "das Montanhas". */
export const ofThe = (name: string) => `d${name}`;
