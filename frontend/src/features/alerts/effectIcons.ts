import {
  type Icon,
  IconAlertTriangle,
  IconArrowsSplit2,
  IconBan,
  IconCalendarCog,
  IconCirclePlus,
  IconClockExclamation,
  IconInfoCircle,
  IconMapPinShare,
  IconRoute2,
  IconTrendingDown,
  IconWheelchairOff,
} from '@tabler/icons-react'
import type { AlertEffect } from './labels'

/** Ikona posljedice; ista u uređivaču, popisu i na javnoj ploči. */
export const effectIcons: Record<AlertEffect, Icon> = {
  Detour: IconRoute2,
  NoService: IconBan,
  ReducedService: IconTrendingDown,
  SignificantDelays: IconClockExclamation,
  StopMoved: IconMapPinShare,
  ModifiedService: IconCalendarCog,
  AdditionalService: IconCirclePlus,
  AccessibilityIssue: IconWheelchairOff,
  NoEffect: IconInfoCircle,
  OtherEffect: IconAlertTriangle,
  UnknownEffect: IconArrowsSplit2,
}
