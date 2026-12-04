import React from "react";

interface IconProps {
  size?: number;
  color?: string;
  className?: string;
}

export const BrandLogoSvg: React.FC<{ size?: number }> = ({ size = 32 }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 64 64"
    aria-hidden="true"
  >
    <rect width="64" height="64" rx="14" fill="#14201B" />
    <g transform="translate(32 34) rotate(45) translate(-32 -32)">
      <rect x="16" y="22" width="8" height="26" fill="#E9E4D0" />
      <rect x="40" y="22" width="8" height="26" fill="#E9E4D0" />
      <rect x="26" y="26" width="12" height="20" fill="#E9E4D0" />
      <rect x="30" y="10" width="4" height="16" fill="#E9E4D0" />
    </g>
    <rect x="38" y="10" width="14" height="14" fill="#FF8A2A" />
  </svg>
);

export const TankUnitSvg: React.FC<{
  variant: "player" | "ally" | "enemy" | "destroyed" | "haunted";
  size?: number;
}> = ({ variant, size = 34 }) => {
  if (variant === "destroyed") {
    return (
      <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 96 96" aria-hidden="true">
        <path fill="#9aa79c" d="M14 20h18v62H14zM64 20h18v62H64zM34 30h28v46H34z" />
        <path stroke="#14201b" strokeWidth="14" d="M24 28l48 48M72 28L24 76" />
        <path stroke="#e9e4d0" strokeWidth="6" d="M28 32l40 40M68 32L28 72" />
      </svg>
    );
  }

  if (variant === "haunted") {
    return (
      <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 96 96" aria-hidden="true">
        <path fill="#e9e4d0" d="M14 20h18v62H14zM64 20h18v62H64zM34 30h28v46H34z" />
        <path
          fill="#e9e4d0"
          stroke="#14201b"
          strokeWidth="4"
          d="M43 6h10v32h6l7 8v16l-7 8H37l-7-8V46l7-8h6z"
        />
        <path
          stroke="#14201b"
          strokeWidth="3"
          d="M14 34h16M14 48h16M14 62h16M66 34h16M66 48h16M66 62h16"
        />
        <path fill="none" stroke="#ff8a2a" strokeWidth="3" strokeDasharray="10 7" d="M3 3h90v90H3z" />
        <path
          fill="#ff8a2a"
          stroke="#14201b"
          strokeWidth="3"
          d="M62 70l8-10h14l8 10v24l-7-5-8 5-8-5-7 5z"
        />
        <path fill="#14201b" d="M69 71h6v7h-6zM79 71h6v7h-6z" />
      </svg>
    );
  }

  const fill =
    variant === "player" ? "#e9e4d0" : variant === "ally" ? "#6fb7e8" : "#f0654f";

  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 96 96" aria-hidden="true">
      <path fill={fill} d="M14 20h18v62H14zM64 20h18v62H64zM34 30h28v46H34z" />
      <path
        fill={fill}
        stroke="#14201b"
        strokeWidth="4"
        d="M43 6h10v32h6l7 8v16l-7 8H37l-7-8V46l7-8h6z"
      />
      <path
        stroke="#14201b"
        strokeWidth="3"
        d="M14 34h16M14 48h16M14 62h16M66 34h16M66 48h16M66 62h16"
      />
      {variant === "ally" && <circle cx="48" cy="54" r="8" fill="#14201b" />}
      {variant === "enemy" && <path fill="#14201b" d="M48 44l10 10-10 10-10-10z" />}
    </svg>
  );
};

export const TargetBracketsSvg: React.FC<{ color?: string }> = ({ color = "#14201b" }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 96 96" aria-hidden="true">
    <path
      fill="none"
      stroke={color}
      strokeWidth="6"
      d="M12 30V12h18M66 12h18v18M84 66v18H66M30 84H12V66"
    />
    <path fill={color} d="M40 40h16v16H40z" />
  </svg>
);

export const PickupTileOverlaySvg: React.FC = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="100%"
    height="100%"
    viewBox="0 0 96 96"
    style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
    aria-hidden="true"
  >
    <path
      fill="none"
      stroke="#6fb7e8"
      strokeWidth="4"
      d="M8 24V8h16M72 8h16v16M88 72v16H72M24 88H8V72"
    />
    <path fill="#6fb7e8" d="M27 30h14l7 7 7-7h14l5 7v14L48 77 22 51V37z" />
  </svg>
);

