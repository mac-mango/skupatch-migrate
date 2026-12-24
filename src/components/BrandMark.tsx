import React from "react";

export function BrandMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="9" fill="#111916" />
      <rect
        x="0.75"
        y="0.75"
        width="34.5"
        height="34.5"
        rx="8.25"
        stroke="white"
        strokeOpacity="0.14"
        strokeWidth="1.5"
      />
      {/* Stacked source sheet */}
      <rect
        x="7.5"
        y="9.5"
        width="12"
        height="17"
        rx="2.5"
        fill="#22352C"
        stroke="#4ADE80"
        strokeOpacity="0.45"
        strokeWidth="1.25"
      />
      <path
        d="M10.5 14H16.5M10.5 18H15M10.5 22H16.5"
        stroke="#A7F3D0"
        strokeOpacity="0.75"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      {/* Clean migrated target sheet + transfer chevron */}
      <rect
        x="16.5"
        y="9.5"
        width="12"
        height="17"
        rx="2.5"
        fill="#0F5C3A"
        stroke="#6EE7B7"
        strokeWidth="1.25"
      />
      <path
        d="M20.25 18H24.75M24.75 18L22.5 15.75M24.75 18L22.5 20.25"
        stroke="#FFFFFF"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
