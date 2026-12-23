"use client";

import { categoryAssetList, type CategoryIconLookup } from "../category-icons/index.js";
import {
  computed,
  For,
  getScope,
  Show,
  signal,
  type ReadonlySignal,
  type Ref,
} from "@takazudo/zfb/zudo-react";
import type {
  SidebarLabels,
  SidebarNavNode,
  SidebarNavigationContext,
  SidebarRootMenuItem,
  SidebarLocaleLink,
} from "../sidebar/types.js";
import { LanguageSwitcher, type LanguageSwitcherProps } from "../i18n-version/index.js";
import type { ResolvedDateFormats } from "../settings.js";
import {
  INDENT,
  BASE_PAD,
  CONNECTOR_OFFSET,
  connectorLeft,
  ConnectorLines,
  renderCategoryMarker,
} from "../tree-nav-shared/index.js";
import { ChevronRight, ChevronLeft, Search, FocusFrame, RestoreArrow, Signpost } from "../icons/index.js";
import { sectionCueElementId } from "../section-cue/dom.js";
import { clearSectionCueTooltips, retainSectionCueTooltips } from "../section-cue/tooltip.js";
import { ThemeToggle, type ThemeToggleLabels } from "../theme-toggle/index.js";
import { smartBreakToHtml } from "../smart-break/index.js";
import { AFTER_NAVIGATE_EVENT } from "../transitions/index.js";
import { useSidebarScope, type ScopeControls } from "./scope-state.js";
import { createBranchPreview } from "./branch-preview.js";
import { filterTree } from "../sidebar-filter/index.js";
import { findActiveSlug, normalizePath } from "../sidebar-active-slug/index.js";
import {
  CURRENT_PATH_DATASET_KEY,
  readCurrentPath,
} from "../current-path/index.js";
import { ensureSidebarScrollPreserve, notifySidebarScrollReady } from "./sidebar-scroll-preserve.js";
import {
  formatYearLabel,
  formatYearMonthLabel,
  getNoteTrayItems,
  groupItems,
  rankWidth,
  type NoteTrayGroup,
} from "../note-tray-model/index.js";
import { formatMonthDay } from "../format-date/index.js";

const DEFAULT_LABELS: SidebarLabels = {
  open: "Open sidebar",
  close: "Close sidebar",
  filter: "Filter...",
  filterLabel: "Filter navigation",
  expand: "Expand {label}",
  collapse: "Collapse {label}",
  backToTree: "Back to page navigation",
};

function disclosureLabel(labels: SidebarLabels, expanded: boolean, label: string): string {
  return (expanded ? labels.collapse : labels.expand).replace("{label}", () => label);
}

const STORAGE_KEY = "zd-sidebar-open";
const GROUPED_TRAY_ITEM_DEPTH = 3;
const TOGGLE_BOX_SIZE = "1.5rem";

function ToggleChevron({
  isExpanded,
  className,
}: {
  isExpanded: ReadonlySignal<boolean>;
  className?: ReadonlySignal<string> | string;
}) {
  return (
    <For
      each={computed(() => [
        `h-[0.625rem] w-[0.625rem] shrink-0 transition-transform duration-150 ${isExpanded.value ? "rotate-90" : ""} ${typeof className === "string" ? className : (className?.value ?? "")}`,
      ])}
      by={(value) => value}
    >
      {(value) => <ChevronRight class={value.value} />}
    </For>
  );
}

function padLeft(depth: number, forCategory: boolean): string {
  if (depth === 0)
    return `calc(${BASE_PAD} + ${forCategory ? "0.15rem" : "0rem"})`;
  return `calc(${depth} * ${INDENT} + 1.25rem + 5px)`;
}

/** Puts a 1px vertical guide on the center of a category row's leading toggle box. */
function toggleGuideLeft(depth: number): string {
  return `calc(${padLeft(depth, true)} + ${TOGGLE_BOX_SIZE} / 2 - 0.5px)`;
}

function getOpenSet(): Set<string> {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? new Set(
          parsed.filter((value): value is string => typeof value === "string"),
        )
      : new Set();
  } catch {
    return new Set();
  }
}

function saveOpenSet(set: Set<string>): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify([...set]));
  } catch {
    /* Storage can be unavailable. */
  }
}

function deriveActiveSlug(
  nodes: SidebarNavNode[],
  pathname?: string,
): string | undefined {
  const resolved = readCurrentPath(CURRENT_PATH_DATASET_KEY, pathname);
  return resolved ? findActiveSlug(nodes, normalizePath(resolved)) : undefined;
}

function useActiveSlug(
  nodes: SidebarNavNode[],
  initial?: string,
  currentPath?: string,
) {
  const slug = signal<string | undefined>(initial);
  getScope().onActivate(() => {
    const update = (pathname?: string) => {
      const found = deriveActiveSlug(nodes, pathname);
      if (found !== undefined) slug.value = found;
    };
    update(currentPath);
    const onNavigate = () => update();
    document.addEventListener(AFTER_NAVIGATE_EVENT, onNavigate);
    return () => document.removeEventListener(AFTER_NAVIGATE_EVENT, onNavigate);
  });
  return slug;
}

