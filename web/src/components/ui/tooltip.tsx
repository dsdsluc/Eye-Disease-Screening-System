"use client"

import * as React from "react"
import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip"

import { cn } from "@/lib/utils"

type Side = "top" | "right" | "bottom" | "left"

/** Small hover/focus tooltip (base-ui Tooltip). `children` must be a single
 * element that forwards its ref and props (a Link, button, span...), since
 * it becomes the trigger itself -- no extra wrapper element is added. */
function Tooltip({
  content,
  children,
  side = "top",
  sideOffset = 8,
  delay = 200,
  className,
}: {
  content: React.ReactNode
  children: React.ReactElement
  side?: Side
  sideOffset?: number
  delay?: number
  className?: string
}) {
  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger delay={delay} render={children as React.ReactElement<Record<string, unknown>>} />
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Positioner side={side} sideOffset={sideOffset} className="z-50">
          <TooltipPrimitive.Popup
            data-slot="tooltip"
            className={cn(
              "max-w-64 rounded-lg bg-foreground px-3 py-2 text-xs leading-relaxed text-background shadow-lg transition-[opacity,transform] duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0",
              className
            )}
          >
            {content}
          </TooltipPrimitive.Popup>
        </TooltipPrimitive.Positioner>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  )
}

export { Tooltip }
