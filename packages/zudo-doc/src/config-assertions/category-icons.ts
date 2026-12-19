import { isDrawable, isFamily } from "@takazudo/zudo-icons/validate";
import { isCategorySlug } from "../category-icons/index.js";

function fail(path: string): never {
  throw new TypeError(`Invalid ${path} in zudo-doc settings`);
}

function data(record: object, key: string, path: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(record, key);
  if (!descriptor?.enumerable || !("value" in descriptor)) fail(path);
  return descriptor.value;
}

function fields(value: unknown, path: string): Record<string, unknown> {
  if (!value || typeof value !== "object" ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))) fail(path);
  return Object.fromEntries(Reflect.ownKeys(value).map(key => {
    if (typeof key !== "string") fail(path);
    return [key, data(value, key, path + "." + key)];
  }));
}

/** Run before spreading the enclosing settings so an accessor cannot execute. */
export function assertCategoryIcons(settings: object): void {
  if (!("categoryIcons" in settings)) return;
  const value = data(settings, "categoryIcons", "categoryIcons");
  if (value === false || value === undefined) return;
  const icons = fields(value, "categoryIcons");
  for (const key of Object.keys(icons)) {
    if (key !== "style" && key !== "bySlug" && key !== "headerNav") fail("categoryIcons." + key);
  }
  if ("headerNav" in icons && typeof icons.headerNav !== "boolean") fail("categoryIcons.headerNav");
  if (!isFamily(icons.style)) fail("categoryIcons.style");
  for (const [slug, id] of Object.entries(fields(icons.bySlug, "categoryIcons.bySlug"))) {
    if (!isCategorySlug(slug) || !isDrawable(id)) fail("categoryIcons.bySlug." + slug);
  }
}
