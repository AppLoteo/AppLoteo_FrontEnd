const ERROR_SELECTORS = [
  ".field-error",
  ".users-input-error",
  ".reserva-form-error",
  ".users-alert",
  "[role='alert']",
].join(",");

export function scrollToFirstError(scopeSelector?: string): void {
  if (typeof document === "undefined") return;
  const scope: ParentNode = scopeSelector
    ? (document.querySelector(scopeSelector) ?? document)
    : document;
  const candidates = Array.from(
    scope.querySelectorAll<HTMLElement>(ERROR_SELECTORS),
  );
  const target =
    candidates.find((el) => (el.textContent ?? "").trim().length > 0) ??
    candidates[0];
  target?.scrollIntoView({ block: "center", behavior: "smooth" });
}
