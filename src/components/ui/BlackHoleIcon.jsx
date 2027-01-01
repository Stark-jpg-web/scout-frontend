export default function BlackHoleIcon({ size = 20, className = '' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Accretion disk back arc */}
      <ellipse
        cx="12"
        cy="12"
        rx="10.2"
        ry="3.1"
        transform="rotate(-22 12 12)"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeOpacity="0.45"
      />
      {/* Photon ring */}
      <circle
        cx="12"
        cy="12"
        r="5.6"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      {/* Event horizon core */}
      <circle cx="12" cy="12" r="4.1" fill="currentColor" />
      {/* Accretion disk front bright arc crossing in front of horizon */}
      <path
        d="M2.6 15.8C6.6 14.5 13.8 11.6 21.4 8.2"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </svg>
  )
}