export const AllyRangeOverlaySvg: React.FC = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="100%"
    height="100%"
    viewBox="0 0 96 96"
    style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
    aria-hidden="true"
  >
    <path fill="#6fb7e8" fillOpacity="0.16" d="M0 0h96v96H0z" />
    <path fill="none" stroke="#6fb7e8" strokeWidth="3" strokeDasharray="12 8" d="M3 3h90v90H3z" />
  </svg>
);

export const EnemyRangeOverlaySvg: React.FC = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="100%"
    height="100%"
    viewBox="0 0 96 96"
    style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
    aria-hidden="true"
  >
    <path fill="#f0654f" fillOpacity="0.16" d="M0 0h96v96H0z" />
    <path
      stroke="#f0654f"
      strokeOpacity="0.5"
      strokeWidth="3"
      d="M0 32L32 0M0 64L64 0M0 96L96 0M32 96l64-64M64 96l32-32"
    />
    <path fill="none" stroke="#f0654f" strokeWidth="3" d="M1.5 1.5h93v93h-93z" />
  </svg>
);

export const MoveBlockIcon: React.FC<IconProps> = ({ size = 16, color = "currentColor", className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path fill={color} d="M12 1l5 6h-3v3h3V7l6 5-6 5v-3h-3v3h3l-5 6-5-6h3v-3H7v3l-6-5 6-5v3h3V7H7z" />
  </svg>
);

export const FireBlockIcon: React.FC<IconProps> = ({ size = 16, color = "currentColor", className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path fill={color} d="M12 1l3 7 7-3-3 7 3 7-7-3-3 7-3-7-7 3 3-7-3-7 7 3z" />
  </svg>
);

export const RangeBlockIcon: React.FC<IconProps> = ({ size = 16, color = "currentColor", className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path fill="none" stroke={color} strokeWidth="3" d="M2 8V2h6M16 2h6v6M22 16v6h-6M8 22H2v-6" />
    <path fill={color} d="M9 9h6v6H9z" />
  </svg>
);

export const HealthBlockIcon: React.FC<IconProps> = ({ size = 16, color = "currentColor", className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path fill={color} d="M3 4h6l3 3 3-3h6l2 3v6L12 22 1 13V7z" />
  </svg>
);

export const ApBlockIcon: React.FC<IconProps> = ({ size = 16, color = "currentColor", className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path fill={color} d="M13 1L4 14h7l-2 9 11-14h-7z" />
  </svg>
);

export const GiveBlockIcon: React.FC<IconProps> = ({ size = 16, color = "currentColor", className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path fill={color} d="M2 9h11V3l10 9-10 9v-6H2z" />
  </svg>
);

export const VoteBlockIcon: React.FC<IconProps> = ({ size = 16, color = "currentColor", className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path fill={color} d="M3 13h5v3h8v-3h5v9H3zM8 2h8v11H8z" />
    <path fill="none" stroke="#14201b" strokeWidth="2" d="M10 7l2 2 3-4" />
  </svg>
);

export const EndTurnBlockIcon: React.FC<IconProps> = ({ size = 16, color = "currentColor", className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path fill={color} d="M3 3l11 9-11 9zM16 3h5v18h-5z" />
  </svg>
);

export const GhostBlockIcon: React.FC<IconProps> = ({ size = 16, color = "currentColor", className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path fill={color} d="M6 3h12l3 4v14l-3-3-3 3-3-3-3 3-3-3-3 3V7z" />
    <path fill="#14201b" d="M8 9h3v3H8zM13 9h3v3h-3z" />
  </svg>
);

export const TrophyBlockIcon: React.FC<IconProps> = ({ size = 16, color = "currentColor", className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path fill={color} d="M6 2h12v8l-4 4v3h3v2h2v3H5v-3h2v-2h3v-3l-4-4z" />
    <path fill="none" stroke={color} strokeWidth="2.5" d="M6 4H2v4l4 2M18 4h4v4l-4 2" />
  </svg>
);
