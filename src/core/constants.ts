export const MODULE_ID = "cool-features-for-me" as const;
export const MODULE_TITLE = "Cool Feature For Me" as const;

export function i18nKey(...parts: string[]): string {
  return [MODULE_ID, ...parts].join(".");
}
