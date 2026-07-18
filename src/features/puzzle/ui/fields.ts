export type FieldType = "text" | "number" | "checkbox" | "select" | "file" | "color" | "any" | "list";

export interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  default: unknown;
  options?: Array<{ value: string; label: string }>;
  min?: number;
  max?: number;
  step?: number;
  picker?: string;
  placeholder?: string;
}

export function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function escapeAttr(value: string): string {
  return escapeHtml(value).replace(/"/g, "&quot;");
}

function coerceAny(raw: string): string | number | boolean {
  const trimmed = raw.trim();
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;
  if (trimmed !== "" && !Number.isNaN(Number(trimmed))) return Number(trimmed);
  return raw;
}

export function coerceFieldValue(field: FieldDef, raw: string | boolean): unknown {
  switch (field.type) {
    case "number": {
      const value = Number(raw);
      return Number.isFinite(value) ? value : field.default;
    }
    case "checkbox":
      return Boolean(raw);
    case "list":
      return String(raw)
        .split(",")
        .map((entry) => coerceAny(entry.trim()))
        .filter((entry) => entry !== "");
    case "any":
      return coerceAny(String(raw));
    default:
      return String(raw);
  }
}

function displayValue(field: FieldDef, value: unknown): string {
  if (field.type === "list") {
    return Array.isArray(value) ? value.join(", ") : String(value ?? "");
  }
  return String(value ?? "");
}

export function renderFieldControl(id: string, field: FieldDef, value: unknown, attrs: string): string {
  if (field.type === "checkbox") {
    return `<input type="checkbox" id="${id}" ${attrs} ${value ? "checked" : ""}/>`;
  }
  if (field.type === "select") {
    const opts = (field.options ?? [])
      .map(
        (option) =>
          `<option value="${escapeAttr(option.value)}" ${String(value) === option.value ? "selected" : ""}>${escapeHtml(option.label)}</option>`,
      )
      .join("");
    return `<select id="${id}" ${attrs}>${opts}</select>`;
  }
  if (field.type === "file") {
    return `<div class="cffm-file">
      <input type="text" id="${id}" ${attrs} value="${escapeAttr(displayValue(field, value))}" placeholder="${escapeAttr(field.placeholder ?? "")}"/>
      <button type="button" class="cffm-file-browse" data-picker="${escapeAttr(field.picker ?? "image")}" title="Browse"><i class="fa-solid fa-folder-open"></i></button>
    </div>`;
  }
  if (field.type === "number") {
    const min = field.min != null ? `min="${field.min}"` : "";
    const max = field.max != null ? `max="${field.max}"` : "";
    const step = field.step != null ? `step="${field.step}"` : "";
    return `<input type="number" id="${id}" ${attrs} value="${escapeAttr(displayValue(field, value))}" ${min} ${max} ${step}/>`;
  }
  return `<input type="text" id="${id}" ${attrs} value="${escapeAttr(displayValue(field, value))}" placeholder="${escapeAttr(field.placeholder ?? "")}"/>`;
}

export function fieldRowHtml(id: string, field: FieldDef, value: unknown, attrs: string): string {
  const control = renderFieldControl(id, field, value, attrs);
  return `<div class="cffm-pe-field cffm-pe-field-${field.type}"><label for="${id}">${escapeHtml(field.label)}</label>${control}</div>`;
}
