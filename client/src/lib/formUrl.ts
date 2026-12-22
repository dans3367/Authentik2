// Public forms are served by the main server at /form/:id unless a separate host is configured.
export function publicFormUrl(formId: string) {
  return `${import.meta.env.VITE_FORMS_URL || window.location.origin}/form/${formId}`;
}

// The loader and frame live on the main app server, even with a separate public link host.
// Pin v1 so changes on the server can't silently change code running on customer sites.
export function formEmbedSnippet(formId: string) {
  return `<script async src="${window.location.origin}/api/forms/js/embed-v1.js"
  data-form-id="${encodeURIComponent(formId)}"
  integrity="sha384-XNoJM1STH4tnYAlox72a08Q5CYbxWRL7Msp82Kd83UEJIDoP4oZjNywO7Nddg6Ji"
  crossorigin="anonymous" referrerpolicy="no-referrer"></script>`;
}
