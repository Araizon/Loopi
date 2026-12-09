interface LoopiLogoProps {
  className?: string;
}

export function LoopiLogo({ className = 'w-7 h-7' }: LoopiLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="16" fill="#FF4D3D" />
      <path
        fill="#FFFFFF"
        d="M22.5 21C15.6 21 10 26.6 10 33.5S15.6 46 22.5 46c4.2 0 7.9-2.1 10.2-5.3l-3.9-3.6c-1.4 2.1-3.7 3.4-6.3 3.4-4.1 0-7.4-3.3-7.4-7s3.3-7 7.4-7c2.8 0 5.3 1.5 6.8 3.9l4.8 7.5c2.2 3.5 6.1 5.6 10.4 5.6 6.9 0 12.5-5.6 12.5-12.5S51.4 21 44.5 21c-4.2 0-7.9 2.1-10.2 5.3l3.9 3.6c1.4-2.1 3.7-3.4 6.3-3.4 4.1 0 7.4 3.3 7.4 7s-3.3 7-7.4 7c-2.8 0-5.3-1.5-6.8-3.9l-4.8-7.5C30.7 23.1 26.8 21 22.5 21Z"
      />
    </svg>
  );
}
