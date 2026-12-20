export const CHARACTERS = Object.freeze([
  Object.freeze({
    id: 'orban',
    name: 'Orbán Viktor',
    code: 'OV',
    role: 'Vector variant 01',
    color: '#d9ff43',
    accent: '#ff5d73',
  }),
  Object.freeze({
    id: 'sesztak',
    name: 'Seszták Miklós',
    code: 'SM',
    role: 'Vector variant 02',
    color: '#55e6ff',
    accent: '#ff8a5c',
  }),
  Object.freeze({
    id: 'gyurcsany',
    name: 'Gyurcsány Ferenc',
    code: 'GF',
    role: 'Vector variant 03',
    color: '#ff7b9c',
    accent: '#a98bff',
  }),
  Object.freeze({
    id: 'magyar',
    name: 'Magyar Péter',
    code: 'MP',
    role: 'Vector variant 04',
    color: '#a98bff',
    accent: '#d9ff43',
  }),
  Object.freeze({
    id: 'toroczkai',
    name: 'Toroczkai László',
    code: 'TL',
    role: 'Secret vector variant',
    color: '#ffcc66',
    accent: '#55e6ff',
  }),
]);

const DETAILS = {
  orban: {
    skin: '#efb38f',
    hair: '#e8e4dc',
    shirt: '#17243d',
    shirtAccent: '#f4f0e8',
    tie: '#d94b64',
    background: '#5d6b35',
    hairPath: 'M65 91 Q58 42 104 30 Q154 13 181 56 L178 94 L162 71 Q127 55 91 68 L76 101 Z',
    extra: '<path d="M92 91 Q108 82 122 90 M139 89 Q154 81 167 89" fill="none" stroke="#704c3d" stroke-width="5" stroke-linecap="round"/><path d="M108 222 L120 205 L132 222 L126 260 L114 260 Z" fill="#d94b64"/>',
  },
  sesztak: {
    skin: '#e8a47d',
    hair: '#6b3e2e',
    shirt: '#123d46',
    shirtAccent: '#d9f7f4',
    tie: '#55e6ff',
    background: '#24515a',
    hairPath: 'M63 93 Q54 52 88 32 Q132 5 174 39 Q190 52 181 91 L165 69 Q139 43 102 57 Q82 63 75 96 Z',
    extra: '<path d="M99 158 Q120 145 143 158 Q123 169 99 158 Z" fill="#6b3e2e"/><path d="M108 222 L120 205 L132 222 L126 260 L114 260 Z" fill="#55e6ff"/>',
  },
  gyurcsany: {
    skin: '#efb18e',
    hair: '#b9b8bd',
    shirt: '#3b2345',
    shirtAccent: '#f4d7e2',
    tie: '#ff7b9c',
    background: '#623b58',
    hairPath: 'M64 94 Q54 51 90 30 Q134 10 173 40 Q188 54 180 96 L168 76 Q143 52 108 58 Q80 62 75 98 Z',
    extra: '<g fill="none" stroke="#292433" stroke-width="5"><circle cx="102" cy="116" r="22"/><circle cx="151" cy="116" r="22"/><path d="M124 116 L129 116 M80 112 L67 107 M173 112 L183 107"/></g><path d="M83 161 Q91 205 123 211 Q155 204 169 160 Q153 183 125 181 Q102 183 83 161 Z" fill="#b9b8bd" opacity=".72"/><path d="M108 222 L120 205 L132 222 L126 260 L114 260 Z" fill="#ff7b9c"/>',
  },
  magyar: {
    skin: '#f0b48e',
    hair: '#3b2b27',
    shirt: '#202c52',
    shirtAccent: '#eef1ff',
    tie: '#d9ff43',
    background: '#464069',
    hairPath: 'M63 91 Q57 47 91 29 Q135 7 174 38 Q190 53 181 93 L167 70 Q130 48 93 62 L75 96 Z',
    extra: '<path d="M91 91 Q107 85 121 91 M140 90 Q155 83 169 90" fill="none" stroke="#3b2b27" stroke-width="5" stroke-linecap="round"/><path d="M108 222 L120 205 L132 222 L126 260 L114 260 Z" fill="#d9ff43"/>',
  },
  toroczkai: {
    skin: '#e7aa82',
    hair: '#5a4132',
    shirt: '#233d32',
    shirtAccent: '#e5e0cf',
    tie: '#ffcc66',
    background: '#5c4a2d',
    hairPath: 'M62 94 Q54 48 91 28 Q137 8 176 42 Q190 58 180 98 L165 71 Q128 49 92 63 L75 99 Z',
    extra: '<path d="M76 146 Q82 207 121 218 Q162 208 173 145 L157 165 Q145 181 122 182 Q99 181 88 164 Z" fill="#5a4132"/><path d="M102 158 Q121 168 143 157 Q122 178 102 158 Z" fill="#e7aa82"/><path d="M91 91 Q107 82 122 90 M139 89 Q155 81 170 90" fill="none" stroke="#5a4132" stroke-width="6" stroke-linecap="round"/><path d="M108 222 L120 205 L132 222 L126 260 L114 260 Z" fill="#ffcc66"/>',
  },
};

