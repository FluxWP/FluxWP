// ReUI · registry/bases/radix/ui/dropdown-menu.tsx (MIT, see LICENSE.md)
"use client"

import * as React from "react"
import { clsx as cn } from "clsx"
import { ChevronRightIcon } from "lucide-react"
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

/**
 * A menu inside a menu. Beside its parent where there is room; on a phone, where the menu is a bottom sheet, its items
 * unfold inside the sheet under their title (a second sheet would hide the first one).
 */
const narrow = "(max-width: 782px)"
const watch = (change: () => void) => {
  const query = window.matchMedia?.(narrow)
  query?.addEventListener("change", change)
  return () => query?.removeEventListener("change", change)
}
const isNarrow = () => window.matchMedia?.(narrow).matches ?? false
const Inline = React.createContext<{ open: boolean; toggle: () => void } | null>(null)

function DropdownMenuSub({
  open: controlled,
  defaultOpen = false,
  onOpenChange,
  children,
}: React.ComponentProps<typeof DropdownMenuPrimitive.Sub>) {
  const inline = React.useSyncExternalStore(watch, isNarrow, () => false)
  const [own, setOwn] = React.useState(defaultOpen)
  const open = controlled ?? own
  const change = (next: boolean) => {
    setOwn(next)
    onOpenChange?.(next)
  }
  if (inline) return <Inline value={{ open, toggle: () => change(!open) }}>{children}</Inline>
  return (
    <DropdownMenuPrimitive.Sub open={open} onOpenChange={change}>
      {children}
    </DropdownMenuPrimitive.Sub>
  )
}

function DropdownMenuSubTrigger({
  className,
  inset,
  children,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.SubTrigger> & {
  inset?: boolean
}) {
  const inline = React.useContext(Inline)
  const shared = {
    "data-slot": "dropdown-menu-sub-trigger",
    "data-inset": inset,
    className: cn(
      "cn-dropdown-menu-sub-trigger relative flex cursor-default items-center outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
      className
    ),
  }
  const content = (
    <>
      {children}
      <ChevronRightIcon aria-hidden="true" className="cn-dropdown-menu-sub-icon" />
    </>
  )
  if (inline) {
    return (
      <DropdownMenuPrimitive.Item
        {...props}
        {...shared}
        aria-expanded={inline.open}
        data-state={inline.open ? "open" : "closed"}
        onSelect={(event) => {
          event.preventDefault()
          inline.toggle()
        }}
      >
        {content}
      </DropdownMenuPrimitive.Item>
    )
  }
  return (
    <DropdownMenuPrimitive.SubTrigger {...props} {...shared}>
      {content}
    </DropdownMenuPrimitive.SubTrigger>
  )
}

function DropdownMenuSubContent({
  className,
  container,
  children,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.SubContent> & {
  container?: HTMLElement | null
}) {
  const inline = React.useContext(Inline)
  const { target, marker } = usePortalTarget(container)
  if (inline) {
    return inline.open ? (
      <DropdownMenuPrimitive.Group data-slot="dropdown-menu-sub-group" className="cn-dropdown-menu-sub-group">
        {children}
      </DropdownMenuPrimitive.Group>
    ) : null
  }
  if (!target) return marker
  return (
    <DropdownMenuPrimitive.Portal container={target}>
      <DropdownMenuPrimitive.SubContent
        data-slot="dropdown-menu-sub-content"
        collisionPadding={8}
        className={cn(
          "cn-dropdown-menu-content z-50 w-max origin-(--radix-dropdown-menu-content-transform-origin) overflow-x-hidden overflow-y-auto",
          className
        )}
        {...props}
      >
        {children}
      </DropdownMenuPrimitive.SubContent>
    </DropdownMenuPrimitive.Portal>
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
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
}
