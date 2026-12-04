const shapes = {
  plus: <path d="M12 5v14M5 12h14" />,
  chevronRight: <path d="m9 6 6 6-6 6" />,
  clover: <>
    <path d="M12 11C5 11 2 9 3 6c.5-1.5 2-2 3.5-1.5C6 3 7 2 8.5 2 11 2 12 6 12 11Z" />
    <path d="M12 11c0-5 1-9 3.5-9C17 2 18 3 17.5 4.5 19 4 20.5 4.5 21 6c1 3-2 5-9 5Z" />
    <path d="M12 11c-7 0-10 2-9 5 .5 1.5 2 2 3.5 1.5C6 19 7 20 8.5 20c2.5 0 3.5-4 3.5-9Z" />
    <path d="M12 11c7 0 10 2 9 5-.5 1.5-2 2-3.5 1.5C18 19 17 20 15.5 20c-2.5 0-3.5-4-3.5-9Zm0 0c1 5 1 9-1 11" />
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
