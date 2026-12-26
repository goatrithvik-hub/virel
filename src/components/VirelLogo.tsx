interface VirelLogoProps {
  className?: string;
}

/**
 * Minimal geometric Virel brand mark: two calm overlapping planes
 * forming a stylized V with a subtle spark apex.
 */
export function VirelLogo({ className = 'w-6 h-6' }: VirelLogoProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="9" fill="#141C20" />
      <rect
        x="0.75"
        y="0.75"
        width="30.5"
        height="30.5"
        rx="8.25"
        stroke="#56B8B3"
        strokeOpacity="0.28"
        strokeWidth="1.5"
      />
      <path
        d="M8.5 10.5L16 23.5L20.1 16.4"
        stroke="#56B8B3"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M23.5 10.5L16 23.5"
        stroke="#8CA4E0"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity="0.92"
      />
      <circle cx="16" cy="9.5" r="2" fill="#E2B466" />
    </svg>
  );
}
