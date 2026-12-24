// Public forms are served by the main server at /form/:id unless a separate host is configured.
export function publicFormUrl(formId: string) {
  return `${import.meta.env.VITE_FORMS_URL || window.location.origin}/form/${formId}`;
}

// A public embed host can serve the loader and frame outside a private dashboard.
// Pin v1 so changes on the server can't silently change code running on customer sites.
export function formEmbedSnippet(formId: string) {
  const origin = import.meta.env.VITE_FORM_EMBED_ORIGIN || window.location.origin;
  return `<script async src="${origin}/api/forms/js/embed-v1.js"
  data-form-id="${encodeURIComponent(formId)}"
  integrity="sha384-XNoJM1STH4tnYAlox72a08Q5CYbxWRL7Msp82Kd83UEJIDoP4oZjNywO7Nddg6Ji"
  crossorigin="anonymous" referrerpolicy="no-referrer"></script>`;
}
