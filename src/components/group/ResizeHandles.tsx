import React from "react";
import { ResizeDir } from "../../domain/layout";

const HANDLES: readonly { dir: ResizeDir; isCorner: boolean; title: string }[] = [
  { dir: "n", isCorner: false, title: "Zmień wysokość od góry" },
  { dir: "s", isCorner: false, title: "Zmień wysokość od dołu" },
  { dir: "e", isCorner: false, title: "Zmień szerokość z prawej" },
  { dir: "w", isCorner: false, title: "Zmień szerokość z lewej" },
  { dir: "nw", isCorner: true, title: "Zmień szerokość i wysokość (lewy górny róg)" },
  { dir: "ne", isCorner: true, title: "Zmień szerokość i wysokość (prawy górny róg)" },
  { dir: "sw", isCorner: true, title: "Zmień szerokość i wysokość (lewy dolny róg)" },
  { dir: "se", isCorner: true, title: "Zmień szerokość i wysokość (prawy dolny róg)" },
];

interface ResizeHandlesProps {
  variant: "group" | "widget";
  onStart: (dir: ResizeDir) => (e: React.MouseEvent) => void;
  onCornerDoubleClick?: () => void;
  cornerDoubleClickTitle?: string;
}

export const ResizeHandles: React.FC<ResizeHandlesProps> = ({
  variant,
  onStart,
  onCornerDoubleClick,
  cornerDoubleClickTitle,
}) => (
  <>
    {HANDLES.map(({ dir, isCorner, title }) => (
      <div
        key={dir}
        className={`rh rh--${variant} rh--${dir}`}
        title={isCorner && cornerDoubleClickTitle ? `${title} (${cornerDoubleClickTitle})` : title}
        onMouseDown={onStart(dir)}
        onDoubleClick={
          isCorner && onCornerDoubleClick
            ? (e) => {
                e.stopPropagation();
                onCornerDoubleClick();
              }
            : undefined
        }
      />
    ))}
  </>
);
