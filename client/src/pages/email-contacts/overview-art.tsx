import type { ReactNode } from "react";

function Illustration({ children }: { children: ReactNode }) {
  return (
    <svg
      className="ct-stat-art"
      aria-hidden="true"
      viewBox="0 0 100 88"
      fill="none"
      stroke="#17171d"
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

export function ContactsArt() {
  return (
    <Illustration>
      <g transform="rotate(9 65 46)">
        <path d="M44 63c0-13 8-21 21-21s21 8 21 21q-21 8-42 0Z" fill="#b6a1ff" />
        <circle cx="65" cy="30" r="13" fill="#ffb6a3" />
        <path d="M61 28v1m8-1v1m-7 5q3 3 6 0" strokeWidth="2.3" />
      </g>
      <g transform="rotate(-8 38 50)">
        <path d="M13 70c0-15 10-24 25-24s25 9 25 24q-25 10-50 0Z" fill="#76acff" />
        <path d="M21 62q2-6 9-8" stroke="white" />
        <circle cx="38" cy="31" r="16" fill="#ffdf72" />
        <path d="M33 28v2m10-2v2m-9 6q4 4 8 0" strokeWidth="2.5" />
      </g>
      <path stroke="currentColor" d="M10 31 4 29m11-6-4-6m71 0 4-6m0 13 7-2" />
      <path d="m75 60 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z" fill="#fff8dc" />
    </Illustration>
  );
}

export function SubscribersArt() {
  return (
    <Illustration>
      <g transform="rotate(-10 50 45)">
        <path
          d="M42 14q8-10 16 0 13-4 16 9 13 3 9 16 10 8 0 16 4 13-9 16-3 13-16 9-8 10-16 0-13 4-16-9-13-3-9-16-10-8 0-16-4-13 9-16 3-13 16-9Z"
          transform="translate(0 -3)"
          fill="#74df9d"
        />
        <path d="m29 44 7-7 10 10 20-19 7 7-27 26Z" fill="#fffef5" />
      </g>
      <path d="m20 9 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z" fill="#ffda62" />
      <path stroke="currentColor" d="M80 17l4-7m3 13 7-3M10 64l-5 3m12 3-3 6" />
    </Illustration>
  );
}

export function ListsArt() {
  return (
    <Illustration>
      <rect x="23" y="15" width="53" height="62" rx="7" fill="#aa8df9" transform="rotate(10 50 46)" />
      <g transform="rotate(-9 48 44)">
        <rect x="19" y="10" width="54" height="64" rx="7" fill="#fffdf7" />
        <rect x="33" y="6" width="26" height="11" rx="4" fill="#c7b2ff" />
        <circle cx="32" cy="30" r="4" fill="#ff98b2" />
        <circle cx="32" cy="44" r="4" fill="#ffda62" />
        <circle cx="32" cy="58" r="4" fill="#85e3aa" />
        <path d="M44 30h18M44 44h16M44 58h12" />
      </g>
      <path stroke="currentColor" d="M84 14l4-7m-1 14 7-3M15 58l-7 3m10 5-4 6" />
      <path d="m82 47 3 9 9 3-9 3-3 9-3-9-9-3 9-3Z" fill="#ffda62" />
    </Illustration>
  );
}

export function EngagementArt() {
  return (
    <Illustration>
      <g transform="rotate(9 50 46)">
        <path d="M16 39 46 12q4-4 8 0l30 27v25H16Z" fill="#ff9867" />
        <rect x="26" y="17" width="48" height="44" rx="5" fill="#fffdf7" />
        <path d="M50 46C26 32 44 21 50 30c6-9 24 2 0 16Z" fill="#ff819d" />
        <path d="M16 39 50 60 84 39v30q0 6-6 6H22q-6 0-6-6Z" fill="#ffca68" />
        <path d="m18 73 27-19q5-4 10 0l27 19q-1 2-5 2H23q-4 0-5-2Z" fill="#ffdc86" />
      </g>
      <path stroke="currentColor" d="m17 16-4-6m-2 13-7-2m85 44 6 2m-10 6 3 5" />
      <path d="m86 9 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z" fill="#ffda62" />
    </Illustration>
  );
}
