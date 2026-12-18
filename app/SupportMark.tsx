export default function SupportMark() {
    return (
        <span className="lab-support-mark" aria-hidden="true">
            <svg viewBox="0 0 48 48" fill="none">
                <path d="M9 40c1-7 7-11 15-11s14 4 15 11" fill="#9db7ff" />
                <path d="M15 21c0-6 3.8-10 9-10s9 4 9 10v3c0 5-4 9-9 9s-9-4-9-9z" fill="#edf3ff" />
                <path d="M14 23v-3a10 10 0 0 1 20 0v3m0 3v2a3 3 0 0 1-3 3h-4"
                    stroke="#172f90" strokeWidth="2" strokeLinecap="round" className="lab-headset-line" />
                <rect x="11.5" y="21" width="5" height="7" rx="2" fill="#9db7ff" />
                <rect x="31.5" y="21" width="5" height="7" rx="2" fill="#9db7ff" />
                <circle cx="20.5" cy="23.5" r="1" fill="#172f90" /><circle cx="27.5" cy="23.5" r="1" fill="#172f90" />
            </svg>
        </span>
    );
}
