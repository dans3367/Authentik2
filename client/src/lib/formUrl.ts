// Public forms are served by the main server at /form/:id unless a separate host is configured.
export function publicFormUrl(formId: string) {
  return `${import.meta.env.VITE_FORMS_URL || window.location.origin}/form/${formId}`;
}
