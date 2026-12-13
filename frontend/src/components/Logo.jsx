export default function Logo({ className = 'size-8' }) {
  return (
    <svg viewBox="0 0 32 32" className={className} role="img" aria-label="AgentDesk logo">
      <rect width="32" height="32" rx="8" fill="#4f46e5" />
      <path
        d="M9 22.5 16 8l7 14.5"
        fill="none"
        stroke="#fff"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M11.8 18h8.4" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="25" cy="7" r="2.2" fill="#a5b4fc" />
    </svg>
  )
}