function RootMenuItemEntry({
  item,
  categoryIcons,
  treeLabels,
}: {
  item: ReadonlySignal<SidebarRootMenuItem>;
  categoryIcons?: CategoryIconLookup;
  treeLabels: SidebarLabels;
}) {
  const expanded = signal(false);
  const hasChildren = computed(() => !!item.value.children?.length);
  return (
    <div class="border-t border-muted">
      <div class="flex items-center">
        <a
          href={computed(() => item.value.href ?? "")}
          class="flex flex-1 items-center gap-hsp-xs px-hsp-sm py-vsp-xs text-small font-semibold text-fg hover:text-accent hover:underline break-words"
        >
          {renderCategoryMarker(categoryIcons, item.value.categorySlug ?? "", 14)}
          <span rawHtml={computed(() => smartBreakToHtml(item.value.label))} />
        </a>
        <Show when={hasChildren}>
          {() => (
            <button
              type="button"
              on:click={() => {
                expanded.value = !expanded.value;
              }}
              class="flex items-center justify-center px-hsp-sm py-vsp-xs text-muted hover:text-fg"
              aria-expanded={computed(() =>
                expanded.value ? "true" : "false",
              )}
              aria-label={computed(
                () =>
                  disclosureLabel(treeLabels, expanded.value, item.value.label),
              )}
            >
              <ToggleChevron isExpanded={expanded} className="text-muted" />
            </button>
          )}
        </Show>
      </div>
      <Show when={computed(() => hasChildren.value && expanded.value)}>
        {() => (
          <div class="pb-vsp-xs">
            <For
              each={computed(() => item.value.children ?? [])}
              by={(child) => child.href}
            >
              {(child) => (
                <a
                  href={computed(() => child.value.href)}
                  class="block pl-hsp-xl pr-hsp-sm py-vsp-2xs text-small text-muted hover:text-accent hover:underline break-words"
                >
                  <span
                    rawHtml={computed(() =>
                      smartBreakToHtml(child.value.label),
                    )}
                  />
                </a>
              )}
            </For>
          </div>
        )}
      </Show>
    </div>
  );
}

export interface SidebarTreeProps {
  categoryIcons?: CategoryIconLookup;
  nodes: SidebarNavNode[];
  navigation?: SidebarNavigationContext;
  currentSlug?: string;
  /** Route override used on activation before dataset and location. */
  currentPath?: string;
  rootMenuItems?: SidebarRootMenuItem[];
  backToMenuLabel?: string;
  locale?: string;
  localeLinks?: SidebarLocaleLink[];
  languageOptions?: Omit<LanguageSwitcherProps, "links">;
  themeDefaultMode?: "light" | "dark";
  themeLabels?: ThemeToggleLabels;
  themeRespectSystem?: boolean;
  dateFormats?: ResolvedDateFormats;
  /** Resolved UI strings; English when omitted. */
  treeLabels?: SidebarLabels;
  /**
   * Distinguishes the desktop tree from the mobile drawer so description ids
   * stay unique while both instances are in the document.
   */
  sectionCueIdPrefix?: string;
}

function SidebarFooter({
  links,
  languageOptions,
  themeDefaultMode,
  themeLabels,
  themeRespectSystem,
}: {
  links?: SidebarLocaleLink[];
  languageOptions?: SidebarTreeProps["languageOptions"];
  themeDefaultMode?: "light" | "dark";
  themeLabels?: ThemeToggleLabels;
  themeRespectSystem?: boolean;
}) {
  if ((!links || links.length <= 1) && !themeDefaultMode) return null;
  return (
    <div class="lg:hidden flex items-center gap-hsp-md border-t border-muted px-hsp-sm py-vsp-xs pb-[50vh] text-small">
      {themeDefaultMode ? (
        <ThemeToggle
          defaultMode={themeDefaultMode}
          labels={themeLabels}
          respectPrefersColorScheme={themeRespectSystem}
          pendingUntilHydrated={true}
        />
      ) : null}
      {links && links.length > 1 ? (
        languageOptions ? (
          <LanguageSwitcher links={links} {...languageOptions} idSuffix="drawer" />
        ) : (
          <For each={computed(() => links ?? [])} by={(link) => link.href}>
            {(link, index) => (
              <span class="flex items-center gap-hsp-xs">
                <Show when={computed(() => index.value > 0)}>
                  {() => <span class="text-muted">/</span>}
                </Show>
                <Show
                  when={computed(() => link.value.active)}
                  fallback={() => (
                    <a
                      href={computed(() => link.value.href)}
                      lang={computed(() => link.value.code)}
                      class="text-muted hover:text-fg"
                    >
                      {computed(() => link.value.label)}
                    </a>
                  )}
                >
                  {() => (
                    <span aria-current="true" class="font-medium text-fg">
                      {computed(() => link.value.label)}
                    </span>
                  )}
                </Show>
              </span>
            )}
          </For>
        )
      ) : null}
    </div>
  );
}

