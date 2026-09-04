import React from "react";

export const ZabbixLogo: React.FC<{ className?: string }> = ({ className = "w-4 h-4" }) => (
  <svg 
    viewBox="0 0 24 24" 
    fill="none" 
    xmlns="http://www.w3.org/2000/svg"
    className={`shrink-0 inline-block drop-shadow-sm ${className}`}
  >
    <rect width="24" height="24" rx="5" fill="#E01B22" />
    <path 
      d="M6 7H18L8.5 17H18V19H6L15.5 9H6V7Z" 
      fill="#FFFFFF" 
    />
  </svg>
);
