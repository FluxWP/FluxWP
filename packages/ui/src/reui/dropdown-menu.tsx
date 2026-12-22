// ReUI · registry/bases/radix/ui/dropdown-menu.tsx (MIT, see LICENSE.md)
"use client"

import * as React from "react"
import { clsx as cn } from "clsx"
import { usePortalTarget } from "./portal"
import * as DropdownMenuPrimitive from "@radix-ui/react-dropdown-menu"

function DropdownMenu({
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Root>) {
  const dir = typeof document !== "undefined" && document.documentElement.dir === "rtl" ? "rtl" : "ltr"
  return <DropdownMenuPrimitive.Root dir={dir} data-slot="dropdown-menu" {...props} />
}

/**
 * Where the press that opened the menu started. On phones and in narrow windows the menu is a bottom sheet that can
 * cover its button: the rest of that press (release, tap) must not pick the item now under the finger, as in Radix
 * Select. The next press starts clean.
 */
let opening: { x: number; y: number } | null = null
const forget = () => { opening = null }
const samePress = (event: React.MouseEvent) =>
  opening !== null && Math.hypot(event.clientX - opening.x, event.clientY - opening.y) <= 10

function DropdownMenuTrigger({
  onPointerDown,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Trigger>) {
  return (
    <DropdownMenuPrimitive.Trigger
      data-slot="dropdown-menu-trigger"
      onPointerDown={(event) => {
        opening = { x: event.clientX, y: event.clientY }
        window.addEventListener("pointerdown", forget, { once: true, capture: true })
        onPointerDown?.(event)
      }}
      {...props}
    />
  )
}

function DropdownMenuContent({
  container,
  className,
  align = "start",
  sideOffset = 4,
  onPointerUpCapture,
  onClickCapture,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Content> & {
  container?: HTMLElement | null
}) {
  const { target, marker } = usePortalTarget(container)
  if (!target) return marker
  return (
    <DropdownMenuPrimitive.Portal container={target}>
      <DropdownMenuPrimitive.Content
        data-slot="dropdown-menu-content"
        collisionPadding={8}
        sideOffset={sideOffset}
        align={align}
        onPointerUpCapture={(event) => {
          if (samePress(event)) event.stopPropagation()
          onPointerUpCapture?.(event)
        }}
        onClickCapture={(event) => {
          if (samePress(event)) {
            event.preventDefault()
            event.stopPropagation()
          }
          onClickCapture?.(event)
        }}
        className={cn(
          "cn-dropdown-menu-content cn-menu-target cn-menu-translucent z-50 max-h-(--radix-dropdown-menu-content-available-height) w-max origin-(--radix-dropdown-menu-content-transform-origin) overflow-x-hidden overflow-y-auto data-[state=closed]:overflow-hidden",
          className
        )}
        {...props}
      />
    </DropdownMenuPrimitive.Portal>
  )
}

function DropdownMenuGroup({
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Group>) {
  return (
    <DropdownMenuPrimitive.Group data-slot="dropdown-menu-group" {...props} />
  )
}

function DropdownMenuItem({
  className,
  inset,
  variant = "default",
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Item> & {
  inset?: boolean
  variant?: "default" | "destructive"
}) {
  return (
    <DropdownMenuPrimitive.Item
      data-slot="dropdown-menu-item"
      data-inset={inset}
      data-variant={variant}
      className={cn(
        "cn-dropdown-menu-item group/dropdown-menu-item relative flex cursor-default items-center outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
        className
      )}
      {...props}
    />
  )
}

function DropdownMenuLabel({
  className,
  inset,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Label> & {
  inset?: boolean
}) {
  return (
    <DropdownMenuPrimitive.Label
      data-slot="dropdown-menu-label"
      data-inset={inset}
      className={cn("cn-dropdown-menu-label", className)}
      {...props}
    />
  )
}

function DropdownMenuSeparator({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Separator>) {
  return (
    <DropdownMenuPrimitive.Separator
      data-slot="dropdown-menu-separator"
      className={cn("cn-dropdown-menu-separator", className)}
      {...props}
    />
  )
}

export {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
}