export function SidebarTree({
  categoryIcons,
  nodes,
  navigation,
  currentSlug,
  currentPath,
  rootMenuItems,
  backToMenuLabel,
  locale: localeProp,
  localeLinks,
  languageOptions,
  themeDefaultMode,
  themeLabels,
  themeRespectSystem,
  dateFormats,
  treeLabels = DEFAULT_LABELS,
  sectionCueIdPrefix = "sidebar",
}: SidebarTreeProps) {
  const scope = getScope();
  scope.onActivate(() => retainSectionCueTooltips());
  const activeSlug = useActiveSlug(navigation?.roots ?? nodes, currentSlug, currentPath);
  const query = signal("");
  const { selected, selectedNodes, broader, labels, canRestore, changeScope, save, navRef, scopeControls: baseScopeControls } = useSidebarScope({
    nodes, navigation, activeSlug, query,
    locale: localeProp ?? localeLinks?.find((link) => link.active)?.code ?? "en",
  });
  const branchPreview = createBranchPreview(navRef);
  const scopeControls: TreeScopeControls | undefined = baseScopeControls
    ? { ...baseScopeControls, preview: branchPreview.active }
    : undefined;
  if (navigation) {
    scope.onActivate(() => {
      const dispose = branchPreview.activate();
      const onNavigate = () => branchPreview.clear();
      document.addEventListener(AFTER_NAVIGATE_EVENT, onNavigate);
      return () => {
        document.removeEventListener(AFTER_NAVIGATE_EVENT, onNavigate);
        dispose();
      };
    });
    // Scope changes, filtering and remounted rows invalidate a transient preview.
    scope.effect(() => {
      void selected.value;
      void query.value;
      branchPreview.clear();
      clearSectionCueTooltips();
    });
  }
  const showingRootMenu = signal(false);
  const filterRef: Ref<HTMLInputElement> = { current: null };
  const filterPlaceholder = signal(treeLabels.filter);
  scope.onActivate(() => {
    ensureSidebarScrollPreserve();
    const platform =
      (navigator as Navigator & { userAgentData?: { platform: string } })
        .userAgentData?.platform ?? navigator.platform;
    filterPlaceholder.value = /mac/i.test(platform)
      ? `${treeLabels.filter} (⌘ + /)`
      : `${treeLabels.filter} (Ctrl + /)`;
    const handleKeyDown = (event: Event) => {
      const keyEvent = event as KeyboardEvent;
      if (
        keyEvent.isComposing ||
        keyEvent.key !== "/" ||
        !(keyEvent.metaKey || keyEvent.ctrlKey)
      )
        return;
      const input = filterRef.current;
      if (!input || input.offsetParent === null) return;
      event.preventDefault();
      input.focus();
      input.select();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  });
  const filteredNodes = computed(() =>
    query.value ? filterTree(selectedNodes.value, query.value) : selectedNodes.value,
  );
  // Notify after scope, filter, and disclosure have committed. The controller
  // restores only while a navigation is waiting, so later edits do not scroll.
  scope.effect(() => {
    void selected.value;
    void selectedNodes.value;
    void query.value;
    const nav = navRef.current;
    if (nav) notifySidebarScrollReady(nav);
  });
  const locale =
    localeProp ?? localeLinks?.find((link) => link.active)?.code ?? "en";
  const footer = (
    <SidebarFooter
      links={localeLinks}
      languageOptions={languageOptions}
      themeDefaultMode={themeDefaultMode}
      themeLabels={themeLabels}
      themeRespectSystem={themeRespectSystem}
    />
  );
  const menu = (
    <For each={computed(() => rootMenuItems ?? [])} by={(item) => item.href}>
      {(item) => <RootMenuItemEntry item={item} categoryIcons={categoryIcons} treeLabels={treeLabels} />}
    </For>
  );
  return (
    <Show
      when={computed(() => showingRootMenu.value && !!rootMenuItems)}
      fallback={() => (
        <Show
          when={computed(
            () => activeSlug.value === undefined && !!rootMenuItems,
          )}
          fallback={() => (
            <nav
              ref={navRef}
              tabindex={-1}
              data-sidebar-context={navigation?.id}
              data-zd-category-assets={categoryAssetList(categoryIcons)}
              data-sidebar-scope={computed(() => selected.value ?? "")}
            >
              {rootMenuItems ? (
                <button
                  type="button"
                  on:click={() => {
                    showingRootMenu.value = true;
                  }}
                  class="lg:hidden flex w-full items-center gap-hsp-xs px-hsp-sm py-vsp-xs text-left text-small text-muted hover:text-fg border-b border-muted"
                >
                  <ChevronLeft class="h-icon-sm w-icon-sm shrink-0" />
                  {backToMenuLabel ?? "Back to main menu"}
                </button>
              ) : null}
              <div class="px-hsp-sm py-vsp-xs border-b border-muted" data-sidebar-filter-region>
                <div class="flex items-center gap-hsp-xs bg-surface rounded px-hsp-sm py-vsp-2xs">
                  <Search class="h-[14px] w-[14px] text-muted shrink-0" />
                  <input
                    ref={filterRef}
                    type="text"
                    aria-label={treeLabels.filterLabel}
                    placeholder={filterPlaceholder}
                    modelValue={query}
                    on:input={(event: Event) => { query.value = (event.target as HTMLInputElement).value; save(); }}
                    class="bg-transparent text-small outline-none w-full text-fg placeholder:text-muted focus-visible:outline-2 focus-visible:outline-accent" style="outline-offset:-4px"
                  />
                </div>
              </div>
              {navigation ? (
                <Show when={computed(() => broader.value !== null)}>{() => (
                <div class="border-b border-muted px-hsp-md py-vsp-2xs text-small" data-sidebar-scope-toolbar>
                  <div class="flex items-center justify-between gap-hsp-xs" data-sidebar-scope-actions>
                    <button type="button" data-sidebar-broaden disabled={computed(() => broader.value === null)}
                      on:click={() => { if (broader.value !== null) changeScope(broader.value); }}
                      style="min-height:40px"
                      class="flex items-center gap-hsp-sm px-hsp-xs font-medium rounded text-fg hover:bg-surface focus-visible:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:text-muted disabled:opacity-50">
                      <span aria-hidden="true">↑</span>{labels.broaden}
                    </button>
                    <Show when={canRestore}>{() => (
                      <button type="button" data-sidebar-restore on:click={() => changeScope(null)}
                        aria-label={labels.restore} data-sidebar-tip={labels.restoreTip}
                        style="width:40px;height:40px"
                        class="grid place-items-center shrink-0 rounded text-muted hover:text-accent hover:bg-surface focus-visible:text-accent focus-visible:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
                        <RestoreArrow class="h-[1.0625rem] w-[1.0625rem]" />
                      </button>
                    )}</Show>
                  </div>
                </div>
                )}</Show>
              ) : null}
              <div data-sidebar-tree-root>
                <Show when={computed(() => selectedNodes.value.length === 1 && selectedNodes.value[0]?.shape === "note-tray")}
                  fallback={() => <NodeList nodes={filteredNodes} categoryIcons={categoryIcons} currentSlug={activeSlug} depth={0} forceOpen={computed(() => !!query.value)} scopeControls={scopeControls} sectionCueIdPrefix={sectionCueIdPrefix} treeLabels={treeLabels} />}>
                  {() => <Show when={computed(() => !!filteredNodes.value[0])}>{() => (
                    <TrayList tray={computed(() => filteredNodes.value[0]!)} categoryIcons={categoryIcons} itemCount={getNoteTrayItems(selectedNodes.value[0]!).length}
                      currentSlug={activeSlug} forceOpen={computed(() => !!query.value)} locale={locale} dateFormats={dateFormats} scopeControls={scopeControls} sectionCueIdPrefix={sectionCueIdPrefix} treeLabels={treeLabels} />
                  )}</Show>}
                </Show>
              </div>
              {footer}
            </nav>
          )}
        >
          {() => (
            <nav data-zd-category-assets={categoryAssetList(categoryIcons)}>
              {menu}
              {footer}
            </nav>
          )}
        </Show>
      )}
    >
      {() => (
        <nav data-zd-category-assets={categoryAssetList(categoryIcons)}>
          <button
            type="button"
            on:click={() => {
              showingRootMenu.value = false;
            }}
            class="flex w-full items-center gap-hsp-xs px-hsp-sm py-vsp-xs text-left text-small text-muted hover:text-fg border-b border-muted"
          >
            <ChevronRight class="h-icon-sm w-icon-sm shrink-0" />
            {treeLabels.backToTree}
          </button>
          {menu}
          {footer}
        </nav>
      )}
    </Show>
  );
}
SidebarTree.displayName = "SidebarTree";

interface TreeScopeControls extends ScopeControls {
  /** This sidebar instance's transient branch preview (occurrence id). */
  preview: ReadonlySignal<string | null>;
}
interface ActiveProps {
  categoryIcons?: CategoryIconLookup;
  scopeControls?: TreeScopeControls;
  currentSlug: ReadonlySignal<string | undefined>;
  forceOpen: ReadonlySignal<boolean>;
  sectionCueIdPrefix?: string;
  treeLabels: SidebarLabels;
}
interface RowProps extends ActiveProps {
  node: ReadonlySignal<SidebarNavNode>;
  depth: number;
  isLast: ReadonlySignal<boolean>;
}

function TrayList({
  categoryIcons,
  tray,
  itemCount,
  currentSlug,
  forceOpen,
  scopeControls,
  locale,
  dateFormats,
  sectionCueIdPrefix,
  treeLabels,
}: {
  tray: ReadonlySignal<SidebarNavNode>;
  itemCount: number;
  locale: string;
  dateFormats?: ResolvedDateFormats;
} & ActiveProps) {
  const items = computed(() => getNoteTrayItems(tray.value));
  const sidebarStyle = computed(() => tray.value.noteTraySidebar ?? "index");
  const width = rankWidth(itemCount);
  return (
    <>
      <LeafNode
        categoryIcons={categoryIcons}
        node={tray}
        currentSlug={currentSlug}
        depth={0}
        isLast={computed(() => items.value.length === 0)}
        forceOpen={forceOpen}
        sectionCueIdPrefix={sectionCueIdPrefix}
        treeLabels={treeLabels}
      />
      <Show
        when={computed(() => sidebarStyle.value === "index")}
        fallback={() => (
          <For
            each={computed(() =>
              groupItems(
                items.value,
                sidebarStyle.value as "year" | "month",
                tray.value.sortOrder ?? "asc",
              ),
            )}
            by={(group) => group.key}
          >
            {(group, index) => (
              <TrayGroupNode
                traySlug={computed(() => tray.value.slug)}
                trayOccurrence={computed(() => tray.value.occurrenceId ?? tray.value.slug)}
                scopeControls={scopeControls}
                sectionCueIdPrefix={sectionCueIdPrefix}
                treeLabels={treeLabels}
                group={group}
                grouping={computed(
                  () => sidebarStyle.value as "year" | "month",
                )}
                locale={locale}
                dateFormats={dateFormats}
                currentSlug={currentSlug}
                forceOpen={forceOpen}
                isLast={computed(
                  () =>
                    index.value ===
                    groupItems(
                      items.value,
                      sidebarStyle.value as "year" | "month",
                      tray.value.sortOrder ?? "asc",
                    ).length -
                      1,
                )}
              />
            )}
          </For>
        )}
      >
        {() => (
          <For each={items} by={(item) => item.slug}>
            {(item, index) => (
              <TrayItem
                item={item}
                currentSlug={currentSlug}
                rankDigits={width}
                isLast={computed(() => index.value === items.value.length - 1)}
                locale={locale}
                dateFormats={dateFormats}
                sectionCueIdPrefix={sectionCueIdPrefix}
                treeLabels={treeLabels}
              />
            )}
          </For>
        )}
      </Show>
    </>
  );
}

function TrayItem({
  item,
  currentSlug,
  rankDigits,
  isLast,
  showDate = false,
  depth = 1,
  guideLeft,
  locale,
  dateFormats,
  sectionCueIdPrefix,
  treeLabels,
}: {
  item: ReadonlySignal<SidebarNavNode>;
  currentSlug: ReadonlySignal<string | undefined>;
  rankDigits?: number;
  isLast: ReadonlySignal<boolean>;
  showDate?: boolean;
  depth?: number;
  /** Draws this row's connector from the parent's toggle center instead of its depth column. */
  guideLeft?: string;
  locale?: string;
  dateFormats?: ResolvedDateFormats;
  sectionCueIdPrefix?: string;
  treeLabels: SidebarLabels;
}) {
  const active = computed(() => item.value.slug === currentSlug.value);
  const shortDate = computed(() =>
    item.value.date
      ? formatMonthDay(item.value.date, dateFormats?.numericMonthDay, locale)
      : undefined,
  );
  return (
    <Show when={computed(() => !!item.value.href)}>
      {() => (
        <div class={computed(() => (isLast.value ? "pb-vsp-md" : ""))}>
          <div class="relative">
            <ConnectorLinesLive
              depth={depth}
              isLast={isLast}
              topPad="var(--spacing-vsp-2xs)"
              left={guideLeft}
              width={
                guideLeft
                  ? `calc(${padLeft(depth, false)} - ${CONNECTOR_OFFSET} - ${guideLeft})`
                  : undefined
              }
            />
            <a
              href={computed(() => item.value.href ?? "")}
              aria-current={computed(() => (active.value ? "page" : "false"))}
              data-nav-active={computed(() => (active.value ? "" : null))}
              data-zd-section-cue={computed(() => item.value.sectionCue?.text ?? null)}
              aria-describedby={computed(() => item.value.sectionCue ? sectionCueElementId(cuePrefix(sectionCueIdPrefix), item.value.occurrenceId ?? item.value.slug) : null)}
              class={computed(
                () =>
                  `flex items-start gap-hsp-xs py-vsp-2xs pr-hsp-xs lg:pr-hsp-sm text-small break-words ${active.value ? "bg-fg font-medium text-bg" : "text-muted hover:text-accent hover:underline focus:underline focus:text-accent"}`,
              )}
              style={{ "padding-left": padLeft(depth, false) }}
            >
              {rankDigits !== undefined ? (
                <span
                  class="shrink-0 tabular-nums"
                >
                  {computed(() =>
                    item.value.rank === undefined
                      ? ""
                      : String(item.value.rank).padStart(rankDigits, "0"),
                  )}
                </span>
              ) : null}
              <Show
                when={computed(() => !!item.value.sectionCue)}
                fallback={() => (
                  <span
                    class="min-w-0 flex-1"
                    rawHtml={computed(() => smartBreakToHtml(item.value.label))}
                  />
                )}
              >
                {() => (
                  <span class="zd-section-cue-title min-w-0 flex-1">
                    <span rawHtml={computed(() => smartBreakToHtml(item.value.label))} />
                    <Signpost />
                  </span>
                )}
              </Show>
              <Show when={computed(() => showDate && !!shortDate.value)}>
                {() => (
                  <span
                    class="shrink-0 tabular-nums"
                  >
                    {shortDate}
                  </span>
                )}
              </Show>
            </a>
            <SectionCueDescribed node={item} prefix={cuePrefix(sectionCueIdPrefix)} />
          </div>
        </div>
      )}
    </Show>
  );
}

function ConnectorLinesLive({
  depth,
  isLast,
  topPad,
  left,
  width,
}: {
  depth: number;
  isLast: ReadonlySignal<boolean>;
  topPad: string;
  left?: string;
  width?: string;
}) {
  return (
    <Show
      when={isLast}
      fallback={() => (
        <ConnectorLines depth={depth} isLast={false} topPad={topPad} left={left} width={width} />
      )}
    >
      {() => <ConnectorLines depth={depth} isLast={true} topPad={topPad} left={left} width={width} />}
    </Show>
  );
}

function noteTrayGroupStorageKey(traySlug: string, groupKey: string): string {
  return `${traySlug}#${groupKey}`;
}

function TrayGroupNode({
  traySlug,
  trayOccurrence,
  scopeControls,
  group,
  grouping,
  locale,
  dateFormats,
  currentSlug,
  forceOpen,
  isLast,
  sectionCueIdPrefix,
  treeLabels,
}: {
  traySlug: ReadonlySignal<string>;
  trayOccurrence: ReadonlySignal<string>;
  group: ReadonlySignal<NoteTrayGroup<SidebarNavNode>>;
  grouping: ReadonlySignal<"year" | "month">;
  locale: string;
  dateFormats?: ResolvedDateFormats;
  isLast: ReadonlySignal<boolean>;
} & ActiveProps) {
  const scope = getScope();
  const containsCurrent = computed(() =>
    group.value.items.some((item) => item.slug === currentSlug.value),
  );
  const occurrenceKey = computed(() => `${trayOccurrence.value}#${group.value.key}`);
  const open = signal(scopeControls ? scopeControls.isOpen(occurrenceKey.value, scopeControls.defaultGroupOpen(group.value.items)) : containsCurrent.value);
  const storageKey = computed(() =>
    noteTrayGroupStorageKey(traySlug.value, group.value.key),
  );
  const label = computed(() =>
    grouping.value === "year"
      ? formatYearLabel(group.value.key, locale, dateFormats?.year)
      : formatYearMonthLabel(group.value.key, locale, dateFormats?.yearMonth),
  );
  scope.onActivate(() => {
    if (!scopeControls && getOpenSet().has(storageKey.value)) open.value = true;
  });
  scope.effect(() => {
    if (!scopeControls && containsCurrent.value) open.value = true;
  });
  scope.effect(() => {
    if (!scopeControls && open.value) {
      const stored = getOpenSet();
      if (!stored.has(storageKey.value)) {
        stored.add(storageKey.value);
        saveOpenSet(stored);
      }
    }
  });
  const toggle = () => {
    if (scopeControls) {
      scopeControls.setOpen(occurrenceKey.value, !open.value);
      return;
    }
    open.value = !open.value;
    const stored = getOpenSet();
    if (open.value) stored.add(storageKey.value);
    else stored.delete(storageKey.value);
    saveOpenSet(stored);
  };
  scope.effect(() => {
    if (scopeControls) open.value = scopeControls.isOpen(occurrenceKey.value, scopeControls.defaultGroupOpen(group.value.items));
  });
  const expanded = computed(() => forceOpen.value || open.value);
  const items = computed(() => group.value.items);
  return (
    <div
      class={computed(() =>
        !isLast.value && expanded.value ? "relative" : "",
      )}
    >
      <Show when={computed(() => !isLast.value && expanded.value)}>
        {() => (
          <div
            class="absolute border-l border-solid border-muted z-local-1"
            style={{ left: connectorLeft(1), top: "0px", bottom: "0px" }}
          />
        )}
      </Show>
      <div class="relative">
        <ConnectorLinesLive
          depth={1}
          isLast={isLast}
          topPad="var(--spacing-vsp-xs)"
        />
        <button
          type="button"
          on:click={toggle}
          class="flex w-full items-center gap-hsp-md py-vsp-xs text-left text-small font-semibold text-fg hover:text-accent hover:underline focus:underline focus:text-accent break-words"
          style={{ "padding-left": padLeft(1, true) }}
          aria-expanded={computed(() => (expanded.value ? "true" : "false"))}
          aria-label={computed(
            () => disclosureLabel(treeLabels, expanded.value, label.value),
          )}
          data-zd-sidebar-open-key={storageKey}
        >
          <span class="aspect-square flex items-center justify-center w-[1.5rem] shrink-0 border border-muted">
            <ToggleChevron isExpanded={expanded} className="text-muted" />
          </span>
          <span>{label}</span>
        </button>
      </div>
      <Show when={expanded}>
        {() => (
          <div class="relative">
            <div
              class="absolute border-l border-dashed border-muted"
              style={{
                left: toggleGuideLeft(1),
                top: "calc(-1 * var(--spacing-vsp-xs))",
                height: "var(--spacing-vsp-xs)",
              }}
            />
            <For each={items} by={(item) => item.slug}>
              {(item, index) => (
                <TrayItem
                  item={item}
                  currentSlug={currentSlug}
                  isLast={computed(
                    () => index.value === items.value.length - 1,
                  )}
                  showDate
                  locale={locale}
                  dateFormats={dateFormats}
                  sectionCueIdPrefix={sectionCueIdPrefix}
                  treeLabels={treeLabels}
                  depth={GROUPED_TRAY_ITEM_DEPTH}
                  guideLeft={toggleGuideLeft(1)}
                />
              )}
            </For>
          </div>
        )}
      </Show>
    </div>
  );
}

function NodeList({
  categoryIcons,
  nodes,
  currentSlug,
  depth,
  forceOpen,
  scopeControls,
  sectionCueIdPrefix,
  treeLabels,
}: { nodes: ReadonlySignal<SidebarNavNode[]>; depth: number } & ActiveProps) {
  return (
    <For each={nodes} by={(node) => node.occurrenceId ?? node.slug}>
      {(node, index) => {
        const isLast = computed(() => index.value === nodes.value.length - 1);
        return (
          <Show
            when={computed(() => node.value.children.length > 0)}
            fallback={() => (
              <LeafNode
                categoryIcons={categoryIcons}
                node={node}
                currentSlug={currentSlug}
                depth={depth}
                isLast={isLast}
                forceOpen={forceOpen}
                scopeControls={scopeControls}
                sectionCueIdPrefix={sectionCueIdPrefix}
                treeLabels={treeLabels}
              />
            )}
          >
            {() => (
              <CategoryNode
                categoryIcons={categoryIcons}
                node={node}
                currentSlug={currentSlug}
                depth={depth}
                isLast={isLast}
                forceOpen={forceOpen}
                scopeControls={scopeControls}
                sectionCueIdPrefix={sectionCueIdPrefix}
                treeLabels={treeLabels}
              />
            )}
          </Show>
        );
      }}
    </For>
  );
}

function cuePrefix(prefix: string | undefined): string {
  return prefix || "sidebar";
}

function SectionCueLabel({ node }: { node: ReadonlySignal<SidebarNavNode> }) {
  return (
    <Show
      when={computed(() => !!node.value.sectionCue)}
      fallback={() => <span rawHtml={computed(() => smartBreakToHtml(node.value.label))} />}
    >
      {() => (
        <span class="zd-section-cue-title">
          <span rawHtml={computed(() => smartBreakToHtml(node.value.label))} />
          <Signpost />
        </span>
      )}
    </Show>
  );
}

function SectionCueDescribed({
  node,
  prefix,
}: {
  node: ReadonlySignal<SidebarNavNode>;
  prefix: string;
}) {
  return (
    <Show when={computed(() => !!node.value.sectionCue)}>
      {() => (
        <span
          id={computed(() => sectionCueElementId(prefix, node.value.occurrenceId ?? node.value.slug))}
          class="zd-section-cue-desc"
        >
          {computed(() => node.value.sectionCue?.text ?? "")}
        </span>
      )}
    </Show>
  );
}

function subtreeContainsSlug(node: SidebarNavNode, slug?: string): boolean {
  return (
    slug !== undefined &&
    (node.slug === slug ||
      node.children.some((child) => subtreeContainsSlug(child, slug)))
  );
}

function CategoryNode({
  categoryIcons,
  node,
  currentSlug,
  depth,
  isLast,
  forceOpen,
  scopeControls,
  sectionCueIdPrefix,
  treeLabels,
}: RowProps) {
  const scope = getScope();
  const containsCurrent = computed(() =>
    subtreeContainsSlug(node.value, currentSlug.value),
  );
  const active = computed(() => node.value.slug === currentSlug.value);
  const occurrenceKey = () => node.value.occurrenceId ?? node.value.slug;
  const open = signal(scopeControls ? scopeControls.isOpen(occurrenceKey(), scopeControls.defaultOpen(node.value)) : containsCurrent.value || !node.value.collapsed);
  scope.onActivate(() => {
    if (!scopeControls && getOpenSet().has(node.value.slug)) open.value = true;
  });
  scope.effect(() => {
    const slug = currentSlug.value;
    if (!scopeControls && slug !== undefined && subtreeContainsSlug(node.value, slug)) open.value = true;
  });
  scope.effect(() => {
    if (!scopeControls && open.value) {
      const stored = getOpenSet();
      if (!stored.has(node.value.slug)) {
        stored.add(node.value.slug);
        saveOpenSet(stored);
      }
    }
  });
  const toggle = () => {
    if (scopeControls) {
      scopeControls.setOpen(occurrenceKey(), !open.value);
      return;
    }
    open.value = !open.value;
    const stored = getOpenSet();
    if (open.value) stored.add(node.value.slug);
    else stored.delete(node.value.slug);
    saveOpenSet(stored);
  };
  scope.effect(() => {
    if (scopeControls) open.value = scopeControls.isOpen(occurrenceKey(), scopeControls.defaultOpen(node.value));
  });
  const expanded = computed(() => forceOpen.value || open.value);
  const focusedRoot = computed(() => !!scopeControls?.isFocusedRoot(node.value.occurrenceId));
  const previewed = computed(() => !!node.value.occurrenceId && scopeControls?.preview.value === node.value.occurrenceId);
  const arrived = computed(() => !!node.value.occurrenceId && scopeControls?.arrived.value === node.value.occurrenceId);
  const focusButton = scopeControls ? (
    <button type="button" data-sidebar-focus data-sidebar-focus-scope={computed(() => node.value.occurrenceId ?? "")}
      on:click={() => scopeControls.focus(node.value)}
      aria-disabled={computed(() => (focusedRoot.value ? "true" : null))}
      tabindex={computed(() => (focusedRoot.value ? -1 : null))}
      aria-label={computed(() => (focusedRoot.value ? scopeControls.labels.focused(node.value.label) : scopeControls.labels.focus(node.value.label)))}
      data-sidebar-tip={computed(() => (focusedRoot.value ? scopeControls.labels.focusedTip : scopeControls.labels.focusTip))}
      data-sidebar-tip-detail={computed(() => node.value.label)}
      class={computed(() => `ml-auto grid shrink-0 place-items-center rounded w-[1.875rem] h-[1.875rem] ${
        focusedRoot.value
          ? `cursor-default opacity-50 ${active.value ? "text-bg" : "text-muted"}`
          : active.value
            ? "text-bg hover:bg-bg/10 focus-visible:bg-bg/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            : "text-muted hover:bg-accent/10 hover:text-accent focus-visible:bg-accent/10 focus-visible:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      }`)}>
      <FocusFrame class="h-[1.125rem] w-[1.125rem]" />
    </button>
  ) : null;
  const paddingLeft = padLeft(depth, true);
  return (
    <div
      data-sidebar-branch
      data-sidebar-preview={computed(() => (previewed.value ? "" : null))}
      data-sidebar-arrived={computed(() => (arrived.value ? "" : null))}
      class={computed(
        () =>
          `${depth === 0 ? "border-t border-muted first:border-t-0" : ""} ${depth >= 1 && !isLast.value ? "relative" : ""}`,
      )}
    >
      <Show
        when={computed(() => depth >= 1 && !isLast.value && expanded.value)}
      >
        {() => (
          <div
            class="absolute border-l border-solid border-muted z-local-1"
            data-tree-connector
            style={{ left: connectorLeft(depth), top: "0px", bottom: "0px" }}
          />
        )}
      </Show>
      <div class="relative" data-sidebar-row data-sidebar-current={computed(() => (active.value ? "" : null))}>
        <ConnectorLinesLive
          depth={depth}
          isLast={isLast}
          topPad="calc(0.15rem + var(--spacing-vsp-xs))"
        />
        <Show
          when={computed(() => !!node.value.href)}
          fallback={() => (
            <div class="flex flex-wrap items-center">
            <button
              type="button"
              on:click={toggle}
              class="flex flex-1 max-w-full items-center gap-hsp-md text-left text-small font-semibold py-vsp-xs text-fg hover:text-accent hover:underline focus:underline focus:text-accent break-words"
              style={{ "padding-left": paddingLeft }}
              aria-expanded={computed(() =>
                expanded.value ? "true" : "false",
              )}
              aria-label={computed(
                () =>
                  disclosureLabel(treeLabels, expanded.value, node.value.label),
              )}
            >
              <span class="aspect-square flex items-center justify-center w-[1.5rem] shrink-0 border border-muted">
                <ToggleChevron isExpanded={expanded} className="text-muted" />
              </span>
              <span
                rawHtml={computed(() => smartBreakToHtml(node.value.label))}
              />
            </button>
            {focusButton}
            </div>
          )}
        >
          {() => (
            <div
              class={computed(
                () =>
                  `flex w-full items-center text-small font-semibold pt-[0.15rem] ${active.value ? "bg-fg text-bg" : "text-fg"}`,
              )}
            >
              <a
                href={computed(() => node.value.href ?? "")}
                aria-current={computed(() => (active.value ? "page" : "false"))}
                data-zd-section-cue={computed(() => node.value.sectionCue?.text ?? null)}
                aria-describedby={computed(() => node.value.sectionCue ? sectionCueElementId(cuePrefix(sectionCueIdPrefix), node.value.occurrenceId ?? node.value.slug) : null)}
                class={computed(
                  () =>
                    `flex-1 flex items-start gap-hsp-xs py-vsp-xs hover:underline focus:underline break-words ${active.value ? "text-bg" : "text-fg hover:text-accent focus:text-accent"}`,
                )}
                style={{ "padding-left": paddingLeft }}
              >
                {depth === 0 ? (
                  <span class="flex h-[1lh] items-center">
                    {renderCategoryMarker(categoryIcons, node.value.slug, 14)}
                  </span>
                ) : null}
                <SectionCueLabel node={node} />
              </a>
              <SectionCueDescribed node={node} prefix={cuePrefix(sectionCueIdPrefix)} />
              {focusButton}
              <button
                type="button"
                on:click={toggle}
                class={computed(
                  () =>
                    `aspect-square flex items-center justify-center w-[1.5rem] border hover:underline focus:underline ${active.value ? "border-bg/30" : "border-muted"}`,
                )}
                aria-expanded={computed(() =>
                  expanded.value ? "true" : "false",
                )}
                aria-label={computed(
                  () =>
                    disclosureLabel(treeLabels, expanded.value, node.value.label),
                )}
              >
                <ToggleChevron
                  isExpanded={expanded}
                  className={computed(() =>
                    active.value ? "text-bg" : "text-muted",
                  )}
                />
              </button>
            </div>
          )}
        </Show>
      </div>
      <Show when={expanded}>
        {() => (
          <div data-sidebar-children>
            <NodeList
              nodes={computed(() => node.value.children)}
              currentSlug={currentSlug}
              depth={depth + 1}
              forceOpen={forceOpen}
              scopeControls={scopeControls}
              sectionCueIdPrefix={sectionCueIdPrefix}
              treeLabels={treeLabels}
            />
          </div>
        )}
      </Show>
    </div>
  );
}

function LeafNode({ categoryIcons, node, currentSlug, depth, isLast, sectionCueIdPrefix }: RowProps) {
  const active = computed(() => node.value.slug === currentSlug.value);
  const isRoot = depth === 0;
  const paddingLeft = padLeft(depth, isRoot);
  const topPad = isRoot
    ? "calc(var(--spacing-vsp-xs) + 0.15rem)"
    : "var(--spacing-vsp-2xs)";
  return (
    <Show when={computed(() => !!node.value.href)}>
      {() => (
        <div
          class={computed(() =>
            isRoot ? "border-t border-muted first:border-t-0" : isLast.value ? "pb-vsp-md" : "",
          )}
        >
          <div class="relative">
            <ConnectorLinesLive depth={depth} isLast={isLast} topPad={topPad} />
            <a
              href={computed(() => node.value.href ?? "")}
              aria-current={computed(() => (active.value ? "page" : "false"))}
              data-nav-active={computed(() =>
                !isRoot && active.value ? "" : null,
              )}
              data-zd-section-cue={computed(() => node.value.sectionCue?.text ?? null)}
              aria-describedby={computed(() => node.value.sectionCue ? sectionCueElementId(cuePrefix(sectionCueIdPrefix), node.value.occurrenceId ?? node.value.slug) : null)}
              class={computed(() =>
                isRoot
                  ? `flex items-start gap-hsp-xs py-[calc(var(--spacing-vsp-xs)_+_0.15rem)] pr-hsp-xs lg:pr-hsp-sm text-small font-semibold break-words ${active.value ? "bg-fg text-bg" : "text-fg hover:text-accent hover:underline focus:underline focus:text-accent"}`
                  : `block py-vsp-2xs pr-hsp-xs lg:pr-hsp-sm text-small break-words ${active.value ? "bg-fg font-medium text-bg" : "text-muted hover:text-accent hover:underline focus:underline focus:text-accent"}`,
              )}
              style={{ "padding-left": paddingLeft }}
            >
              {isRoot ? (
                <span class="flex h-[1lh] items-center">
                  {renderCategoryMarker(categoryIcons, node.value.slug, 14)}
                </span>
              ) : null}
              <SectionCueLabel node={node} />
            </a>
            <SectionCueDescribed node={node} prefix={cuePrefix(sectionCueIdPrefix)} />
          </div>
        </div>
      )}
    </Show>
  );
}
