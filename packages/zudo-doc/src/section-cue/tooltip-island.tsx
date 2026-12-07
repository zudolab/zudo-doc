"use client";

import type { JSX } from "@takazudo/zfb/zudo-react/jsx-runtime";
import { getScope } from "@takazudo/zfb/zudo-react";
import { retainSectionCueTooltips } from "./tooltip.js";

/**
 * One controller for signpost tooltips on server-rendered cards and the pager.
 * Sidebar islands retain the same controller. There is no island per link.
 */
export function SectionCueTooltip(): JSX.Element {
  getScope().onActivate(() => retainSectionCueTooltips());
  return <span hidden data-zd-section-cue-controller="" />;
}

SectionCueTooltip.displayName = "SectionCueTooltip";
