import React from "react";
import { useUIStore } from "../stores/index.ts";
import logoDark  from "../../assets/images/dark_theme_logo.png";
import logoLight from "../../assets/images/light_theme_one_logo.png";

interface LogoBrandProps {
  height?: number;
  style?: React.CSSProperties;
  className?: string;
}

export default function LogoBrand({ height = 28, style, className }: LogoBrandProps) {
  const { theme } = useUIStore();
  return (
    <img
      src={theme === "dark" ? logoDark : logoLight}
      alt="Dine-OS"
      height={height}
      style={{ display: "block", objectFit: "contain", ...style }}
      className={className}
    />
  );
}
