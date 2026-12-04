import React from "react";
import "flag-icons/css/flag-icons.min.css";
import { flagEmojiToIso } from "@ttt/shared";

const regionNames =
  typeof Intl !== "undefined" && "DisplayNames" in Intl
    ? new Intl.DisplayNames(["en"], { type: "region" })
    : null;

export function getFlagLabel(flag: string): string {
  const iso = flagEmojiToIso(flag);
  if (!iso) return flag;
  return regionNames?.of(iso.toUpperCase()) ?? iso.toUpperCase();
}

interface FlagIconProps {
  flag: string;
  size?: number | string;
  className?: string;
}

export const FlagIcon: React.FC<FlagIconProps> = ({
  flag,
  size = "100%",
  className,
}) => {
  const iso = flagEmojiToIso(flag);
  const label = getFlagLabel(flag);

  if (!iso) {
    return (
      <span
        className={className}
        aria-label={label}
        style={{ fontSize: typeof size === "number" ? size * 0.75 : 16, lineHeight: 1 }}
      >
        {flag}
      </span>
    );
  }

  return (
    <span
      className={`fi fis fi-${iso}${className ? ` ${className}` : ""}`}
      role="img"
      aria-label={label}
      style={{
        display: "block",
        width: size,
        height: size,
        borderRadius: "inherit",
        backgroundSize: "cover",
        boxShadow: "inset 0 0 0 1px rgba(255, 255, 255, 0.22)",
        flexShrink: 0,
      }}
    />
  );
};
