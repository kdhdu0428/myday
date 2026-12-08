const shapes = {
  search: <><circle cx="10.5" cy="10.5" r="5.5" /><path d="m15 15 5 5" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  chevronRight: <path d="m9 6 6 6-6 6" />,
  edit: <><path d="m14 6 4 4M4 20l1-5L16 4a2.8 2.8 0 0 1 4 4L9 19Z" /></>,
  userPlus: <><circle cx="9" cy="8" r="3" /><path d="M3 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2m4-14v6m-3-3h6" /></>,
  trash: <><path d="M4 6h16M9 6V3h6v3M6 6l1 14h10l1-14M10 10v6m4-6v6" /></>,
  pageTurn: <>
    <defs>
      <linearGradient id="brand-notebook-rainbow" gradientUnits="userSpaceOnUse" x1="5" y1="2" x2="20" y2="21">
        <stop offset="0%" stopColor="#db3346" />
        <stop offset="17%" stopColor="#e86b26" />
        <stop offset="33%" stopColor="#e5ad13" />
        <stop offset="50%" stopColor="#339c59" />
        <stop offset="67%" stopColor="#2386cb" />
        <stop offset="83%" stopColor="#5149bc" />
        <stop offset="100%" stopColor="#923fb0" />
      </linearGradient>
    </defs>
    <g stroke="url(#brand-notebook-rainbow)">
      <rect x="5" y="7" width="14" height="14" rx="2" />
      <path d="M5 9c0-3 2-5 4-7h13c-2.2 2-3 4-3 7" />
      <path d="M9 7v2m6-2v2m-6 4h6m-6 4h4" />
    </g>
  </>,
  home: <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" /><path d="M9 21v-7h6v7" /></>,
  tasks: <><rect x="4" y="4" width="16" height="17" rx="3" /><path d="M9 3h6M8 13l3 3 5-6" /></>,
  diary: <><rect x="5" y="3" width="15" height="18" rx="2" /><path d="M9 3v18m3-13h5m-5 4h4M3 7h3m-3 5h3m-3 5h3" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M7 3v4m10-4v4M3 10h18m-13 5h2m4 0h2" /></>,
  calendarNext: <><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M7 3v4m10-4v4M3 10h18m-12 5h6m-2-2 2 2-2 2" /></>,
  star: <path d="m12 3 2.8 5.7 6.3.9-4.5 4.4 1 6.3-5.6-3-5.6 3 1-6.3-4.5-4.4 6.3-.9Z" />,
  user: <><circle cx="12" cy="8" r="3" /><path d="M5 20v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2" /></>,
  users: <><circle cx="9" cy="8" r="3" /><path d="M3 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2m1-15a3 3 0 0 1 0 6m2 3a4 4 0 0 1 3 4v2" /></>,
  chart: <><rect x="3" y="3" width="18" height="18" rx="3" /><path d="M8 16v-2m4 2v-5m4 5V8" /></>,
  sun: <><circle cx="12" cy="12" r="4.5" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5" /></>,
  cloud: <path d="M7 18a4 4 0 1 1 .5-8A5.5 5.5 0 0 1 18 11a3.5 3.5 0 0 1-.5 7H7Z" />,
  droplet: <path d="M12 3c-2 3.5-6 7-6 11a6 6 0 0 0 12 0c0-4-4-7.5-6-11Z" />,
  partlyCloudy: <><path d="M4 14a4 4 0 1 1 6-5M7 2v1M2 5l1 1m10-1-1 1M1 10h1" /><path d="M8 20a3 3 0 1 1 .5-6A4.5 4.5 0 0 1 17 14a3 3 0 1 1 1 6Z" /></>,
  fog: <path d="M5 11a3 3 0 0 1 4-4 4 4 0 0 1 7.5 1A3 3 0 0 1 20 11M3 14h18M5 17h14M7 20h10" />,
  snow: <path d="M12 3v18M4 7.5l16 9M4 16.5l16-9M9 5l3 3 3-3M9 19l3-3 3 3" />,
  thunder: <path d="M8 16H7a4 4 0 1 1 .5-8A5.5 5.5 0 0 1 18 9a3.5 3.5 0 0 1 0 7h-1m-4-4-3 5h4l-3 5" />,
  weatherUnknown: <><circle cx="12" cy="12" r="9" /><path d="M9 9a3 3 0 1 1 5 2c-1 .8-2 1.1-2 3m0 3h.01" /></>,
}

export type IconName = keyof typeof shapes

export function Icon({ name }: { name: IconName }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {shapes[name]}
    </svg>
  )
}