let portraitCounter = 0;

export function getCharacter(characterId) {
  const character = CHARACTERS.find((item) => item.id === characterId);
  if (!character) throw new RangeError(`Unknown character: ${characterId}`);
  return character;
}

export function portraitSVG(characterId, decorative = false) {
  const character = getCharacter(characterId);
  const detail = DETAILS[characterId];
  const uid = `portrait-${characterId}-${portraitCounter++}`;
  const accessibility = decorative
    ? 'aria-hidden="true"'
    : `role="img" aria-label="Original vector caricature of ${character.name}"`;

  return `<svg class="portrait-svg" viewBox="0 0 240 260" xmlns="http://www.w3.org/2000/svg" ${accessibility} focusable="false">
    <defs>
      <linearGradient id="${uid}-bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${detail.background}"/>
        <stop offset="1" stop-color="#11101a"/>
      </linearGradient>
      <linearGradient id="${uid}-shirt" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${detail.shirt}"/>
        <stop offset="1" stop-color="#0c0c13"/>
      </linearGradient>
      <clipPath id="${uid}-clip"><rect width="240" height="260" rx="28"/></clipPath>
    </defs>
    <g clip-path="url(#${uid}-clip)">
      <rect width="240" height="260" fill="url(#${uid}-bg)"/>
      <circle cx="202" cy="42" r="72" fill="${character.color}" opacity=".16"/>
      <circle cx="24" cy="220" r="88" fill="${character.accent}" opacity=".12"/>
      <path d="M0 72 L240 0 M0 132 L240 60 M0 192 L240 120 M0 252 L240 180" stroke="#fff" stroke-opacity=".045" stroke-width="18"/>
      <path d="M35 260 Q42 215 91 202 L149 202 Q200 216 207 260 Z" fill="url(#${uid}-shirt)"/>
      <path d="M91 202 L120 231 L149 202 L162 260 L78 260 Z" fill="${detail.shirtAccent}"/>
      <path d="M91 202 L120 231 L96 260 L70 260 Z M149 202 L120 231 L144 260 L171 260 Z" fill="${detail.shirt}"/>
      <path d="M101 178 L99 211 Q120 229 141 211 L139 178 Z" fill="${detail.skin}"/>
      <ellipse cx="69" cy="125" rx="15" ry="22" fill="${detail.skin}"/>
      <ellipse cx="174" cy="125" rx="15" ry="22" fill="${detail.skin}"/>
      <path d="M69 86 Q72 49 121 47 Q172 49 175 91 L169 151 Q161 190 122 199 Q82 190 74 151 Z" fill="${detail.skin}"/>
      <path d="${detail.hairPath}" fill="${detail.hair}"/>
      <path d="M88 108 Q101 101 115 108 M137 108 Q151 101 164 108" fill="none" stroke="${detail.hair}" stroke-width="5" stroke-linecap="round"/>
      <g fill="#17141d">
        <ellipse cx="103" cy="120" rx="5" ry="6"/>
        <ellipse cx="150" cy="120" rx="5" ry="6"/>
      </g>
      <g fill="#fff" opacity=".85">
        <circle cx="105" cy="118" r="1.5"/>
        <circle cx="152" cy="118" r="1.5"/>
      </g>
      <path d="M124 119 L116 148 Q122 154 132 148" fill="none" stroke="#a66f55" stroke-width="4" stroke-linecap="round"/>
      <path d="M103 165 Q122 176 143 163" fill="none" stroke="#7e4640" stroke-width="4" stroke-linecap="round"/>
      ${detail.extra}
      <path d="M14 232 L74 260 M166 260 L228 224" stroke="${character.color}" stroke-width="8" opacity=".55"/>
      <rect x="8" y="8" width="224" height="244" rx="22" fill="none" stroke="#fff" stroke-opacity=".13" stroke-width="2"/>
    </g>
  </svg>`;
}
