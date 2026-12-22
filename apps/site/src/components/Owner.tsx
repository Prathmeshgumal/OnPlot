import { WORKERS } from '../world/people';

const BOX = '0 0 1000 760';

/** The business owner, drawn behind the map. The map itself shrinks into #owner-screen. */
export function OwnerBack() {
  return (
    <div className="owner owner-back" aria-hidden="true">
      <svg viewBox={BOX} className="owner-art">
        <circle cx="430" cy="400" r="330" fill="#ffd591" />
        <g fill="#eb9f4c">
          <path d="M60 640V500h70v-60h80v90h60v110zM700 640V470h60v-70h90v110h70v130z" />
          <path d="M170 440V250M130 268h230M170 250l130 18M170 250l-40 18" stroke="#eb9f4c" strokeWidth="7" fill="none" />
        </g>
        <g className="owner-body">
          <g className="owner-fist">
            <path d="M150 760C120 660 110 590 120 500" stroke="#2f6f8f" strokeWidth="78" strokeLinecap="round" fill="none" />
            <path d="M120 505v-55" stroke="#b9774b" strokeWidth="50" strokeLinecap="round" />
            <rect x="82" y="372" width="82" height="80" rx="28" fill="#b9774b" />
            <path d="M104 384v36M125 380v38M146 384v34" stroke="#94592f" strokeWidth="5" strokeLinecap="round" />
          </g>
          <path d="M150 780c0-170 60-262 180-262s182 92 182 262z" fill="#3a86a8" />
          <path d="M278 524l52 70 54-70-8-30h-90z" fill="#fff6e6" />
          <path d="M330 594v180" stroke="#2f6f8f" strokeWidth="5" />
          <path d="M292 440h78v70c-20 34-58 34-78 0z" fill="#a4653b" />
          <g className="owner-head">
            <circle cx="238" cy="350" r="20" fill="#b9774b" />
            <circle cx="424" cy="350" r="20" fill="#b9774b" />
            <path d="M240 300c0-90 182-90 182 0v70c0 120-182 120-182 0z" fill="#c4825a" />
            <path d="M236 330v-50h190v50c-14-20-18-30-20-44H256c-2 14-6 26-20 44z" fill="#2a2024" />
            <g className="owner-cheeks" fill="#e58a62">
              <circle cx="276" cy="392" r="17" />
              <circle cx="392" cy="392" r="17" />
            </g>
            <g className="owner-brows" stroke="#2a2024" strokeWidth="9" strokeLinecap="round" fill="none">
              <path d="M280 326q18-9 36 0M354 326q18-9 36 0" />
            </g>
            <g fill="#fff">
              <ellipse cx="300" cy="352" rx="17" ry="14" />
              <ellipse cx="374" cy="352" rx="17" ry="14" />
            </g>
            <g className="owner-eyes" fill="#2a2024">
              <circle cx="308" cy="355" r="8.5" />
              <circle cx="382" cy="355" r="8.5" />
            </g>
            <path d="M338 356q12 26-6 28" stroke="#94592f" strokeWidth="6" strokeLinecap="round" fill="none" />
            <path className="owner-flat" d="M312 416h44" stroke="#5e2f1c" strokeWidth="7" strokeLinecap="round" />
            <g className="owner-smile">
              <path d="M288 404q46 14 92 0c-4 62-88 62-92 0z" fill="#5e2f1c" />
              <path d="M292 406q42 12 84 0l-3 15q-39 8-78 0z" fill="#fff" />
            </g>
            <path d="M222 286c0-128 218-128 218 0z" fill="#fff" />
            <path d="M212 286h238" stroke="#e6e0d2" strokeWidth="17" strokeLinecap="round" />
            <path d="M318 188h26v84h-26z" fill="#ece6d9" />
          </g>
          <path d="M470 660C520 720 580 690 650 590" stroke="#3a86a8" strokeWidth="84" strokeLinecap="round" fill="none" />
          <path d="M630 612l34-46" stroke="#b9774b" strokeWidth="56" strokeLinecap="round" />
          <path d="M636 560c20-50 90-70 150-50l20 70-90 60z" fill="#b9774b" />
        </g>
        <rect x="626" y="116" width="278" height="528" rx="42" fill="#17171a" />
        <rect id="owner-screen" x="640" y="130" width="250" height="500" rx="28" fill="#123f44" />
      </svg>
    </div>
  );
}

/** Drawn over the map once it is on the phone: the app's header, and fingers holding the phone. */
export function OwnerFront() {
  const toReview = WORKERS.filter((w) => w.fakeGps).length;
  return (
    <div className="owner owner-front" aria-hidden="true">
      <svg viewBox={BOX} className="owner-art">
        <g className="owner-ui">
          <path d="M640 206v-48a28 28 0 0 1 28-28h194a28 28 0 0 1 28 28v48z" fill="#f6f6f4" />
          <text x="660" y="180" className="ui-title">Today</text>
          <circle cx="838" cy="174" r="5" fill="#15803d" />
          <text x="849" y="179" className="ui-small">Live</text>
          <path d="M640 548h250v54a28 28 0 0 1-28 28H668a28 28 0 0 1-28-28z" fill="#f6f6f4" />
          <text x="660" y="590" className="ui-number">{WORKERS.length}</text>
          <text x="660" y="611" className="ui-small">working now</text>
          <text x="786" y="590" className="ui-number ui-warn">{toReview}</text>
          <text x="786" y="611" className="ui-small">to review</text>
        </g>
        <g fill="#b9774b" stroke="#94592f" strokeWidth="4">
          <rect x="604" y="420" width="42" height="34" rx="17" />
          <rect x="600" y="460" width="48" height="36" rx="18" />
          <rect x="602" y="502" width="46" height="36" rx="18" />
          <rect x="608" y="544" width="38" height="32" rx="16" />
        </g>
      </svg>
    </div>
  );
}
