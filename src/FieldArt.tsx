/* Small illustrated signs for the four shortcuts and the library collections. */
const drawings = {
  coffee: <>
    <path d="M51 25c18-3 14 18-2 18" fill="none" stroke="#384432" strokeWidth="8"/>
    <path d="M51 25c18-3 14 18-2 18" fill="none" stroke="#efad50" strokeWidth="4"/>
    <path d="M8 21h43l-1 25q-1 10-12 10H21Q9 56 9 46Z" fill="#339178"/>
    <path d="M9 40q3 11 18 11h10q12 0 13-14v9q0 10-12 10H21Q9 56 9 46Z" stroke="none" fill="#176051"/>
    <ellipse cx="29.5" cy="21" rx="22" ry="5.4" fill="#ffedb9"/>
    <ellipse cx="29" cy="22.7" rx="17" ry="2.7" stroke="none" fill="#683b27"/>
    <path d="m17 45 8-10 4 4 6-8 9 14-9-8-6 8-4-5Z" fill="#fff6ce" stroke="none"/>
    <path d="M13 30v7" stroke="#9ccfac"/>
    <path d="M23 14c3-5-5-5 0-10m8 9c3-5-4-5 0-10m7 11c3-3-2-4 1-7" stroke="#ad693f" fill="none" strokeWidth="2.7"/>
  </>,
  film: <g transform="rotate(-8 32 32)">
    <rect x="6" y="22" width="52" height="35" rx="6" fill="#c5483d"/>
    <rect x="6" y="20" width="52" height="33" rx="6" fill="#f9785e"/>
    <path d="M7 27v-6h51v7H7Z" fill="#994439"/>
    <path d="M29 33q-3-2-3 2v11q0 3 3 2l12-6q3-2 0-4Z" fill="#fff3c6"/>
    <g transform="rotate(-9 6 22)">
      <rect x="6" y="11" width="53" height="12" rx="3" fill="#284e49"/>
      <path d="m12 13 5 8h7l-5-8Zm14 0 5 8h7l-5-8Zm14 0 5 8h7l-5-8Z" fill="#fff6d8" stroke="none"/>
    </g>
    <circle cx="13" cy="25" r="2" fill="#ffd36a"/>
  </g>,
  words: <>
    <g transform="rotate(-11 32 32)">
      <rect x="8" y="11" width="35" height="44" rx="4" fill="#588dbe"/>
      <path d="M14 15v36" stroke="#bde2e7"/>
    </g>
    <g transform="rotate(7 32 32)">
      <rect x="19" y="9" width="36" height="48" rx="4" fill="#e1a046"/>
      <rect x="21" y="12" width="34" height="42" rx="3" fill="#fff9d9"/>
      <rect x="18" y="7" width="37" height="42" rx="4" fill="#ffcd74"/>
      <path d="M43 7v14l5-4 4 4V7" fill="#d94849"/>
      <path d="m23 40 5-14 3-.1L36 40m-11-5h9m13-4v9m0-6c-1-5-8-4-8 2 0 5 7 5 8 1" strokeWidth="2.6" fill="none"/>
    </g>
  </>,
  chat: <>
    <path d="M56 39q0 11-11 13l5 6-13-5H26q-12 0-13-12Z" fill="#328375"/>
    <path d="M4 26Q4 9 23 9h13q18 0 18 17v5q0 14-15 14H25L11 52l2-9Q4 39 4 26Z" fill="#fff4d2"/>
    <path d="M12 31Q10 15 24 15h12q11 0 11 13v3q-2 8-12 8H22q-9 0-10-8Z" fill="#407f6e" strokeWidth="1.6"/>
    <path d="M21 24v4m15-4v4" stroke="#fff7da" strokeWidth="3.4"/>
    <path d="M25 31q3.5 5 7 0" stroke="#fff7da" fill="none"/>
    <path d="M51 3q1 8 10 10-8 1-10 10-2-9-10-10 8-2 10-10Z" fill="#ffba52"/>
  </>,
  books: <g transform="rotate(-7 32 32)">
    <path d="M7 38h45q6 8 0 15H7Z" fill="#fff2cf"/>
    <path d="M55 53H12q-10 0-10-8t10-8h43v5H14q-4 0-4 3t4 3h41Z" fill="#e1a949"/>
    <path d="M12 24h41v14H12q3-7 0-14Z" fill="#fff8df"/>
    <path d="M12 22h41q8 0 8 8t-8 8H12v-5h39q3 0 3-3t-3-3H12Z" fill="#558cb9"/>
    <rect x="6" y="6" width="46" height="16" rx="4" fill="#da534b"/>
    <path d="M14 8v12m26-12v12m-18-6h9" stroke="#ffd48f"/>
    <path d="M35 33h8v12l-4-3-4 3Z" fill="#e74e3a"/>
  </g>,
  mind: <>
    <path d="M26 43h13v8l-7 4-7-4Z" fill="#ebb662"/>
    <path d="M17 37q0 9 7 9h16q6 0 6-9a21 21 0 1 0-29 0" fill="#ffe3a2"/>
    <path d="M32 35 22 25c-6-8 4-15 10-7 6-8 16-1 10 7Z" fill="#e96e76"/>
    <path d="M24 46h16m-14 5h12" strokeWidth="3"/>
    <path d="M7 30 3 33M9 11 4 7m49 4 5-4m-2 24 5 3" fill="none"/>
  </>,
  money: <>
    <ellipse cx="30" cy="49" rx="24" ry="7" fill="#cf8e30"/>
    <path d="M6 42v7c0 7 48 7 48 0v-7Z" fill="#f1ab48"/>
    <ellipse cx="30" cy="41" rx="24" ry="6" fill="#ffd274"/>
    <circle cx="36" cy="24" r="19" fill="#ffe29b"/>
    <circle cx="36" cy="24" r="14" fill="#f5b64b" stroke="#c07a34"/>
    <path d="M41 17h-7q-8 0-5 5 2 2 7 2 8 0 6 5-1 3-6 3h-6m6-18v20" fill="none" strokeWidth="2.8"/>
  </>,
};

export type Drawing = keyof typeof drawings;
export function FieldArt({name}:{name:Drawing}) {
  return <svg className="field-art" width="64" height="64" viewBox="0 0 64 64" aria-hidden="true"
    stroke="#443b31" strokeWidth="2.15" strokeLinecap="round" strokeLinejoin="round">
    <ellipse cx="32" cy="56" rx="26" ry="4" fill="#102517" opacity=".12" stroke="none"/>
    {drawings[name]}
  </svg>;
}
